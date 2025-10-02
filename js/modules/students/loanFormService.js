import apiService from '../../services/apiService.js';

class LoanFormService {
    constructor() {
        this.studentInfo = {};
        this.guardianInfo = {};
        this.documentTypes = [];
    }

    async loadStudentInfo() {
        try {
            console.log('Loading student info...');
            const response = await apiService.get('student/settings.php?action=get_profile');
            console.log('Student info response:', response);
            console.log('Response success:', response?.success);
            console.log('Response student:', response?.student);
            
            if (response && response.success) {
                this.studentInfo = response.student || {};
                console.log('Stored student info in service:', this.studentInfo);
                return response;
            } else {
                console.error('API response not successful:', response);
                throw new Error(response?.message || 'Failed to load student info');
            }
        } catch (error) {
            console.error('Error loading student info:', error);
            throw error;
        }
    }

    async loadDocumentTypes() {
        try {
            console.log('Loading document types...');
            const response = await apiService.get('student/document-types.php');
            console.log('Document types response:', response);
            
            if (response && response.success) {
                this.documentTypes = response.document_types || [];
                return response;
            } else {
                throw new Error(response?.message || 'Failed to load document types');
            }
        } catch (error) {
            console.error('Error loading document types:', error);
            throw error;
        }
    }

    async submitLoanApplication(formData) {
        try {
            console.log('Submitting loan application...');
            const response = await apiService.post('student/loan-application.php', formData);
            console.log('Loan application response:', response);
            
            if (response && response.success) {
                return response;
            } else {
                throw new Error(response?.message || 'Failed to submit loan application');
            }
        } catch (error) {
            console.error('Error submitting loan application:', error);
            throw error;
        }
    }

    populateStudentInfo(data) {
        try {
            console.log('Populating student info:', data);
            
            // Store student info for form submission
            this.studentInfo = data;
            
            // Update form fields with correct IDs from HTML
            const elements = {
                'studentId': data.student_school_id || '',
                'completeName': `${data.student_first_name || ''} ${data.student_middle_name || ''} ${data.student_last_name || ''}`.trim(),
                'course': data.program_name || '',
                'yearLevel': data.year_level_name || '',
                'campus': data.campus_name || '',
                'scholarship': data.scholarship_name || '',
                'contactNumber': data.student_contact_number || '',
                'fbAccount': data.student_fb_account || ''
            };

            Object.entries(elements).forEach(([id, value]) => {
                const element = document.getElementById(id);
                if (element) {
                    element.value = value;
                    console.log(`Updated ${id}: ${value}`);
                } else {
                    console.warn(`Element with ID ${id} not found`);
                }
            });

        } catch (error) {
            console.error('Error populating student info:', error);
        }
    }

    populateDocumentTypes(data) {
        try {
            console.log('Populating document types:', data);
            
            const documentTypeSelect = document.getElementById('documentType');
            if (!documentTypeSelect) {
                console.warn('Document type select element not found');
                return;
            }

            documentTypeSelect.innerHTML = '<option value="">Select Document Type</option>';
            
            data.forEach(docType => {
                const option = document.createElement('option');
                option.value = docType.doc_type_id;
                option.textContent = docType.doc_type_name;
                if (docType.doc_type_is_required) {
                    option.textContent += ' (Required)';
                }
                documentTypeSelect.appendChild(option);
            });

        } catch (error) {
            console.error('Error populating document types:', error);
        }
    }

    validateForm(formData) {
        const errors = [];

        // Required fields validation
        const requiredFields = [
            'guardian_name',
            'guardian_contact',
            'guardian_relationship',
            'loan_amount_can_pay',
            'loan_reason',
            'loan_promised_payment_date'
        ];

        requiredFields.forEach(field => {
            if (!formData[field] || formData[field].trim() === '') {
                errors.push(`${this.getFieldLabel(field)} is required`);
            }
        });

        // Amount validation
        if (formData.loan_amount_can_pay) {
            const amount = parseFloat(formData.loan_amount_can_pay);
            if (isNaN(amount) || amount <= 0) {
                errors.push('Loan amount must be a valid positive number');
            }
            if (amount > 3000) {
                errors.push('Loan amount cannot exceed ₱3,000');
            }
        }

        // Date validation
        if (formData.loan_promised_payment_date) {
            const paymentDate = new Date(formData.loan_promised_payment_date);
            const today = new Date();
            if (paymentDate <= today) {
                errors.push('Promised payment date must be in the future');
            }
        }

        // Document validation
        if (formData.document_type && !formData.document_file) {
            errors.push('Please upload a document for the selected document type');
        }

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }

    getFieldLabel(fieldName) {
        const labels = {
            'guardian_name': 'Guardian Name',
            'guardian_contact': 'Guardian Contact',
            'guardian_relationship': 'Guardian Relationship',
            'loan_amount_can_pay': 'Loan Amount',
            'loan_reason': 'Loan Reason',
            'loan_promised_payment_date': 'Promised Payment Date',
            'document_type': 'Document Type'
        };
        return labels[fieldName] || fieldName;
    }

    formatCurrency(amount) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(amount);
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

export default LoanFormService;
