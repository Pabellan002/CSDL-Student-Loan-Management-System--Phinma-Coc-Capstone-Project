// Student Settings with Student-Specific Managers
import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';
import StudentSidebarManager from '../modules/students/studentSidebarManager.js';
import StudentProfileManager from '../modules/students/studentProfileManager.js';
import StudentNotificationManager from '../modules/students/studentNotificationManager.js';
import SettingsService from '../modules/students/settingsService.js';

class StudentSettings {
    constructor() {
        // Enforce session via shared SessionChecker
        try { const sc = new SessionChecker(); sc.init(); } catch {}
        this.settingsService = new SettingsService();
        this.sidebar = new StudentSidebarManager();
        this.profile = new StudentProfileManager();
        this.notifications = new StudentNotificationManager();
        this.sessionTimeout = new window.SessionTimeoutManager();
        console.log('SessionTimeoutManager initialized in settings:', this.sessionTimeout);
        
        // Initialize captcha properties
        this.contactCaptcha = { question: '', answer: 0 };
        this.passwordCaptcha = { question: '', answer: 0 };
        this.currentAction = null;
        this.otpData = null;
        this.autoVerifyTimeout = null;
        this.resendCountdown = null;
        this.resendTimer = null;
        this.autoResendTimer = null;
        this.autoResendCountdown = null;
        
        this.init();
    }

    async init() {
        try {
            console.log('StudentSettings: Initializing...');
            console.log('Session valid, loading student info...');
            await this.loadStudentInfo();
            this.generateContactCaptcha();
            this.generatePasswordCaptcha();
            this.bindEvents();
            console.log('StudentSettings: Initialization complete');
        } catch (e) {
            console.error('Student settings init failed', e);
            window.location.href = '../auth/login.html';
        }
    }
    async loadStudentInfo() {
        try {
            const response = await this.settingsService.loadStudentInfo();
            if (response?.success && response?.student) {
                this.settingsService.populateStudentInfo(response.student);
                this.populateProfileInfo();
                this.populateContactForm();
                
                // Update profile manager with student data
                if (this.profile) {
                    this.profile.setStudentData(response.student);
                }
            } else {
                console.error('Failed to load student info:', response?.message);
                // Don't throw error, just log it
            }
        } catch (e) {
            console.error('Error loading student info:', e);
            // Don't throw error, just log it to prevent automatic logout
        }
    }

    populateProfileInfo() {
        const student = this.settingsService.studentInfo;
        
        // Populate profile information (read-only)
        document.getElementById('profileFullName').textContent = student.full_name || '-';
        document.getElementById('profileStudentId').textContent = `Student ID: ${student.student_school_id || '-'}`;
        document.getElementById('profileProgram').textContent = student.program_name || '-';
        document.getElementById('profileYearLevel').textContent = student.year_level_name || '-';
        document.getElementById('profileCampus').textContent = student.campus_name || '-';
        document.getElementById('profileScholarship').textContent = student.scholarship_name || '-';
        document.getElementById('profileSchoolYear').textContent = student.school_year_name || '-';
        document.getElementById('profileStatus').textContent = student.student_status || '-';
        document.getElementById('profileDepartment').textContent = student.department_name || '-';
        document.getElementById('profileEnrolledDate').textContent = student.student_enrolled_date ? new Date(student.student_enrolled_date).toLocaleDateString() : '-';
    }

    populateContactForm() {
        const student = this.settingsService.studentInfo;
        
        // Populate current contact information display
        document.getElementById('currentEmail').textContent = student.student_email || '-';
        document.getElementById('currentContact').textContent = student.student_contact_number || '-';
        
        // Populate contact form with current values
        document.getElementById('editEmail').value = student.student_email || '';
        document.getElementById('editContact').value = student.student_contact_number || '';
    }

    generateContactCaptcha() {
        const num1 = Math.floor(Math.random() * 10) + 1;
        const num2 = Math.floor(Math.random() * 10) + 1;
        this.contactCaptcha.question = `${num1} + ${num2}`;
        this.contactCaptcha.answer = num1 + num2;
        
        document.getElementById('contactCaptchaNum1').textContent = num1;
        document.getElementById('contactCaptchaNum2').textContent = num2;
        document.getElementById('contactCaptchaAnswer').value = '';
        
        // Reset validation styles
        this.resetCaptchaStyle('contactCaptchaAnswer');
    }

