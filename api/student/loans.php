<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Start session
session_start();

// Include database connection
require_once '../config/connection-pdo.php';

try {
    // Check if user is logged in
    if (!isset($_SESSION['user_id']) || empty($_SESSION['user_id'])) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized access'
        ]);
        exit();
    }

    $pdo = getConnection();
    if (!$pdo) {
        throw new Exception('Database connection failed');
    }

    $studentId = $_SESSION['user_id'];
    
    // Get student loan applications
    try {
        $stmt = $pdo->prepare("
            SELECT 
                l.loan_id,
                l.loan_application_no,
                l.loan_student_id,
                l.loan_guardian_id,
                l.loan_balance_id,
                l.loan_amount_can_pay,
                l.loan_reason,
                l.loan_app_period_id,
                l.loan_status_id,
                l.loan_current_step_id,
                l.loan_application_date,
                l.loan_approval_date,
                l.loan_due_date,
                l.loan_promised_payment_date,
                l.loan_data_privacy_consent,
                l.loan_promissory_agreement,
                l.loan_sl_follow_up_guidance,
                l.loan_permit_remarks_ssg,
                l.loan_created_at,
                l.loan_updated_at,
                ls.loan_status_name as loan_status,
                ap.app_period_name as application_period,
                ws.step_name as current_step_name,
                ws.step_description as current_step_description
            FROM tbl_csdl_loans l
            LEFT JOIN tbl_csdl_loan_statuses ls ON l.loan_status_id = ls.loan_status_id
            LEFT JOIN tbl_csdl_application_periods ap ON l.loan_app_period_id = ap.app_period_id
            LEFT JOIN tbl_csdl_workflow_steps ws ON l.loan_current_step_id = ws.step_id
            WHERE l.loan_student_id = ?
            ORDER BY l.loan_created_at DESC
        ");
        
        $stmt->execute([$studentId]);
        $loans = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Log for debugging
        error_log("Loans API: Found " . count($loans) . " loans for student ID: " . $studentId);
    } catch (PDOException $e) {
        error_log("Loans API Query Error: " . $e->getMessage());
        throw new Exception("Database query failed: " . $e->getMessage());
    }
    
    // Process loan data and add calculated fields
    foreach ($loans as &$loan) {
        // Calculate progress based on status
        $progress = 0;
        $status = $loan['loan_status'] ?? 'Unknown';
        switch ($status) {
            case 'Pending':
                $progress = 20;
                break;
            case 'Under Review':
                $progress = 40;
                break;
            case 'Approved':
                $progress = 60;
                break;
            case 'Disbursed':
                $progress = 80;
                break;
            case 'Completed':
                $progress = 100;
                break;
            default:
                $progress = 10;
        }
        
        $loan['progress'] = $progress;
        $loan['status'] = strtolower(str_replace(' ', '_', $status));
        $loan['amount'] = floatval($loan['loan_amount_can_pay'] ?? 0);
        $loan['application_number'] = $loan['loan_application_no'] ?? '';
        $loan['application_date'] = $loan['loan_application_date'] ?? '';
        $loan['approval_date'] = $loan['loan_approval_date'] ?? '';
        $loan['due_date'] = $loan['loan_due_date'] ?? '';
        $loan['reason'] = $loan['loan_reason'] ?? '';
        $loan['application_period'] = $loan['application_period'] ?? 'Regular';
        
        // Get loan tracking history for this loan
        try {
            $trackingStmt = $pdo->prepare("
                SELECT 
                    lt.loan_tracking_action,
                    lt.loan_tracking_remarks,
                    lt.loan_tracking_created_at,
                    ws.step_name,
                    ws.step_description
                FROM tbl_csdl_loan_tracking lt
                LEFT JOIN tbl_csdl_workflow_steps ws ON lt.loan_tracking_step_id = ws.step_id
                WHERE lt.loan_tracking_loan_id = ?
                ORDER BY lt.loan_tracking_created_at ASC
            ");
            $trackingStmt->execute([$loan['loan_id']]);
            $loan['tracking_history'] = $trackingStmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error fetching tracking history for loan {$loan['loan_id']}: " . $e->getMessage());
            $loan['tracking_history'] = [];
        }
    }
    
    // Return loan data
    echo json_encode([
        'success' => true,
        'data' => [
            'loans' => $loans ?: []
        ],
        'message' => count($loans) > 0 ? 'Loan data retrieved successfully' : 'No loans found for this student'
    ]);
    
} catch (PDOException $e) {
    error_log("Database error in loans.php: " . $e->getMessage());
    echo json_encode([
        'success' => false,
        'message' => 'Database error occurred'
    ]);
} catch (Exception $e) {
    error_log("General error in loans.php: " . $e->getMessage());
    echo json_encode([
        'success' => false,
        'message' => 'An error occurred'
    ]);
}
?>
