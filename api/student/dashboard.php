<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once '../config/connection-pdo.php';

session_start();

try {
    // Check if user is logged in and is a student
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id']) || $_SESSION['role_id'] != 96) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }

    $studentId = (int)$_SESSION['user_id'];
    
    if (!$studentId) {
        http_response_code(400);
        echo json_encode([
            'success' => false, 
            'message' => 'Student context not found'
        ]);
        exit;
    }

    // Get PDO connection using the function from connection-pdo.php
    $pdo = getConnection();

    // Get student information first
    $stmt = $pdo->prepare(
        "SELECT s.student_id, s.student_school_id, s.student_first_name, s.student_middle_name, s.student_last_name,
                s.student_email, s.student_contact_number, s.student_date_of_birth, s.student_gender,
                s.student_fb_account, s.student_program_id, s.student_year_level_id, s.student_campus_id, s.student_scholarship_id,
                CONCAT(s.student_first_name, ' ', COALESCE(s.student_middle_name, ''), ' ', s.student_last_name) as full_name,
                p.program_name, yl.year_level_name, camp.campus_name, sch.scholarship_name
         FROM tbl_csdl_students s
         LEFT JOIN tbl_csdl_programs p ON p.program_id = s.student_program_id
         LEFT JOIN tbl_csdl_year_levels yl ON yl.year_level_id = s.student_year_level_id
         LEFT JOIN tbl_csdl_campuses camp ON camp.campus_id = s.student_campus_id
         LEFT JOIN tbl_csdl_scholarships sch ON sch.scholarship_id = s.student_scholarship_id
         WHERE s.student_id = ?"
    );
    $stmt->execute([$studentId]);
    $student = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$student) {
        http_response_code(404);
        echo json_encode([
            'success' => false, 
            'message' => 'Student not found'
        ]);
        exit;
    }

    // Get loan information with balance data
    try {
        $stmt = $pdo->prepare(
            "SELECT l.loan_id, l.loan_application_no, l.loan_amount_can_pay, l.loan_application_date,
                    l.loan_status_id, l.loan_app_period_id, l.loan_created_at, l.loan_updated_at,
                    ls.loan_status_name, ap.app_period_name,
                    b.balance_id, b.balance_total_balance, b.balance_remaining_balance, b.balance_current_balance,
                    b.balance_as_of_date,
                    COALESCE(sy.sy_code, 'N/A') as sy_code, 
                    COALESCE(sem.semester_name, 'N/A') as semester_name
             FROM tbl_csdl_loans l
             LEFT JOIN tbl_csdl_loan_statuses ls ON ls.loan_status_id = l.loan_status_id
             LEFT JOIN tbl_csdl_application_periods ap ON ap.app_period_id = l.loan_app_period_id
             LEFT JOIN tbl_csdl_balances b ON b.balance_id = l.loan_balance_id
             LEFT JOIN tbl_csdl_school_years sy ON sy.sy_id = b.balance_sy_id
             LEFT JOIN tbl_csdl_semesters sem ON sem.semester_id = sy.sy_semester_id
             WHERE l.loan_student_id = ?
             ORDER BY l.loan_application_date DESC, l.loan_id DESC"
        );
        $stmt->execute([$studentId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    } catch (Exception $e) {
        error_log("Loan query error: " . $e->getMessage());
        $rows = []; // Set empty array if loan query fails
    }

    // Stats (latest row values or defaults if no balance records)
    $latest = $rows[0] ?? [];
    $current = (float)($latest['balance_current_balance'] ?? 0);
    $total = (float)($latest['balance_total_balance'] ?? 0);
    $remaining = (float)($latest['balance_remaining_balance'] ?? 0);
    $outstanding = count(array_filter($rows, function($row) {
        return (float)($row['balance_remaining_balance'] ?? 0) > 0;
    }));
    $asOf = $latest['balance_as_of_date'] ?? null;

    echo json_encode([
        'success' => true,
        'data' => $rows,
        'student' => $student,
        'stats' => [
            'current' => $current,
            'total' => $total,
            'remaining' => $remaining,
            'outstanding' => $outstanding,
            'asOf' => $asOf
        ]
    ]);
} catch (Exception $e) {
    error_log("Student dashboard error: " . $e->getMessage());
    error_log("Student dashboard error trace: " . $e->getTraceAsString());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'An error occurred while loading dashboard data',
        'error' => $e->getMessage(),
        'debug' => [
            'student_id' => $studentId ?? 'not set',
            'session_user_id' => $_SESSION['user_id'] ?? 'not set',
            'session_role_id' => $_SESSION['role_id'] ?? 'not set'
        ]
    ]);
}

?>


