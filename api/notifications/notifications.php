<?php
// Deprecated: in-app polling notifications replaced by web push
http_response_code(410);
header('Content-Type: application/json');
echo json_encode(['success' => false, 'message' => 'This endpoint is deprecated. Use Web Push instead.']);
return;
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { 
    http_response_code(204); 
    exit; 
}

require_once '../config/connection-pdo.php';

try {
    $pdo = getConnection();
    
    if (!$pdo) {
        throw new Exception('Database connection failed');
    }
    
    $action = $_GET['action'] ?? ($_POST['action'] ?? 'list');

    if ($action === 'list') {
        $result = getUserNotifications($pdo);
        echo json_encode([
            'success' => true,
            'notifications' => $result['items'],
            'unread' => $result['unreadCount']
        ]);
        exit;
    }

    if ($action === 'read') {
        $payload = json_decode(file_get_contents('php://input'), true) ?: [];
        $nid = (int)($payload['notification_id'] ?? 0);
        if (!$nid) { 
            echo json_encode(['success' => false, 'message' => 'Invalid notification id']); 
            exit; 
        }
        $ok = markNotificationRead($pdo, $nid);
        echo json_encode(['success' => $ok]);
        exit;
    }

    if ($action === 'read_all') {
        $ok = markAllNotificationsRead($pdo);
        echo json_encode(['success' => $ok]);
        exit;
    }

    echo json_encode(['success' => false, 'message' => 'Unknown action']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error', 'error' => $e->getMessage()]);
}

function getUserNotifications($pdo) {
    try {
        // Get real notifications for student loans only
        $stmt = $pdo->prepare("
            SELECT 
                n.notification_id,
                n.notification_title,
                n.notification_message,
                n.notification_type,
                n.notification_is_read,
                n.notification_priority,
                n.notification_created_at,
                s.student_first_name,
                s.student_middle_name,
                s.student_last_name,
                s.student_school_id,
                l.loan_amount,
                l.loan_status
            FROM tbl_csdl_notifications n
            LEFT JOIN tbl_csdl_students s ON n.notification_student_id = s.student_id
            LEFT JOIN tbl_csdl_loans l ON n.notification_loan_id = l.loan_id
            WHERE (n.notification_expires_at IS NULL OR n.notification_expires_at > NOW())
            AND n.notification_type IN ('loan_application', 'loan_approval', 'loan_disbursement', 'payment_received', 'loan_status_change')
            ORDER BY n.notification_created_at DESC
            LIMIT 20
        ");
        
        $stmt->execute();
        $notifications = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Format notifications with real loan data
        $formattedNotifications = [];
        foreach ($notifications as $notif) {
            $studentName = trim($notif['student_first_name'] . ' ' . 
                              ($notif['student_middle_name'] ? $notif['student_middle_name'] . ' ' : '') . 
                              $notif['student_last_name']);
            
            // Create meaningful notification content based on type
            $title = $this->generateNotificationTitle($notif['notification_type'], $studentName);
            $message = $this->generateNotificationMessage($notif['notification_type'], $notif, $studentName);
            
            $formattedNotifications[] = [
                'notification_id' => $notif['notification_id'],
                'title' => $title,
                'message' => $message,
                'type' => $notif['notification_type'],
                'priority' => $notif['notification_priority'] ?: 'medium',
                'is_read' => (bool)$notif['notification_is_read'],
                'student_name' => $studentName,
                'student_id' => $notif['student_school_id'],
                'loan_amount' => $notif['loan_amount'] ? '₱' . number_format($notif['loan_amount'], 2) : null,
                'loan_status' => $notif['loan_status'],
                'created_at' => $notif['notification_created_at']
            ];
        }
        
        // Get unread count for loan notifications only
        $unreadStmt = $pdo->prepare("
            SELECT COUNT(*) as unread_count 
            FROM tbl_csdl_notifications 
            WHERE notification_is_read = 0 
            AND (notification_expires_at IS NULL OR notification_expires_at > NOW())
            AND notification_type IN ('loan_application', 'loan_approval', 'loan_disbursement', 'payment_received', 'loan_status_change')
        ");
        $unreadStmt->execute();
        $unreadCount = $unreadStmt->fetch(PDO::FETCH_ASSOC)['unread_count'];
        
        return [
            'items' => $formattedNotifications,
            'unreadCount' => (int)$unreadCount
        ];
    } catch (Exception $e) {
        error_log("Error getting notifications: " . $e->getMessage());
        return [
            'items' => [],
            'unreadCount' => 0
        ];
    }
}

function generateNotificationTitle($type, $studentName) {
    $titles = [
        'loan_application' => 'New Loan Application',
        'loan_approval' => 'Loan Application Approved',
        'loan_disbursement' => 'Loan Disbursed',
        'payment_received' => 'Payment Received',
        'loan_status_change' => 'Loan Status Updated'
    ];
    
    return $titles[$type] ?? 'Student Loan Update';
}

function generateNotificationMessage($type, $notification, $studentName) {
    $baseMessage = $notification['notification_message'];
    
    if ($baseMessage) {
        return $baseMessage;
    }
    
    // Generate default messages based on type
    switch ($type) {
        case 'loan_application':
            return "Student {$studentName} has submitted a new loan application.";
        case 'loan_approval':
            $amount = $notification['loan_amount'] ? '₱' . number_format($notification['loan_amount'], 2) : 'the requested amount';
            return "Loan application for {$studentName} has been approved for {$amount}.";
        case 'loan_disbursement':
            $amount = $notification['loan_amount'] ? '₱' . number_format($notification['loan_amount'], 2) : 'the approved amount';
            return "Loan of {$amount} has been disbursed to {$studentName}.";
        case 'payment_received':
            return "Payment received from {$studentName}. Loan balance updated.";
        case 'loan_status_change':
            $status = $notification['loan_status'] ?? 'updated';
            return "Loan status for {$studentName} has changed to {$status}.";
        default:
            return "Student loan update for {$studentName}.";
    }
}

function markNotificationRead($pdo, $notificationId) {
    try {
        // Update notification as read
        $stmt = $pdo->prepare("
            UPDATE tbl_csdl_notifications 
            SET notification_is_read = 1, notification_read_at = NOW() 
            WHERE notification_id = ?
        ");
        
        $result = $stmt->execute([$notificationId]);
        
        if ($result) {
            // Also add to notification_reads table for tracking
            $readStmt = $pdo->prepare("
                INSERT INTO tbl_csdl_notification_reads (notification_id, user_id, read_at) 
                VALUES (?, ?, NOW())
                ON DUPLICATE KEY UPDATE read_at = NOW()
            ");
            $readStmt->execute([$notificationId, $_SESSION['user_id'] ?? 1]);
        }
        
        return $result;
    } catch (Exception $e) {
        error_log("Error marking notification as read: " . $e->getMessage());
        return false;
    }
}

function markAllNotificationsRead($pdo) {
    try {
        // Mark all unread notifications as read
        $stmt = $pdo->prepare("
            UPDATE tbl_csdl_notifications 
            SET notification_is_read = 1, notification_read_at = NOW() 
            WHERE notification_is_read = 0
        ");
        
        $result = $stmt->execute();
        
        if ($result) {
            // Get all unread notification IDs and add to reads table
            $unreadStmt = $pdo->prepare("
                SELECT notification_id FROM tbl_csdl_notifications 
                WHERE notification_is_read = 1 AND notification_read_at = NOW()
            ");
            $unreadStmt->execute();
            $unreadIds = $unreadStmt->fetchAll(PDO::FETCH_COLUMN);
            
            if (!empty($unreadIds)) {
                $placeholders = str_repeat('(?,?),', count($unreadIds) - 1) . '(?,?)';
                $readStmt = $pdo->prepare("
                    INSERT INTO tbl_csdl_notification_reads (notification_id, user_id, read_at) 
                    VALUES $placeholders
                    ON DUPLICATE KEY UPDATE read_at = NOW()
                ");
                
                $values = [];
                foreach ($unreadIds as $id) {
                    $values[] = $id;
                    $values[] = $_SESSION['user_id'] ?? 1;
                }
                $readStmt->execute($values);
            }
        }
        
        return $result;
    } catch (Exception $e) {
        error_log("Error marking all notifications as read: " . $e->getMessage());
        return false;
    }
}
?>