<?php
/**
 * CSDL Student Loan Management System
 * Logout API Endpoint
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
	http_response_code(200);
	exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	http_response_code(405);
	echo json_encode(['success' => false, 'message' => 'Method not allowed']);
	exit();
}

// Start session to access session data
session_start();

try {
	// Log the logout action if user or student is logged in
	if ((isset($_SESSION['user_id']) && !empty($_SESSION['user_id'])) || (isset($_SESSION['role_name']) && $_SESSION['role_name'] === 'Student')) {
		require_once '../config/connection-pdo.php';
		$pdo = getConnection();
		
		if ($pdo) {
			try {
				// Determine whether this is a staff user or a student based on role_name
				$isStudent = isset($_SESSION['role_name']) && $_SESSION['role_name'] === 'Student';
				error_log('[AUDIT][LOGOUT] Preparing insert. isStudent=' . ($isStudent ? 'YES' : 'NO') . ', session_user_id=' . ($_SESSION['user_id'] ?? 'null'));
                $auditQuery = "INSERT INTO tbl_csdl_audit_log 
                               (audit_log_employee_id, audit_log_student_id, audit_log_action, audit_log_records, audit_log_details, audit_log_ip_address, audit_log_user_agent) 
							   VALUES (?, ?, ?, ?, ?, ?, ?)";
				$auditStmt = $pdo->prepare($auditQuery);
                $auditStmt->execute([
                    $isStudent ? null : ($_SESSION['user_id'] ?? null),
                    $isStudent ? ($_SESSION['user_id'] ?? null) : null,
					'LOGOUT',
					1,
					'User logged out successfully',
					$_SERVER['REMOTE_ADDR'] ?? null,
					$_SERVER['HTTP_USER_AGENT'] ?? null
				]);
				error_log('[AUDIT][LOGOUT] Inserted. lastInsertId=' . $pdo->lastInsertId());
			} catch (Exception $e) {
				// Log error but don't fail logout
				error_log("Failed to log logout action: " . $e->getMessage());
			}
		}
	}
	
	// Destroy session
	session_unset();
	session_destroy();
	
	echo json_encode([
		'success' => true,
		'message' => 'Logged out successfully',
		'redirect' => '/views/auth/login.html'
	]);
	
} catch (Exception $e) {
	error_log("Logout Error: " . $e->getMessage());
	http_response_code(400);
	echo json_encode([
		'success' => false,
		'message' => 'Logout failed'
	]);
}
?>