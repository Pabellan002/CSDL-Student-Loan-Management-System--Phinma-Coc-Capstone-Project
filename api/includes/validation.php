<?php
function validateSchoolId($schoolId) {
    $schoolId = trim($schoolId);
    
    // School ID format: XX-XXXX-XXXXX (e.g., 02-2020-00001)
    if (!preg_match('/^\d{2}-\d{4}-\d{5}$/', $schoolId)) {
        throw new Exception('Invalid School ID format. Expected format: XX-XXXX-XXXXX');
    }
    
    return $schoolId;
}

function validatePassword($password) {
    if (strlen($password) < 6) {
        throw new Exception('Password must be at least 6 characters long');
    }
    return $password;
}

function validateEmail($email) {
    $email = trim($email);
    
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new Exception('Invalid email address format');
    }
    
    return $email;
}

/**
 * Sanitize text input
 */
function sanitizeText($text, $maxLength = 255) {
    $text = trim($text);
    $text = htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
    
    if (strlen($text) > $maxLength) {
        throw new Exception("Text exceeds maximum length of {$maxLength} characters");
    }
    
    return $text;
}

/**
 * Validate numeric input
 */
function validateNumeric($value, $min = null, $max = null) {
    if (!is_numeric($value)) {
        throw new Exception('Value must be numeric');
    }
    
    $value = (float) $value;
    
    if ($min !== null && $value < $min) {
        throw new Exception("Value must be at least {$min}");
    }
    
    if ($max !== null && $value > $max) {
        throw new Exception("Value must be no more than {$max}");
    }
    
    return $value;
}

/**
 * Validate OTP code
 */
function validateOTP($otp) {
    $otp = trim($otp);
    
    if (!preg_match('/^\d{6}$/', $otp)) {
        throw new Exception('OTP must be exactly 6 digits');
    }
    
    return $otp;
}

/**
 * CSRF Token generation and validation
 */
function generateCSRFToken() {
    if (!isset($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function validateCSRFToken($token) {
    if (!isset($_SESSION['csrf_token']) || $token !== $_SESSION['csrf_token']) {
        throw new Exception('Invalid CSRF token');
    }
    return true;
}

/**
 * Rate limiting for login attempts
 */
function checkRateLimit($ipAddress, $action = 'login', $maxAttempts = 5, $timeWindow = 900) {
    // This would typically use Redis or database
    // For now, we'll implement a simple file-based rate limiting
    
    $rateLimitFile = sys_get_temp_dir() . '/rate_limit_' . md5($ipAddress . $action) . '.txt';
    $currentTime = time();
    
    if (file_exists($rateLimitFile)) {
        $data = json_decode(file_get_contents($rateLimitFile), true);
        
        // Clean old attempts
        $data['attempts'] = array_filter($data['attempts'], function($timestamp) use ($currentTime, $timeWindow) {
            return ($currentTime - $timestamp) < $timeWindow;
        });
        
        if (count($data['attempts']) >= $maxAttempts) {
            throw new Exception('Too many attempts. Please try again later.');
        }
    } else {
        $data = ['attempts' => []];
    }
    
    // Add current attempt
    $data['attempts'][] = $currentTime;
    file_put_contents($rateLimitFile, json_encode($data));
    
    return true;
}
?>
