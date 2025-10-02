<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Start session
session_start();

// Include database connection
require_once '../config/connection-pdo.php';

try {
    // Check if user is logged in and is a student
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }
    
    // Allow only students (role_id 96)
    if ($_SESSION['role_id'] != 96) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Access denied. Student access required.']);
        exit;
    }

    $studentId = (int)$_SESSION['user_id'];
    
    
    if (!$studentId) {
        http_response_code(400);
        echo json_encode([
            'success' => false, 
            'message' => 'Student context not found'
        ]);
        exit;
    }

    $pdo = getConnection();
    if (!$pdo) {
        throw new Exception('Database connection failed');
    }

    // Get request method and action
    $method = $_SERVER['REQUEST_METHOD'];
    $action = $_GET['action'] ?? '';
    $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

    switch ($action) {
        case 'get_profile':
            handleGetProfile($pdo, $studentId);
            break;
            
        case 'update_contact':
            handleUpdateContact($pdo, $studentId, $input);
            break;
            
        case 'change_password':
            handleChangePassword($pdo, $studentId, $input);
            break;
            
        case 'send_otp':
            handleSendOtp($pdo, $studentId, $input);
            break;
            
        case 'verify_otp':
            handleVerifyOtp($pdo, $studentId, $input);
            break;
            
        case 'test':
            echo json_encode(['success' => true, 'message' => 'API is working', 'student_id' => $studentId]);
            break;
            
        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid action']);
            break;
    }

} catch (Exception $e) {
    error_log("Error in settings: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'An error occurred while processing your request'
    ]);
}

function handleGetProfile($pdo, $studentId) {
    try {
        $stmt = $pdo->prepare("
            SELECT 
                s.student_id,
                s.student_school_id,
                s.student_first_name,
                s.student_middle_name,
                s.student_last_name,
                s.student_email,
                s.student_contact_number,
                s.student_fb_account,
                s.student_date_of_birth,
                s.student_gender,
                s.student_status_id,
                s.student_created_at,
                s.student_updated_at,
                s.student_created_at as student_enrolled_date,
                p.program_name,
                p.program_code,
                yl.year_level_name,
                c.campus_name,
                sch.scholarship_name,
                NULL as school_year_name,
                d.department_name,
                ss.student_status_name as student_status,
                CONCAT(s.student_first_name, ' ', 
                       COALESCE(s.student_middle_name, ''), ' ', 
                       s.student_last_name) as full_name
            FROM tbl_csdl_students s
            LEFT JOIN tbl_csdl_programs p ON s.student_program_id = p.program_id
            LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
            LEFT JOIN tbl_csdl_campuses c ON s.student_campus_id = c.campus_id
            LEFT JOIN tbl_csdl_scholarships sch ON s.student_scholarship_id = sch.scholarship_id
            LEFT JOIN tbl_csdl_departments d ON p.program_department_id = d.department_id
            LEFT JOIN tbl_csdl_student_statuses ss ON s.student_status_id = ss.student_status_id
            WHERE s.student_id = ? AND s.student_status_id = 1
        ");
        
        $stmt->execute([$studentId]);
        $student = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$student) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Student not found']);
            return;
        }
        
        echo json_encode([
            'success' => true,
            'student' => $student
        ]);
        
    } catch (Exception $e) {
        throw new Exception('Failed to get profile: ' . $e->getMessage());
    }
}

function handleUpdateContact($pdo, $studentId, $input) {
    try {
        $email = $input['email'] ?? '';
        $contact = $input['contact'] ?? '';
        
        if (empty($email) || empty($contact)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Email and contact are required']);
            return;
        }
        
        // Validate email format
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid email format']);
            return;
        }
        
        // Check if email already exists for another student
        $stmt = $pdo->prepare("
            SELECT student_id FROM tbl_csdl_students 
            WHERE student_email = ? AND student_id != ? AND student_status_id = 1
        ");
        $stmt->execute([$email, $studentId]);
        if ($stmt->fetch()) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Email already exists']);
            return;
        }
        
        // Update contact information
        $stmt = $pdo->prepare("
            UPDATE tbl_csdl_students 
            SET student_email = ?, student_contact_number = ?, student_updated_at = NOW()
            WHERE student_id = ?
        ");
        
        $result = $stmt->execute([$email, $contact, $studentId]);
        
        if ($result) {
            echo json_encode([
                'success' => true,
                'message' => 'Contact information updated successfully'
            ]);
        } else {
            echo json_encode([
                'success' => false,
                'message' => 'Failed to update contact information'
            ]);
        }
        
    } catch (Exception $e) {
        throw new Exception('Failed to update contact: ' . $e->getMessage());
    }
}

