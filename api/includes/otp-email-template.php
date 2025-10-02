<?php
/**
 * Shared OTP Email Template Function
 * Used by both forgot password and settings APIs for consistency
 */

function generateOtpEmailTemplate($student_name, $otp, $action, $subject_prefix = 'OTP Verification') {
    $subject = $subject_prefix . ' - PHINMA Cagayan de Oro College';
    
    // Determine action description
    $action_description = '';
    switch ($action) {
        case 'contact_update':
            $action_description = 'update your contact information';
            break;
        case 'password_change':
            $action_description = 'change your password';
            break;
        case 'forgot_password':
            $action_description = 'reset your password';
            break;
        default:
            $action_description = 'verify your identity';
            break;
    }
    
    // Simplified HTML email template (no complex styling to prevent timeout)
    $html_message = '
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f8f9fa;">
        <div style="background: white; border-radius: 8px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="background: #03600f; color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                    <h1 style="margin: 0; font-size: 24px;">' . htmlspecialchars($subject_prefix) . '</h1>
                    <p style="margin: 10px 0 0; opacity: 0.9;">Center for Student Development and Leadership</p>
                </div>
            </div>
            
            <h2 style="color: #03600f; margin-top: 0;">Hello ' . htmlspecialchars($student_name) . '!</h2>
            
            <p>You have requested to ' . $action_description . '. Please use the One-Time Password (OTP) below to verify your identity:</p>
            
            <div style="background: #f8f9fa; border: 2px dashed #03600f; border-radius: 8px; padding: 30px; text-align: center; margin: 30px 0;">
                <div style="font-size: 18px; color: #666; margin-bottom: 10px;">Your Verification Code:</div>
                <div style="font-size: 36px; font-weight: bold; color: #03600f; letter-spacing: 8px; margin: 20px 0; font-family: monospace;">' . $otp . '</div>
                <p style="margin: 0; color: #666; font-size: 14px;">This code expires in 10 minutes</p>
            </div>
            
            <div style="background: #e3f2fd; border-left: 4px solid #2196f3; padding: 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                <h3 style="margin: 0 0 10px; color: #1976d2; font-size: 16px;">How to use this OTP:</h3>
                <ul style="margin: 0; padding-left: 20px;">
                    <li style="margin-bottom: 5px; color: #555;">Enter the 6-digit code in the verification field</li>
                    <li style="margin-bottom: 5px; color: #555;">The code will be automatically verified when entered</li>
                    <li style="margin-bottom: 5px; color: #555;">Do not share this code with anyone</li>
                    <li style="margin-bottom: 5px; color: #555;">If you didn\'t request this, please ignore this email</li>
                </ul>
            </div>
            
            <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 15px; margin: 20px 0; color: #856404;">
                <strong style="color: #d63031;">Security Notice:</strong> This OTP is valid for 10 minutes only. If you need a new code, please request another OTP from your ' . ($action === 'forgot_password' ? 'forgot password page' : 'settings page') . '.
            </div>
            
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e9ecef;">
                <p style="margin: 0; color: #666; font-size: 12px;">
                    <strong>PHINMA Cagayan de Oro College</strong><br>
                    Center for Student Development and Leadership<br>
                    Student Loan Management System
                </p>
                <p style="margin-top: 15px; font-size: 11px; color: #999;">
                    This is an automated message. Please do not reply to this email.
                </p>
            </div>
        </div>
    </div>';
    
    $alt_message = $subject_prefix . " - PHINMA Cagayan de Oro College\n\nHello " . $student_name . "!\n\nYou have requested to " . $action_description . ". Please use the One-Time Password (OTP) below to verify your identity:\n\nYour Verification Code: " . $otp . "\n\nThis code expires in 10 minutes.\n\nHow to use this OTP:\n- Enter the 6-digit code in the verification field\n- The code will be automatically verified when entered\n- Do not share this code with anyone\n- If you didn't request this, please ignore this email\n\nSecurity Notice: This OTP is valid for 10 minutes only. If you need a new code, please request another OTP from your " . ($action === 'forgot_password' ? 'forgot password page' : 'settings page') . ".\n\nPHINMA Cagayan de Oro College\nCenter for Student Development and Leadership\nStudent Loan Management System\n\nThis is an automated message. Please do not reply to this email.";
    
    return [
        'subject' => $subject,
        'html_message' => $html_message,
        'alt_message' => $alt_message
    ];
}
?>
