<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';
require_once '../includes/audit-logger.php';

session_start();

try {
    // Check if user is logged in and is Finance staff (role_id 98) or Admin (100)
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id']) || !in_array((int)$_SESSION['role_id'], [98, 100])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }

    $finance_user_id = $_SESSION['user_id'];
    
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
        // Get pending loan applications for Finance review
        $stmt = $pdo->prepare("
            SELECT 
                l.*,
                s.student_school_id,
                s.student_first_name,
                s.student_last_name,
                s.student_contact_number,
                s.student_email,
                c.program_name,
                yl.year_level_name,
                cam.campus_name,
                sch.scholarship_name,
                g.guardian_name,
                g.guardian_contact,
                r.relationship_name,
                ap.app_period_name,
                ls.loan_status_name,
                ws.step_name as current_step_name,
                b.balance_remaining_balance,
                b.balance_total_balance,
                fas.status_name AS finance_approval_status,
                fa.approval_amount_approved AS finance_approved_amount,
                fa.approval_date_processed AS finance_approval_date,
                emp.employee_first_name AS finance_processed_by_first,
                emp.employee_last_name AS finance_processed_by_last
            FROM tbl_csdl_loans l
            JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
            LEFT JOIN tbl_csdl_programs c ON s.student_program_id = c.program_id
            LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
            LEFT JOIN tbl_csdl_campuses cam ON s.student_campus_id = cam.campus_id
            LEFT JOIN tbl_csdl_scholarships sch ON s.student_scholarship_id = sch.scholarship_id
            LEFT JOIN tbl_csdl_guardians g ON l.loan_guardian_id = g.guardian_id
            LEFT JOIN tbl_csdl_relationships r ON g.guardian_relationship_id = r.relationship_id
            LEFT JOIN tbl_csdl_application_periods ap ON l.loan_app_period_id = ap.app_period_id
            LEFT JOIN tbl_csdl_loan_statuses ls ON l.loan_status_id = ls.loan_status_id
            LEFT JOIN tbl_csdl_workflow_steps ws ON l.loan_current_step_id = ws.step_id
            LEFT JOIN tbl_csdl_balances b ON l.loan_balance_id = b.balance_id
            LEFT JOIN (
                SELECT approval_loan_id, approval_status_id, approval_amount_approved, approval_date_processed, approval_processed_by
                FROM tbl_csdl_loan_approvals
                WHERE approval_step_id = 3
            ) fa ON fa.approval_loan_id = l.loan_id
            LEFT JOIN tbl_csdl_approval_statuses fas ON fas.status_id = fa.approval_status_id
            LEFT JOIN tbl_csdl_employees emp ON emp.employee_id = fa.approval_processed_by
            WHERE l.loan_current_step_id = 3 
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
        $required_fields = ['loan_id', 'action', 'approved_amount', 'remarks'];
        foreach ($required_fields as $field) {
            if (empty($input[$field])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => "Missing required field: $field"]);
                exit;
            }
        }

        $loan_id = (int)$input['loan_id'];
        $action = $input['action']; // 'approve' or 'decline'
        $approved_amount = floatval($input['approved_amount']);
        $remarks = $input['remarks'];
        $follow_up_guidance = $input['follow_up_guidance'] ?? '';

        // Get loan details with balance information
        $stmt = $pdo->prepare("
            SELECT l.*, s.student_first_name, s.student_last_name, s.student_school_id,
                   b.balance_remaining_balance, b.balance_total_balance
            FROM tbl_csdl_loans l
            JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
            LEFT JOIN tbl_csdl_balances b ON l.loan_balance_id = b.balance_id
            WHERE l.loan_id = ? AND l.loan_current_step_id = 3
        ");
        $stmt->execute([$loan_id]);
        $loan = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$loan) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Loan application not found or not in Finance review step']);
            exit;
        }

        // Start transaction
        $pdo->beginTransaction();

        try {
            if ($action === 'approve') {
                // Update loan approval record
                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loan_approvals 
                    SET approval_status_id = 2,
                        approval_processed_by = ?,
                        approval_date_processed = NOW(),
                        approval_amount_approved = ?,
                        approval_remarks = ?
                    WHERE approval_loan_id = ? AND approval_step_id = 3
                ");
                $stmt->execute([$finance_user_id, $approved_amount, $remarks, $loan_id]);

                // Check if amount requires COO approval
                $max_amount = 3000.00; // From settings
                $remaining_balance = $loan['balance_remaining_balance'] ?? 0;

                if ($approved_amount > $max_amount || $remaining_balance >= 3000.00) {
                    // High amount or balance - requires COO approval
                    $next_step_id = 4; // COO/Controller Approval
                    $new_status_id = 2; // Under Review

                    $stmt = $pdo->prepare("
                        UPDATE tbl_csdl_loans 
                        SET loan_current_step_id = ?, loan_status_id = ?, loan_updated_at = NOW()
                        WHERE loan_id = ?
                    ");
                    $stmt->execute([$next_step_id, $new_status_id, $loan_id]);

                    // Create approval record for next step (COO)
                    $stmt = $pdo->prepare("
                        INSERT INTO tbl_csdl_loan_approvals (
                            approval_loan_id,
                            approval_step_id,
                            approval_role_id,
                            approval_status_id,
                            approval_created_at
                        ) VALUES (?, ?, ?, 1, NOW())
                    ");
                    $stmt->execute([$loan_id, 4, 4]); // COO step, COO role

                    // Send notification to COO staff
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

                    $title = 'Loan Application - COO Approval Required';
                    $message = "Loan application for {$loan['student_first_name']} {$loan['student_last_name']} ({$loan['student_school_id']}) has been approved by Finance for ₱" . number_format($approved_amount, 2) . " and requires COO approval. Application No: {$loan['loan_application_no']}";
                    
                    // Get COO staff (role_id 4)
                    $coo_stmt = $pdo->prepare("SELECT user_id FROM tbl_csdl_users WHERE role_id = 4");
                    $coo_stmt->execute();
                    $coo_staff = $coo_stmt->fetchAll(PDO::FETCH_ASSOC);

                    foreach ($coo_staff as $staff) {
                        $stmt->execute([$loan['loan_student_id'], $loan_id, $title, $message, 'loan_application_coo']);
                    }

                    $response_message = 'Loan application approved and moved to COO approval';

                } else {
                    // Low amount - can complete the process
                    $next_step_id = 5; // Completed
                    $new_status_id = 3; // Approved

                    // Calculate due date (30 days from approval date)
                    $approval_date = date('Y-m-d');
                    $due_date = date('Y-m-d', strtotime($approval_date . ' +30 days'));

                    $stmt = $pdo->prepare("
                        UPDATE tbl_csdl_loans 
                        SET loan_current_step_id = ?, 
                            loan_status_id = ?, 
                            loan_amount = ?,
                            loan_approval_date = ?,
                            loan_due_date = ?,
                            loan_sl_follow_up_guidance = ?,
                            loan_updated_at = NOW()
                        WHERE loan_id = ?
                    ");
                    $stmt->execute([$next_step_id, $new_status_id, $approved_amount, $approval_date, $due_date, $follow_up_guidance, $loan_id]);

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

                    $title = 'Loan Application Approved';
                    $message = "Congratulations! Your loan application (Application No: {$loan['loan_application_no']}) has been approved for ₱" . number_format($approved_amount, 2) . ". Due date: " . date('M d, Y', strtotime($due_date)) . ". Please check your PHINMAEd email for further instructions.";
                    $stmt->execute([$loan['loan_student_id'], $loan_id, $title, $message, 'loan_approved']);

                    $response_message = 'Loan application approved and completed';
                }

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
                $stmt->execute([$loan_id, 3, 'Finance Review Approved', $remarks, $finance_user_id]);

                // Log audit trail
                log_loan_approval($pdo, $finance_user_id, $loan_id, 'approved', $approved_amount, [
                    'student_name' => $loan['student_first_name'] . ' ' . $loan['student_last_name'],
                    'student_id' => $loan['student_school_id'],
                    'application_no' => $loan['loan_application_no'],
                    'remarks' => $remarks,
                    'follow_up_guidance' => $follow_up_guidance,
                    'requires_coo' => ($approved_amount > $max_amount || $remaining_balance >= 3000.00)
                ]);

            } elseif ($action === 'decline') {
                // Update loan approval record
                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loan_approvals 
                    SET approval_status_id = 3,
                        approval_processed_by = ?,
                        approval_date_processed = NOW(),
                        approval_remarks = ?
                    WHERE approval_loan_id = ? AND approval_step_id = 3
                ");
                $stmt->execute([$finance_user_id, $remarks, $loan_id]);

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
                $stmt->execute([$loan_id, 3, 'Finance Review Declined', $remarks, $finance_user_id]);

                // Log audit trail
                log_loan_approval($pdo, $finance_user_id, $loan_id, 'declined', null, [
                    'student_name' => $loan['student_first_name'] . ' ' . $loan['student_last_name'],
                    'student_id' => $loan['student_school_id'],
                    'application_no' => $loan['loan_application_no'],
                    'remarks' => $remarks
                ]);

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
                $message = "Your loan application (Application No: {$loan['loan_application_no']}) has been declined during Finance review. Reason: {$remarks}";
                $stmt->execute([$loan['loan_student_id'], $loan_id, $title, $message, 'loan_declined']);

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
            $pdo->rollBack();
            throw $e;
        }

    } else {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    }

} catch (PDOException $e) {
    error_log("Database error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error occurred']);
} catch (Exception $e) {
    error_log("Loan finance error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred while processing the finance review: ' . $e->getMessage()
    ]);
}
?>
