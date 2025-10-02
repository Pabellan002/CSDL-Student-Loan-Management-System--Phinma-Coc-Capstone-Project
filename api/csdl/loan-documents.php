<?php
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';

session_start();

try {
    // Require authenticated user
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        exit;
    }

    $pdo = getConnection();

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        // Support JSON body as well as form-encoded
        $raw = file_get_contents('php://input');
        $asJson = json_decode($raw, true);
        $action = $asJson['action'] ?? ($_POST['action'] ?? '');

        if ($action === 'verify') {
            $documentId = isset($asJson['document_id']) ? (int)$asJson['document_id'] : (isset($_POST['document_id']) ? (int)$_POST['document_id'] : 0);
            $verify = isset($asJson['verify']) ? (int)$asJson['verify'] : (isset($_POST['verify']) ? (int)$_POST['verify'] : 1); // 1 verify, 0 unverify
            if ($documentId <= 0) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid document ID']);
                exit;
            }

            $stmt = $pdo->prepare("UPDATE tbl_csdl_loan_documents 
                SET loan_document_is_verified = :verify,
                    loan_document_verified_by = :by,
                    loan_document_verified_at = CASE WHEN :verify_cmp = 1 THEN CURRENT_TIMESTAMP ELSE NULL END
                WHERE loan_document_id = :id");
            $verifiedBy = $verify ? $_SESSION['user_id'] : null;
            
            $stmt->execute([
                ':verify' => $verify,
                ':verify_cmp' => $verify,
                ':by' => $verifiedBy,
                ':id' => $documentId
            ]);

            echo json_encode(['success' => true]);
            exit;
        }

        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Unknown action']);
        exit;
    }

    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
} catch (Throwable $e) {
    error_log('loan-documents.php error: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
}
?>


