<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit(0); }

require_once '../config/connection-pdo.php';
require_once '../includes/mailer.php';
require_once '../includes/otp-email-template.php';

function ensurePasswordResetsTable($db){
    $db->exec("CREATE TABLE IF NOT EXISTS tbl_csdl_password_resets (
        pr_id INT AUTO_INCREMENT PRIMARY KEY,
        pr_employee_id INT NULL,
        pr_student_id INT NULL,
        pr_role_id INT NOT NULL,
        pr_email VARCHAR(255) NOT NULL,
        pr_school_id VARCHAR(100) NULL,
        pr_otp VARCHAR(10) NOT NULL,
        pr_expires_at DATETIME NOT NULL,
        pr_used TINYINT(1) NOT NULL DEFAULT 0,
        pr_created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (pr_email), INDEX (pr_school_id), INDEX (pr_role_id),
        FOREIGN KEY (pr_role_id) REFERENCES tbl_csdl_roles(role_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
}

function generateOtp(){ return str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT); }

try{
    $db = getConnection();
    ensurePasswordResetsTable($db);

    $action = $_GET['action'] ?? '';
    $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

    if ($action === 'request') {
        session_start();
        $identifier = trim($input['identifier'] ?? ''); // email or school_id
        if ($identifier === '') throw new Exception('Please provide your email or school ID.');

        // Try match staff by email or school_id
        $user = null; $student = null; $role = null; $email = null; $schoolId = null;
        // Staff by email
        $stmt = $db->prepare("SELECT employee_id, employee_first_name, employee_last_name, employee_email, employee_school_id, employee_role_id FROM tbl_csdl_employees WHERE employee_email = ?");
        $stmt->execute([$identifier]);
        $user = $stmt->fetch();
        if (!$user) {
            // Staff by school_id
            $stmt = $db->prepare("SELECT employee_id, employee_first_name, employee_last_name, employee_email, employee_school_id, employee_role_id FROM tbl_csdl_employees WHERE employee_school_id = ?");
            $stmt->execute([$identifier]);
            $user = $stmt->fetch();
        }
        if ($user) {
            $role = 'staff';
            $roleId = $user['employee_role_id'] ?? 100; // Default to CSDL Admin if not set
            $email = $user['employee_email'];
            $schoolId = $user['employee_school_id'];
        } else {
            // Try student by email or school_id
            $s = $db->prepare("SELECT student_id, student_first_name, student_last_name, student_email, student_school_id, student_role_id FROM tbl_csdl_students WHERE student_email = ?");
            $s->execute([$identifier]);
            $student = $s->fetch();
            if (!$student) {
                $s = $db->prepare("SELECT student_id, student_first_name, student_last_name, student_email, student_school_id, student_role_id FROM tbl_csdl_students WHERE student_school_id = ?");
                $s->execute([$identifier]);
                $student = $s->fetch();
            }
            if ($student) {
                $role = 'student';
                $roleId = $student['student_role_id'] ?? 96; // Default to Student role if not set
                $email = $student['student_email'];
                $schoolId = $student['student_school_id'];
            }
        }

        if (!$role || !$email) throw new Exception('Account not found. Please check your email or school ID.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new Exception('Your account does not have a valid email on file. Contact admin.');

        $otp = generateOtp();

        // Store expiration using database time to avoid PHP/DB timezone drift
        $ins = $db->prepare("INSERT INTO tbl_csdl_password_resets (pr_employee_id, pr_student_id, pr_role_id, pr_email, pr_school_id, pr_otp, pr_expires_at, pr_used) VALUES (?,?,?,?,?,?,DATE_ADD(NOW(), INTERVAL 10 MINUTE),0)");
        $ins->execute([
            $role==='staff' ? $user['employee_id'] : null,
            $role==='student' ? $student['student_id'] : null,
            $roleId,
            $email,
            $schoolId,
            $otp
        ]);

        $name = $role==='staff' ? trim(($user['employee_first_name']??'').' '.($user['employee_last_name']??'')) : trim(($student['student_first_name']??'').' '.($student['student_last_name']??''));
        
        // Generate email content using shared template
        $emailContent = generateOtpEmailTemplate($name, $otp, 'forgot_password', 'Password Reset OTP');
        
        $subject = $emailContent['subject'];
        $html = $emailContent['html_message'];
        $alt_message = $emailContent['alt_message'];
        
        // No embedded images for faster sending
        $embeds = [];
        
        $sendRes = sendEmail($email, $name, $subject, $html, $alt_message, $embeds);
        if (!$sendRes['success']) throw new Exception($sendRes['message'] ?? 'Failed to send email');

        // Set SameSite=None cookies handling via CORS headers already set by apiService; ensure credentials are honored
        echo json_encode(['success'=>true,'message'=>'OTP sent to your email.']);
        return;
    }

    if ($action === 'verify') {
        // Prefer session-bound verification (like student settings flow); fall back to identifier if needed
        $identifier = trim($input['identifier'] ?? '');
        $otp = trim($input['otp'] ?? '');
        if ($otp === '') throw new Exception('OTP is required.');

        if (session_status() !== PHP_SESSION_ACTIVE) { session_start(); }
        $row = null;
        $sessionUserId = $_SESSION['user_id'] ?? null;
        $sessionRoleId = (int)($_SESSION['role_id'] ?? 0);
        if ($sessionUserId) {
            if ($sessionRoleId === 96) {
                $qS = $db->prepare("SELECT * FROM tbl_csdl_password_resets WHERE pr_student_id = ? AND pr_otp = ? AND pr_used = 0 AND pr_expires_at >= NOW() ORDER BY pr_id DESC LIMIT 1");
                $qS->execute([$sessionUserId, $otp]);
                $row = $qS->fetch();
            } else {
                $qS = $db->prepare("SELECT * FROM tbl_csdl_password_resets WHERE pr_employee_id = ? AND pr_otp = ? AND pr_used = 0 AND pr_expires_at >= NOW() ORDER BY pr_id DESC LIMIT 1");
                $qS->execute([$sessionUserId, $otp]);
                $row = $qS->fetch();
            }
        }

        // If no row found via session, try identifier match (email/school_id)
        if (!$row && $identifier !== '') {
            $q = $db->prepare("SELECT * FROM tbl_csdl_password_resets WHERE (pr_email = ? OR pr_school_id = ?) AND pr_otp = ? AND pr_used = 0 AND pr_expires_at >= NOW() ORDER BY pr_id DESC LIMIT 1");
            $q->execute([$identifier, $identifier, $otp]);
            $row = $q->fetch();
        }

        if (!$row) {
            // Last-resort A: by session user (if available)
            if (session_status() !== PHP_SESSION_ACTIVE) { session_start(); }
            $sessionUserId = $_SESSION['user_id'] ?? null;
            $sessionRoleId = (int)($_SESSION['role_id'] ?? 0);
            if ($sessionUserId) {
                $q3 = $db->prepare("SELECT * FROM tbl_csdl_password_resets WHERE pr_otp = ? AND pr_used = 0 AND pr_expires_at >= NOW() ORDER BY pr_id DESC LIMIT 1");
                $q3->execute([$otp]);
                $tmp = $q3->fetch();
                if ($tmp) {
                    if ($sessionRoleId === 96 && (int)$tmp['pr_student_id'] === (int)$sessionUserId) { $row = $tmp; }
                    if ($sessionRoleId !== 96 && (int)$tmp['pr_employee_id'] === (int)$sessionUserId) { $row = $tmp; }
                }
            }
        }

        if (!$row && $identifier !== '') {
            // Last-resort B: match by OTP then validate identifier matches row's email/school id
            $q4 = $db->prepare("SELECT * FROM tbl_csdl_password_resets WHERE pr_otp = ? AND pr_used = 0 AND pr_expires_at >= NOW() ORDER BY pr_id DESC LIMIT 1");
            $q4->execute([$otp]);
            $tmp2 = $q4->fetch();
            if ($tmp2 && ($tmp2['pr_email'] === $identifier || $tmp2['pr_school_id'] === $identifier)) { $row = $tmp2; }
        }

        if (!$row) throw new Exception('Invalid OTP.');
        // At this point, row is guaranteed unexpired via SQL
        // Mark OTP as used to prevent reuse
        $upd = $db->prepare("UPDATE tbl_csdl_password_resets SET pr_used = 1 WHERE pr_id = ?");
        $upd->execute([$row['pr_id']]);
        echo json_encode(['success'=>true,'message'=>'OTP verified.']);
        return;
    }

    if ($action === 'reset') {
        $identifier = trim($input['identifier'] ?? '');
        $otp = trim($input['otp'] ?? '');
        $newPassword = (string)($input['new_password'] ?? '');
        if ($identifier === '' || $otp === '' || $newPassword === '') throw new Exception('All fields are required.');
        if (strlen($newPassword) < 6) throw new Exception('Password must be at least 6 characters.');
        $q = $db->prepare("SELECT * FROM tbl_csdl_password_resets WHERE (pr_email = ? OR pr_school_id = ?) AND pr_otp = ? AND pr_used = 0 ORDER BY pr_id DESC LIMIT 1");
        $q->execute([$identifier, $identifier, $otp]);
        $row = $q->fetch();
        if (!$row) throw new Exception('Invalid OTP.');
        if (strtotime($row['pr_expires_at']) < time()) throw new Exception('OTP has expired.');

        $hash = password_hash($newPassword, PASSWORD_DEFAULT);
        if ($row['pr_role_id'] != 96 && $row['pr_employee_id']) { // Not student role (96) = staff
            $u = $db->prepare("UPDATE tbl_csdl_employees SET employee_password_hash = ? WHERE employee_id = ?");
            $u->execute([$hash, $row['pr_employee_id']]);
        } else if ($row['pr_role_id'] == 96 && $row['pr_student_id']) { // Student role (96)
            $u = $db->prepare("UPDATE tbl_csdl_students SET student_password_hash = ? WHERE student_id = ?");
            $u->execute([$hash, $row['pr_student_id']]);
        } else {
            throw new Exception('Account not found for reset.');
        }

        $m = $db->prepare("UPDATE tbl_csdl_password_resets SET pr_used = 1 WHERE pr_id = ?");
        $m->execute([$row['pr_id']]);

        echo json_encode(['success'=>true,'message'=>'Password has been reset. You can now log in.']);
        return;
    }

    throw new Exception('Invalid action');
}catch(Exception $e){
    http_response_code(400);
    echo json_encode(['success'=>false,'message'=>$e->getMessage()]);
}
?>


