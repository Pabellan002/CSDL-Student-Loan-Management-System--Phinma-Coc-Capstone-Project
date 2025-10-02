// CSDL Student Loan Management System - Reset Password JavaScript

document.addEventListener('DOMContentLoaded', function() {
    setupFormValidation();
    setupOTPInput();
    
    // Focus on OTP input
    document.getElementById('otpInput').focus();
});

const setupFormValidation = () => {
    const resetForm = document.getElementById('resetForm');
    if (!resetForm) return;
    
    resetForm.addEventListener('submit', handleResetPassword);
};

const setupOTPInput = () => {
    const otpInput = document.getElementById('otpInput');
    if (!otpInput) return;
    
    // Only allow numbers and limit to 6 digits
    otpInput.addEventListener('input', function(e) {
        this.value = this.value.replace(/[^0-9]/g, '').substring(0, 6);
    });
};

const handleResetPassword = async (e) => {
    e.preventDefault();
    
    const otp = document.getElementById('otpInput').value.trim();
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    // Get school ID from URL parameter
    const urlParams = new URLSearchParams(window.location.search);
    const schoolId = urlParams.get('school_id');
    
    if (!schoolId) {
        showAlert('error', 'School ID not found. Please go back to forgot password page.');
        return;
    }
    
    // Validation
    if (!otp || !newPassword || !confirmPassword) {
        showAlert('error', 'Please fill in all fields.');
        return;
    }
    
    if (otp.length !== 6) {
        showAlert('error', 'Please enter a valid 6-digit OTP.');
        return;
    }
    
    if (newPassword.length < 6) {
        showAlert('error', 'Password must be at least 6 characters long.');
        return;
    }
    
    if (newPassword !== confirmPassword) {
        showAlert('error', 'Passwords do not match.');
        return;
    }
    
    try {
        const response = await axios.post('/api/auth/reset_password.php', {
            school_id: schoolId,
            otp: otp,
            new_password: newPassword
        });
        
        if (response.data.success) {
            showAlert('success', 'Password reset successfully! Redirecting to login...');
            
            setTimeout(() => {
                window.location.href = 'login.html?message=password_changed';
            }, 2000);
        } else {
            showAlert('error', response.data.message || 'Password reset failed.');
        }
    } catch (error) {
        console.error('Reset password error:', error);
        
        if (error.response) {
            showAlert('error', error.response.data.message || 'Password reset failed.');
        } else {
            showAlert('error', 'Network error. Please try again.');
        }
    }
};

const showAlert = (type, message) => {
    const alertContainer = document.getElementById('alertContainer');
    const alertClass = type === 'error' ? 'alert-danger' : 'alert-success';
    
    alertContainer.innerHTML = `
        <div class="alert ${alertClass} alert-dismissible fade show" role="alert">
            <i class="bi bi-${type === 'error' ? 'exclamation-triangle' : 'check-circle'} me-2"></i>
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    `;
};

