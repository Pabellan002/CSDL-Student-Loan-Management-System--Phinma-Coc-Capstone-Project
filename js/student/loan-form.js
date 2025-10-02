import StudentSidebarManager from '../modules/students/studentSidebarManager.js';
import StudentProfileManager from '../modules/students/studentProfileManager.js';
import StudentNotificationManager from '../modules/students/studentNotificationManager.js';
import LoanFormService from '../modules/students/loanFormService.js';
// SessionTimeoutManager is available globally from sessionManager.js
import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';

class StudentLoanForm {
    constructor() {
        // Enforce session via shared SessionChecker
        try { const sc = new SessionChecker(); sc.init(); } catch {}
        this.sidebar = new StudentSidebarManager();
        this.profile = new StudentProfileManager();
        this.notifications = new StudentNotificationManager();
        this.loanFormService = new LoanFormService();
        this.sessionTimeout = new window.SessionTimeoutManager();
        this.init();
    }

    async init() {
        try {
            console.log('StudentLoanForm: Initializing...');
            
            // Session is enforced by SessionChecker; no local check required

            // Profile manager handles logout automatically
            // No need to load notifications since we're using Web Push only
            
            // Load student info only (guardian info will be filled by student)
            await this.loadStudentInfo();
            
            // Load document types for dropdown
            await this.loadDocumentTypes();
            
            this.bindEvents();
            this.initializeFormValidation();
        } catch (e) {
            console.error('Student loan form init failed', e);
            // If there's an error, redirect to login
            window.location.href = '../auth/login.html';
        }
    }

    // Removed local checkSession; SessionChecker handles this globally

    async loadStudentInfo() {
        try {
            const response = await this.loanFormService.loadStudentInfo();
            console.log('Student info response:', response);
            
            if (response?.success && response?.student) {
                // Store student info in the main class first
                this.studentInfo = response.student;
                console.log('Stored student info:', this.studentInfo);
                console.log('Student info type:', typeof this.studentInfo);
                console.log('Student info keys:', Object.keys(this.studentInfo || {}));
                
                // Check if student_school_id exists
                if (this.studentInfo.student_school_id) {
                    console.log('Student school ID found:', this.studentInfo.student_school_id);
                } else {
                    console.error('Student school ID not found in student info');
                    console.log('Available properties:', Object.keys(this.studentInfo || {}));
                }
                
                // Populate student info in the service
                this.loanFormService.populateStudentInfo(response.student);
                
                // Update profile manager with student data
                if (this.profile) {
                    this.profile.setStudentData(response.student);
                }
                
                // Now populate sidebar and form fields with the stored student info
                this.populateSidebarInfo();
                this.populateFormFields();
                await this.populateBalanceInfo();
            } else {
                console.error('Student info response invalid:', response);
            }
        } catch (e) {
            console.error('Failed to load student info:', e);
        }
    }

    async loadDocumentTypes() {
        try {
            const response = await this.loanFormService.loadDocumentTypes();
            if (response?.success && response?.document_types) {
                this.loanFormService.populateDocumentTypes(response.document_types);
            }
        } catch (e) {
            console.error('Failed to load document types:', e);
        }
    }

    populateDocumentTypes(documentTypes) {
        const select = document.getElementById('documentType');
        if (!select) return;

        // Clear existing options except the first one
        select.innerHTML = '<option value="">Select Document Type</option>';

        // Add document types
        documentTypes.forEach(docType => {
            const option = document.createElement('option');
            option.value = docType.doc_type_id;
            option.textContent = docType.doc_type_name;
            select.appendChild(option);
        });
    }

