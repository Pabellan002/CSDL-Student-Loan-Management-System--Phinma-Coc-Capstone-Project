<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
	exit(0);
}

require_once '../config/connection-pdo.php';

/**
 * Get or create account security record
 */
function getOrCreateSecurityRecord($db, $userId, $roleId, $isStudent = false) {
	$employeeId = $isStudent ? null : $userId;
	$studentId = $isStudent ? $userId : null;
	
	$query = "SELECT * FROM tbl_csdl_account_security 
			  WHERE security_employee_id " . ($isStudent ? "IS NULL" : "= ?") . " 
			  AND security_student_id " . ($isStudent ? "= ?" : "IS NULL") . " 
			  AND security_role_id = ?";
	$params = $isStudent ? [$userId, $roleId] : [$userId, $roleId];
	$stmt = $db->prepare($query);
	$stmt->execute($params);
	$security = $stmt->fetch();
	
	if (!$security) {
		// Create new security record
		$insertQuery = "INSERT INTO tbl_csdl_account_security 
				   (security_employee_id, security_student_id, security_role_id, security_failed_login_attempts, 
					security_account_locked_until, security_last_login_attempt) 
				   VALUES (?, ?, ?, 0, NULL, NOW())";
		$insertStmt = $db->prepare($insertQuery);
		$insertStmt->execute([$employeeId, $studentId, $roleId]);
		
		return [
			'security_id' => $db->lastInsertId(),
			'security_employee_id' => $employeeId,
			'security_student_id' => $studentId,
			'security_role_id' => $roleId,
			'security_failed_login_attempts' => 0,
			'security_account_locked_until' => null,
			'security_last_login_attempt' => date('Y-m-d H:i:s')
		];
	}
	
	return $security;
}

/**
 * Increment failed login attempts
 */
function incrementFailedAttempts($db, $userId, $roleId, $isStudent = false) {
	$employeeId = $isStudent ? null : $userId;
	$studentId = $isStudent ? $userId : null;
	
	$query = "UPDATE tbl_csdl_account_security 
			  SET security_failed_login_attempts = security_failed_login_attempts + 1,
				  security_last_login_attempt = NOW()
			  WHERE security_employee_id " . ($isStudent ? "IS NULL" : "= ?") . " 
			  AND security_student_id " . ($isStudent ? "= ?" : "IS NULL") . " 
			  AND security_role_id = ?";
	$params = $isStudent ? [$userId, $roleId] : [$userId, $roleId];
	$stmt = $db->prepare($query);
	$stmt->execute($params);
	
	// Get updated record
	$query = "SELECT * FROM tbl_csdl_account_security 
			  WHERE security_employee_id " . ($isStudent ? "IS NULL" : "= ?") . " 
			  AND security_student_id " . ($isStudent ? "= ?" : "IS NULL") . " 
			  AND security_role_id = ?";
	$stmt = $db->prepare($query);
	$stmt->execute($params);
	return $stmt->fetch();
}

/**
 * Reset failed login attempts on successful login
 */
function resetFailedAttempts($db, $userId, $roleId, $isStudent = false) {
	$employeeId = $isStudent ? null : $userId;
	$studentId = $isStudent ? $userId : null;
	
	$query = "UPDATE tbl_csdl_account_security 
			  SET security_failed_login_attempts = 0,
				  security_account_locked_until = NULL,
				  security_last_login_attempt = NOW()
			  WHERE security_employee_id " . ($isStudent ? "IS NULL" : "= ?") . " 
			  AND security_student_id " . ($isStudent ? "= ?" : "IS NULL") . " 
			  AND security_role_id = ?";
	$params = $isStudent ? [$userId, $roleId] : [$userId, $roleId];
	$stmt = $db->prepare($query);
	$stmt->execute($params);
}

