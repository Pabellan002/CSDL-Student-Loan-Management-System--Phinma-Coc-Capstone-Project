// Change Password Page - Simple and Clean
import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';
import ChangePasswordService from '../modules/students/changePasswordService.js';

class ChangePassword {
    constructor() {
        this.changePasswordService = new ChangePasswordService();
        this.init();
    }

    async init() {
        // Enforce session via shared SessionChecker
        try { const sc = new SessionChecker(); await sc.init(); } catch {}
        try {
            console.log('ChangePassword: Initializing...');
            
            // Session is enforced by SessionChecker; no local check required

            console.log('Session valid, initializing page...');
            
            // Initialize captcha
            this.changePasswordService.generateCaptcha();
            
            // Bind events
            this.bindEvents();
            
            console.log('ChangePassword: Initialization complete');
        } catch (e) {
            console.error('Change password init failed', e);
            window.location.href = '../auth/login.html';
        }
    }

    // Removed local checkSession; SessionChecker handles this globally

    generateCaptcha() {
        this.captcha.num1 = Math.floor(Math.random() * 10) + 1;
        this.captcha.num2 = Math.floor(Math.random() * 10) + 1;
        this.captcha.answer = this.captcha.num1 + this.captcha.num2;
        
        document.getElementById('captchaNum1').textContent = this.captcha.num1;
        document.getElementById('captchaNum2').textContent = this.captcha.num2;
        document.getElementById('captchaAnswer').value = '';
        
        // Reset validation styles
        this.resetCaptchaStyle('captchaAnswer');
    }

