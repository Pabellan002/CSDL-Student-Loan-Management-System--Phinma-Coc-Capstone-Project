<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';
require_once '../notifications/notification-helper.php';

session_start();

try {
    // Check if user is logged in and has appropriate role for loan verification
    if (!isset($_SESSION['employee_id']) || !isset($_SESSION['role_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }
    
    // Allow CSDL Admin (100), Assessment (99), Finance (98), COO (97) roles
    $allowedRoles = [100, 99, 98, 97];
    if (!in_array($_SESSION['role_id'], $allowedRoles)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Insufficient permissions for loan verification']);
        exit;
    }

    $csdl_user_id = $_SESSION['employee_id'];
    
    // Get PDO connection
    try {
        $pdo = getConnection();
    } catch (Exception $e) {
        error_log("Database connection error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed']);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        // Get pending loan applications for CSDL verification
        $stmt = $pdo->prepare("
            SELECT 
                l.*,
                s.student_school_id,
                s.student_first_name,
                s.student_last_name,
                s.student_contact_number,
                s.student_email,
                p.program_name,
                yl.year_level_name,
                cam.campus_name,
                sch.scholarship_name,
                g.guardian_name,
                g.guardian_contact,
                r.relationship_name,
                ap.app_period_name,
                ls.loan_status_name,
                ws.step_name as current_step_name
            FROM tbl_csdl_loans l
            JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
            LEFT JOIN tbl_csdl_programs p ON s.student_program_id = p.program_id
            LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
            LEFT JOIN tbl_csdl_campuses cam ON s.student_campus_id = cam.campus_id
            LEFT JOIN tbl_csdl_scholarships sch ON s.student_scholarship_id = sch.scholarship_id
            LEFT JOIN tbl_csdl_guardians g ON l.loan_guardian_id = g.guardian_id
            LEFT JOIN tbl_csdl_relationships r ON g.guardian_relationship_id = r.relationship_id
            LEFT JOIN tbl_csdl_application_periods ap ON l.loan_app_period_id = ap.app_period_id
            LEFT JOIN tbl_csdl_loan_statuses ls ON l.loan_status_id = ls.loan_status_id
            LEFT JOIN tbl_csdl_workflow_steps ws ON l.loan_current_step_id = ws.step_id
            WHERE l.loan_current_step_id = 1 
            AND l.loan_status_id IN (1, 2)
            ORDER BY l.loan_application_date DESC, l.loan_created_at DESC
        ");
        $stmt->execute();
        $loans = $stmt->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode(['success' => true, 'loans' => $loans]);

    } elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        if (!$input) {
            $input = $_POST;
        }

        // Validate required fields
        $required_fields = ['loan_id', 'action', 'remarks'];
        foreach ($required_fields as $field) {
            if (empty($input[$field])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => "Missing required field: $field"]);
                exit;
            }
        }

        $loan_id = (int)$input['loan_id'];
        $action = $input['action']; // 'approve' or 'decline'
        $remarks = $input['remarks'];

        // Get loan details
        $stmt = $pdo->prepare("
            SELECT l.*, s.student_first_name, s.student_last_name, s.student_school_id
            FROM tbl_csdl_loans l
            JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
            WHERE l.loan_id = ?
        ");
        $stmt->execute([$loan_id]);
        $loan = $stmt->fetch(PDO::FETCH_ASSOC);
        
        // Debug logging
        error_log("Loan verification request - Loan ID: $loan_id, Action: $action, Remarks: $remarks");
        error_log("Loan found: " . ($loan ? 'Yes' : 'No'));
        if ($loan) {
            error_log("Loan current step: " . $loan['loan_current_step_id']);
            error_log("Loan status: " . $loan['loan_status_id']);
        }

        if (!$loan) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Loan application not found']);
            exit;
        }
        
        // Check if loan is in the correct step for CSDL verification
        if ($loan['loan_current_step_id'] != 1) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Loan is not in CSDL verification step. Current step: ' . $loan['loan_current_step_id']]);
            exit;
        }
        
        // Check if approval record exists
        $approval_stmt = $pdo->prepare("
            SELECT * FROM tbl_csdl_loan_approvals 
            WHERE approval_loan_id = ? AND approval_step_id = 1
        ");
        $approval_stmt->execute([$loan_id]);
        $approval = $approval_stmt->fetch(PDO::FETCH_ASSOC);
        
        error_log("Approval record found: " . ($approval ? 'Yes' : 'No'));
        if ($approval) {
            error_log("Approval status: " . $approval['approval_status']);
        } else {
            // Check if any approval records exist for this loan
            $all_approvals_stmt = $pdo->prepare("
                SELECT * FROM tbl_csdl_loan_approvals 
                WHERE approval_loan_id = ?
            ");
            $all_approvals_stmt->execute([$loan_id]);
            $all_approvals = $all_approvals_stmt->fetchAll(PDO::FETCH_ASSOC);
            error_log("Total approval records for loan $loan_id: " . count($all_approvals));
            foreach ($all_approvals as $idx => $app) {
                error_log("Approval $idx: step_id=" . $app['approval_step_id'] . ", status=" . $app['approval_status']);
            }
            
            // Create approval record if it doesn't exist
            error_log("Creating missing approval record for loan $loan_id");
            $create_approval_stmt = $pdo->prepare("
                INSERT INTO tbl_csdl_loan_approvals (
                    approval_loan_id,
                    approval_step_id,
                    approval_role_id,
                    approval_status,
                    approval_created_at
                ) VALUES (?, ?, ?, 'pending', NOW())
            ");
            $create_approval_stmt->execute([$loan_id, 1, 1]);
            error_log("Approval record created successfully");
            
            // Refresh the approval record
            $approval_stmt->execute([$loan_id]);
            $approval = $approval_stmt->fetch(PDO::FETCH_ASSOC);
        }

        // Start transaction
        $pdo->beginTransaction();

        try {
            // Ensure we have a valid approval record to work with
            if (!$approval) {
                throw new Exception('No approval record found for this loan and step');
            }
            if ($action === 'approve') {
                error_log("Processing approval for loan $loan_id");
                
                // Update loan approval record
                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loan_approvals 
                    SET approval_status = 'approved',
                        approval_processed_by = ?,
                        approval_date_processed = NOW(),
                        approval_remarks = ?
                    WHERE approval_loan_id = ? AND approval_step_id = 1
                ");
                
                $update_result = $stmt->execute([$csdl_user_id, $remarks, $loan_id]);
                $rows_affected = $stmt->rowCount();
                error_log("Approval update result: " . ($update_result ? 'Success' : 'Failed') . ", Rows affected: $rows_affected");

                // Move to next step (Assessment Review)
                $next_step_id = 2;
                $new_status_id = 2; // Under Review

                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loans 
                    SET loan_current_step_id = ?, loan_status_id = ?, loan_updated_at = NOW()
                    WHERE loan_id = ?
                ");
                $stmt->execute([$next_step_id, $new_status_id, $loan_id]);

                // Create approval record for next step
                $stmt = $pdo->prepare("
                    INSERT INTO tbl_csdl_loan_approvals (
                        approval_loan_id,
                        approval_step_id,
                        approval_role_id,
                        approval_status,
                        approval_created_at
                    ) VALUES (?, ?, ?, 'pending', NOW())
                ");
                $stmt->execute([$loan_id, 2, 2]); // Assessment step, Assessment role

                // Add tracking record
                $stmt = $pdo->prepare("
                    INSERT INTO tbl_csdl_loan_tracking (
                        loan_tracking_loan_id,
                        loan_tracking_step_id,
                        loan_tracking_action,
                        loan_tracking_remarks,
                        loan_tracking_updated_by
                    ) VALUES (?, ?, ?, ?, ?)
                ");
                $stmt->execute([$loan_id, 1, 'CSDL Verification Approved', $remarks, $csdl_user_id]);

                // Send notification to Assessment staff
                $stmt = $pdo->prepare("
                    INSERT INTO tbl_csdl_notifications (
                        notification_student_id,
                        notification_loan_id,
                        notification_title,
                        notification_message,
                        notification_type,
                        notification_is_read,
                        notification_created_at
                    ) VALUES (?, ?, ?, ?, ?, 0, NOW())
                ");

                $title = 'Loan Application - Assessment Review Required';
                $message = "Loan application for {$loan['student_first_name']} {$loan['student_last_name']} ({$loan['student_school_id']}) has been verified by CSDL and is ready for Assessment review. Application No: {$loan['loan_application_no']}";
                
                // Get Assessment staff (role_id 2)
                $assessment_stmt = $pdo->prepare("SELECT employee_id FROM tbl_csdl_employees WHERE employee_role_id = 99");
                $assessment_stmt->execute();
                $assessment_staff = $assessment_stmt->fetchAll(PDO::FETCH_ASSOC);

                foreach ($assessment_staff as $staff) {
                    $stmt->execute([$loan['loan_student_id'], $loan_id, $title, $message, 'loan_application_assessment']);
                }

                // Send push notifications
                $notificationHelper = new NotificationHelper($pdo);
                $notificationHelper->sendRoleNotification(2, $title, $message, $loan_id, 2); // Role 2 = Assessment

                $response_message = 'Loan application verified and moved to Assessment review';

            } elseif ($action === 'decline') {
                error_log("Processing decline for loan $loan_id");
                
                // Update loan approval record
                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loan_approvals 
                    SET approval_status = 'declined',
                        approval_processed_by = ?,
                        approval_date_processed = NOW(),
                        approval_remarks = ?
                    WHERE approval_loan_id = ? AND approval_step_id = 1
                ");
                
                $update_result = $stmt->execute([$csdl_user_id, $remarks, $loan_id]);
                $rows_affected = $stmt->rowCount();
                error_log("Approval decline result: " . ($update_result ? 'Success' : 'Failed') . ", Rows affected: $rows_affected");

                // Update loan status to declined
                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loans 
                    SET loan_status_id = 4, loan_updated_at = NOW() -- 4 = Declined
                    WHERE loan_id = ?
                ");
                $stmt->execute([$loan_id]);

                // Add tracking record
                $stmt = $pdo->prepare("
                    INSERT INTO tbl_csdl_loan_tracking (
                        loan_tracking_loan_id,
                        loan_tracking_step_id,
                        loan_tracking_action,
                        loan_tracking_remarks,
                        loan_tracking_updated_by
                    ) VALUES (?, ?, ?, ?, ?)
                ");
                $stmt->execute([$loan_id, 1, 'CSDL Verification Declined', $remarks, $csdl_user_id]);

                // Send notification to student
                $stmt = $pdo->prepare("
                    INSERT INTO tbl_csdl_notifications (
                        notification_student_id,
                        notification_loan_id,
                        notification_title,
                        notification_message,
                        notification_type,
                        notification_is_read,
                        notification_created_at
                    ) VALUES (?, ?, ?, ?, ?, 0, NOW())
                ");

                $title = 'Loan Application Declined';
                $message = "Your loan application (Application No: {$loan['loan_application_no']}) has been declined during CSDL verification. Reason: {$remarks}";
                $stmt->execute([$loan['loan_student_id'], $loan_id, $title, $message, 'loan_declined']);

                // Send push notification to student
                $notificationHelper = new NotificationHelper($pdo);
                $notificationHelper->sendLoanStatusNotification($loan_id, 1, $title, $message, $loan['loan_student_id']);

                $response_message = 'Loan application declined';

            } else {
                throw new Exception('Invalid action. Must be "approve" or "decline"');
            }

            $pdo->commit();

            echo json_encode([
                'success' => true, 
                'message' => $response_message,
                'loan_id' => $loan_id
            ]);

        } catch (Exception $e) {
            error_log("Exception in loan verification transaction: " . $e->getMessage());
            error_log("Stack trace: " . $e->getTraceAsString());
            $pdo->rollBack();
            throw $e;
        }

    } else {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    }

} catch (PDOException $e) {
    error_log("Database error in loan verification: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error occurred: ' . $e->getMessage()]);
} catch (Exception $e) {
    error_log("Loan verification error: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred while processing the verification: ' . $e->getMessage()
    ]);
}
?>