try {
	// Get POST data
	$input = json_decode(file_get_contents('php://input'), true);
	
	if (!$input) {
		$input = $_POST;
	}
	
	// Validate required fields
	if (empty($input['school_id']) || empty($input['password'])) {
		throw new Exception('School ID and Password are required');
	}
	
	$schoolId = trim($input['school_id']);
	$password = $input['password'];
	
	error_log("Login attempt for School ID: " . $schoolId);
	error_log("Login attempt with password: " . $password);
	
	// Get database connection
	try {
		$db = getConnection();
	} catch (Exception $e) {
		error_log("Database connection failed: " . $e->getMessage());
		throw new Exception('Database connection failed');
	}
	
	error_log("Login attempt - Database connection successful");
	
	// Query user with role information - primary check in employees table
	$query = "SELECT u.employee_id, u.employee_school_id, u.employee_password_hash, u.employee_role_id, u.employee_status,
				 r.role_name, u.employee_first_name, u.employee_last_name, u.employee_middle_name
			  FROM tbl_csdl_employees u
			  INNER JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id
			  WHERE u.employee_school_id = ?";
	$stmt = $db->prepare($query);
	$stmt->execute([$schoolId]);
	$user = $stmt->fetch();
	
	error_log("Login attempt - User query result: " . print_r($user, true));
	if ($user) {
		error_log("User found - Password hash: " . substr($user['employee_password_hash'], 0, 20) . "...");
	}
	
	if (!$user) {
		// Fallback: try authenticating from students table
        $studentQuery = "SELECT s.student_id, s.student_school_id, s.student_password_hash, s.student_role_id, s.student_status_id,
                         s.student_is_active,
                         s.student_first_name, s.student_middle_name, s.student_last_name
				 FROM tbl_csdl_students s
				 WHERE s.student_school_id = ?";
		$sstmt = $db->prepare($studentQuery);
		$sstmt->execute([$schoolId]);
		$student = $sstmt->fetch();
		
		if ($student) {
			error_log("Student found - Password hash: " . substr($student['student_password_hash'], 0, 20) . "...");
		}
		
		if (!$student) {
			// Check if this school ID exists in either table to give better error message
			$checkUser = $db->prepare("SELECT COUNT(*) FROM tbl_csdl_employees WHERE employee_school_id = ?");
			$checkUser->execute([$schoolId]);
			$userExists = $checkUser->fetchColumn();
			
			if ($userExists > 0) {
				throw new Exception('Invalid Password for this School ID');
			} else {
				throw new Exception('School ID not found');
			}
		}
		
        // Check if student account is active
        if (isset($student['student_is_active']) && (int)$student['student_is_active'] !== 1) {
            throw new Exception('Account is deactivated. Please contact administrator.');
        }
        // Optional: if you use student_status_id to represent enrollment status, still require active (1)
        if (isset($student['student_status_id']) && (int)$student['student_status_id'] !== 1) {
            throw new Exception('Account is not active. Please contact administrator.');
        }

		// Check login attempts for student
		$studentSecurity = getOrCreateSecurityRecord($db, $student['student_id'], $student['student_role_id'], true);
		
		// Check if account is locked
		if ($studentSecurity['security_account_locked_until'] && 
			strtotime($studentSecurity['security_account_locked_until']) > time()) {
			$remainingTime = ceil((strtotime($studentSecurity['security_account_locked_until']) - time()) / 60);
			throw new Exception("Account is temporarily locked. Please try again in {$remainingTime} minutes.");
		}
		
		// Check if max attempts reached
		if ($studentSecurity['security_failed_login_attempts'] >= 5) {
			// Lock account for 30 minutes
			$lockQuery = "UPDATE tbl_csdl_account_security 
						 SET security_account_locked_until = DATE_ADD(NOW(), INTERVAL 30 MINUTE)
						 WHERE security_user_id = ? AND security_role_id = ?";
			$lockStmt = $db->prepare($lockQuery);
			$lockStmt->execute([$student['student_id'], $student['student_role_id']]);
			
			throw new Exception("Account locked due to too many failed attempts. Please try again in 30 minutes.");
		}

		// Verify password
		if (!password_verify($password, $student['student_password_hash'])) {
			// Increment failed attempts
			$updatedSecurity = incrementFailedAttempts($db, $student['student_id'], $student['student_role_id'], true);
			$attemptsRemaining = 5 - $updatedSecurity['security_failed_login_attempts'];
			
			if ($attemptsRemaining <= 0) {
				throw new Exception("Account locked due to too many failed attempts. Please try again in 30 minutes.");
			} else {
				throw new Exception("Invalid School ID or Password. {$attemptsRemaining} login attempts remaining.");
			}
		}

		// Reset failed attempts on successful login
		resetFailedAttempts($db, $student['student_id'], $student['student_role_id'], true);

        // Check if student is using default password (first-time login)
        // Legacy 'student123' OR new policy: default equals Student ID (student_school_id)
        $isDefaultPassword = password_verify('student123', $student['student_password_hash'])
            || password_verify($student['student_school_id'] ?? '', $student['student_password_hash']);
		error_log("Student default password check - Student: " . $student['student_school_id'] . ", Is default: " . ($isDefaultPassword ? 'YES' : 'NO'));

		// Create session for student
		session_start();
		$_SESSION['user_id'] = $student['student_id'];
		$_SESSION['school_id'] = $student['student_school_id'];
		$_SESSION['role_id'] = $student['student_role_id'] ?: 96;
		$_SESSION['role_name'] = 'Student';
		$_SESSION['full_name'] = trim(($student['student_first_name'] ?? '') . ' ' . (($student['student_middle_name'] ?? '') ? ($student['student_middle_name'] . ' ') : '') . ($student['student_last_name'] ?? ''));
		$_SESSION['logged_in'] = true;
		$_SESSION['login_time'] = time();
		$_SESSION['last_activity'] = time();

		// Log successful student login in audit log
		try {
			error_log('[AUDIT][LOGIN][STUDENT] Preparing insert. student_id=' . $student['student_id']);
            $auditQuery = "INSERT INTO tbl_csdl_audit_log 
                           (audit_log_employee_id, audit_log_student_id, audit_log_action, audit_log_records, audit_log_details, audit_log_ip_address, audit_log_user_agent) 
						   VALUES (?, ?, ?, ?, ?, ?, ?)";
			$auditStmt = $db->prepare($auditQuery);
			$auditStmt->execute([
				null,
				$student['student_id'],
				'LOGIN',
				1,
				'Student login successful',
				$_SERVER['REMOTE_ADDR'] ?? null,
				$_SERVER['HTTP_USER_AGENT'] ?? null
			]);
			error_log('[AUDIT][LOGIN][STUDENT] Inserted. lastInsertId=' . $db->lastInsertId());
		} catch (Exception $e) {
			error_log('Audit log (student login) failed: ' . $e->getMessage());
		}

		$redirectUrl = getRedirectUrlByRole($_SESSION['role_id']);

		echo json_encode([
			'success' => true,
			'message' => 'Login successful',
			'user' => [
				'user_id' => $_SESSION['user_id'],
				'school_id' => $_SESSION['school_id'],
				'role_id' => $_SESSION['role_id'],
				'role_name' => $_SESSION['role_name'],
				'full_name' => $_SESSION['full_name']
			],
			'redirect' => $redirectUrl,
			'requires_password_change' => $isDefaultPassword
		]);
		return;
	}
	
	// Check if user account is active
	if ($user['employee_status'] != 1) {
		throw new Exception('Account is not active. Please contact administrator.');
	}
	
	// Check login attempts for user
	$userSecurity = getOrCreateSecurityRecord($db, $user['employee_id'], $user['employee_role_id'], false);
	
	// Check if account is locked
	if ($userSecurity['security_account_locked_until'] && 
		strtotime($userSecurity['security_account_locked_until']) > time()) {
		$remainingTime = ceil((strtotime($userSecurity['security_account_locked_until']) - time()) / 60);
		throw new Exception("Account is temporarily locked. Please try again in {$remainingTime} minutes.");
	}
	
	// Check if max attempts reached
	if ($userSecurity['security_failed_login_attempts'] >= 5) {
		// Lock account for 30 minutes
		$lockQuery = "UPDATE tbl_csdl_account_security 
					 SET security_account_locked_until = DATE_ADD(NOW(), INTERVAL 30 MINUTE)
					 WHERE security_user_id = ? AND security_role_id = ?";
		$lockStmt = $db->prepare($lockQuery);
		$lockStmt->execute([$user['employee_id'], $user['employee_role_id']]);
		
		throw new Exception("Account locked due to too many failed attempts. Please try again in 30 minutes.");
	}
	
	// Verify password
	if (!password_verify($password, $user['employee_password_hash'])) {
		// Increment failed attempts
		$updatedSecurity = incrementFailedAttempts($db, $user['employee_id'], $user['employee_role_id'], false);
		$attemptsRemaining = 5 - $updatedSecurity['security_failed_login_attempts'];
		
		if ($attemptsRemaining <= 0) {
			throw new Exception("Account locked due to too many failed attempts. Please try again in 30 minutes.");
		} else {
			throw new Exception("Invalid School ID or Password. {$attemptsRemaining} login attempts remaining.");
		}
	}
	
    // Check if user is using default password (first-time login)
    // Legacy default 'csdlstaff123' OR new policy: default equals Employee ID (school_id)
    $isDefaultPassword = password_verify('csdlstaff123', $user['employee_password_hash'])
        || password_verify($user['employee_school_id'] ?? '', $user['employee_password_hash']);
	error_log("Default password check - User: " . $user['employee_school_id'] . ", Is default: " . ($isDefaultPassword ? 'YES' : 'NO'));
	
	// Additional debugging - check what password was actually used for login
	$loginPasswordMatch = password_verify($password, $user['employee_password_hash']);
	error_log("Login password verification - User: " . $user['employee_school_id'] . ", Password matches: " . ($loginPasswordMatch ? 'YES' : 'NO'));
	error_log("Login password used: " . $password);
	
	// Reset failed attempts on successful login
	resetFailedAttempts($db, $user['employee_id'], $user['employee_role_id'], false);
	
	error_log("Login attempt - Password verification successful for user: " . $user['employee_school_id']);
	
	// Create session
	session_start();
	$_SESSION['user_id'] = $user['employee_id'];
	$_SESSION['school_id'] = $user['employee_school_id'];
	$_SESSION['role_id'] = $user['employee_role_id'];
	$_SESSION['role_name'] = $user['role_name'];
	$_SESSION['full_name'] = trim($user['employee_first_name'] . ' ' . ($user['employee_middle_name'] ? $user['employee_middle_name'] . ' ' : '') . $user['employee_last_name']);
	$_SESSION['logged_in'] = true;
	$_SESSION['login_time'] = time();
	$_SESSION['last_activity'] = time();
	
	// Log successful staff login in audit log
	try {
		error_log('[AUDIT][LOGIN][STAFF] Preparing insert. user_id=' . $user['employee_id']);
        $auditQuery = "INSERT INTO tbl_csdl_audit_log 
                       (audit_log_employee_id, audit_log_student_id, audit_log_action, audit_log_records, audit_log_details, audit_log_ip_address, audit_log_user_agent) 
					   VALUES (?, ?, ?, ?, ?, ?, ?)";
		$auditStmt = $db->prepare($auditQuery);
		$auditStmt->execute([
			$user['employee_id'],
			null,
			'LOGIN',
			1,
			'Staff login successful',
			$_SERVER['REMOTE_ADDR'] ?? null,
			$_SERVER['HTTP_USER_AGENT'] ?? null
		]);
		error_log('[AUDIT][LOGIN][STAFF] Inserted. lastInsertId=' . $db->lastInsertId());
	} catch (Exception $e) {
		error_log('Audit log (staff login) failed: ' . $e->getMessage());
	}
	
	// Determine redirect URL based on role
	$redirectUrl = getRedirectUrlByRole($user['employee_role_id']);
	
	error_log("Login attempt - Success! Redirecting to: " . $redirectUrl);
	
	// Return success response
	$response = [
		'success' => true,
		'message' => 'Login successful',
		'user' => [
			'user_id' => $user['employee_id'],
			'school_id' => $user['employee_school_id'],
			'role_id' => $user['employee_role_id'],
			'role_name' => $user['role_name'],
			'full_name' => $_SESSION['full_name']
		],
		'redirect' => $redirectUrl,
		'requires_password_change' => $isDefaultPassword
	];
	
	error_log("Login response - requires_password_change: " . ($isDefaultPassword ? 'true' : 'false'));
	echo json_encode($response);
	
} catch (Exception $e) {
	error_log("Login Error: " . $e->getMessage());
	
	// Set appropriate HTTP status codes for different error types
	if (strpos($e->getMessage(), 'Invalid School ID or Password') !== false || 
		strpos($e->getMessage(), 'Invalid Password for this School ID') !== false) {
		http_response_code(401); // Unauthorized
	} elseif (strpos($e->getMessage(), 'Account is not active') !== false) {
		http_response_code(403); // Forbidden
	} elseif (strpos($e->getMessage(), 'Account locked') !== false) {
		http_response_code(423); // Locked
	} elseif (strpos($e->getMessage(), 'School ID not found') !== false) {
		http_response_code(404); // Not Found
	} else {
		http_response_code(400); // Bad Request
	}
	
	echo json_encode([
		'success' => false,
		'message' => $e->getMessage()
	]);
}

/**
 * Get redirect URL based on user role
 */
function getRedirectUrlByRole($roleId) {
	switch ($roleId) {
		case 100: // CSDL Admin
			return '../../views/csdl/dashboard.html';
		case 98: // Finance
			return '../../views/finance/dashboard.html';
		case 99: // Assessment Officer
			return '../../views/assessment/dashboard.html';
		case 97: // COO
			return '../../views/coo/dashboard.html';
		case 96: // Student
			return '../../views/student/dashboard.html';
		default:
			return '../../views/auth/login.html';
	}
}
?>
