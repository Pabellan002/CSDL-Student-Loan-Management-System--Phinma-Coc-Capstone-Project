<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

require_once '../config/connection-pdo.php';

$raw_input = file_get_contents('php://input');
$input = json_decode($raw_input, true);
$school_id = trim($input['school_id'] ?? '');

if (empty($school_id)) {
    http_response_code(400);
    echo json_encode(['error' => 'School ID is required']);
    exit;
}

try {
    $pdo = getConnection();
    
    // Check if it's a student
    $stmt = $pdo->prepare("
        SELECT 
            s.student_id,
            s.student_school_id,
            s.student_first_name,
            s.student_middle_name,
            s.student_last_name,
            s.student_is_active,
            c.campus_name,
            co.program_name,
            yl.year_level_name,
            sch.scholarship_name
        FROM tbl_csdl_students s
        LEFT JOIN tbl_csdl_campuses c ON s.student_campus_id = c.campus_id
        LEFT JOIN tbl_csdl_programs co ON s.student_program_id = co.program_id
        LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
        LEFT JOIN tbl_csdl_scholarships sch ON s.student_scholarship_id = sch.scholarship_id
        WHERE s.student_school_id = ?
    ");
    
    $stmt->execute([$school_id]);
    $student = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($student) {
        // Format student response
        $response = [
            'found' => true,
            'account_type' => 'student',
            'student' => [
                'name' => trim($student['student_first_name'] . ' ' . $student['student_middle_name'] . ' ' . $student['student_last_name']),
                'school_id' => $student['student_school_id'],
                'campus' => $student['campus_name'] ?? 'Not assigned',
                'course' => $student['program_name'] ?? 'Not assigned',
                'year_level' => $student['year_level_name'] ?? 'Not assigned',
                'scholarship' => $student['scholarship_name'] ?? 'None',
                'is_active' => $student['student_is_active'] ? 'Active' : 'Inactive'
            ]
        ];

        // Include loan summary for this student
        try {
            $loanCountStmt = $pdo->prepare("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_student_id = ?");
            $loanCountStmt->execute([$student['student_id']]);
            $loanCount = (int)$loanCountStmt->fetchColumn();

            $recentLoansStmt = $pdo->prepare("SELECT l.loan_amount_can_pay AS amount, COALESCE(ls.loan_status_name, '') AS status, l.loan_application_date AS date
                FROM tbl_csdl_loans l
                LEFT JOIN tbl_csdl_loan_statuses ls ON ls.loan_status_id = l.loan_status_id
                WHERE l.loan_student_id = ?
                ORDER BY l.loan_application_date DESC
                LIMIT 3");
            $recentLoansStmt->execute([$student['student_id']]);
            $recentLoans = $recentLoansStmt->fetchAll(PDO::FETCH_ASSOC);

            $response['loans'] = [
                'count' => $loanCount,
                'recent' => $recentLoans
            ];
        } catch (Exception $e) {
            // If loans query fails, still return base data
            $response['loans'] = [ 'count' => 0, 'recent' => [] ];
            error_log('check-account-status loans fetch error: ' . $e->getMessage());
        }

        echo json_encode($response);
        exit;
    }
    
    // If not found as student, check if it's a staff/admin user
    $stmt = $pdo->prepare("
        SELECT 
            u.user_id,
            u.user_school_id,
            u.user_first_name,
            u.user_middle_name,
            u.user_last_name,
            u.user_status,
            r.role_name
        FROM tbl_csdl_users u
        LEFT JOIN tbl_csdl_roles r ON u.user_role_id = r.role_id
        WHERE u.user_school_id = ?
    ");
    
    $stmt->execute([$school_id]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($user) {
        // Format staff response
        $response = [
            'found' => true,
            'account_type' => 'staff',
            'user' => [
                'name' => trim($user['user_first_name'] . ' ' . $user['user_middle_name'] . ' ' . $user['user_last_name']),
                'school_id' => $user['user_school_id'],
                'role' => $user['role_name'] ?? 'Unknown Role'
            ]
        ];
        
        echo json_encode($response);
        exit;
    }
    
    // Not found in either students or users
    echo json_encode([
        'found' => false,
        'message' => 'No account found with this School ID'
    ]);
    
} catch (Exception $e) {
    error_log("Account status check error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Internal server error: ' . $e->getMessage()]);
}
?>