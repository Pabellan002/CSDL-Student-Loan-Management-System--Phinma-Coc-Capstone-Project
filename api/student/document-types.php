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

    // Get PDO connection using the function from connection-pdo.php
    $pdo = getConnection();

    // Get all active document types
    $stmt = $pdo->prepare(
        "SELECT doc_type_id, doc_type_name, doc_type_description, 
                doc_type_is_required, doc_type_is_active, doc_type_category
         FROM tbl_csdl_document_types 
         WHERE doc_type_is_active = 1 
         ORDER BY doc_type_category, doc_type_name"
    );
    $stmt->execute();
    $documentTypes = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        'success' => true,
        'document_types' => $documentTypes
    ]);

} catch (Exception $e) {
    error_log("Document types error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'An error occurred while loading document types'
    ]);
}
?>
