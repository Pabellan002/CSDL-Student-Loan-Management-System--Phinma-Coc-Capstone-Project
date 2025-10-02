<?php
/**
 * Audit Logger Helper
 * Centralized logging for all business operations
 */

function log_audit($pdo, $employeeId = null, $studentId = null, $action = '', $records = 1, $details = '', $ipAddress = null, $userAgent = null) {
    try {
        // Get IP and User Agent if not provided
        if ($ipAddress === null) {
            $ipAddress = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        }
        if ($userAgent === null) {
            $userAgent = $_SERVER['HTTP_USER_AGENT'] ?? 'unknown';
        }
        
        // Prepare details as JSON if it's an array
        if (is_array($details)) {
            $details = json_encode($details, JSON_UNESCAPED_UNICODE);
        }
        
        $stmt = $pdo->prepare("
            INSERT INTO tbl_csdl_audit_log 
            (audit_log_employee_id, audit_log_student_id, audit_log_action, audit_log_records, audit_log_details, audit_log_ip_address, audit_log_user_agent, audit_log_created_at) 
            VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
        ");
        
        $stmt->execute([
            $employeeId,
            $studentId,
            $action,
            $records,
            $details,
            $ipAddress,
            $userAgent
        ]);
        
        return true;
    } catch (Exception $e) {
        error_log("Audit log error: " . $e->getMessage());
        return false;
    }
}

// Convenience functions for common operations
function log_loan_approval($pdo, $employeeId, $loanId, $status, $amount = null, $details = []) {
    $action = $status === 'approved' ? 'APPROVE_LOAN' : 'DECLINE_LOAN';
    $logDetails = array_merge([
        'loan_id' => $loanId,
        'status' => $status,
        'amount' => $amount
    ], $details);
    
    return log_audit($pdo, $employeeId, null, $action, 1, $logDetails);
}

function log_import_export($pdo, $employeeId, $operation, $fileType, $recordCount, $details = []) {
    $action = strtoupper($operation) . '_LOANS';
    $logDetails = array_merge([
        'file_type' => $fileType,
        'record_count' => $recordCount
    ], $details);
    
    return log_audit($pdo, $employeeId, null, $action, $recordCount, $logDetails);
}

function log_contact_change($pdo, $employeeId, $studentId, $field, $oldValue, $newValue) {
    $action = 'UPDATE_CONTACT';
    $details = [
        'field' => $field,
        'old_value' => $oldValue,
        'new_value' => $newValue
    ];
    
    return log_audit($pdo, $employeeId, $studentId, $action, 1, $details);
}

function log_password_change($pdo, $employeeId, $studentId) {
    $action = 'CHANGE_PASSWORD';
    $details = ['password_changed' => true];
    
    return log_audit($pdo, $employeeId, $studentId, $action, 1, $details);
}

function log_user_management($pdo, $employeeId, $action, $targetUserId, $targetUserType, $details = []) {
    $logDetails = array_merge([
        'target_user_id' => $targetUserId,
        'target_user_type' => $targetUserType
    ], $details);
    
    return log_audit($pdo, $employeeId, null, $action, 1, $logDetails);
}

function log_system_settings($pdo, $employeeId, $setting, $oldValue, $newValue) {
    $action = 'UPDATE_SYSTEM_SETTINGS';
    $details = [
        'setting' => $setting,
        'old_value' => $oldValue,
        'new_value' => $newValue
    ];
    
    return log_audit($pdo, $employeeId, null, $action, 1, $details);
}
?>
