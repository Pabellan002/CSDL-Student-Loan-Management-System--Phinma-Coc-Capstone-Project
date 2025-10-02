<?php
// PHPMailer helper wrapper. Requires Composer autoload with phpmailer/phpmailer installed.
// Configure SMTP via environment variables or hardcoded defaults below.

// Attempt to load Composer autoloader if available
$composerAutoload = __DIR__ . '/../../vendor/autoload.php';
if (file_exists($composerAutoload)) {
    require_once $composerAutoload;
}

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception as PHPMailerException;

function getEnvOrDefault($key, $default = '') {
    $val = getenv($key);
    return ($val === false || $val === null || $val === '') ? $default : $val;
}

function sendEmail($toEmail, $toName, $subject, $htmlBody, $altBody = '', $embeds = []) {
    if (!class_exists('PHPMailer\\PHPMailer\\PHPMailer')) {
        error_log('PHPMailer not found. Install via Composer: composer require phpmailer/phpmailer');
        return [ 'success' => false, 'message' => 'Email service not configured. Please contact administrator.' ];
    }

    $smtpHost = getEnvOrDefault('SMTP_HOST', 'smtp.gmail.com');
    $smtpUser = getEnvOrDefault('SMTP_USERNAME', '');
    $smtpPass = getEnvOrDefault('SMTP_PASSWORD', '');
    $smtpPort = (int) getEnvOrDefault('SMTP_PORT', '587');
    $smtpFrom = getEnvOrDefault('SMTP_FROM', $smtpUser);
    $smtpFromName = getEnvOrDefault('SMTP_FROM_NAME', 'CSDL Student Loan');

    if ($smtpUser === '' || $smtpPass === '') {
        error_log('SMTP credentials missing. Set SMTP_USERNAME and SMTP_PASSWORD.');
        return [ 'success' => false, 'message' => 'Email service not configured. Please contact administrator.' ];
    }

    try {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host = $smtpHost;
        $mail->SMTPAuth = true;
        $mail->Username = $smtpUser;
        $mail->Password = $smtpPass;
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port = $smtpPort;
        
        // Optimize for speed
        $mail->SMTPKeepAlive = false;
        $mail->Timeout = 10; // 10 second timeout
        $mail->SMTPOptions = array(
            'ssl' => array(
                'verify_peer' => false,
                'verify_peer_name' => false,
                'allow_self_signed' => true
            )
        );

        $mail->setFrom($smtpFrom ?: $smtpUser, $smtpFromName);
        $mail->addAddress($toEmail, $toName ?: $toEmail);
        $mail->isHTML(true);
        $mail->Subject = $subject;
        // Add embedded images if provided
        if (is_array($embeds)) {
            foreach ($embeds as $em) {
                $path = $em['path'] ?? '';
                $cid = $em['cid'] ?? '';
                if ($path && $cid && file_exists($path)) {
                    try { $mail->addEmbeddedImage($path, $cid); } catch (Exception $e) { /* ignore embed errors */ }
                }
            }
        }
        $mail->Body = $htmlBody;
        $mail->AltBody = $altBody ?: strip_tags($htmlBody);

        $mail->send();
        return [ 'success' => true ];
    } catch (PHPMailerException $e) {
        error_log('PHPMailer send failed: ' . $e->getMessage());
        return [ 'success' => false, 'message' => 'Failed to send email. Please try again later.' ];
    } catch (Exception $e) {
        error_log('Email error: ' . $e->getMessage());
        return [ 'success' => false, 'message' => 'Failed to send email. Please try again later.' ];
    }
}

?>


