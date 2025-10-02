<?php
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';

session_start();

try {
    // Check if user is logged in
    if (!isset($_SESSION['employee_id']) && !isset($_SESSION['user_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }

    $user_id = $_SESSION['employee_id'] ?? $_SESSION['user_id'] ?? null;
    $role_id = $_SESSION['role_id'] ?? 96; // Default to student if not set
    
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
        $loan_id = isset($_GET['loan_id']) ? (int)$_GET['loan_id'] : null;
        
        if (!$loan_id) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Loan ID is required']);
            exit;
        }

        // Get loan details with workflow information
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
                ws.step_name as current_step_name,
                b.balance_remaining_balance,
                b.balance_total_balance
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
            LEFT JOIN tbl_csdl_balances b ON l.loan_balance_id = b.balance_id
            WHERE l.loan_id = ?
        ");
        $stmt->execute([$loan_id]);
        $loan = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$loan) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Loan application not found']);
            exit;
        }

        // Check if user has permission to view this loan
        if ($role_id == 96) { // Student
            if ($loan['loan_student_id'] != $user_id) {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Access denied']);
                exit;
            }
        }

        // Get workflow tracking history
        $stmt = $pdo->prepare("
            SELECT 
                lt.*,
                ws.step_name,
                s.student_first_name as first_name,
                s.student_last_name as last_name,
                s.student_school_id as school_id
            FROM tbl_csdl_loan_tracking lt
            LEFT JOIN tbl_csdl_workflow_steps ws ON lt.loan_tracking_step_id = ws.step_id
            LEFT JOIN tbl_csdl_students s ON lt.loan_tracking_updated_by = s.student_id
            WHERE lt.loan_tracking_loan_id = ?
            ORDER BY lt.loan_tracking_created_at ASC
        ");
        $stmt->execute([$loan_id]);
        $tracking = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Get approval history
        $stmt = $pdo->prepare("
            SELECT 
                la.*,
                ws.step_name,
                r.role_name,
                u.employee_first_name as first_name,
                u.employee_last_name as last_name,
                u.employee_school_id as school_id
            FROM tbl_csdl_loan_approvals la
            LEFT JOIN tbl_csdl_workflow_steps ws ON la.approval_step_id = ws.step_id
            LEFT JOIN tbl_csdl_roles r ON la.approval_role_id = r.role_id
            LEFT JOIN tbl_csdl_employees u ON la.approval_processed_by = u.employee_id
            WHERE la.approval_loan_id = ?
            ORDER BY la.approval_created_at ASC
        ");
        $stmt->execute([$loan_id]);
        $approvals = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Get document history
        $stmt = $pdo->prepare("
            SELECT 
                ld.*,
                dt.doc_type_name,
                s.student_first_name as first_name,
                s.student_last_name as last_name
            FROM tbl_csdl_loan_documents ld
            LEFT JOIN tbl_csdl_document_types dt ON ld.loan_document_doc_type_id = dt.doc_type_id
            LEFT JOIN tbl_csdl_students s ON ld.loan_document_uploaded_by = s.student_id
            WHERE ld.loan_document_loan_id = ?
            ORDER BY ld.loan_document_created_at ASC
        ");
        $stmt->execute([$loan_id]);
        $documents = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Get workflow steps for progress visualization
        $stmt = $pdo->prepare("
            SELECT 
                ws.step_id,
                ws.step_name,
                ws.step_id AS step_order,
                ws.step_description,
                r.role_name as responsible_role,
                CASE 
                    WHEN la.approval_status_id IS NOT NULL THEN ast.status_name
                    WHEN ws.step_id < (SELECT step_id FROM tbl_csdl_workflow_steps WHERE step_id = ?) THEN 'completed'
                    WHEN ws.step_id = (SELECT step_id FROM tbl_csdl_workflow_steps WHERE step_id = ?) THEN 'current'
                    ELSE 'pending'
                END as step_status,
                la.approval_remarks,
                la.approval_date_processed,
                u.employee_first_name as first_name,
                u.employee_last_name as last_name
            FROM tbl_csdl_workflow_steps ws
            LEFT JOIN tbl_csdl_roles r ON ws.step_role_id = r.role_id
            LEFT JOIN tbl_csdl_loan_approvals la ON la.approval_loan_id = ? AND la.approval_step_id = ws.step_id
            LEFT JOIN tbl_csdl_approval_statuses ast ON la.approval_status_id = ast.status_id
            LEFT JOIN tbl_csdl_employees u ON la.approval_processed_by = u.employee_id
            ORDER BY ws.step_id ASC
        ");
        $stmt->execute([$loan['loan_current_step_id'], $loan['loan_current_step_id'], $loan_id]);
        $workflow_steps = $stmt->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode([
            'success' => true,
            'loan' => $loan,
            'tracking' => $tracking,
            'approvals' => $approvals,
            'documents' => $documents,
            'workflow_steps' => $workflow_steps
        ]);

    } else {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    }

} catch (PDOException $e) {
    error_log("Database error in loan-tracking.php: " . $e->getMessage());
    error_log("SQL State: " . $e->getCode());
    error_log("Error Info: " . print_r($e->errorInfo, true));
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'Database error occurred: ' . $e->getMessage()
    ]);
} catch (Exception $e) {
    error_log("General error in loan-tracking.php: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred while retrieving loan tracking: ' . $e->getMessage()
    ]);
}
?>