    bindEvents() {
        // Send OTP button (Step 1)
        const sendOtpBtn = document.getElementById('sendOtpBtn');
        if (sendOtpBtn) {
            sendOtpBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.handleSendOtp();
            });
        }

        // Back to Step 1 button
        const backToStep1Btn = document.getElementById('backToStep1');
        if (backToStep1Btn) {
            backToStep1Btn.addEventListener('click', () => {
                this.showStep1();
            });
        }

        // Password form (Step 2)
        const passwordForm = document.getElementById('passwordForm');
        if (passwordForm) {
            passwordForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handlePasswordChange();
            });
        }

        // Captcha refresh button
        const refreshBtn = document.getElementById('refreshCaptcha');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.changePasswordService.generateCaptcha();
            });
        }

        // OTP form
        const otpForm = document.getElementById('otpForm');
        if (otpForm) {
            otpForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleOtpVerification();
            });
        }

        // Resend OTP button
        const resendOtpBtn = document.getElementById('resendOtpBtn');
        if (resendOtpBtn) {
            resendOtpBtn.addEventListener('click', () => {
                this.handleResendOtp();
            });
        }

        // Password visibility toggles
        this.setupPasswordToggles();

        // Real-time captcha validation
        this.setupCaptchaValidation();

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                await this.handleLogout();
            });
        }
    }

    setupPasswordToggles() {
        const toggles = [
            { button: 'toggleCurrentPassword', input: 'currentPassword' },
            { button: 'toggleNewPassword', input: 'newPassword' },
            { button: 'toggleConfirmPassword', input: 'confirmPassword' }
        ];

        toggles.forEach(({ button, input }) => {
            const btn = document.getElementById(button);
            const inputEl = document.getElementById(input);
            
            if (btn && inputEl) {
                btn.addEventListener('click', () => {
                    const type = inputEl.type === 'password' ? 'text' : 'password';
                    inputEl.type = type;
                    btn.innerHTML = type === 'password' ? '<i class="bi bi-eye"></i>' : '<i class="bi bi-eye-slash"></i>';
                });
            }
        });
    }

    async handleSendOtp() {
        try {
            // Validate captcha first
            const captchaAnswer = parseInt(document.getElementById('captchaAnswer').value);
            if (captchaAnswer !== this.captcha.answer) {
                this.showCaptchaError('captchaAnswer');
                Swal.fire({
                    icon: 'error',
                    title: 'Wrong Captcha Answer',
                    text: 'Please solve the captcha correctly before proceeding.',
                    confirmButtonColor: '#dc3545'
                });
                this.changePasswordService.generateCaptcha(); // Generate new captcha
                return;
            }

            // Show loading state
            const sendBtn = document.getElementById('sendOtpBtn');
            const originalText = sendBtn.innerHTML;
            sendBtn.innerHTML = '<i class="bi bi-hourglass-split me-2"></i>Sending OTP...';
            sendBtn.disabled = true;

            // Send OTP for password change
            const response = await apiService.post('student/settings.php?action=send_otp', {
                action: 'password_change'
            }, {
                timeout: 15000 // Reduced timeout to 15 seconds
            });

            if (response?.success) {
                this.showOtpModal();
                this.showToast('Sending OTP...', 'success');
                this.showCaptchaSuccess('captchaAnswer');
                // start auto-resend countdown in modal title
                this.startAutoResendTimer();
            } else {
                this.showToast(response?.message || 'Failed to send OTP', 'error');
                this.changePasswordService.generateCaptcha(); // Generate new captcha on error
            }

        } catch (e) {
            console.error('Send OTP error:', e);
            if (e.code === 'ECONNABORTED') {
                this.showToast('Request timed out. Please try again.', 'error');
            } else if (e.message && e.message.includes('Network error')) {
                this.showToast('Network error. Please check your connection and try again.', 'error');
            } else {
                this.showToast('An error occurred. Please try again.', 'error');
            }
            this.changePasswordService.generateCaptcha(); // Generate new captcha on error
        } finally {
            // Reset button state
            const sendBtn = document.getElementById('sendOtpBtn');
            if (sendBtn) {
                sendBtn.innerHTML = '<i class="bi bi-envelope me-2"></i>Send OTP to Email';
                sendBtn.disabled = false;
            }
        }
    }

    async handlePasswordChange() {
        try {
            // Check if OTP is verified
            if (!this.otpVerified) {
                this.showToast('Please verify OTP first', 'error');
                return;
            }

            // Get form data
            const currentPassword = document.getElementById('currentPassword').value;
            const newPassword = document.getElementById('newPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

            // Validate form fields
            if (!currentPassword || !newPassword || !confirmPassword) {
                this.showToast('Please fill in all password fields', 'error');
                return;
            }

            // Validate password confirmation
            if (newPassword !== confirmPassword) {
                this.showToast('New password and confirmation do not match', 'error');
                return;
            }

            // Validate password strength
            const passwordValidation = this.validatePassword(newPassword);
            if (!passwordValidation.isValid) {
                this.showToast(`Password requirements: ${passwordValidation.errors.join(', ')}`, 'error');
                return;
            }

            // Show loading state
            const submitBtn = document.querySelector('#passwordForm button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<i class="bi bi-hourglass-split me-2"></i>Changing Password...';
            submitBtn.disabled = true;

            // Call API to change password
            const response = await apiService.post('student/settings.php?action=change_password', {
                currentPassword: currentPassword,
                newPassword: newPassword,
                confirmPassword: confirmPassword
            }, {
                timeout: 30000 // Increase timeout to 30 seconds
            });

            if (response?.success) {
                this.showToast('Password changed successfully!', 'success');
                
                // Clear form
                document.getElementById('passwordForm').reset();
                
                // Redirect to settings after 2 seconds
                setTimeout(() => {
                    window.location.href = 'settings.html';
                }, 2000);
            } else {
                this.showToast(response?.message || 'Failed to change password', 'error');
            }

        } catch (e) {
            console.error('Password change error:', e);
            if (e.code === 'ECONNABORTED') {
                this.showToast('Request timed out. Please try again.', 'error');
            } else if (e.message && e.message.includes('Network error')) {
                this.showToast('Network error. Please check your connection and try again.', 'error');
            } else {
                this.showToast('An error occurred. Please try again.', 'error');
            }
        } finally {
            // Reset button state
            const submitBtn = document.querySelector('#passwordForm button[type="submit"]');
            if (submitBtn) {
                submitBtn.innerHTML = '<i class="bi bi-shield-lock me-2"></i>Change Password';
                submitBtn.disabled = false;
            }
        }
    }

    showOtpModal() {
        const modal = new bootstrap.Modal(document.getElementById('otpModal'));
        modal.show();
    }

    hideOtpModal() {
        const modal = bootstrap.Modal.getInstance(document.getElementById('otpModal'));
        if (modal) {
            modal.hide();
        }
    }

    async handleOtpVerification() {
        try {
            const otpCode = document.getElementById('otpCode').value.trim();
            
            if (!otpCode || otpCode.length !== 6) {
                this.showToast('Please enter a valid 6-digit OTP', 'error');
                return;
            }

            const response = await apiService.post('student/settings.php?action=verify_otp', {
                otp: otpCode,
                action: 'password_change',
                currentPassword: 'temp_verification_only', // Temporary password for verification
                newPassword: 'temp_verification_only' // Temporary password for verification
            }, {
                timeout: 30000 // Increase timeout to 30 seconds
            });

            if (response?.success) {
                this.hideOtpModal();
                this.otpVerified = true;
                this.showToast('OTP verified successfully! You can now change your password.', 'success');
                
                // Show step 2 (password form)
                this.showStep2();
            } else {
                this.showToast(response?.message || 'Invalid or expired OTP', 'error');
            }

        } catch (e) {
            console.error('OTP verification error:', e);
            
            // Check if it's a 400 Bad Request (likely invalid OTP)
            if (e.response && e.response.status === 400) {
                this.showToast('OTP code is incorrect. Please check and try again.', 'error');
            } else if (e.code === 'ECONNABORTED') {
                this.showToast('Request timed out. Please try again.', 'error');
            } else if (e.message && e.message.includes('Network error')) {
                this.showToast('Network error. Please check your connection and try again.', 'error');
            } else {
                this.showToast('An error occurred during OTP verification. Please try again.', 'error');
            }
        }
    }

    async handleResendOtp() {
        try {
            const response = await apiService.post('student/settings.php?action=send_otp', {
                action: 'password_change'
            }, {
                timeout: 30000 // Increase timeout to 30 seconds
            });

            if (response?.success) {
                this.showToast('OTP resent to your email', 'success');
            } else {
                this.showToast(response?.message || 'Failed to resend OTP', 'error');
            }
        } catch (e) {
            console.error('Resend OTP error:', e);
            if (e.code === 'ECONNABORTED') {
                this.showToast('Request timed out. Please try again.', 'error');
            } else if (e.message && e.message.includes('Network error')) {
                this.showToast('Network error. Please check your connection and try again.', 'error');
            } else {
                this.showToast('An error occurred. Please try again.', 'error');
            }
        }
    }

    showStep1() {
        this.currentStep = 1;
        this.otpVerified = false;
        document.getElementById('step1').classList.remove('d-none');
        document.getElementById('step2').classList.add('d-none');
        this.changePasswordService.generateCaptcha(); // Generate new captcha
    }

    showStep2() {
        this.currentStep = 2;
        document.getElementById('step1').classList.add('d-none');
        document.getElementById('step2').classList.remove('d-none');
    }

    async handleLogout() {
        try {
            const response = await apiService.post('auth/logout.php');
            if (response?.success) {
                sessionStorage.clear();
                localStorage.clear();
                window.location.href = '../auth/login.html';
            }
        } catch (e) {
            console.error('Logout failed:', e);
            // Force logout even if API fails
            sessionStorage.clear();
            localStorage.clear();
            window.location.href = '../auth/login.html';
        }
    }

    showToast(message, type = 'success') {
        if (type === 'success') {
            Swal.fire({
                icon: 'success',
                title: 'Success!',
                text: message,
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end'
            });
        } else if (type === 'error') {
            Swal.fire({
                icon: 'error',
                title: 'Error!',
                text: message,
                timer: 3000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end'
            });
        }
    }

    showCaptchaError(inputId) {
        const input = document.getElementById(inputId);
        if (input) {
            input.classList.remove('is-valid');
            input.classList.add('is-invalid');
            input.style.borderColor = '#dc3545';
        }
    }

    showCaptchaSuccess(inputId) {
        const input = document.getElementById(inputId);
        if (input) {
            input.classList.remove('is-invalid');
            input.classList.add('is-valid');
            input.style.borderColor = '#28a745';
        }
    }

    resetCaptchaStyle(inputId) {
        const input = document.getElementById(inputId);
        if (input) {
            input.classList.remove('is-valid', 'is-invalid');
            input.style.borderColor = '';
        }
    }

    setupCaptchaValidation() {
        // Captcha validation for step 1
        const captchaInput = document.getElementById('captchaAnswer');
        if (captchaInput) {
            captchaInput.addEventListener('input', (e) => {
                this.validateCaptchaRealTime('captchaAnswer', this.captcha.answer);
            });
        }
    }

    validateCaptchaRealTime(inputId, correctAnswer) {
        const input = document.getElementById(inputId);
        if (!input) return;

        const userAnswer = parseInt(input.value);
        
        // Reset styles first
        input.classList.remove('is-valid', 'is-invalid');
        input.style.borderColor = '';

        if (input.value === '') {
            // Blank - default state
            return;
        } else if (userAnswer === correctAnswer) {
            // Correct answer - green
            input.style.borderColor = '#28a745';
            input.style.borderWidth = '2px';
        } else {
            // Wrong answer - red
            input.style.borderColor = '#dc3545';
            input.style.borderWidth = '2px';
        }
    }

    validatePassword(password) {
        const errors = [];
        
        if (password.length < 8) {
            errors.push('At least 8 characters');
        }
        if (!/[A-Z]/.test(password)) {
            errors.push('At least one uppercase letter');
        }
        if (!/[a-z]/.test(password)) {
            errors.push('At least one lowercase letter');
        }
        if (!/\d/.test(password)) {
            errors.push('At least one number');
        }
        if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
            errors.push('At least one special character');
        }
        
        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new ChangePassword();
});
