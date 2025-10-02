<?php
/**
 * Notification Helper
 * Provides functions to send push notifications when loan status changes
 */

require_once 'web-push-service.php';

class NotificationHelper {
    private $pdo;
    private $webPushService;
    
    public function __construct($pdo) {
        $this->pdo = $pdo;
        
        // Initialize web push service if VAPID keys are available
        $vapidPublicKey = getenv('VAPID_PUBLIC_KEY');
        $vapidPrivateKey = getenv('VAPID_PRIVATE_KEY');
        
        if ($vapidPublicKey && $vapidPrivateKey) {
            $this->webPushService = new WebPushService($vapidPublicKey, $vapidPrivateKey);
        }
    }
    
    /**
     * Send loan status change notification
     */
    public function sendLoanStatusNotification($loanId, $workflowStepId, $title, $message, $userId = null) {
        try {
            // If no specific user ID provided, get the loan owner
            if (!$userId) {
                $stmt = $this->pdo->prepare("SELECT loan_student_id FROM tbl_csdl_loans WHERE loan_id = ?");
                $stmt->execute([$loanId]);
                $loan = $stmt->fetch(PDO::FETCH_ASSOC);
                $userId = $loan ? $loan['loan_student_id'] : null;
            }
            
            if (!$userId) {
                error_log("No user ID found for loan notification: $loanId");
                return false;
            }
            
            // Insert database notification
            $stmt = $this->pdo->prepare("
                INSERT INTO tbl_csdl_notifications 
                (notification_user_id, notification_title, notification_message, notification_loan_id, notification_workflow_step_id, notification_sent_at)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ");
            $stmt->execute([$userId, $title, $message, $loanId, $workflowStepId]);
            
            // Send push notification if service is available
            if ($this->webPushService) {
                $this->sendPushNotification($userId, $title, $message, $loanId, $workflowStepId);
            }
            
            return true;
        } catch (Exception $e) {
            error_log("Error sending loan status notification: " . $e->getMessage());
            return false;
        }
    }
    
    /**
     * Send push notification to user
     */
    private function sendPushNotification($userId, $title, $message, $loanId, $workflowStepId) {
        try {
            // Get user's push subscriptions
            $stmt = $this->pdo->prepare("
                SELECT subscription_endpoint, subscription_keys 
                FROM tbl_csdl_push_subscriptions 
                WHERE subscription_user_id = ?
            ");
            $stmt->execute([$userId]);
            $subscriptions = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            if (empty($subscriptions)) {
                error_log("No push subscriptions found for user: $userId");
                return false;
            }
            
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
            
            // Send to all user subscriptions
            foreach ($subscriptions as $sub) {
                $subscriptionData = json_decode($sub['subscription_keys'], true);
                $subscriptionData['endpoint'] = $sub['subscription_endpoint'];
                
                try {
                    if ($this->webPushService->send($subscriptionData, $payload)) {
                        $pushSent = true;
                    }
                } catch (Exception $e) {
                    error_log("Push notification error: " . $e->getMessage());
                }
            }
            
            return $pushSent;
        } catch (Exception $e) {
            error_log("Error sending push notification: " . $e->getMessage());
            return false;
        }
    }
    
    /**
     * Send notification to specific role (e.g., COO, Finance staff)
     */
    public function sendRoleNotification($roleId, $title, $message, $loanId, $workflowStepId) {
        try {
            // Get users with the specified role
            $stmt = $this->pdo->prepare("
                SELECT u.user_id 
                FROM tbl_csdl_users u
                JOIN tbl_csdl_user_roles ur ON u.user_id = ur.user_role_user_id
                WHERE ur.user_role_role_id = ?
            ");
            $stmt->execute([$roleId]);
            $users = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            $sent = 0;
            foreach ($users as $user) {
                if ($this->sendLoanStatusNotification($loanId, $workflowStepId, $title, $message, $user['user_id'])) {
                    $sent++;
                }
            }
            
            return $sent > 0;
        } catch (Exception $e) {
            error_log("Error sending role notification: " . $e->getMessage());
            return false;
        }
    }
    
    /**
     * Get workflow step name
     */
    public function getWorkflowStepName($stepId) {
        $steps = [
            1 => 'CSDL Verification',
            2 => 'Assessment Review', 
            3 => 'Finance Review',
            4 => 'COO Approval',
            5 => 'Completed'
        ];
        
        return $steps[$stepId] ?? 'Unknown Step';
    }
    
    /**
     * Get status name
     */
    public function getStatusName($statusId) {
        $statuses = [
            1 => 'Pending',
            2 => 'Under Review',
            3 => 'Approved',
            4 => 'Rejected'
        ];
        
        return $statuses[$statusId] ?? 'Unknown Status';
    }
}
