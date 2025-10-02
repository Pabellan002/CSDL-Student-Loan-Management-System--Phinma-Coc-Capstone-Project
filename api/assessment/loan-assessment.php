<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';

session_start();

try {
    // Check if user is logged in and is Assessment staff
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id']) || $_SESSION['role_id'] != 2) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }

    $assessment_user_id = $_SESSION['user_id'];
    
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
        // Get pending loan applications for Assessment review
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
                b.balance_total_balance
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
            WHERE l.loan_current_step_id = 2 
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

        // Get loan details with balance information
        $stmt = $pdo->prepare("
            SELECT l.*, s.student_first_name, s.student_last_name, s.student_school_id,
                   b.balance_remaining_balance, b.balance_total_balance
            FROM tbl_csdl_loans l
            JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
            LEFT JOIN tbl_csdl_balances b ON l.loan_balance_id = b.balance_id
            WHERE l.loan_id = ? AND l.loan_current_step_id = 2
        ");
        $stmt->execute([$loan_id]);
        $loan = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$loan) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Loan application not found or not in Assessment review step']);
            exit;
        }

        // Start transaction
        $pdo->beginTransaction();

        try {
            if ($action === 'approve') {
                // Update loan approval record
                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loan_approvals 
                    SET approval_status = 'approved',
                        approval_processed_by = ?,
                        approval_date_processed = NOW(),
                        approval_remarks = ?
                    WHERE approval_loan_id = ? AND approval_step_id = 2
                ");
                $stmt->execute([$assessment_user_id, $remarks, $loan_id]);

                // Check balance threshold to determine next step
                $balance_threshold = 3000.00; // From settings
                $remaining_balance = $loan['balance_remaining_balance'] ?? 0;

                if ($remaining_balance >= $balance_threshold) {
                    // High balance - requires COO approval, go to Finance first
                    $next_step_id = 3; // Finance Review
                    $new_status_id = 2; // Under Review
                } else {
                    // Low balance - can go directly to Finance
                    $next_step_id = 3; // Finance Review
                    $new_status_id = 2; // Under Review
                }

                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loans 
                    SET loan_current_step_id = ?, loan_status_id = ?, loan_updated_at = NOW()
                    WHERE loan_id = ?
                ");
                $stmt->execute([$next_step_id, $new_status_id, $loan_id]);

                // Create approval record for next step (Finance)
                $stmt = $pdo->prepare("
                    INSERT INTO tbl_csdl_loan_approvals (
                        approval_loan_id,
                        approval_step_id,
                        approval_role_id,
                        approval_status,
                        approval_created_at
                    ) VALUES (?, ?, ?, 'pending', NOW())
                ");
                $stmt->execute([$loan_id, 3, 3]); // Finance step, Finance role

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
                $stmt->execute([$loan_id, 2, 'Assessment Review Approved', $remarks, $assessment_user_id]);

                // Send notification to Finance staff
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

                $title = 'Loan Application - Finance Review Required';
                $message = "Loan application for {$loan['student_first_name']} {$loan['student_last_name']} ({$loan['student_school_id']}) has been approved by Assessment and is ready for Finance review. Current balance: ₱" . number_format($remaining_balance, 2) . ". Application No: {$loan['loan_application_no']}";
                
                // Get Finance staff (role_id 3)
                $finance_stmt = $pdo->prepare("SELECT user_id FROM tbl_csdl_users WHERE role_id = 3");
                $finance_stmt->execute();
                $finance_staff = $finance_stmt->fetchAll(PDO::FETCH_ASSOC);

                foreach ($finance_staff as $staff) {
                    $stmt->execute([$loan['loan_student_id'], $loan_id, $title, $message, 'loan_application_finance']);
                }

                $response_message = 'Loan application approved and moved to Finance review';

            } elseif ($action === 'decline') {
                // Update loan approval record
                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_loan_approvals 
                    SET approval_status = 'declined',
                        approval_processed_by = ?,
                        approval_date_processed = NOW(),
                        approval_remarks = ?
                    WHERE approval_loan_id = ? AND approval_step_id = 2
                ");
                $stmt->execute([$assessment_user_id, $remarks, $loan_id]);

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
                $stmt->execute([$loan_id, 2, 'Assessment Review Declined', $remarks, $assessment_user_id]);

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
                $message = "Your loan application (Application No: {$loan['loan_application_no']}) has been declined during Assessment review. Reason: {$remarks}";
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
    error_log("Loan assessment error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred while processing the assessment: ' . $e->getMessage()
    ]);
}
?>