    generatePasswordCaptcha() {
        const num1 = Math.floor(Math.random() * 10) + 1;
        const num2 = Math.floor(Math.random() * 10) + 1;
        this.passwordCaptcha.question = `${num1} + ${num2}`;
        this.passwordCaptcha.answer = num1 + num2;
        
        document.getElementById('passwordCaptchaNum1').textContent = num1;
        document.getElementById('passwordCaptchaNum2').textContent = num2;
        document.getElementById('passwordCaptchaAnswer').value = '';
        
        // Reset validation styles
        this.resetCaptchaStyle('passwordCaptchaAnswer');
    }

    setupPasswordToggles() {
        // Current password toggle
        const toggleCurrentPassword = document.getElementById('toggleCurrentPassword');
        const currentPasswordInput = document.getElementById('currentPassword');
        if (toggleCurrentPassword && currentPasswordInput) {
            toggleCurrentPassword.addEventListener('click', () => {
                const type = currentPasswordInput.getAttribute('type') === 'password' ? 'text' : 'password';
                currentPasswordInput.setAttribute('type', type);
                const icon = toggleCurrentPassword.querySelector('i');
                icon.className = type === 'password' ? 'bi bi-eye' : 'bi bi-eye-slash';
            });
        }

        // New password toggle
        const toggleNewPassword = document.getElementById('toggleNewPassword');
        const newPasswordInput = document.getElementById('newPassword');
        if (toggleNewPassword && newPasswordInput) {
            toggleNewPassword.addEventListener('click', () => {
                const type = newPasswordInput.getAttribute('type') === 'password' ? 'text' : 'password';
                newPasswordInput.setAttribute('type', type);
                const icon = toggleNewPassword.querySelector('i');
                icon.className = type === 'password' ? 'bi bi-eye' : 'bi bi-eye-slash';
            });
        }

        // Confirm password toggle
        const toggleConfirmPassword = document.getElementById('toggleConfirmPassword');
        const confirmPasswordInput = document.getElementById('confirmPassword');
        if (toggleConfirmPassword && confirmPasswordInput) {
            toggleConfirmPassword.addEventListener('click', () => {
                const type = confirmPasswordInput.getAttribute('type') === 'password' ? 'text' : 'password';
                confirmPasswordInput.setAttribute('type', type);
                const icon = toggleConfirmPassword.querySelector('i');
                icon.className = type === 'password' ? 'bi bi-eye' : 'bi bi-eye-slash';
            });
        }
    }

