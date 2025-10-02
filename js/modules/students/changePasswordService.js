import apiService from '../../services/apiService.js';

class ChangePasswordService {
    constructor() {
        this.captcha = { num1: 0, num2: 0, answer: 0 };
        this.currentStep = 1;
        this.otpVerified = false;
        this.otpRecordId = null;
    }

    async sendOTP(email) {
        try {
            console.log('Sending OTP...');
            const response = await apiService.post('student/send-otp.php', { email });
            console.log('Send OTP response:', response);
            
            if (response && response.success) {
                return response;
            } else {
                throw new Error(response?.message || 'Failed to send OTP');
            }
        } catch (error) {
            console.error('Error sending OTP:', error);
            throw error;
        }
    }

    async verifyOTP(email, otp) {
        try {
            console.log('Verifying OTP...');
            const response = await apiService.post('student/verify-otp.php', { 
                email, 
                otp,
                record_id: this.otpRecordId 
            });
            console.log('Verify OTP response:', response);
            
            if (response && response.success) {
                this.otpVerified = true;
                return response;
            } else {
                throw new Error(response?.message || 'Failed to verify OTP');
            }
        } catch (error) {
            console.error('Error verifying OTP:', error);
            throw error;
        }
    }

    async changePassword(formData) {
        try {
            console.log('Changing password...');
            const response = await apiService.post('student/change-password.php', formData);
            console.log('Change password response:', response);
            
            if (response && response.success) {
                return response;
            } else {
                throw new Error(response?.message || 'Failed to change password');
            }
        } catch (error) {
            console.error('Error changing password:', error);
            throw error;
        }
    }

    generateCaptcha() {
        const num1 = Math.floor(Math.random() * 10) + 1;
        const num2 = Math.floor(Math.random() * 10) + 1;
        this.captcha = { num1, num2, answer: num1 + num2 };
        
        // Update the display
        const captchaNum1 = document.getElementById('captchaNum1');
        const captchaNum2 = document.getElementById('captchaNum2');
        const captchaInput = document.getElementById('captchaInput');
        
        if (captchaNum1) captchaNum1.textContent = num1;
        if (captchaNum2) captchaNum2.textContent = num2;
        if (captchaInput) {
            captchaInput.value = '';
            captchaInput.style.borderColor = '';
        }
        
        return this.captcha;
    }

    validateCaptcha(userAnswer) {
        return parseInt(userAnswer) === this.captcha.answer;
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

    validateOTPForm(formData) {
        const errors = [];

        if (!formData.email || formData.email.trim() === '') {
            errors.push('Email is required');
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            errors.push('Please enter a valid email address');
        }

        if (!formData.captcha_answer || formData.captcha_answer.trim() === '') {
            errors.push('Please solve the math problem');
        } else if (!this.validateCaptcha(formData.captcha_answer)) {
            errors.push('Incorrect answer to the math problem');
        }

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }

    validateOTPVerificationForm(formData) {
        const errors = [];

        if (!formData.otp || formData.otp.trim() === '') {
            errors.push('OTP is required');
        } else if (!/^\d{6}$/.test(formData.otp)) {
            errors.push('OTP must be 6 digits');
        }

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }

    validatePasswordForm(formData) {
        const errors = [];

        if (!formData.new_password || formData.new_password.trim() === '') {
            errors.push('New password is required');
        } else {
            const passwordValidation = this.validatePassword(formData.new_password);
            if (!passwordValidation.isValid) {
                errors.push(...passwordValidation.errors);
            }
        }

        if (!formData.confirm_password || formData.confirm_password.trim() === '') {
            errors.push('Confirm password is required');
        } else if (formData.new_password !== formData.confirm_password) {
            errors.push('Passwords do not match');
        }

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }

    showStep(step) {
        // Hide all steps
        const steps = document.querySelectorAll('.step');
        steps.forEach(stepEl => stepEl.classList.add('d-none'));
        
        // Show current step
        const currentStepEl = document.getElementById(`step${step}`);
        if (currentStepEl) {
            currentStepEl.classList.remove('d-none');
        }
        
        this.currentStep = step;
    }

    setOTPRecordId(recordId) {
        this.otpRecordId = recordId;
    }

    isOTPVerified() {
        return this.otpVerified;
    }

    resetOTP() {
        this.otpVerified = false;
        this.otpRecordId = null;
        this.currentStep = 1;
    }
}

export default ChangePasswordService;
