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
    // Check if user is logged in and has appropriate role
    if ((!isset($_SESSION['employee_id']) && !isset($_SESSION['user_id'])) || !isset($_SESSION['role_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }
    
    // Allow CSDL (100), Assessment (99), Finance (98), COO (97) roles
    $allowedRoles = [100, 99, 98, 97];
    if (!in_array($_SESSION['role_id'], $allowedRoles)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Insufficient permissions']);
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
        $operation = $_GET['operation'] ?? '';
        
        // Debug logging
        error_log("Reports API - Operation: " . $operation);
        error_log("Reports API - GET params: " . print_r($_GET, true));
        
        switch ($operation) {
            case 'getLoanReports':
                // Get comprehensive loan reports with filters
                try {
                    $dateFrom = $_GET['dateFrom'] ?? '';
                    $dateTo = $_GET['dateTo'] ?? '';
                    $statusId = $_GET['statusId'] ?? '';
                    $campusId = $_GET['campusId'] ?? '';
                    $courseId = $_GET['courseId'] ?? '';
                    
                    $whereConditions = [];
                    $params = [];
                    
                    if (!empty($dateFrom)) {
                        $whereConditions[] = "l.loan_application_date >= ?";
                        $params[] = $dateFrom;
                    }
                    
                    if (!empty($dateTo)) {
                        $whereConditions[] = "l.loan_application_date <= ?";
                        $params[] = $dateTo;
                    }
                    
                    if (!empty($statusId)) {
                        $whereConditions[] = "l.loan_status_id = ?";
                        $params[] = $statusId;
                    }
                    
                    if (!empty($campusId)) {
                        $whereConditions[] = "s.student_campus_id = ?";
                        $params[] = $campusId;
                    }
                    
                    if (!empty($courseId)) {
                        $whereConditions[] = "s.student_program_id = ?";
                        $params[] = $courseId;
                    }
                    
                    $whereClause = !empty($whereConditions) ? "WHERE " . implode(" AND ", $whereConditions) : "";
                    
                    $stmt = $pdo->prepare("
                        SELECT 
                            l.loan_id,
                            l.loan_application_no,
                            l.loan_amount_can_pay,
                            l.loan_application_date,
                            l.loan_created_at,
                            s.student_school_id,
                            CONCAT(s.student_first_name, ' ', s.student_last_name) as student_name,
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
                        $whereClause
                        GROUP BY l.loan_id
                        ORDER BY l.loan_application_date DESC, l.loan_created_at DESC
                    ");
                    
                    $stmt->execute($params);
                    $loans = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    // Get summary statistics
                    $summaryStmt = $pdo->prepare("
                        SELECT 
                            COUNT(*) as total_loans,
                            SUM(CASE WHEN l.loan_status_id = 1 THEN 1 ELSE 0 END) as pending_loans,
                            SUM(CASE WHEN l.loan_status_id = 3 THEN 1 ELSE 0 END) as approved_loans,
                            SUM(CASE WHEN l.loan_status_id = 4 THEN 1 ELSE 0 END) as declined_loans,
                            SUM(CASE WHEN l.loan_status_id = 3 THEN l.loan_amount_can_pay ELSE 0 END) as total_approved_amount,
                            AVG(CASE WHEN l.loan_status_id = 3 THEN l.loan_amount_can_pay ELSE NULL END) as avg_approved_amount
                        FROM tbl_csdl_loans l
                        JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
                        $whereClause
                    ");
                    
                    $summaryStmt->execute($params);
                    $summary = $summaryStmt->fetch(PDO::FETCH_ASSOC);
                    
                    echo json_encode([
                        'success' => true,
                        'data' => $loans,
                        'summary' => $summary
                    ]);
                } catch (Exception $e) {
                    error_log("Error in loan reports: " . $e->getMessage());
                    error_log("Error trace: " . $e->getTraceAsString());
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to generate loan reports: ' . $e->getMessage()]);
                }
                break;

            case 'getStudentReports':
                // Get comprehensive student reports
                try {
                    $campusId = $_GET['campusId'] ?? '';
                    $courseId = $_GET['courseId'] ?? '';
                    $yearLevelId = $_GET['yearLevelId'] ?? '';
                    $scholarshipId = $_GET['scholarshipId'] ?? '';
                    
                    $whereConditions = [];
                    $params = [];
                    
                    if (!empty($campusId)) {
                        $whereConditions[] = "s.student_campus_id = ?";
                        $params[] = $campusId;
                    }
                    
                    if (!empty($courseId)) {
                        $whereConditions[] = "s.student_program_id = ?";
                        $params[] = $courseId;
                    }
                    
                    if (!empty($yearLevelId)) {
                        $whereConditions[] = "s.student_year_level_id = ?";
                        $params[] = $yearLevelId;
                    }
                    
                    if (!empty($scholarshipId)) {
                        $whereConditions[] = "s.student_scholarship_id = ?";
                        $params[] = $scholarshipId;
                    }
                    
                    $whereClause = !empty($whereConditions) ? "WHERE " . implode(" AND ", $whereConditions) : "";
                    
                    $stmt = $pdo->prepare("
                        SELECT 
                            s.student_id,
                            s.student_school_id,
                            CONCAT(s.student_first_name, ' ', s.student_last_name) as student_name,
                            s.student_contact_number,
                            s.student_email,
                            s.student_date_of_birth,
                            s.student_gender,
                            p.program_name,
                            yl.year_level_name,
                            cam.campus_name,
                            sch.scholarship_name,
                            COUNT(l.loan_id) as total_loans,
                            SUM(CASE WHEN l.loan_status_id = 3 THEN 1 ELSE 0 END) as approved_loans,
                            SUM(CASE WHEN l.loan_status_id = 3 THEN l.loan_amount_can_pay ELSE 0 END) as total_loan_amount
                        FROM tbl_csdl_students s
                        LEFT JOIN tbl_csdl_programs p ON s.student_program_id = p.program_id
                        LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
                        LEFT JOIN tbl_csdl_campuses cam ON s.student_campus_id = cam.campus_id
                        LEFT JOIN tbl_csdl_scholarships sch ON s.student_scholarship_id = sch.scholarship_id
                        LEFT JOIN tbl_csdl_loans l ON s.student_id = l.loan_student_id
                        $whereClause
                        GROUP BY s.student_id
                        ORDER BY s.student_last_name, s.student_first_name
                    ");
                    
                    $stmt->execute($params);
                    $students = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    echo json_encode([
                        'success' => true,
                        'data' => $students
                    ]);
                } catch (Exception $e) {
                    error_log("Error in student reports: " . $e->getMessage());
                    error_log("Error trace: " . $e->getTraceAsString());
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to generate student reports: ' . $e->getMessage()]);
                }
                break;

            case 'getEmployeeReports':
                // Get comprehensive employee reports
                try {
                    $roleId = $_GET['roleId'] ?? '';
                    $isActive = $_GET['isActive'] ?? '';
                    
                    $whereConditions = [];
                    $params = [];
                    
                        if (!empty($roleId)) {
                            $whereConditions[] = "u.employee_role_id = ?";
                            $params[] = $roleId;
                        }
                        
                        if ($isActive !== '') {
                            $whereConditions[] = "u.employee_status = ?";
                            $params[] = $isActive;
                        }
                    
                    $whereClause = !empty($whereConditions) ? "WHERE " . implode(" AND ", $whereConditions) : "";
                    
                    $stmt = $pdo->prepare("
                        SELECT 
                            u.employee_id,
                            u.employee_school_id,
                            u.employee_first_name,
                            u.employee_last_name,
                            u.employee_email,
                            u.employee_contact_number,
                            u.employee_status,
                            u.employee_created_at,
                            r.role_name,
                            r.role_description
                        FROM tbl_csdl_employees u
                        LEFT JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id
                        $whereClause
                        ORDER BY u.employee_first_name, u.employee_last_name
                    ");
                    
                    $stmt->execute($params);
                    $employees = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    echo json_encode([
                        'success' => true,
                        'data' => $employees
                    ]);
                } catch (Exception $e) {
                    error_log("Error in employee reports: " . $e->getMessage());
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to generate employee reports']);
                }
                break;

            case 'getFinancialReports':
                // Get comprehensive financial reports
                try {
                    $dateFrom = $_GET['dateFrom'] ?? '';
                    $dateTo = $_GET['dateTo'] ?? '';
                    $campusId = $_GET['campusId'] ?? '';
                    
                    $whereConditions = [];
                    $params = [];
                    
                    if (!empty($dateFrom)) {
                        $whereConditions[] = "l.loan_application_date >= ?";
                        $params[] = $dateFrom;
                    }
                    
                    if (!empty($dateTo)) {
                        $whereConditions[] = "l.loan_application_date <= ?";
                        $params[] = $dateTo;
                    }
                    
                    if (!empty($campusId)) {
                        $whereConditions[] = "s.student_campus_id = ?";
                        $params[] = $campusId;
                    }
                    
                    $whereClause = !empty($whereConditions) ? "WHERE " . implode(" AND ", $whereConditions) : "";
                    
                    // Get loan amounts by status
                    $stmt = $pdo->prepare("
                        SELECT 
                            ls.loan_status_name,
                            COUNT(*) as loan_count,
                            SUM(l.loan_amount_can_pay) as total_amount,
                            AVG(l.loan_amount_can_pay) as avg_amount,
                            MIN(l.loan_amount_can_pay) as min_amount,
                            MAX(l.loan_amount_can_pay) as max_amount
                        FROM tbl_csdl_loans l
                        JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
                        LEFT JOIN tbl_csdl_loan_statuses ls ON l.loan_status_id = ls.loan_status_id
                        $whereClause
                        GROUP BY l.loan_status_id, ls.loan_status_name
                        ORDER BY total_amount DESC
                    ");
                    
                    $stmt->execute($params);
                    $financialData = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    // Get monthly loan amounts
                    $monthlyStmt = $pdo->prepare("
                        SELECT 
                            DATE_FORMAT(l.loan_application_date, '%Y-%m') as month,
                            COUNT(*) as loan_count,
                            SUM(l.loan_amount_can_pay) as total_amount
                        FROM tbl_csdl_loans l
                        JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
                        $whereClause
                        GROUP BY DATE_FORMAT(l.loan_application_date, '%Y-%m')
                        ORDER BY month DESC
                        LIMIT 12
                    ");
                    
                    $monthlyStmt->execute($params);
                    $monthlyData = $monthlyStmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    echo json_encode([
                        'success' => true,
                        'data' => $financialData,
                        'monthly' => $monthlyData
                    ]);
                } catch (Exception $e) {
                    error_log("Error in financial reports: " . $e->getMessage());
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to generate financial reports']);
                }
                break;

            case 'getCampusReports':
                // Get reports by campus
                try {
                    $stmt = $pdo->prepare("
                        SELECT 
                            cam.campus_id,
                            cam.campus_name,
                            cam.campus_address,
                            COUNT(DISTINCT s.student_id) as total_students,
                            COUNT(l.loan_id) as total_loans,
                            SUM(CASE WHEN l.loan_status_id = 3 THEN 1 ELSE 0 END) as approved_loans,
                            SUM(CASE WHEN l.loan_status_id = 3 THEN l.loan_amount_can_pay ELSE 0 END) as total_approved_amount
                        FROM tbl_csdl_campuses cam
                        LEFT JOIN tbl_csdl_students s ON cam.campus_id = s.student_campus_id
                        LEFT JOIN tbl_csdl_loans l ON s.student_id = l.loan_student_id
                        GROUP BY cam.campus_id, cam.campus_name, cam.campus_address
                        ORDER BY total_loans DESC
                    ");
                    
                    $stmt->execute();
                    $campusData = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    echo json_encode([
                        'success' => true,
                        'data' => $campusData
                    ]);
                } catch (Exception $e) {
                    error_log("Error in campus reports: " . $e->getMessage());
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to generate campus reports']);
                }
                break;

            case 'getCourseReports':
                // Get reports by course/program
                try {
                    $stmt = $pdo->prepare("
                        SELECT 
                            p.program_id,
                            p.program_name,
                            p.program_code,
                            COUNT(DISTINCT s.student_id) as total_students,
                            COUNT(l.loan_id) as total_loans,
                            SUM(CASE WHEN l.loan_status_id = 3 THEN 1 ELSE 0 END) as approved_loans,
                            SUM(CASE WHEN l.loan_status_id = 3 THEN l.loan_amount_can_pay ELSE 0 END) as total_approved_amount
                        FROM tbl_csdl_programs p
                        LEFT JOIN tbl_csdl_students s ON p.program_id = s.student_program_id
                        LEFT JOIN tbl_csdl_loans l ON s.student_id = l.loan_student_id
                        GROUP BY p.program_id, p.program_name, p.program_code
                        ORDER BY total_loans DESC
                    ");
                    
                    $stmt->execute();
                    $courseData = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    echo json_encode([
                        'success' => true,
                        'data' => $courseData
                    ]);
                } catch (Exception $e) {
                    error_log("Error in course reports: " . $e->getMessage());
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to generate course reports']);
                }
                break;

            case 'exportData':
                // Export data in CSV format
                try {
                    $reportType = $_GET['reportType'] ?? 'loans';
                    $format = $_GET['format'] ?? 'csv';
                    $dateFrom = $_GET['dateFrom'] ?? '';
                    $dateTo = $_GET['dateTo'] ?? '';
                    
                    $data = [];
                    $filename = '';
                    
                    switch ($reportType) {
                        case 'loans':
                            $data = getLoanExportData($pdo, $dateFrom, $dateTo);
                            $filename = 'loans_export_' . date('Y-m-d_H-i-s') . '.csv';
                            break;
                        case 'students':
                            $data = getStudentExportData($pdo);
                            $filename = 'students_export_' . date('Y-m-d_H-i-s') . '.csv';
                            break;
                        case 'employees':
                            $data = getEmployeeExportData($pdo);
                            $filename = 'employees_export_' . date('Y-m-d_H-i-s') . '.csv';
                            break;
                        case 'financial':
                            $data = getFinancialExportData($pdo, $dateFrom, $dateTo);
                            $filename = 'financial_export_' . date('Y-m-d_H-i-s') . '.csv';
                            break;
                        default:
                            throw new Exception('Invalid report type');
                    }
                    
                    if ($format === 'csv') {
                        $csv = arrayToCsv($data);
                        header('Content-Type: text/csv');
                        header('Content-Disposition: attachment; filename="' . $filename . '"');
                        echo $csv;
                        exit;
                    }
                    
                } catch (Exception $e) {
                    error_log("Error in export: " . $e->getMessage());
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to export data']);
                }
                break;

            case 'getDashboardCharts':
                // Get data for dashboard charts
                try {
                    // Status breakdown
                    $statusStmt = $pdo->prepare("
                        SELECT 
                            ls.loan_status_name,
                            COUNT(*) as count
                        FROM tbl_csdl_loans l
                        LEFT JOIN tbl_csdl_loan_statuses ls ON l.loan_status_id = ls.loan_status_id
                        GROUP BY l.loan_status_id, ls.loan_status_name
                        ORDER BY count DESC
                    ");
                    $statusStmt->execute();
                    $statusData = $statusStmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    // Monthly applications
                    $monthlyStmt = $pdo->prepare("
                        SELECT 
                            DATE_FORMAT(loan_application_date, '%Y-%m') as month,
                            COUNT(*) as count
                        FROM tbl_csdl_loans
                        WHERE loan_application_date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
                        GROUP BY DATE_FORMAT(loan_application_date, '%Y-%m')
                        ORDER BY month ASC
                    ");
                    $monthlyStmt->execute();
                    $monthlyData = $monthlyStmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    // Campus distribution
                    $campusStmt = $pdo->prepare("
                        SELECT 
                            cam.campus_name,
                            COUNT(l.loan_id) as count
                        FROM tbl_csdl_campuses cam
                        LEFT JOIN tbl_csdl_students s ON cam.campus_id = s.student_campus_id
                        LEFT JOIN tbl_csdl_loans l ON s.student_id = l.loan_student_id
                        GROUP BY cam.campus_id, cam.campus_name
                        ORDER BY count DESC
                    ");
                    $campusStmt->execute();
                    $campusData = $campusStmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    echo json_encode([
                        'success' => true,
                        'statusBreakdown' => $statusData,
                        'monthlyApplications' => $monthlyData,
                        'campusDistribution' => $campusData
                    ]);
                } catch (Exception $e) {
                    error_log("Error in dashboard charts: " . $e->getMessage());
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to load dashboard charts']);
                }
                break;

            default:
                error_log("Reports API - Unknown operation: " . $operation);
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid operation: ' . $operation]);
                break;
        }
    } else {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    }

} catch (PDOException $e) {
    error_log("Database error in reports.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error occurred']);
} catch (Exception $e) {
    error_log("Reports error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred: ' . $e->getMessage()
    ]);
}

// Helper functions for data export
function getLoanExportData($pdo, $dateFrom = '', $dateTo = '') {
    $whereConditions = [];
    $params = [];
    
    if (!empty($dateFrom)) {
        $whereConditions[] = "l.loan_application_date >= ?";
        $params[] = $dateFrom;
    }
    
    if (!empty($dateTo)) {
        $whereConditions[] = "l.loan_application_date <= ?";
        $params[] = $dateTo;
    }
    
    $whereClause = !empty($whereConditions) ? "WHERE " . implode(" AND ", $whereConditions) : "";
    
    $stmt = $pdo->prepare("
        SELECT 
            l.loan_application_no as 'Application Number',
            CONCAT(s.student_first_name, ' ', s.student_last_name) as 'Student Name',
            s.student_school_id as 'School ID',
            s.student_email as 'Email',
            s.student_contact_number as 'Contact Number',
            p.program_name as 'Program',
            yl.year_level_name as 'Year Level',
            cam.campus_name as 'Campus',
            l.loan_amount_can_pay as 'Loan Amount',
            ls.loan_status_name as 'Status',
            l.loan_application_date as 'Application Date',
            ap.app_period_name as 'Application Period'
        FROM tbl_csdl_loans l
        JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
        LEFT JOIN tbl_csdl_programs p ON s.student_program_id = p.program_id
        LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
        LEFT JOIN tbl_csdl_campuses cam ON s.student_campus_id = cam.campus_id
        LEFT JOIN tbl_csdl_loan_statuses ls ON l.loan_status_id = ls.loan_status_id
        LEFT JOIN tbl_csdl_application_periods ap ON l.loan_app_period_id = ap.app_period_id
        $whereClause
        ORDER BY l.loan_application_date DESC
    ");
    
    $stmt->execute($params);
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

function getStudentExportData($pdo) {
    $stmt = $pdo->prepare("
        SELECT 
            s.student_school_id as 'School ID',
            CONCAT(s.student_first_name, ' ', s.student_last_name) as 'Student Name',
            s.student_email as 'Email',
            s.student_contact_number as 'Contact Number',
            s.student_date_of_birth as 'Birth Date',
            s.student_gender as 'Gender',
            p.program_name as 'Program',
            yl.year_level_name as 'Year Level',
            cam.campus_name as 'Campus',
            sch.scholarship_name as 'Scholarship'
        FROM tbl_csdl_students s
        LEFT JOIN tbl_csdl_programs p ON s.student_program_id = p.program_id
        LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
        LEFT JOIN tbl_csdl_campuses cam ON s.student_campus_id = cam.campus_id
        LEFT JOIN tbl_csdl_scholarships sch ON s.student_scholarship_id = sch.scholarship_id
        ORDER BY s.student_last_name, s.student_first_name
    ");
    
    $stmt->execute();
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

function getEmployeeExportData($pdo) {
    $stmt = $pdo->prepare("
        SELECT 
            u.employee_school_id as 'Employee ID',
            CONCAT(u.employee_first_name, ' ', u.employee_last_name) as 'Full Name',
            u.employee_email as 'Email',
            u.employee_contact_number as 'Contact Number',
            r.role_name as 'Role',
            CASE WHEN u.employee_status = 1 THEN 'Active' ELSE 'Inactive' END as 'Status',
            u.employee_created_at as 'Date Created'
        FROM tbl_csdl_employees u
        LEFT JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id
        ORDER BY u.employee_first_name, u.employee_last_name
    ");
    
    $stmt->execute();
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

function getFinancialExportData($pdo, $dateFrom = '', $dateTo = '') {
    $whereConditions = [];
    $params = [];
    
    if (!empty($dateFrom)) {
        $whereConditions[] = "l.loan_application_date >= ?";
        $params[] = $dateFrom;
    }
    
    if (!empty($dateTo)) {
        $whereConditions[] = "l.loan_application_date <= ?";
        $params[] = $dateTo;
    }
    
    $whereClause = !empty($whereConditions) ? "WHERE " . implode(" AND ", $whereConditions) : "";
    
    $stmt = $pdo->prepare("
        SELECT 
            ls.loan_status_name as 'Status',
            COUNT(*) as 'Loan Count',
            SUM(l.loan_amount_can_pay) as 'Total Amount',
            AVG(l.loan_amount_can_pay) as 'Average Amount',
            MIN(l.loan_amount_can_pay) as 'Minimum Amount',
            MAX(l.loan_amount_can_pay) as 'Maximum Amount'
        FROM tbl_csdl_loans l
        LEFT JOIN tbl_csdl_loan_statuses ls ON l.loan_status_id = ls.loan_status_id
        $whereClause
        GROUP BY l.loan_status_id, ls.loan_status_name
        ORDER BY SUM(l.loan_amount_can_pay) DESC
    ");
    
    $stmt->execute($params);
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

function arrayToCsv($data) {
    if (empty($data)) {
        return '';
    }
    
    $output = fopen('php://temp', 'r+');
    
    // Write headers
    fputcsv($output, array_keys($data[0]));
    
    // Write data rows
    foreach ($data as $row) {
        fputcsv($output, $row);
    }
    
    rewind($output);
    $csv = stream_get_contents($output);
    fclose($output);
    
    return $csv;
}
?>