    bindEvents() {
        // Logout is now handled by StudentProfileManager

        // Contact form
        const contactForm = document.getElementById('contactForm');
        if (contactForm) {
            contactForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleContactUpdate();
            });
        }

        // Password form
        const passwordForm = document.getElementById('passwordForm');
        if (passwordForm) {
            passwordForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handlePasswordChange();
            });
        }

        // Real-time captcha validation
        this.setupCaptchaValidation();

        // Captcha refresh buttons
        document.getElementById('contactRefreshCaptcha').addEventListener('click', () => {
            this.generateContactCaptcha();
        });

        document.getElementById('passwordRefreshCaptcha').addEventListener('click', () => {
            this.generatePasswordCaptcha();
        });

        // Password visibility toggles
        this.setupPasswordToggles();

        // Resend OTP button
        const resendBtn = document.getElementById('resendOtpBtn');
        if (resendBtn) {
            resendBtn.addEventListener('click', () => {
                this.resendOtp();
            });
        }
    }


    async handleContactUpdate() {
        try {
            // Validate captcha
            const captchaAnswer = parseInt(document.getElementById('contactCaptchaAnswer').value);
            if (captchaAnswer !== this.contactCaptcha.answer) {
                this.showCaptchaError('contactCaptchaAnswer');
                Swal.fire({
                    icon: 'error',
                    title: 'Wrong Captcha Answer',
                    text: 'Please solve the captcha correctly before proceeding.',
                    confirmButtonColor: '#dc3545'
                });
                return;
            }

            // Get form data
            const email = document.getElementById('editEmail').value.trim();
            const contact = document.getElementById('editContact').value.trim();

            if (!email || !contact) {
                this.showToast('Please fill in all required fields', 'error');
                return;
            }

            // Validate email
            if (!this.isValidEmail(email)) {
                this.showToast('Please enter a valid email address', 'error');
                return;
            }

            // Check if email or contact has actually changed
            const originalEmail = this.settingsService.studentInfo?.student_email || '';
            const originalContact = this.settingsService.studentInfo?.student_contact_number || '';
            
            if (email === originalEmail && contact === originalContact) {
                this.showToast('Please change either your email or contact number before sending OTP', 'error');
                this.showCaptchaError('contactCaptchaAnswer');
                this.generateContactCaptcha();
                return;
            }

            // Send OTP
            this.currentAction = 'contact_update';
            this.otpData = { email, contact };
            
            console.log('Sending OTP request with data:', {
                email: email,
                contact: contact
            });
            
            // Show loading state
            const submitBtn = document.querySelector('#contactForm button[type="submit"]');
            const originalText = submitBtn ? submitBtn.innerHTML : '';
            if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<i class="bi bi-hourglass-split me-2"></i>Sending OTP...'; }
            const response = await apiService.post('student/settings.php?action=send_otp', {
                email: email,
                contact: contact
            }, {
                timeout: 15000 // Reduced timeout to 15 seconds
            });
            
            console.log('OTP response:', response);

            if (response?.success) {
                this.showOtpModal();
                this.showToast('OTP sent to your email for contact verification', 'success');
                this.showCaptchaSuccess('contactCaptchaAnswer');
            } else {
                this.showToast(response?.message || 'Failed to send OTP', 'error');
                this.generateContactCaptcha();
            }

        } catch (e) {
            console.error('Contact update error:', e);
            if (e.code === 'ECONNABORTED') {
                this.showToast('Request timed out. Please try again.', 'error');
            } else if (e.message && e.message.includes('Network error')) {
                this.showToast('Network error. Please check your internet connection and try again.', 'error');
            } else {
                this.showToast('An error occurred. Please try again.', 'error');
            }
            this.generateContactCaptcha();
        } finally {
            // Reset button state
            const submitBtn = document.querySelector('#contactForm button[type="submit"]');
            if (submitBtn) { submitBtn.innerHTML = originalText || '<i class="bi bi-send me-2"></i>Send OTP'; submitBtn.disabled = false; }
        }
    }

    async handlePasswordChange() {
        try {
            // Validate captcha
            const captchaAnswer = parseInt(document.getElementById('passwordCaptchaAnswer').value);
            if (captchaAnswer !== this.passwordCaptcha.answer) {
                this.showCaptchaError('passwordCaptchaAnswer');
                Swal.fire({
                    icon: 'error',
                    title: 'Wrong Captcha Answer',
                    text: 'Please solve the captcha correctly before proceeding.',
                    confirmButtonColor: '#dc3545'
                });
                this.generatePasswordCaptcha(); // Generate new captcha
                return;
            }

            // Get form data
            const currentPassword = document.getElementById('currentPassword').value;
            const newPassword = document.getElementById('newPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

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

            // Store password data for OTP verification
            this.currentAction = 'password_change';
            this.otpData = { currentPassword, newPassword, confirmPassword };

            // Show loading state
            const submitBtn = document.querySelector('#passwordForm button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<i class="bi bi-hourglass-split me-2"></i>Sending OTP...';
            submitBtn.disabled = true;

            // Send OTP for password change
            const response = await apiService.post('student/settings.php?action=send_otp', {
                action: 'password_change',
                currentPassword: currentPassword,
                newPassword: newPassword,
                confirmPassword: confirmPassword
            }, {
                timeout: 15000 // Reduced timeout to 15 seconds
            });

            if (response?.success) {
                this.showOtpModal();
                this.showToast('OTP sent to your email for password change verification', 'success');
                this.showCaptchaSuccess('passwordCaptchaAnswer');
            } else {
                this.showToast(response?.message || 'Failed to send OTP', 'error');
                this.generatePasswordCaptcha(); // Generate new captcha on error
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
            this.generatePasswordCaptcha(); // Generate new captcha on error
        } finally {
            // Reset button state
            const submitBtn = document.querySelector('#passwordForm button[type="submit"]');
            if (submitBtn) {
                submitBtn.innerHTML = '<i class="bi bi-send me-2"></i>Send OTP';
                submitBtn.disabled = false;
            }
        }
    }

    async handleOtpVerification() {
        try {
            const otpCode = document.getElementById('otpCode').value.trim();
            
            if (!otpCode || otpCode.length !== 6) {
                this.showToast('Please enter a valid 6-digit OTP', 'error');
                return;
            }

            const requestData = { 
                otp: otpCode,
                action: this.currentAction
            };
            
            if (this.currentAction === 'password_change' && this.otpData.newPassword) {
                requestData.newPassword = this.otpData.newPassword;
            } else if (this.currentAction === 'contact_update' && this.otpData) {
                requestData.email = this.otpData.email;
                requestData.contact = this.otpData.contact;
            }
            
            const response = await apiService.post('student/settings.php?action=verify_otp', requestData);

            if (response?.success) {
                this.hideOtpModal();
                
                if (this.currentAction === 'contact_update') {
                    this.showToast('Contact information updated successfully!', 'success');
                } else if (this.currentAction === 'password_change') {
                    this.showToast('Password changed successfully!', 'success');
                } else {
                    this.showToast(response.message || 'Update successful!', 'success');
                }
                
                // Refresh captchas
                this.generateContactCaptcha();
                this.generatePasswordCaptcha();
                
                // Clear forms
                document.getElementById('contactForm').reset();
                document.getElementById('passwordForm').reset();
                
                // Reload student info
                await this.loadStudentInfo();
            } else {
                this.showToast(response?.message || 'Invalid OTP', 'error');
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
                this.showToast('An error occurred. Please try again.', 'error');
            }
        }
    }

    async resendOtp() {
        try {
            if (!this.currentAction || !this.otpData) {
                this.showToast('No pending action to resend OTP for', 'error');
                return;
            }

            // Check if countdown is active
            if (this.resendCountdown > 0) {
                this.showToast(`Please wait ${this.resendCountdown} seconds before resending`, 'warning');
                return;
            }

            const response = await apiService.post('student/settings.php?action=send_otp', {
                action: this.currentAction,
                ...this.otpData
            }, {
                timeout: 60000 // Increase timeout to 60 seconds for email sending
            });

            if (response?.success) {
                this.showToast('OTP resent to your email', 'success');
                this.startResendCountdown();
                this.startAutoResendTimer(); // Restart auto-resend timer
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

    startResendCountdown() {
        const resendBtn = document.getElementById('resendOtpBtn');
        if (!resendBtn) return;

        this.resendCountdown = 60; // 1 minute countdown
        
        this.resendTimer = setInterval(() => {
            this.resendCountdown--;
            
            if (this.resendCountdown > 0) {
                resendBtn.disabled = true;
                resendBtn.innerHTML = `<i class="bi bi-clock me-1"></i>Resend OTP (${this.resendCountdown}s)`;
            } else {
                resendBtn.disabled = false;
                resendBtn.innerHTML = `<i class="bi bi-arrow-clockwise me-1"></i>Resend OTP`;
                clearInterval(this.resendTimer);
                this.resendTimer = null;
            }
        }, 1000);
    }

    // Logout is now handled by StudentProfileManager

    showOtpModal() {
        const modal = new bootstrap.Modal(document.getElementById('otpModal'));
        modal.show();
        
        // Start auto-resend timer (5 minutes)
        this.startAutoResendTimer();
    }

    startAutoResendTimer() {
        // Clear any existing timer
        if (this.autoResendTimer) {
            clearInterval(this.autoResendTimer);
        }
        
        this.autoResendCountdown = 60; // 1 minute = 60 seconds
        
        this.autoResendTimer = setInterval(() => {
            this.autoResendCountdown--;
            
            // Update modal title with countdown
            const modalTitle = document.querySelector('#otpModal .modal-title');
            if (modalTitle) {
                const minutes = Math.floor(this.autoResendCountdown / 60);
                const seconds = this.autoResendCountdown % 60;
                modalTitle.innerHTML = `
                    <i class="bi bi-shield-check me-2"></i>
                    OTP Verification 
                    <small class="text-muted">(Auto-resend in ${minutes}:${seconds.toString().padStart(2, '0')})</small>
                `;
            }
            
            if (this.autoResendCountdown <= 0) {
                // Auto-resend OTP
                this.autoResendOtp();
                clearInterval(this.autoResendTimer);
                this.autoResendTimer = null;
            }
        }, 1000);
    }

    async autoResendOtp() {
        try {
            if (!this.currentAction || !this.otpData) {
                return;
            }

            console.log('Auto-resending OTP...');
            
            const response = await apiService.post('student/settings.php?action=send_otp', {
                action: this.currentAction,
                ...this.otpData
            }, {
                timeout: 60000 // Increase timeout to 60 seconds for email sending
            });

            if (response?.success) {
                this.showToast('OTP automatically resent to your email', 'info');
                this.startAutoResendTimer(); // Restart the timer
            } else {
                console.error('Auto-resend failed:', response?.message);
            }

        } catch (e) {
            console.error('Auto-resend OTP error:', e);
        }
    }

    hideOtpModal() {
        const modal = bootstrap.Modal.getInstance(document.getElementById('otpModal'));
        if (modal) {
            modal.hide();
        }
        
        // Clear auto-resend timer
        if (this.autoResendTimer) {
            clearInterval(this.autoResendTimer);
            this.autoResendTimer = null;
        }
        
        // Reset modal title
        const modalTitle = document.querySelector('#otpModal .modal-title');
        if (modalTitle) {
            modalTitle.innerHTML = '<i class="bi bi-shield-check me-2"></i>OTP Verification';
        }
        
        // Clear OTP input
        const otpInput = document.getElementById('otpCode');
        if (otpInput) {
            otpInput.value = '';
            this.resetOtpInputColor();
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
        // Contact captcha validation
        const contactCaptchaInput = document.getElementById('contactCaptchaAnswer');
        if (contactCaptchaInput) {
            contactCaptchaInput.addEventListener('input', (e) => {
                // Only allow numbers
                e.target.value = e.target.value.replace(/[^0-9]/g, '');
                this.validateCaptchaRealTime('contactCaptchaAnswer', this.contactCaptcha.answer);
            });
            
            // Prevent non-numeric input
            contactCaptchaInput.addEventListener('keypress', (e) => {
                if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'Enter'].includes(e.key)) {
                    e.preventDefault();
                }
            });
        }

        // Password captcha validation
        const passwordCaptchaInput = document.getElementById('passwordCaptchaAnswer');
        if (passwordCaptchaInput) {
            passwordCaptchaInput.addEventListener('input', (e) => {
                // Only allow numbers
                e.target.value = e.target.value.replace(/[^0-9]/g, '');
                this.validateCaptchaRealTime('passwordCaptchaAnswer', this.passwordCaptcha.answer);
            });
            
            // Prevent non-numeric input
            passwordCaptchaInput.addEventListener('keypress', (e) => {
                if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'Enter'].includes(e.key)) {
                    e.preventDefault();
                }
            });
        }

        // OTP auto-verification and input restrictions
        const otpInput = document.getElementById('otpCode');
        if (otpInput) {
            otpInput.addEventListener('input', (e) => {
                // Only allow numbers
                e.target.value = e.target.value.replace(/[^0-9]/g, '');
                // Limit to 6 digits
                if (e.target.value.length > 6) {
                    e.target.value = e.target.value.slice(0, 6);
                }
                
                // Handle color states based on input length
                if (e.target.value.length === 0) {
                    // Default state when blank
                    this.resetOtpInputColor();
                } else if (e.target.value.length < 6) {
                    // Neutral state while typing
                    this.setOtpInputColor('neutral');
                } else if (e.target.value.length === 6) {
                    // Auto-verify when 6 digits entered
                    this.handleOtpAutoVerification(e.target.value);
                }
            });
            
            // Prevent non-numeric input
            otpInput.addEventListener('keypress', (e) => {
                if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'Enter'].includes(e.key)) {
                    e.preventDefault();
                }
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
        input.style.borderWidth = '';
        input.style.backgroundColor = '';

        if (input.value === '') {
            // Blank - default state
            return;
        } else if (userAnswer === correctAnswer) {
            // Correct answer - green color only
            input.style.borderColor = '#28a745';
            input.style.borderWidth = '2px';
            input.style.backgroundColor = '#f8fff9';
        } else {
            // Wrong answer - red color only
            input.style.borderColor = '#dc3545';
            input.style.borderWidth = '2px';
            input.style.backgroundColor = '#fff8f8';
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

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    async handleOtpAutoVerification(otpValue) {
        // Only auto-verify if OTP is 6 digits and we have a current action
        if (otpValue.length === 6 && this.currentAction && this.otpData) {
            console.log('Auto-verifying OTP:', otpValue);
            
            // Add a small delay to prevent rapid firing
            if (this.autoVerifyTimeout) {
                clearTimeout(this.autoVerifyTimeout);
            }
            
            this.autoVerifyTimeout = setTimeout(async () => {
                try {
                    const requestData = { 
                        otp: otpValue,
                        action: this.currentAction
                    };
                    
                    if (this.currentAction === 'password_change' && this.otpData.newPassword) {
                        requestData.newPassword = this.otpData.newPassword;
                    } else if (this.currentAction === 'contact_update' && this.otpData) {
                        requestData.email = this.otpData.email;
                        requestData.contact = this.otpData.contact;
                    }
                    
                    const response = await apiService.post('student/settings.php?action=verify_otp', requestData);

                    if (response?.success) {
                        // Show green color for success
                        this.setOtpInputColor('success');
                        
                        // Show success toast
                        if (this.currentAction === 'contact_update') {
                            this.showToast('Contact information updated successfully!', 'success');
                        } else if (this.currentAction === 'password_change') {
                            this.showToast('Password changed successfully!', 'success');
                        } else {
                            this.showToast(response.message || 'Update successful!', 'success');
                        }
                        
                        // Hide modal after short delay
                        setTimeout(() => {
                            this.hideOtpModal();
                            
                            // Refresh captchas
                            this.generateContactCaptcha();
                            this.generatePasswordCaptcha();
                            
                            // Clear forms
                            document.getElementById('contactForm').reset();
                            document.getElementById('passwordForm').reset();
                            
                            // Reload student info
                            this.loadStudentInfo();
                            
                            // Clear current action and OTP data
                            this.currentAction = null;
                            this.otpData = null;
                        }, 1500);
                        
                    } else {
                        // Show red color for error
                        this.setOtpInputColor('error');
                        this.showToast(response?.message || 'Invalid OTP', 'error');
                    }

                } catch (e) {
                    console.error('Auto OTP verification error:', e);
                    this.setOtpInputColor('error');
                    this.showToast('Verification failed. Please try again.', 'error');
                }
            }, 1000); // 1 second delay
        }
    }

    setOtpInputColor(type) {
        const otpInput = document.getElementById('otpCode');
        if (!otpInput) return;
        
        // Remove existing color classes and validation symbols
        otpInput.classList.remove('is-valid', 'is-invalid');
        otpInput.style.borderColor = '';
        otpInput.style.borderWidth = '';
        otpInput.style.backgroundColor = '';
        
        if (type === 'success') {
            otpInput.style.borderColor = '#28a745';
            otpInput.style.borderWidth = '2px';
            otpInput.style.backgroundColor = '#f8fff9';
        } else if (type === 'error') {
            otpInput.style.borderColor = '#dc3545';
            otpInput.style.borderWidth = '2px';
            otpInput.style.backgroundColor = '#fff8f8';
        } else if (type === 'neutral') {
            // Neutral state while typing (1-5 digits)
            otpInput.style.borderColor = '#6c757d';
            otpInput.style.borderWidth = '1px';
            otpInput.style.backgroundColor = '#f8f9fa';
        }
    }

    resetOtpInputColor() {
        const otpInput = document.getElementById('otpCode');
        if (!otpInput) return;
        
        otpInput.classList.remove('is-valid', 'is-invalid');
        otpInput.style.borderColor = '';
        otpInput.style.borderWidth = '';
        otpInput.style.backgroundColor = '';
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new StudentSettings();
});
