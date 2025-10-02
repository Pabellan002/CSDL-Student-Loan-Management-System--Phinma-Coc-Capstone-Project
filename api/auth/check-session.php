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
            'authenticated' => false,
            'message' => 'No active session found'
        ]);
        exit();
    }

    $pdo = getConnection();
    if (!$pdo) {
        throw new Exception('Database connection failed');
    }

    $userId = $_SESSION['user_id'];
    $roleId = (int)($_SESSION['role_id'] ?? 0);
    
    // Check if this is a student (role_id = 96)
    if ($roleId === 96) {
        // Get student information from database
        $stmt = $pdo->prepare("
            SELECT 
                s.student_id,
                s.student_school_id,
                s.student_first_name,
                s.student_middle_name,
                s.student_last_name,
                s.student_email,
                s.student_contact_number,
                s.student_role_id,
                s.student_status_id,
                s.student_created_at
            FROM tbl_csdl_students s
            WHERE s.student_id = ? AND s.student_status_id = 1
        ");
        
        $stmt->execute([$userId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$user) {
            echo json_encode([
                'success' => false,
                'authenticated' => false,
                'message' => 'Student not found or inactive'
            ]);
            exit();
        }
        
        $fullName = trim($user['student_first_name'] . ' ' . ($user['student_middle_name'] ? $user['student_middle_name'] . ' ' : '') . $user['student_last_name']);
        
        echo json_encode([
            'success' => true,
            'authenticated' => true,
            'user' => [
                'user_id' => $user['student_id'],
                'school_id' => $user['student_school_id'],
                'full_name' => $fullName,
                'email' => $user['student_email'],
                'contact_number' => $user['student_contact_number'],
                'role_id' => $user['student_role_id'] ?: 96,
                'role_name' => 'Student',
                'is_active' => $user['student_status_id'] == 1,
                'created_at' => $user['student_created_at']
            ],
            'message' => 'Student session is valid'
        ]);
        
    } else {
        // Get regular user information from database
        $stmt = $pdo->prepare("
            SELECT 
                u.employee_id,
                u.employee_school_id,
                u.employee_first_name,
                u.employee_middle_name,
                u.employee_last_name,
                u.employee_email,
                u.employee_contact_number,
                u.employee_role_id,
                r.role_name,
                u.employee_status,
                u.employee_created_at,
                c.campus_name
            FROM tbl_csdl_employees u
            LEFT JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id
            LEFT JOIN tbl_csdl_campuses c ON c.campus_id = u.employee_campus_id
            WHERE u.employee_id = ? AND u.employee_status = 1
        ");
        
        $stmt->execute([$userId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$user) {
            echo json_encode([
                'success' => false,
                'authenticated' => false,
                'message' => 'User not found or inactive'
            ]);
            exit();
        }
        
        $fullName = trim($user['employee_first_name'] . ' ' . ($user['employee_middle_name'] ? $user['employee_middle_name'] . ' ' : '') . $user['employee_last_name']);
        
        echo json_encode([
            'success' => true,
            'authenticated' => true,
            'user' => [
                'user_id' => $user['employee_id'],
                'school_id' => $user['employee_school_id'],
                'full_name' => $fullName,
                'email' => $user['employee_email'],
                'contact_number' => $user['employee_contact_number'],
                'role_id' => $user['employee_role_id'],
                'role_name' => $user['role_name'],
                'is_active' => $user['employee_status'] == 1,
                'created_at' => $user['employee_created_at'],
                'campus_name' => $user['campus_name'] ?? null
            ],
            'message' => 'Session is valid'
        ]);
    }
    
} catch (PDOException $e) {
    error_log("Database error in check-session.php: " . $e->getMessage());
    echo json_encode([
        'success' => false,
        'authenticated' => false,
        'message' => 'Database error occurred'
    ]);
} catch (Exception $e) {
    error_log("General error in check-session.php: " . $e->getMessage());
    echo json_encode([
        'success' => false,
        'authenticated' => false,
        'message' => 'An error occurred'
    ]);
}
?>