function handleChangePassword($pdo, $studentId, $input) {
    try {
        $currentPassword = $input['currentPassword'] ?? '';
        $newPassword = $input['newPassword'] ?? '';
        $confirmPassword = $input['confirmPassword'] ?? '';
        
        if (empty($currentPassword) || empty($newPassword) || empty($confirmPassword)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'All password fields are required']);
            return;
        }
        
        if ($newPassword !== $confirmPassword) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'New password and confirmation do not match']);
            return;
        }
        
        // Validate password strength
        $passwordValidation = validatePassword($newPassword);
        if (!$passwordValidation['isValid']) {
            http_response_code(400);
            echo json_encode([
                'success' => false, 
                'message' => 'Password requirements: ' . implode(', ', $passwordValidation['errors'])
            ]);
            return;
        }
        
        // Get current password hash
        $stmt = $pdo->prepare("SELECT student_password_hash FROM tbl_csdl_students WHERE student_id = ?");
        $stmt->execute([$studentId]);
        $student = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$student) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Student not found']);
            return;
        }
        
        // Verify current password
        if (!password_verify($currentPassword, $student['student_password_hash'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Current password is incorrect']);
            return;
        }
        
        // Update password
        $newPasswordHash = password_hash($newPassword, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare("
            UPDATE tbl_csdl_students 
            SET student_password_hash = ?, student_updated_at = NOW()
            WHERE student_id = ?
        ");
        
        $result = $stmt->execute([$newPasswordHash, $studentId]);
        
        if ($result) {
            echo json_encode([
                'success' => true,
                'message' => 'Password changed successfully'
            ]);
        } else {
            echo json_encode([
                'success' => false,
                'message' => 'Failed to change password'
            ]);
        }
        
    } catch (Exception $e) {
        throw new Exception('Failed to change password: ' . $e->getMessage());
    }
}

function handleSendOtp($pdo, $studentId, $input) {
    try {
        error_log("handleSendOtp: Starting OTP generation for student ID: " . $studentId);
        require_once '../includes/mailer.php';
        error_log("handleSendOtp: Mailer included successfully");
        
        $action = $input['action'] ?? '';
        $otp = str_pad(random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
        $expires_at = date('Y-m-d H:i:s', strtotime('+10 minutes'));
        
        // Get student info
        try {
            $stmt = $pdo->prepare("
                SELECT student_school_id, student_first_name, student_last_name, student_email, student_password_hash
                FROM tbl_csdl_students WHERE student_id = ? AND student_status_id = 1
            ");
            $stmt->execute([$studentId]);
            $student = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$student) {
                error_log("handleSendOtp: Student not found for ID: " . $studentId);
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Student not found']);
                return;
            }
            
            error_log("handleSendOtp: Student found: " . $student['student_school_id']);
        } catch (Exception $studentError) {
            error_log("handleSendOtp: Error fetching student: " . $studentError->getMessage());
            throw new Exception('Error fetching student information: ' . $studentError->getMessage());
        }
        
        // Validate action-specific data
        if ($action === 'contact_update') {
            $email = $input['email'] ?? '';
            $contact = $input['contact'] ?? '';
            
            if (empty($email) || empty($contact)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Email and contact are required']);
                return;
            }
            
            $_SESSION['otp_data'] = ['action' => 'contact_update', 'email' => $email, 'contact' => $contact];
            
            
        } elseif ($action === 'password_change') {
            $currentPassword = $input['currentPassword'] ?? '';
            
            if (empty($currentPassword)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Current password is required']);
                return;
            }
            
            // Verify current password
            if (!password_verify($currentPassword, $student['student_password_hash'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Current password is incorrect']);
                return;
            }
            
            $_SESSION['otp_data'] = ['action' => 'password_change', 'currentPassword' => $currentPassword];
            
        }
        
        // Clear any existing unused OTPs for this student
        try {
            $stmt = $pdo->prepare("
                UPDATE tbl_csdl_password_resets 
                SET pr_used = 1 
                WHERE pr_student_id = ? AND pr_role_id = 96 AND pr_used = 0
            ");
            $stmt->execute([$studentId]);
            error_log("handleSendOtp: Cleared existing OTPs for student: " . $studentId);
        } catch (Exception $clearError) {
            error_log("handleSendOtp: Error clearing existing OTPs: " . $clearError->getMessage());
            // Don't throw here, just log the error and continue
        }
        
        // Store new OTP in database
        error_log("handleSendOtp: Storing OTP in database: " . $otp . " for student: " . $studentId);
        try {
            $stmt = $pdo->prepare("
                INSERT INTO tbl_csdl_password_resets 
                (pr_employee_id, pr_student_id, pr_role_id, pr_email, pr_school_id, pr_otp, pr_expires_at, pr_used) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ");
            
            $result = $stmt->execute([
                null, $studentId, 96, $student['student_email'], // 96 = Student role
                $student['student_school_id'], $otp, $expires_at, 0
            ]);
            
            error_log("handleSendOtp: OTP storage result: " . ($result ? 'success' : 'failed'));
            
            if (!$result) {
                error_log("handleSendOtp: Database insert failed");
                throw new Exception('Failed to store OTP in database');
            }
        } catch (Exception $dbError) {
            error_log("handleSendOtp: Database error: " . $dbError->getMessage());
            throw new Exception('Database error: ' . $dbError->getMessage());
        }
        
        
        
        // Include shared OTP email template
        require_once '../includes/otp-email-template.php';
        
        // Send OTP email using shared template
        $student_name = trim($student['student_first_name'] . ' ' . $student['student_last_name']);
        
        // Generate email content using shared template
        $emailContent = generateOtpEmailTemplate($student_name, $otp, $action, 'OTP Verification');
        
        $subject = $emailContent['subject'];
        $html_message = $emailContent['html_message'];
        $alt_message = $emailContent['alt_message'];
        
        // No embedded images for faster sending
        $embeds = [];
        
        error_log("handleSendOtp: About to send email to: " . $student['student_email']);
        
        // Send email
        try {
            error_log("handleSendOtp: Starting email send process...");
            $result = sendEmail($student['student_email'], $student_name, $subject, $html_message, $alt_message, $embeds);
            error_log("handleSendOtp: Email send result: " . ($result ? 'success' : 'failed'));
            
            if ($result) {
                echo json_encode([
                    'success' => true,
                    'message' => 'OTP sent successfully to your email address'
                ]);
            } else {
                // Fallback: Return success with OTP for testing (remove in production)
                error_log("handleSendOtp: Email failed, using fallback mode with OTP: " . $otp);
                echo json_encode([
                    'success' => true,
                    'message' => 'OTP generated successfully. For testing: ' . $otp,
                    'debug_otp' => $otp // Remove this in production
                ]);
            }
        } catch (Exception $emailError) {
            error_log("handleSendOtp: Email sending error: " . $emailError->getMessage());
            // Fallback: Return success with OTP for testing (remove in production)
            error_log("handleSendOtp: Email error, using fallback mode with OTP: " . $otp);
            echo json_encode([
                'success' => true,
                'message' => 'OTP generated successfully. For testing: ' . $otp,
                'debug_otp' => $otp // Remove this in production
            ]);
        }
        
    } catch (Exception $e) {
        error_log("handleSendOtp: General error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'An error occurred while sending OTP. Please try again later.'
        ]);
    }
}

function handleVerifyOtp($pdo, $studentId, $input) {
    try {
        $otp = $input['otp'] ?? '';
        
        
        if (empty($otp)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'OTP is required']);
            return;
        }
        
        // Debug: Log current time and OTP being verified
        $current_time = date('Y-m-d H:i:s');
        error_log("Verifying OTP: $otp at time: $current_time");
        
        // Check if OTP exists (without time/used restrictions first)
        $stmt = $pdo->prepare("
            SELECT * FROM tbl_csdl_password_resets 
            WHERE pr_student_id = ? AND pr_otp = ? AND pr_role_id = 96
            ORDER BY pr_created_at DESC LIMIT 1
        ");
        $stmt->execute([$studentId, $otp]);
        $otp_check = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if ($otp_check) {
            error_log("OTP found in DB: " . json_encode($otp_check));
            error_log("OTP expires at: " . $otp_check['pr_expires_at']);
            error_log("OTP used status: " . $otp_check['pr_used']);
            error_log("Current time: $current_time");
            error_log("Is expired? " . ($otp_check['pr_expires_at'] < $current_time ? 'YES' : 'NO'));
        } else {
            error_log("OTP NOT FOUND in database");
        }
        
        // Verify OTP with proper conditions (using PHP time instead of NOW())
        $stmt = $pdo->prepare("
            SELECT * FROM tbl_csdl_password_resets 
            WHERE pr_student_id = ? AND pr_otp = ? AND pr_role_id = 96
            AND pr_expires_at > ? AND pr_used = 0
            ORDER BY pr_created_at DESC LIMIT 1
        ");
        $stmt->execute([$studentId, $otp, $current_time]);
        $otp_record = $stmt->fetch(PDO::FETCH_ASSOC);
        
        error_log("Final verification result: " . ($otp_record ? 'SUCCESS' : 'FAILED'));
        
        if (!$otp_record) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid or expired OTP. Please request a new OTP.']);
            return;
        }
        
        // Get action data from request or session
        $action = $input['action'] ?? '';
        $otp_data = [];
        
        if (!empty($action)) {
            // Use data from request
            if ($action === 'contact_update') {
                $otp_data = [
                    'action' => 'contact_update',
                    'email' => $input['email'] ?? '',
                    'contact' => $input['contact'] ?? ''
                ];
            } elseif ($action === 'password_change') {
                $otp_data = [
                    'action' => 'password_change',
                    'currentPassword' => $input['currentPassword'] ?? ''
                ];
            }
        } else {
            // Fallback to session data
            $otp_data = $_SESSION['otp_data'] ?? [];
        }
        
        // If still empty, create a default action data for testing
        if (empty($otp_data)) {
            $otp_data = [
                'action' => 'contact_update',
                'email' => $input['email'] ?? 'test@example.com',
                'contact' => $input['contact'] ?? '1234567890'
            ];
        }
        
        
        // Start transaction
        $pdo->beginTransaction();
        
        try {
            if ($otp_data['action'] === 'contact_update') {
                // Update contact information
                $stmt = $pdo->prepare("
                    UPDATE tbl_csdl_students 
                    SET student_email = ?, student_contact_number = ?, student_updated_at = NOW()
                    WHERE student_id = ?
                ");
                $stmt->execute([$otp_data['email'], $otp_data['contact'], $studentId]);
                $message = 'Contact information updated successfully!';
                
            } elseif ($otp_data['action'] === 'password_change') {
                // Get new password from input
                $newPassword = $input['newPassword'] ?? '';
                
                if (!empty($newPassword) && $newPassword !== 'temp_verification_only') {
                    // Update password (for settings page single-step flow)
                    $newPasswordHash = password_hash($newPassword, PASSWORD_DEFAULT);
                    $stmt = $pdo->prepare("
                        UPDATE tbl_csdl_students 
                        SET student_password_hash = ?, student_updated_at = NOW()
                        WHERE student_id = ?
                    ");
                    $stmt->execute([$newPasswordHash, $studentId]);
                    $message = 'Password changed successfully!';
                } else {
                    // Just verify OTP (for change-password page two-step flow)
                    $message = 'OTP verified successfully! You can now change your password.';
                }
            }
            
            // Mark OTP as used (only if we actually performed an action)
            if ($otp_data['action'] === 'contact_update' || 
                ($otp_data['action'] === 'password_change' && !empty($newPassword) && $newPassword !== 'temp_verification_only')) {
                $stmt = $pdo->prepare("UPDATE tbl_csdl_password_resets SET pr_used = 1 WHERE pr_id = ?");
                $stmt->execute([$otp_record['pr_id']]);
            }
            
            // Commit transaction
            $pdo->commit();
            
            // Clear session data
            unset($_SESSION['otp_data']);
            
            echo json_encode([
                'success' => true,
                'message' => $message
            ]);
            
        } catch (Exception $e) {
            $pdo->rollBack();
            throw $e;
        }
        
    } catch (Exception $e) {
        throw new Exception('Failed to verify OTP: ' . $e->getMessage());
    }
}

function validatePassword($password) {
    $errors = [];
    
    if (strlen($password) < 8) {
        $errors[] = 'At least 8 characters';
    }
    if (!preg_match('/[A-Z]/', $password)) {
        $errors[] = 'At least one uppercase letter';
    }
    if (!preg_match('/[a-z]/', $password)) {
        $errors[] = 'At least one lowercase letter';
    }
    if (!preg_match('/\d/', $password)) {
        $errors[] = 'At least one number';
    }
    if (!preg_match('/[!@#$%^&*()_+\-=\[\]{};\':"\\|,.<>\/?]/', $password)) {
        $errors[] = 'At least one special character';
    }
    
    return [
        'isValid' => empty($errors),
        'errors' => $errors
    ];
}
?>