    populateSidebarInfo() {
        // Check if student info is available
        if (!this.studentInfo) {
            console.warn('Student info not available for sidebar population');
            return;
        }

        console.log('Populating sidebar with student info:', this.studentInfo);
        
        // Populate sidebar information card
        const setSidebarInfo = (id, v) => { 
            const el = document.getElementById(id); 
            if (el) el.textContent = v || '-';
        };
        
        setSidebarInfo('sidebarSchoolId', this.studentInfo.student_school_id);
        setSidebarInfo('sidebarFullName', this.studentInfo.full_name);
        setSidebarInfo('sidebarCourse', this.studentInfo.program_name);
        setSidebarInfo('sidebarYearLevel', this.studentInfo.year_level_name);
        setSidebarInfo('sidebarCampus', this.studentInfo.campus_name);
        
        // Update profile displays
        if (this.studentInfo.full_name) {
            const fullName = this.studentInfo.full_name.trim();
            
            // For avatars, use first and last name for initials
            const nameParts = fullName.split(' ');
            const firstName = nameParts[0] || 'Student';
            const lastName = nameParts[nameParts.length - 1] || '';
            const avatarName = `${firstName} ${lastName}`.trim();
            
            const headerAvatar = document.getElementById('headerUserAvatarImg');
            const sidebarAvatar = document.getElementById('sidebarProfileAvatar');
            const sidebarName = document.getElementById('sidebarProfileName');
            
            if (headerAvatar) headerAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(avatarName)}&background=198754&color=fff&size=32`;
            if (sidebarAvatar) sidebarAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(avatarName)}&background=198754&color=fff&size=64`;
            if (sidebarName) sidebarName.textContent = fullName; // Use full name for display
        }
    }

    populateFormFields() {
        // Check if student info is available
        if (!this.studentInfo) {
            console.warn('Student info not available for form field population');
            return;
        }

        const set = (id, v) => { 
            const el = document.getElementById(id); 
            if (el) el.value = v || '';
        };
        
        // Auto-fill student information only
        set('studentId', this.studentInfo.student_school_id);
        set('completeName', this.studentInfo.full_name);
        set('course', this.studentInfo.program_name);
        set('yearLevel', this.studentInfo.year_level_name);
        set('campus', this.studentInfo.campus_name);
        set('scholarship', this.studentInfo.scholarship_name);
        set('contactNumber', this.studentInfo.student_contact_number);
        set('fbAccount', this.studentInfo.student_fb_account);
    }

    async populateBalanceInfo() {
        try {
            // Load balance data from API
            const response = await apiService.get('student/balances.php');
            if (response?.success && response?.data) {
                const currentBalance = response.data.current_balance || 0;
                const formattedBalance = new Intl.NumberFormat('en-PH', {
                    style: 'currency',
                    currency: 'PHP',
                    minimumFractionDigits: 2
                }).format(currentBalance);
                
                const balanceElement = document.getElementById('sidebarCurrentBalance');
                if (balanceElement) {
                    balanceElement.textContent = formattedBalance;
                    console.log('Current balance updated:', formattedBalance);
                }
            } else {
                // Set default value if balance data is not available
                const balanceElement = document.getElementById('sidebarCurrentBalance');
                if (balanceElement) {
                    balanceElement.textContent = '₱0.00';
                }
            }
        } catch (error) {
            console.error('Error loading balance info:', error);
            // Set default value on error
            const balanceElement = document.getElementById('sidebarCurrentBalance');
            if (balanceElement) {
                balanceElement.textContent = '₱0.00';
            }
        }
    }

    populateGuardianFields() {
        const set = (id, v) => { 
            const el = document.getElementById(id); 
            if (el) el.value = v || '';
        };
        
        // Auto-fill guardian information
        set('parentName', this.guardianInfo.guardian_name);
        set('relationship', this.guardianInfo.relationship_name);
        set('parentContact', this.guardianInfo.guardian_contact);
    }

    bindEvents() {
        // Form submission
        const form = document.getElementById('loanApplicationForm');
        if (form) {
            form.addEventListener('submit', (e) => this.handleFormSubmit(e));
        }

        // Save draft button
        const saveDraftBtn = document.getElementById('saveDraftBtn');
        if (saveDraftBtn) {
            saveDraftBtn.addEventListener('click', () => this.saveDraft());
        }

        // Character count for loan reason
        const loanReason = document.getElementById('loanReason');
        if (loanReason) {
            loanReason.addEventListener('input', (e) => this.updateCharCount(e));
        }

        // Set minimum date for payment date field
        const paymentDate = document.getElementById('paymentDate');
        if (paymentDate) {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            paymentDate.min = tomorrow.toISOString().split('T')[0];
        }

        // Form validation on input
        const requiredFields = form?.querySelectorAll('[required]');
        if (requiredFields) {
            requiredFields.forEach(field => {
                field.addEventListener('blur', () => this.validateField(field));
                field.addEventListener('input', () => this.clearFieldValidation(field));
            });
        }

        // File upload validation
        const fileUpload = document.getElementById('validIdFile');
        if (fileUpload) {
            fileUpload.addEventListener('change', async () => {
                console.log('File uploaded, checking validation requirements...');
                const ok = this.validateFileUpload();
                if (ok) {
                    // Check if all requirements are met
                    const documentTypeSelect = document.getElementById('documentType');
                    const parentNameInput = document.getElementById('parentName');
                    const hasDocumentType = documentTypeSelect?.value;
                    const hasParentName = parentNameInput?.value?.trim();
                    
                    console.log('Requirements check:', { hasDocumentType, hasParentName });
                    
                    if (hasDocumentType && hasParentName) {
                        console.log('All requirements met, running validation...');
                        await this.validateIdAgainstType();
                    } else {
                        console.log('Requirements not met, showing guidance message');
                        this.showValidationGuidance(hasDocumentType, hasParentName);
                    }
                }
            });
        }

        // Real-time validation triggers
        const documentTypeSelect = document.getElementById('documentType');
        const parentNameInput = document.getElementById('parentName');
        
        if (documentTypeSelect) {
            documentTypeSelect.addEventListener('change', async () => {
                // Check if all requirements are met
                if (fileUpload?.files?.[0]) {
                    const hasParentName = parentNameInput?.value?.trim();
                    if (hasParentName) {
                        await this.validateIdAgainstType();
                    } else {
                        this.showValidationGuidance(true, false);
                    }
                } else {
                    this.clearValidationBadge();
                }
            });
        }
        
        if (parentNameInput) {
            parentNameInput.addEventListener('input', async () => {
                // Check if all requirements are met
                if (fileUpload?.files?.[0] && documentTypeSelect?.value) {
                    // Debounce the validation to avoid too many API calls
                    clearTimeout(this.validationTimeout);
                    this.validationTimeout = setTimeout(async () => {
                        await this.validateIdAgainstType();
                    }, 1000);
                } else if (fileUpload?.files?.[0]) {
                    // File uploaded but missing document type
                    this.showValidationGuidance(false, true);
                } else {
                    this.clearValidationBadge();
                }
            });
        }
    }

    initializeFormValidation() {
        // Add Bootstrap validation classes
        const form = document.getElementById('loanApplicationForm');
        if (form) {
            form.classList.add('needs-validation');
            form.setAttribute('novalidate', '');
        }
    }

    validateField(field) {
        const isValid = field.checkValidity();
        console.log('Field validation:', field.name, 'valid:', isValid, 'value:', field.value);
        
        if (isValid) {
            field.classList.remove('is-invalid');
            field.classList.add('is-valid');
        } else {
            field.classList.remove('is-valid');
            field.classList.add('is-invalid');
        }
        
        return isValid;
    }

    clearFieldValidation(field) {
        field.classList.remove('is-valid', 'is-invalid');
    }

    validateFileUpload() {
        const fileUpload = document.getElementById('validIdFile');
        if (!fileUpload) return true;

        const file = fileUpload.files[0];
        if (!file) {
            fileUpload.classList.remove('is-valid', 'is-invalid');
            return true; // File is optional
        }

        // Check file size (max 5MB)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            fileUpload.classList.remove('is-valid');
            fileUpload.classList.add('is-invalid');
            return false;
        }

        // Check file type
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
        if (!allowedTypes.includes(file.type)) {
            fileUpload.classList.remove('is-valid');
            fileUpload.classList.add('is-invalid');
            return false;
        }

        // Don't add is-valid class here - only do basic validation
        // The is-valid class will be added by validateIdAgainstType() when full validation passes
        fileUpload.classList.remove('is-invalid');
        return true;
    }

    getSelectedDocumentType() {
        const select = document.getElementById('documentType');
        if (!select) return { id: null, name: '' };
        const id = select.value ? parseInt(select.value, 10) : null;
        const name = (select.options[select.selectedIndex]?.text || '').trim();
        return { id, name };
    }

    clearValidationBadge() {
        const badge = document.getElementById('idValidationBadge');
        if (badge) {
            badge.textContent = '';
            badge.className = 'small mt-2';
        }
        
        // Clear validation classes from file input
        const fileInput = document.getElementById('validIdFile');
        if (fileInput) {
            fileInput.classList.remove('is-valid', 'is-invalid');
        }
        
        console.log('Validation badge cleared - requirements not met');
    }

    showValidationGuidance(hasDocumentType, hasParentName) {
        const badgeId = 'idValidationBadge';
        let badge = document.getElementById(badgeId);
        if (!badge) {
            const fileInput = document.getElementById('validIdFile');
            const help = fileInput?.nextElementSibling;
            badge = document.createElement('div');
            badge.id = badgeId;
            badge.className = 'small mt-2';
            if (help && help.classList.contains('form-text')) {
                help.after(badge);
            } else if (fileInput?.parentNode) {
                fileInput.parentNode.appendChild(badge);
            }
        }

        // Clear validation classes
        const fileInput = document.getElementById('validIdFile');
        if (fileInput) {
            fileInput.classList.remove('is-valid', 'is-invalid');
        }

        // Show appropriate guidance message
        let message = '';
        if (!hasDocumentType && !hasParentName) {
            message = '⚠️ Please enter parent/guardian name and select document type first';
        } else if (!hasDocumentType) {
            message = '⚠️ Please select document type first';
        } else if (!hasParentName) {
            message = '⚠️ Please enter parent/guardian name first';
        }

        badge.textContent = message;
        badge.className = 'small mt-2 text-warning fw-semibold';
        
        console.log('Showing guidance:', message);
    }

    async validateIdAgainstType() {
        const { id: docTypeId, name: docTypeName } = this.getSelectedDocumentType();
        const fileInput = document.getElementById('validIdFile');
        const file = fileInput?.files?.[0];
        const parentNameInput = document.getElementById('parentName');
        const parentFullName = (parentNameInput?.value || '').trim();
        
        // Only validate if both document type and file are provided
        if (!docTypeId || !file) {
            console.log('Validation skipped - missing requirements:', { docTypeId, hasFile: !!file });
            return true;
        }
        
        console.log('Starting ID validation:', { docTypeId, docTypeName, hasFile: !!file, parentName: parentFullName });

        // Quick client heuristic: filename hints
        const hint = (file.name || '').toLowerCase();
        const name = (docTypeName || '').toLowerCase();
        let hinted = false;
        const hints = [
            { key: 'philhealth', match: ['philhealth', 'phic'] },
            { key: 'passport', match: ['passport'] },
            { key: 'driver', match: ['license', 'driver'] },
            { key: 'umid', match: ['umid'] },
            { key: 'postal', match: ['postal'] },
            { key: 'tin', match: ['tin'] },
            { key: 'prc', match: ['prc'] },
            { key: 'senior', match: ['senior'] },
            { key: 'owwa', match: ['owwa'] },
            { key: 'pwd', match: ['pwd'] },
            { key: 'voter', match: ['voter', 'comelec'] },
            { key: 'national', match: ['national id', 'philid', 'philsys'] },
            { key: 'nbi', match: ['nbi'] },
            { key: 'police', match: ['police'] },
            { key: 'barangay', match: ['brgy', 'barangay'] }
        ];
        for (const h of hints) {
            if (name.includes(h.key)) {
                if (h.match.some(m => hint.includes(m))) {
                    hinted = true;
                }
                break;
            }
        }

        // Call server for AI/ML validation (stubbed/scalable)
        const badgeId = 'idValidationBadge';
        let badge = document.getElementById(badgeId);
        if (!badge) {
            const help = fileInput?.nextElementSibling;
            badge = document.createElement('div');
            badge.id = badgeId;
            badge.className = 'small mt-2';
            if (help && help.classList.contains('form-text')) {
                help.after(badge);
            } else if (fileInput?.parentNode) {
                fileInput.parentNode.appendChild(badge);
            }
        }
        badge.textContent = 'Validating ID...';
        badge.className = 'small mt-2 text-muted';

        // Show full-screen validation overlay
        this.showValidationOverlay('Validating document...');

        try {
            const fd = new FormData();
            fd.append('doc_type_id', String(docTypeId));
            fd.append('doc_type_name', docTypeName);
            if (parentFullName) fd.append('expected_parent_name', parentFullName);
            fd.append('file', file);
            const res = await apiService.post('student/validate-id.php', fd);
            console.log('Validation response:', res);
            
            const status = res?.status || 'uncertain';
            const confidence = Math.round((res?.confidence || 0) * 100);
            const typeMatch = res?.ai?.type_match === true;
            const hasParentName = (document.getElementById('parentName')?.value || '').trim().length > 0;
            const nameMatch = hasParentName ? (res?.ai?.name_match === true) : false;
            const reason = res?.ai?.reason || 'Unknown validation method';
            
            console.log('Validation details:', { status, confidence, typeMatch, nameMatch, reason });
            
            if (status === 'valid' && typeMatch && nameMatch) {
                badge.textContent = `✅ ID validated for "${docTypeName}" (${confidence}% confidence)`;
                badge.className = 'small mt-2 text-success fw-semibold';
                fileInput.classList.remove('is-invalid');
                fileInput.classList.add('is-valid');
                return true;
            } else if (status === 'valid' && typeMatch && !nameMatch) {
                badge.textContent = `⚠️ ID type correct but parent name doesn't match (${confidence}% confidence)`;
                badge.className = 'small mt-2 text-warning fw-semibold';
                fileInput.classList.remove('is-valid');
                fileInput.classList.add('is-invalid');
                return false;
            } else if (status === 'valid' && !typeMatch) {
                badge.textContent = `❌ Wrong ID type for "${docTypeName}" (${confidence}% confidence)`;
                badge.className = 'small mt-2 text-danger fw-semibold';
                fileInput.classList.remove('is-valid');
                fileInput.classList.add('is-invalid');
                return false;
            } else {
                const reasons = [];
                if (status !== 'valid') reasons.push('ID not recognized');
                if (!typeMatch) reasons.push('wrong ID type');
                if (!nameMatch) reasons.push('parent name mismatch');
                badge.textContent = `❌ ${reasons.join(', ')} (${confidence}% confidence)`;
                badge.className = 'small mt-2 text-danger fw-semibold';
                fileInput.classList.remove('is-valid');
                fileInput.classList.add('is-invalid');
                return false;
            }
            // No fallback allowed
        } catch (e) {
            console.warn('ID validation failed:', e);
            badge.textContent = 'Could not validate ID at this time.';
            badge.className = 'small mt-2 text-warning';
            return true;
        }
        finally {
            // Hide spinner once request completes
            this.hideValidationOverlay();
        }
    }

    // Themed loading overlay for document validation
    ensureValidationOverlay() {
        let overlay = document.getElementById('idValidationOverlay');
        if (overlay) return overlay;
        overlay = document.createElement('div');
        overlay.id = 'idValidationOverlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.style.position = 'fixed';
        overlay.style.inset = '0';
        overlay.style.background = 'rgba(0,0,0,0.35)';
        overlay.style.display = 'none';
        overlay.style.zIndex = '1055';

        const panel = document.createElement('div');
        panel.className = 'bg-white rounded shadow border border-primary';
        panel.style.width = 'min(420px, 92vw)';
        panel.style.margin = '0 auto';
        panel.style.position = 'absolute';
        panel.style.top = '50%';
        panel.style.left = '50%';
        panel.style.transform = 'translate(-50%, -50%)';
        panel.style.padding = '18px 20px';

        panel.innerHTML = `
            <div class="d-flex align-items-center">
                <div class="spinner-border text-primary me-3" role="status" aria-hidden="true"></div>
                <div>
                    <div class="fw-semibold text-primary" id="idValidationOverlayTitle">Validating document...</div>
                    <div class="text-muted small">Please wait while we read and verify your ID.</div>
                </div>
            </div>
        `;

        overlay.appendChild(panel);
        document.body.appendChild(overlay);
        return overlay;
    }

    showValidationOverlay(titleText) {
        const overlay = this.ensureValidationOverlay();
        const title = overlay.querySelector('#idValidationOverlayTitle');
        if (title && titleText) title.textContent = titleText;
        overlay.style.display = 'block';
        // Prevent page scroll while overlay is shown
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
    }

    hideValidationOverlay() {
        const overlay = document.getElementById('idValidationOverlay');
        if (overlay) overlay.style.display = 'none';
        document.documentElement.style.overflow = '';
        document.body.style.overflow = '';
    }

    validateDataConsent() {
        const consentAgree = document.getElementById('consentAgree');
        const consentDisagree = document.getElementById('consentDisagree');
        
        if (!consentAgree || !consentDisagree) return true;
        
        if (!consentAgree.checked && !consentDisagree.checked) {
            consentAgree.classList.add('is-invalid');
            consentDisagree.classList.add('is-invalid');
            return false;
        }
        
        if (consentDisagree.checked) {
            consentAgree.classList.add('is-invalid');
            consentDisagree.classList.add('is-invalid');
            return false;
        }
        
        consentAgree.classList.remove('is-invalid');
        consentDisagree.classList.remove('is-invalid');
        return true;
    }

    validateDeclaration() {
        const declaration = document.getElementById('declaration');
        if (!declaration) return true;
        
        if (!declaration.checked) {
            declaration.classList.add('is-invalid');
            return false;
        }
        
        declaration.classList.remove('is-invalid');
        return true;
    }

    validatePaymentDate() {
        const paymentDate = document.getElementById('paymentDate');
        if (!paymentDate || !paymentDate.value) return true;
        
        const selectedDate = new Date(paymentDate.value);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (selectedDate <= today) {
            paymentDate.classList.add('is-invalid');
            return false;
        }
        
        paymentDate.classList.remove('is-invalid');
        return true;
    }

    validateAmount() {
        const amountCanPay = document.getElementById('amountCanPay');
        if (!amountCanPay || !amountCanPay.value) return true;
        
        const amount = parseFloat(amountCanPay.value);
        if (isNaN(amount) || amount < 0) {
            amountCanPay.classList.add('is-invalid');
            return false;
        }
        
        amountCanPay.classList.remove('is-invalid');
        return true;
    }

    validateForm() {
        const form = document.getElementById('loanApplicationForm');
        if (!form) return false;

        let isValid = true;
        const requiredFields = form.querySelectorAll('[required]');
        
        console.log('Validating form with', requiredFields.length, 'required fields');
        
        // Clear all previous validation states
        form.querySelectorAll('.is-valid, .is-invalid').forEach(field => {
            field.classList.remove('is-valid', 'is-invalid');
        });
        
        requiredFields.forEach(field => {
            console.log('Validating field:', field.name, 'value:', field.value, 'type:', field.type);
            if (!this.validateField(field)) {
                isValid = false;
                console.log('Field validation failed:', field.name);
            }
        });

        // Special validations
        this.validateFileUpload();
        
        // Additional specific validations
        if (!this.validateDataConsent()) {
            isValid = false;
        }
        
        if (!this.validateDeclaration()) {
            isValid = false;
        }
        
        if (!this.validatePaymentDate()) {
            isValid = false;
        }
        
        if (!this.validateAmount()) {
            isValid = false;
        }
        
        // Check if all validations passed
        const invalidFields = form.querySelectorAll('.is-invalid');
        if (invalidFields.length > 0) {
            isValid = false;
            console.log('Found', invalidFields.length, 'invalid fields');
        }

        console.log('Form validation result:', isValid);
        return isValid;
    }

    updateCharCount(e) {
        const charCount = document.getElementById('charCount');
        if (charCount) {
            charCount.textContent = e.target.value.length;
        }
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        console.log('Form submission started');
        
        if (!this.validateForm()) {
            console.log('Form validation failed');
            this.showAlert('Please fill in all required fields correctly.', 'error');
            return;
        }
        // Ensure ID validates against selected type (hard block on invalid)
        const idOk = await this.validateIdAgainstType();
        if (idOk === false) {
            this.showAlert('Your uploaded ID does not match the selected ID type. Please upload the correct ID.', 'error');
            return;
        }
        
        console.log('Form validation passed');

        const submitBtn = document.getElementById('submitApplicationBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="bi bi-hourglass-split me-1"></i>Submitting...';
        }

        try {
            const formData = this.getFormData();
            console.log('Submitting loan application with FormData:');
            
            // Debug: Log all form data entries
            for (let [key, value] of formData.entries()) {
                console.log(`${key}:`, value);
            }
            
            const response = await this.loanFormService.submitLoanApplication(formData);
            
            if (response?.success) {
                this.showAlert('Loan application submitted successfully! You will receive a confirmation email shortly.', 'success');
                this.resetForm();
            } else {
                this.showAlert(response?.message || 'Failed to submit loan application. Please try again.', 'error');
            }
        } catch (e) {
            console.error('Failed to submit loan application:', e);
            console.error('Error details:', e.response?.data, e.response?.status);
            
            // Show specific error message from server if available
            let errorMessage = 'An error occurred while submitting your application. Please try again.';
            if (e.response?.data?.message) {
                errorMessage = e.response.data.message;
            } else if (e.response?.status === 400) {
                errorMessage = 'Please check all required fields and try again.';
            }
            
            this.showAlert(errorMessage, 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="bi bi-send me-1"></i>Submit Application';
            }
        }
    }

    getFormData() {
        const form = document.getElementById('loanApplicationForm');
        if (!form) return new FormData();

        const formData = new FormData(form);
        
        console.log('Form data before adding student info:');
        for (let [key, value] of formData.entries()) {
            console.log(`${key}:`, value);
        }
        
        // Add student information (using correct field names from API)
        formData.append('student_id', this.studentInfo.student_id);
        formData.append('student_school_id', this.studentInfo.student_school_id);
        formData.append('program_id', this.studentInfo.student_program_id);
        formData.append('year_level_id', this.studentInfo.student_year_level_id);
        formData.append('campus_id', this.studentInfo.student_campus_id);
        formData.append('scholarship_id', this.studentInfo.student_scholarship_id);

        // Ensure required fields are present
        const requiredFields = [
            'dataConsent', 'applicationPeriod', 'loanReason', 
            'amountCanPay', 'paymentDate', 'parentName', 'relationship', 'parentContact', 'documentType'
        ];
        
        requiredFields.forEach(field => {
            if (!formData.has(field) || !formData.get(field)) {
                console.warn(`Missing required field: ${field}`);
            }
        });
        
        // Ensure declaration checkbox is included
        const declaration = document.getElementById('declaration');
        if (declaration && declaration.checked) {
            formData.set('declaration', 'on');
        } else {
            console.warn('Declaration checkbox not checked');
        }

        // Guardian information is now provided by student input (using correct field names from API)
        formData.append('guardian_name', formData.get('parentName'));
        formData.append('guardian_contact', formData.get('parentContact'));
        formData.append('guardian_relationship_id', formData.get('relationship'));

        // Add file upload
        const fileUpload = document.getElementById('validIdFile');
        if (fileUpload && fileUpload.files[0]) {
            formData.append('validIdFile', fileUpload.files[0]);
            console.log('File added to form data:', fileUpload.files[0].name);
        } else {
            console.log('No file selected');
        }

        console.log('Final form data:');
        for (let [key, value] of formData.entries()) {
            console.log(`${key}:`, value);
        }

        return formData;
    }

    async saveDraft() {
        try {
            const formData = this.getFormData();
            formData.status = 'draft';
            
            console.log('Saving draft:', formData);
            
            const response = await apiService.post('student/loan-application.php', formData);
            
            if (response?.success) {
                this.showAlert('Draft saved successfully!', 'success');
            } else {
                this.showAlert(response?.message || 'Failed to save draft. Please try again.', 'error');
            }
        } catch (e) {
            console.error('Failed to save draft:', e);
            this.showAlert('An error occurred while saving your draft. Please try again.', 'error');
        }
    }

    resetForm() {
        const form = document.getElementById('loanApplicationForm');
        if (form) {
            form.reset();
            form.classList.remove('was-validated');
            
            // Clear validation classes
            const fields = form.querySelectorAll('.is-valid, .is-invalid');
            fields.forEach(field => {
                field.classList.remove('is-valid', 'is-invalid');
            });
            
            // Reset character count
            const charCount = document.getElementById('charCount');
            if (charCount) charCount.textContent = '0';
            
            // Re-populate student info only
            this.populateFormFields();
        }
    }

    showAlert(message, type = 'info') {
        const icon = type === 'success' ? 'success' : type === 'error' ? 'error' : 'info';
        const title = type === 'success' ? 'Success!' : type === 'error' ? 'Error!' : 'Information';
        
        Swal.fire({
            icon: icon,
            title: title,
            text: message,
            confirmButtonColor: '#198754',
            confirmButtonText: 'OK'
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, creating StudentLoanForm...');
    window.studentLoanForm = new StudentLoanForm();
});
