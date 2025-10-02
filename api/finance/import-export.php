<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';
require_once '../includes/audit-logger.php';

session_start();

try {
    // Check if user is logged in and is Finance staff (role_id 98) or Admin (100)
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id']) || !in_array((int)$_SESSION['role_id'], [98, 100])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }

    $finance_user_id = $_SESSION['user_id'];
    
    // Get PDO connection
    try {
        $pdo = getConnection();
    } catch (Exception $e) {
        error_log("Database connection error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed']);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        if (!$input) {
            $input = $_POST;
        }

        $action = $input['action'] ?? '';
        $fileType = $input['file_type'] ?? 'csv';
        $recordCount = (int)($input['record_count'] ?? 0);
        $details = $input['details'] ?? [];

        // Log the import/export operation
        log_import_export($pdo, $finance_user_id, $action, $fileType, $recordCount, $details);

        echo json_encode([
            'success' => true, 
            'message' => ucfirst($action) . ' operation logged successfully'
        ]);

    } else {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    }

} catch (PDOException $e) {
    error_log("Database error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error occurred']);
} catch (Exception $e) {
    error_log("Import/Export error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred while logging the operation: ' . $e->getMessage()
    ]);
}
?>
