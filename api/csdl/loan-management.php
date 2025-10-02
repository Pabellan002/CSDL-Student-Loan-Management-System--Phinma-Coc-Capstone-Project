<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';

session_start();

try {
    // Check if user is logged in and has appropriate role for loan management
    if ((!isset($_SESSION['employee_id']) && !isset($_SESSION['user_id'])) || !isset($_SESSION['role_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }
    
    // Allow CSDL Admin (100), Assessment (99), Finance (98), COO (97) roles
    $allowedRoles = [100, 99, 98, 97];
    if (!in_array($_SESSION['role_id'], $allowedRoles)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Insufficient permissions for loan management']);
        exit;
    }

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
        // Get all loan applications for CSDL management with error handling
        try {
            // First check what tables exist
            $tables = [];
            try {
                $stmt = $pdo->query("SHOW TABLES LIKE 'tbl_csdl_%'");
                $tables = $stmt->fetchAll(PDO::FETCH_COLUMN);
            } catch (Exception $e) {
                error_log("Error checking tables: " . $e->getMessage());
            }
            
            error_log("Available tables for loan management: " . implode(', ', $tables));
            
            if (in_array('tbl_csdl_loans', $tables) && in_array('tbl_csdl_students', $tables)) {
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
                        b.balance_total_balance,
                        COUNT(ld.loan_document_id) as document_count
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
                    LEFT JOIN tbl_csdl_loan_documents ld ON l.loan_id = ld.loan_document_loan_id
                    GROUP BY l.loan_id
                    ORDER BY l.loan_application_date DESC, l.loan_created_at DESC
                ");
                $stmt->execute();
                $loans = $stmt->fetchAll(PDO::FETCH_ASSOC);
                
                error_log("Found " . count($loans) . " loans");
            } else {
                error_log("Required tables not found for loan management");
                $loans = [];
            }

            // Get statistics
            $stats = [];
            try {
                if (in_array('tbl_csdl_loans', $tables)) {
                    $stats_stmt = $pdo->prepare("
                        SELECT 
                            COUNT(*) as total_loans,
                            SUM(CASE WHEN loan_status_id = 1 THEN 1 ELSE 0 END) as pending_loans,
                            SUM(CASE WHEN loan_status_id = 3 THEN 1 ELSE 0 END) as approved_loans,
                            SUM(CASE WHEN loan_current_step_id = 5 THEN 1 ELSE 0 END) as completed_loans,
                            SUM(CASE WHEN loan_status_id = 4 THEN 1 ELSE 0 END) as declined_loans
                        FROM tbl_csdl_loans
                    ");
                    $stats_stmt->execute();
                    $stats = $stats_stmt->fetch(PDO::FETCH_ASSOC);
                }
            } catch (Exception $e) {
                error_log("Error getting loan statistics: " . $e->getMessage());
                $stats = [
                    'total_loans' => 0,
                    'pending_loans' => 0,
                    'approved_loans' => 0,
                    'completed_loans' => 0,
                    'declined_loans' => 0
                ];
            }

            echo json_encode([
                'success' => true, 
                'loans' => $loans,
                'statistics' => $stats
            ]);
        } catch (Exception $e) {
            error_log("Error in loan management query: " . $e->getMessage());
            http_response_code(500);
            echo json_encode([
                'success' => false, 
                'message' => 'Database query error: ' . $e->getMessage()
            ]);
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
    error_log("Loan management error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred while retrieving loan data: ' . $e->getMessage()
    ]);
}
?>
