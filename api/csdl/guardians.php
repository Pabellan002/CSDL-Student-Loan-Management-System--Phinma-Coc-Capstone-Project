<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../../config/database.php';
require_once '../../config/config.php';

session_start();

try {
    // Check if user is logged in
    if (!isset($_SESSION['employee_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }

    $pdo = new PDO("mysql:host=$host;dbname=$dbname", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $student_id = $_GET['student_id'] ?? null;
        
        if ($student_id) {
            // Get guardians for a specific student
            $stmt = $pdo->prepare("
                SELECT g.*, r.relationship_name
                FROM tbl_csdl_guardians g
                LEFT JOIN tbl_csdl_relationships r ON g.guardian_relationship_id = r.relationship_id
                WHERE g.guardian_student_id = ?
                ORDER BY g.guardian_is_primary DESC, g.guardian_created_at ASC
            ");
            $stmt->execute([$student_id]);
            $guardians = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'success' => true,
                'data' => $guardians
            ]);
        } else {
            // Get all guardians (for admin use)
            if ($_SESSION['role_id'] > 99) { // Only CSDL Admin and Assessment officers can view all
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Insufficient permissions']);
                exit;
            }
            
            $stmt = $pdo->query("
                SELECT g.*, r.relationship_name, s.student_school_id, 
                       CONCAT(s.student_first_name, ' ', s.student_last_name) as student_name
                FROM tbl_csdl_guardians g
                LEFT JOIN tbl_csdl_relationships r ON g.guardian_relationship_id = r.relationship_id
                LEFT JOIN tbl_csdl_students s ON g.guardian_student_id = s.student_id
                ORDER BY g.guardian_created_at DESC
            ");
            $guardians = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'success' => true,
                'data' => $guardians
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
    error_log("General error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'An error occurred']);
}
?>
