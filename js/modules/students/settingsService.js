import apiService from '../../services/apiService.js';

class SettingsService {
    constructor() {
        this.studentInfo = {};
        this.currentAction = null; // 'contact' or 'password'
        this.otpData = null;
        
        // Captcha variables
        this.contactCaptcha = { question: '', answer: 0 };
        this.passwordCaptcha = { question: '', answer: 0 };
    }

    async loadStudentInfo() {
        try {
            console.log('Loading student info...');
            const response = await apiService.get('student/settings.php?action=get_profile');
            console.log('Student info response:', response);
            
            if (response && response.success) {
                this.studentInfo = response.student || {};
                return response;
            } else {
                console.error('Failed to load student info:', response?.message);
                return { success: false, message: response?.message || 'Failed to load student info' };
            }
        } catch (error) {
            console.error('Error loading student info:', error);
            return { success: false, message: 'Error loading student info' };
        }
    }

    async updateContactInfo(formData) {
        try {
            console.log('Updating contact info...');
            const response = await apiService.post('student/settings.php?action=update_contact', formData);
            console.log('Update contact response:', response);
            
            if (response && response.success) {
                return response;
            } else {
                throw new Error(response?.message || 'Failed to update contact info');
            }
        } catch (error) {
            console.error('Error updating contact info:', error);
            throw error;
        }
    }

    async changePassword(formData) {
        try {
            console.log('Changing password...');
            const response = await apiService.post('student/settings.php?action=change_password', formData);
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

    async sendOTP(email, action) {
        try {
            console.log(`Sending OTP for ${action}...`);
            const response = await apiService.post('student/settings.php?action=send_otp', {
                email: email,
                action: action
            });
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

    async verifyOTP(otp, action) {
        try {
            console.log(`Verifying OTP for ${action}...`);
            const response = await apiService.post('student/settings.php?action=verify_otp', {
                otp: otp,
                action: action
            });
            console.log('Verify OTP response:', response);
            
            if (response && response.success) {
                return response;
            } else {
                throw new Error(response?.message || 'Failed to verify OTP');
            }
        } catch (error) {
            console.error('Error verifying OTP:', error);
            throw error;
        }
    }

    populateStudentInfo(data) {
        try {
            console.log('Populating student info:', data);
            
            // Update form fields
            const elements = {
                'student_school_id': data.student_school_id || '',
                'student_first_name': data.student_first_name || '',
                'student_middle_name': data.student_middle_name || '',
                'student_last_name': data.student_last_name || '',
                'student_email': data.student_email || '',
                'student_contact_number': data.student_contact_number || '',
                'program_name': data.program_name || '',
                'year_level_name': data.year_level_name || '',
                'campus_name': data.campus_name || '',
                'scholarship_name': data.scholarship_name || '',
                'student_fb_account': data.student_fb_account || ''
            };

            Object.entries(elements).forEach(([id, value]) => {
                const element = document.getElementById(id);
                if (element) {
                    element.value = value;
                }
            });

        } catch (error) {
            console.error('Error populating student info:', error);
        }
    }

    generateCaptcha(type) {
        const num1 = Math.floor(Math.random() * 10) + 1;
        const num2 = Math.floor(Math.random() * 10) + 1;
        const answer = num1 + num2;
        
        if (type === 'contact') {
            this.contactCaptcha = { question: `${num1} + ${num2}`, answer: answer };
        } else if (type === 'password') {
            this.passwordCaptcha = { question: `${num1} + ${num2}`, answer: answer };
        }
        
        return { question: `${num1} + ${num2}`, answer: answer };
    }

    validateCaptcha(userAnswer, type) {
        const captcha = type === 'contact' ? this.contactCaptcha : this.passwordCaptcha;
        return parseInt(userAnswer) === captcha.answer;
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

    validateContactForm(formData) {
        const errors = [];

        if (!formData.email || formData.email.trim() === '') {
            errors.push('Email is required');
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            errors.push('Please enter a valid email address');
        }

        if (!formData.contact_number || formData.contact_number.trim() === '') {
            errors.push('Contact number is required');
        } else if (!/^09\d{9}$/.test(formData.contact_number)) {
            errors.push('Please enter a valid 11-digit mobile number starting with 09');
        }

        if (!formData.captcha_answer || formData.captcha_answer.trim() === '') {
            errors.push('Please solve the math problem');
        } else if (!this.validateCaptcha(formData.captcha_answer, 'contact')) {
            errors.push('Incorrect answer to the math problem');
        }

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }

    validatePasswordForm(formData) {
        const errors = [];

        if (!formData.current_password || formData.current_password.trim() === '') {
            errors.push('Current password is required');
        }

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

        if (!formData.captcha_answer || formData.captcha_answer.trim() === '') {
            errors.push('Please solve the math problem');
        } else if (!this.validateCaptcha(formData.captcha_answer, 'password')) {
            errors.push('Incorrect answer to the math problem');
        }

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }

    setDefaultStudentInfo() {
        const elements = {
            'sidebarProfileName': 'Student',
            'sidebarProfileRole': 'Student',
            'headerUserName': 'Student',
            'headerUserRole': 'Student'
        };

        Object.entries(elements).forEach(([id, defaultValue]) => {
            const element = document.getElementById(id);
            if (element) {
                element.textContent = defaultValue;
            }
        });
    }
}

export default SettingsService;
