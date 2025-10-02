<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once __DIR__ . '/../config/connection-pdo.php';
require_once __DIR__ . '/../includes/audit-logger.php';

session_start();

try {
    // Check if user is logged in and has admin privileges (role_id 100)
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id']) || (int)$_SESSION['role_id'] !== 100) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access - Admin privileges required']);
        exit;
    }

    $pdo = getConnection();
    
    $action = $_GET['action'] ?? '';
    
    switch ($action) {
        case 'list':
            try {
                $stmt = $pdo->prepare("SELECT 
                    s.student_id,
                    s.student_school_id as school_id,
                    CONCAT(s.student_first_name,' ',COALESCE(s.student_middle_name,''),' ',s.student_last_name) as full_name,
                    s.student_first_name as first_name,
                    s.student_middle_name as middle_name,
                    s.student_last_name as last_name,
                    s.student_date_of_birth as date_of_birth,
                    s.student_gender as gender,
                    s.student_email as email,
                    s.student_contact_number as contact_number,
                    s.student_fb_account as fb_account,
                    s.student_role_id as role_id,
                    s.student_program_id as program_id,
                    p.program_name,
                    s.student_year_level_id as year_level_id,
                    yl.year_level_name,
                    s.student_status_id as student_status_id,
                    ss.student_status_name as student_status,
                    s.student_is_active,
                    s.student_scholarship_id as scholarship_id,
                    s.student_campus_id as campus_id,
                    sc.scholarship_name,
                    cp.campus_name,
                    COALESCE(NULLIF(s.student_modality, ''), 'flex') as modality,
                    s.student_status_id as account_status_id,
                    s.student_created_at as created_at,
                    s.student_updated_at as updated_at
                FROM tbl_csdl_students s
                LEFT JOIN tbl_csdl_programs p ON s.student_program_id = p.program_id
                LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
                LEFT JOIN tbl_csdl_student_statuses ss ON s.student_status_id = ss.student_status_id
                LEFT JOIN tbl_csdl_scholarships sc ON s.student_scholarship_id = sc.scholarship_id
                LEFT JOIN tbl_csdl_campuses cp ON s.student_campus_id = cp.campus_id
                ORDER BY s.student_created_at DESC");
                $stmt->execute();
                echo json_encode(['success' => true, 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            } catch (Exception $e) {
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            }
            break;
            
        case 'stats':
            try {
                $total = $pdo->query("SELECT COUNT(*) FROM tbl_csdl_students")->fetchColumn();
                $byStatus = $pdo->query("SELECT ss.student_status_name as name, COUNT(*) as count FROM tbl_csdl_students s LEFT JOIN tbl_csdl_student_statuses ss ON s.student_status_id=ss.student_status_id GROUP BY ss.student_status_name")->fetchAll(PDO::FETCH_ASSOC);
                echo json_encode(['success' => true, 'data' => ['total' => (int)$total, 'by_status' => $byStatus]]);
            } catch (Exception $e) {
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            }
            break;
            
        case 'meta':
            try {
                $courses = $pdo->query("SELECT program_id, program_name FROM tbl_csdl_programs ORDER BY program_name")->fetchAll(PDO::FETCH_ASSOC);
                $yearLevels = $pdo->query("SELECT year_level_id, year_level_name FROM tbl_csdl_year_levels ORDER BY year_level_id")->fetchAll(PDO::FETCH_ASSOC);
                $statuses = $pdo->query("SELECT student_status_id, student_status_name FROM tbl_csdl_student_statuses ORDER BY student_status_id")->fetchAll(PDO::FETCH_ASSOC);
                // Optional sets
                try { $scholarships = $pdo->query("SELECT scholarship_id, scholarship_name FROM tbl_csdl_scholarships ORDER BY scholarship_name")->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { $scholarships = []; }
                try { $campuses = $pdo->query("SELECT campus_id, campus_name FROM tbl_csdl_campuses ORDER BY campus_name")->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { $campuses = []; }
                $genders = [ ['id' => 'Male','name'=>'Male'], ['id' => 'Female','name'=>'Female'], ['id' => 'Other','name'=>'Other'] ];
                $modalities = [ ['id' => 'flex','name'=>'Flex'], ['id' => 'remote','name'=>'Remote'] ];
                echo json_encode(['success'=>true,'data'=>['programs'=>$courses,'year_levels'=>$yearLevels,'statuses'=>$statuses,'genders'=>$genders,'modalities'=>$modalities,'scholarships'=>$scholarships,'campuses'=>$campuses]]);
            } catch (Exception $e) {
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            }
            break;
            
        case 'create':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Method not allowed']);
                exit;
            }
            
            $input = json_decode(file_get_contents('php://input'), true) ?? [];
            
            // Validate required fields
            $required = ['school_id', 'first_name', 'last_name', 'gender', 'program_id', 'year_level_id'];
            foreach ($required as $field) {
                if (empty($input[$field])) {
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => "Missing required field: $field"]);
                    exit;
                }
            }
            
            // Check if school_id already exists
            $checkSql = "SELECT COUNT(*) FROM tbl_csdl_students WHERE student_school_id = :school_id";
            $checkStmt = $pdo->prepare($checkSql);
            $checkStmt->execute(['school_id' => $input['school_id']]);
            if ($checkStmt->fetchColumn() > 0) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'School ID already exists']);
                exit;
            }
            
            $stmt = $pdo->prepare("INSERT INTO tbl_csdl_students (
                student_school_id, student_first_name, student_middle_name, student_last_name, student_date_of_birth,
                student_gender, student_contact_number, student_email, student_program_id, student_year_level_id,
                student_status_id, student_scholarship_id, student_campus_id, student_fb_account, student_modality, student_password_hash
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
            // Default password: student_school_id if provided; fallback legacy 'student123'
            $passwordHash = password_hash($input['password'] ?? ($input['school_id'] ?? 'student123'), PASSWORD_DEFAULT);
            error_log("Creating student with password: " . ($input['password'] ?? 'student123') . " (default: " . (!isset($input['password']) ? 'YES' : 'NO') . ")");
            $stmt->execute([
                $input['school_id'],
                $input['first_name'],
                $input['middle_name'] ?? null,
                $input['last_name'],
                $input['date_of_birth'] ?? null,
                $input['gender'],
                $input['contact_number'] ?? null,
                $input['email'] ?? null,
                $input['program_id'],
                $input['year_level_id'],
                $input['student_status_id'] ?? 1,
                $input['scholarship_id'] ?? null,
                $input['campus_id'] ?? null,
                $input['fb_account'] ?? null,
                $input['modality'] ?? 'flex',
                $passwordHash
            ]);
            
            $studentId = $pdo->lastInsertId();
            
            // Log audit trail for student creation
            log_user_management($pdo, $_SESSION['user_id'] ?? null, 'CREATE_STUDENT', $studentId, 'student', [
                'school_id' => $input['school_id'],
                'name' => $input['first_name'] . ' ' . $input['last_name'],
                'program_id' => $input['program_id']
            ]);
            
            echo json_encode(['success' => true, 'message' => 'Student created']);
            break;
            
        case 'update':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Method not allowed']);
                exit;
            }
            
            $input = json_decode(file_get_contents('php://input'), true) ?? [];
            
            // Validate required fields
            $required = ['student_id'];
            foreach ($required as $field) {
                if (empty($input[$field])) {
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => "Missing required field: $field"]);
                    exit;
                }
            }
            
            // For full updates, validate additional required fields
            if (isset($input['school_id'])) {
                $fullUpdateRequired = ['school_id', 'first_name', 'last_name', 'gender', 'program_id', 'year_level_id'];
                foreach ($fullUpdateRequired as $field) {
                    if (empty($input[$field])) {
                        http_response_code(400);
                        echo json_encode(['success' => false, 'message' => "Missing required field: $field"]);
                        exit;
                    }
                }
            }
            
            // Check if school_id already exists for different user (only for full updates)
            if (isset($input['school_id'])) {
                $checkSql = "SELECT COUNT(*) FROM tbl_csdl_students WHERE student_school_id = :school_id AND student_id != :student_id";
                $checkStmt = $pdo->prepare($checkSql);
                $checkStmt->execute(['school_id' => $input['school_id'], 'student_id' => $input['student_id']]);
                if ($checkStmt->fetchColumn() > 0) {
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => 'School ID already exists for another user']);
                    exit;
                }
            }
            
            // Check if this is a limited update (only editable fields)
            if (isset($input['contact_number']) && !isset($input['school_id'])) {
                // Get current values for audit logging
                $stmt = $pdo->prepare('SELECT student_contact_number, student_email FROM tbl_csdl_students WHERE student_id = ?');
                $stmt->execute([$input['student_id']]);
                $current = $stmt->fetch(PDO::FETCH_ASSOC);
                
                // Limited update - only contact, email, and fb_account
                $stmt = $pdo->prepare("UPDATE tbl_csdl_students SET 
                    student_contact_number=?, student_email=?, student_fb_account=?
                WHERE student_id=?");
                $stmt->execute([
                    $input['contact_number'] ?? null,
                    $input['email'] ?? null,
                    $input['fb_account'] ?? null,
                    $input['student_id']
                ]);
                
                // Log audit trail for contact changes
                if (isset($input['email']) && $input['email'] !== $current['student_email']) {
                    log_contact_change($pdo, null, $input['student_id'], 'email', $current['student_email'], $input['email']);
                }
                if (isset($input['contact_number']) && $input['contact_number'] !== $current['student_contact_number']) {
                    log_contact_change($pdo, null, $input['student_id'], 'contact', $current['student_contact_number'], $input['contact_number']);
                }
            } else {
                // Full update - all fields
                $stmt = $pdo->prepare("UPDATE tbl_csdl_students SET 
                    student_school_id=?, student_first_name=?, student_middle_name=?, student_last_name=?, student_date_of_birth=?,
                    student_gender=?, student_contact_number=?, student_email=?, student_program_id=?, student_year_level_id=?,
                    student_status_id=?, student_scholarship_id=?, student_campus_id=?, student_fb_account=?, student_modality=?
                WHERE student_id=?");
                $stmt->execute([
                    $input['school_id'],
                    $input['first_name'],
                    $input['middle_name'] ?? null,
                    $input['last_name'],
                    $input['date_of_birth'] ?? null,
                    $input['gender'],
                    $input['contact_number'] ?? null,
                    $input['email'] ?? null,
                    $input['program_id'],
                    $input['year_level_id'],
                    $input['student_status_id'] ?? 1,
                    $input['scholarship_id'] ?? null,
                    $input['campus_id'] ?? null,
                    $input['fb_account'] ?? null,
                    $input['modality'] ?? 'flex',
                    $input['student_id']
                ]);
            }
            
            // Log audit trail for student update
            log_user_management($pdo, $_SESSION['user_id'] ?? null, 'UPDATE_STUDENT', $input['student_id'], 'student', [
                'school_id' => $input['school_id'] ?? 'unchanged',
                'name' => $input['first_name'] . ' ' . $input['last_name'],
                'program_id' => $input['program_id'] ?? 'unchanged'
            ]);
            
            echo json_encode(['success' => true, 'message' => 'Student updated']);
            break;
            
        case 'delete':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Method not allowed']);
                exit;
            }
            
            $input = json_decode(file_get_contents('php://input'), true) ?? [];
            
            if (empty($input['student_id'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Student ID is required']);
                exit;
            }
            
            // Get student details before deletion for audit logging
            $stmt = $pdo->prepare("SELECT student_school_id, student_first_name, student_last_name FROM tbl_csdl_students WHERE student_id = ?");
            $stmt->execute([$input['student_id']]);
            $student = $stmt->fetch(PDO::FETCH_ASSOC);
            
            $stmt = $pdo->prepare("DELETE FROM tbl_csdl_students WHERE student_id = ?");
            $stmt->execute([$input['student_id']]);
            
            if ($stmt->rowCount() > 0) {
                // Log audit trail for student deletion
                log_user_management($pdo, $_SESSION['user_id'] ?? null, 'DELETE_STUDENT', $input['student_id'], 'student', [
                    'school_id' => $student['student_school_id'] ?? null,
                    'name' => ($student['student_first_name'] ?? '') . ' ' . ($student['student_last_name'] ?? '')
                ]);
                echo json_encode(['success' => true, 'message' => 'Student deleted']);
            } else {
                echo json_encode(['success' => false, 'message' => 'Student not found']);
            }
            break;

        case 'set_status':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Method not allowed']);
                exit;
            }
            $input = json_decode(file_get_contents('php://input'), true) ?? [];
            $studentId = isset($input['student_id']) ? (int)$input['student_id'] : 0;
            $status = isset($input['is_active']) ? (int)$input['is_active'] : null;
            if ($studentId <= 0 || ($status !== 0 && $status !== 1)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'student_id and valid is_active are required']);
                exit;
            }
            $stmt = $pdo->prepare("UPDATE tbl_csdl_students SET student_is_active = ?, student_updated_at = NOW() WHERE student_id = ?");
            $stmt->execute([$status, $studentId]);
            echo json_encode(['success' => true]);
            break;
            
        case 'change_password':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Method not allowed']);
                exit;
            }
            
            $input = json_decode(file_get_contents('php://input'), true) ?? [];
            
            if (empty($input['student_id']) || empty($input['new_password'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Student ID and new password are required']);
                exit;
            }
            
            // Hash the new password
            $hashedPassword = password_hash($input['new_password'], PASSWORD_DEFAULT);
            
            // Update the password
            $stmt = $pdo->prepare("UPDATE tbl_csdl_students SET student_password_hash = ? WHERE student_id = ?");
            $stmt->execute([$hashedPassword, $input['student_id']]);
            
            if ($stmt->rowCount() > 0) {
                // Log audit trail for password change
                log_password_change($pdo, null, $input['student_id']);
                echo json_encode(['success' => true, 'message' => 'Password changed successfully']);
            } else {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Student not found']);
            }
            break;
            
        case 'export':
            $format = $_GET['format'] ?? 'csv';
            // For now, return a simple message since export functionality is not fully implemented
            echo json_encode(['success' => false, 'message' => 'Export functionality not yet implemented']);
            break;
            
        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid action']);
            break;
    }
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>
