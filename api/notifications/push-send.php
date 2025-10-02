<?php
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit(0); }

require_once '../config/connection-pdo.php';
require_once 'web-push-service.php';
session_start();

try {
    if (!isset($_SESSION['user_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        exit;
    }
    
    $raw = file_get_contents('php://input');
    $body = json_decode($raw, true);
    $title = trim($body['title'] ?? 'Notification');
    $message = trim($body['message'] ?? '');
    $loanId = isset($body['loan_id']) ? (int)$body['loan_id'] : null;
    $workflowStepId = isset($body['workflow_step_id']) ? (int)$body['workflow_step_id'] : null;
    $userId = (int)$_SESSION['user_id'];

    $pdo = getConnection();
    $pdo->beginTransaction();

    // Get VAPID keys from environment or server vars (for .htaccess SetEnv)
    $vapidPublicKey = getenv('VAPID_PUBLIC_KEY') ?: ($_SERVER['VAPID_PUBLIC_KEY'] ?? '');
    $vapidPrivateKey = getenv('VAPID_PRIVATE_KEY') ?: ($_SERVER['VAPID_PRIVATE_KEY'] ?? '');
    
    if (!$vapidPublicKey || !$vapidPrivateKey) {
        throw new Exception('VAPID keys not configured');
    }

    // Initialize web push service
    $webPushService = new WebPushService($vapidPublicKey, $vapidPrivateKey);
    
    if (!$webPushService->testConfiguration()) {
        throw new Exception('Web push service configuration invalid');
    }

    // Get user's push subscriptions
    $stmt = $pdo->prepare("SELECT subscription_endpoint, subscription_p256dh, subscription_auth FROM tbl_csdl_push_subscriptions WHERE subscription_user_id = ? AND subscription_is_active = 1");
    $stmt->execute([$userId]);
    $subscriptions = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Prepare notification payload
    $payload = json_encode([
        'title' => $title,
        'body' => $message,
        'icon' => '/assets/images/logo.png',
        'badge' => '/assets/images/badge.png',
        'data' => [
            'loan_id' => $loanId,
            'workflow_step_id' => $workflowStepId,
            'url' => '/loan-management'
        ]
    ]);

    $pushSent = false;
    $errors = [];

    // Send to all user subscriptions
    foreach ($subscriptions as $sub) {
        $subscriptionData = [
            'endpoint' => $sub['subscription_endpoint'],
            'keys' => [
                'p256dh' => $sub['subscription_p256dh'],
                'auth' => $sub['subscription_auth']
            ]
        ];
        
        try {
            if ($webPushService->send($subscriptionData, $payload)) {
                $pushSent = true;
            } else {
                $errors[] = 'Failed to send to subscription: ' . $sub['subscription_endpoint'];
            }
        } catch (Exception $e) {
            $errors[] = 'Push error: ' . $e->getMessage();
        }
    }

    // Insert DB notification
    $ins = $pdo->prepare("INSERT INTO tbl_csdl_notifications 
        (notification_user_id, notification_title, notification_message, notification_loan_id, notification_workflow_step_id, notification_sent_at)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)");
    $ins->execute([$userId, $title, $message, $loanId, $workflowStepId]);

    $pdo->commit();

    $response = ['success' => true];
    if (!empty($errors)) {
        $response['warnings'] = $errors;
    }
    if (!$pushSent && !empty($subscriptions)) {
        $response['message'] = 'Notification saved but push failed';
    }

    echo json_encode($response);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log('push-send error: '.$e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
}
?>


