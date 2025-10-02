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
    $pdo = getConnection();
    $method = $_SERVER['REQUEST_METHOD'];
    $action = null;
    $body = null;

    if ($method === 'GET') {
        $action = $_GET['action'] ?? '';
    } elseif ($method === 'POST') {
        $raw = file_get_contents('php://input');
        $body = json_decode($raw, true);
        $action = $body['action'] ?? ($_POST['action'] ?? '');
    }

    if ($action === 'publicKey') {
        $publicKey = getenv('VAPID_PUBLIC_KEY');
        if (!$publicKey && isset($_SERVER['VAPID_PUBLIC_KEY'])) {
            $publicKey = (string)$_SERVER['VAPID_PUBLIC_KEY'];
        }
        $publicKey = $publicKey ?: '';
        echo json_encode(['success' => true, 'publicKey' => $publicKey]);
        exit;
    }

    if ($method === 'POST' && $action === 'subscribe') {
        if (!isset($_SESSION['user_id'])) {
            http_response_code(401);
            echo json_encode(['success' => false, 'message' => 'Unauthorized']);
            exit;
        }
        $userId = (int)$_SESSION['user_id'];
        $subscription = $body['subscription'] ?? null;
        if (!$subscription || !isset($subscription['endpoint'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid subscription']);
            exit;
        }

        $endpoint = $subscription['endpoint'];
        $keys = $subscription['keys'] ?? [];
        $p256dh = $keys['p256dh'] ?? '';
        $auth = $keys['auth'] ?? '';

        // Try update if endpoint exists, else insert
        $pdo->beginTransaction();
        $select = $pdo->prepare("SELECT subscription_id FROM tbl_csdl_push_subscriptions WHERE subscription_endpoint = ?");
        $select->execute([$endpoint]);
        $row = $select->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            $upd = $pdo->prepare("UPDATE tbl_csdl_push_subscriptions
                SET subscription_user_id = ?, subscription_p256dh = ?, subscription_auth = ?, subscription_updated_at = CURRENT_TIMESTAMP
                WHERE subscription_id = ?");
            $upd->execute([$userId, $p256dh, $auth, $row['subscription_id']]);
        } else {
            $ins = $pdo->prepare("INSERT INTO tbl_csdl_push_subscriptions
                (subscription_user_id, subscription_endpoint, subscription_p256dh, subscription_auth, subscription_created_at, subscription_updated_at)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
            $ins->execute([$userId, $endpoint, $p256dh, $auth]);
        }
        $pdo->commit();

        echo json_encode(['success' => true]);
        exit;
    }

    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Bad request']);
} catch (Throwable $e) {
    if ($pdo && $pdo->inTransaction()) { $pdo->rollBack(); }
    error_log('push-subscriptions error: '.$e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
}
?>


