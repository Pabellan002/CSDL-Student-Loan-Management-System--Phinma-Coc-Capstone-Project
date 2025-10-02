// Loan Management - CSDL Staff
import apiService from '../services/apiService.js';
import ProfileManager from '../modules/csdl/profileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionTimeout.js
import pushService from '../services/pushService.js';

class LoanManagement {
    constructor() {
        this.loansTable = null;
        this.currentLoanId = null;
        this.loansData = [];
        this.profileManager = new ProfileManager();
        this.sidebarManager = new SidebarManager();
        this.sessionTimeout = new SessionTimeoutManager();
        this.init();
    }

    // Replace common mojibake/HTML entities for peso sign and PHP currency
    sanitizeText(text) {
        if (text === null || text === undefined) return '';
        let s = String(text);
        // Fix the specific corrupted peso sign pattern
        s = s.replace(/Ã¢â€šÂ±/g, '₱');
        s = s.replace(/â‚±/g, '₱');
        s = s.replace(/&#8369;|&amp;#8369;/g, '₱');
        s = s.replace(/PHP\s+(\d+(?:,\d{3})*(?:\.\d{2})?)/g, '₱$1');
        return s;
    }

    // Helper method to safely show Bootstrap modals
    showModal(modalId) {
        if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
            const modal = new bootstrap.Modal(document.getElementById(modalId));
            modal.show();
        } else {
            console.error('Bootstrap Modal not available');
            // Fallback: show modal manually
            const modalElement = document.getElementById(modalId);
            if (modalElement) {
                modalElement.classList.add('show');
                modalElement.style.display = 'block';
                document.body.classList.add('modal-open');
            }
        }
    }

    // Handle the Process Loan button click
    handleProcessLoanButton() {
        const actionSelect = document.getElementById('action');
        const remarksTextarea = document.getElementById('remarks');
        
        // Check if the form is already shown (action select exists)
        if (actionSelect && remarksTextarea) {
            // Form is shown, submit it
            this.submitLoanProcessing();
        } else {
            // Form is not shown, show it
            this.processLoan(this.currentLoanId);
        }
    }

    async init() {
        await this.checkAuth();
        await this.loadUserProfile();
        // Initialize push and subscribe (non-blocking)
        try { await pushService.init(); await pushService.subscribe(); } catch(_){}
        await this.loadLoans();
        this.applyFilters();
        await this.updateStatistics();
        this.setupEventListeners();
        
        // Listen for session restoration events (when user clicks "Stay Login")
        window.addEventListener('sessionRestored', (event) => {
            console.log('Session restored event received, reloading loan data...', event.detail);
            this.reloadData();
        });
        
        // Add debugging for session timeout issues
        console.log('LoanManagement initialized, event listeners should be working');
    }

    async checkAuth() {
        try {
            console.log('Checking authentication...');
            
            // Try to get session info
            const response = await apiService.get('auth/check-session.php');
            console.log('Auth response:', response);
            
            if (response.success && response.authenticated) {
                const roleId = response.user?.role_id || response.role_id;
                console.log('User role ID:', roleId);
                
                // Allow CSDL, Assessment, Finance, COO roles
                if (roleId === 1 || roleId === 2 || roleId === 3 || roleId === 4) {
                    console.log('Authentication successful for role:', roleId);
                    return;
                }
            }
            
            // If we get here, either not authenticated or wrong role
            console.log('Authentication failed or insufficient permissions, but continuing...');
            
        } catch (error) {
            console.error('Auth check failed:', error);
            console.log('Continuing despite auth error...');
        }
    }

    async loadUserProfile() {
        try {
            const userData = await apiService.get('auth/check-session.php');
            if (userData.success && userData.user) {
                this.profileManager.setUserData(userData.user);
                console.log('User profile loaded:', userData.user.full_name);
            }
        } catch (error) {
            console.error('Failed to load user profile:', error);
        }
    }

    initializeDataTable() { /* no-op: using custom table, not simple-datatables */ }

    async loadLoans() {
        try {
            console.log('Loading loans...');
            const response = await apiService.get('csdl/loan-management.php');
            console.log('Loan management response:', response);
            
            if (response.success) {
                this.loansData = response.loans || [];
                console.log('Loans data:', this.loansData);
                this.populateTable();
                this.updateStatisticsFromAPI(response.statistics);
            } else {
                console.error('API error:', response.message);
                // Check if it's an authentication/permission error
                if (response.message && (response.message.includes('Unauthorized') || response.message.includes('permissions'))) {
                    // Clear the table and show a proper message
                    const tbody = document.querySelector('#loansTable tbody');
                    if (tbody) {
                        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4"><i class="bi bi-exclamation-triangle me-2"></i>Session expired or insufficient permissions. Please refresh the page.</td></tr>';
                    }
                    // Also clear statistics
                    this.clearStatistics();
                } else {
                    this.showAlert('Error loading loans: ' + response.message, 'danger');
                }
            }
        } catch (error) {
            console.error('Error loading loans:', error);
            // Check if it's a network/auth error
            if (error.message && (error.message.includes('401') || error.message.includes('403'))) {
                const tbody = document.querySelector('#loansTable tbody');
                if (tbody) {
                    tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4"><i class="bi bi-exclamation-triangle me-2"></i>Session expired. Please wait for session timeout or refresh the page.</td></tr>';
                }
                this.clearStatistics();
            } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
                // Network error - likely session expired
                const tbody = document.querySelector('#loansTable tbody');
                if (tbody) {
                    tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4"><i class="bi bi-wifi-off me-2"></i>Connection error. Please check your session and try again.</td></tr>';
                }
                this.clearStatistics();
            } else {
                this.showAlert('Failed to load loans. Please try again.', 'danger');
            }
        }
    }

    populateTable() {
        console.log('Populating table with', this.loansData.length, 'loans');
        
        // Render tbody HTML
        const tbody = document.querySelector('#loansTable tbody');
        if (tbody) {
            const rowsHtml = this.loansData.map((loan, index) => {
                console.log(`Processing loan ${index + 1}:`, loan);
                const cells = [
                    this.formatControlNumber(loan.loan_application_no),
                    this.formatStudentInfo(loan),
                    this.formatGuardianInfo(loan),
                    this.formatAmount(loan.loan_amount_can_pay),
                    this.formatStatus(loan.loan_status_id, loan.loan_status_name),
                    this.formatCurrentStep(loan.loan_current_step_id, loan.current_step_name),
                    this.formatDate(loan.loan_application_date),
                    this.formatActions(loan)
                ];
                return `<tr class="align-middle row-clickable" data-loan-id="${loan.loan_id}">${cells.map((c, index) => {
                    // Center align the Actions column (last column)
                    const className = index === cells.length - 1 ? 'text-center' : '';
                    return `<td class="${className}">${c}</td>`;
                }).join('')}</tr>`;
            }).join('');
            tbody.innerHTML = rowsHtml;
        }

        console.log('Table populated successfully');
    }

    formatControlNumber(controlNo) {
        return `<span class="fw-bold text-primary">${controlNo}</span>`;
    }

    formatStudentInfo(loan) {
        return `
            <div>
                <strong>${loan.student_first_name} ${loan.student_last_name}</strong><br>
                <small class="text-muted">${loan.student_school_id}</small><br>
                <small class="text-muted">${loan.program_name || 'N/A'} - ${loan.year_level_name || 'N/A'}</small>
            </div>
        `;
    }

    formatGuardianInfo(loan) {
        return `
            <div>
                <strong>${loan.guardian_name || 'N/A'}</strong><br>
                <small class="text-muted">${loan.guardian_contact || 'N/A'}</small><br>
                <small class="text-muted">${loan.relationship_name || 'N/A'}</small>
            </div>
        `;
    }

    formatAmount(amount) {
        return `<span class="fw-bold">₱${parseFloat(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>`;
    }

    formatStatus(statusId, statusName) {
        const statusClasses = {
            1: 'bg-warning text-dark',
            2: 'bg-info text-white',
            3: 'bg-success text-white',
            4: 'bg-danger text-white'
        };

        return `<span class="badge status-badge ${statusClasses[statusId] || 'bg-secondary'}">${statusName}</span>`;
    }

    formatCurrentStep(stepId, stepName) {
        return `<span class="text-nowrap">${stepName}</span>`;
    }

    formatDate(date) {
        if (!date) return 'N/A';
        return new Date(date).toLocaleDateString('en-PH', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    formatDocuments(loanId) {
        const loan = this.loansData.find(l => l.loan_id == loanId);
        const docCount = loan ? (loan.document_count || 0) : 0;
        return `<div class="text-center"><span class="badge bg-success">${docCount}</span></div>`;
    }

    formatActions(loan) {
        // Single actions dropdown (like Users page)
        const processItem = loan.loan_current_step_id === 1 
            ? `<li><a class="dropdown-item" href="#" data-loan-id="${loan.loan_id}" data-action="process"><i class=\"bi bi-check me-2\"></i>Process</a></li>`
            : '';

        return `
            <div class="dropdown d-flex justify-content-center">
                <button class="btn btn-sm btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                    <i class="bi bi-three-dots"></i>
                </button>
                <ul class="dropdown-menu dropdown-menu-end">
                    ${processItem}
                    <li><a class="dropdown-item" href="#" data-loan-id="${loan.loan_id}" data-action="track"><i class="bi bi-clock-history me-2"></i>Timeline</a></li>
                </ul>
            </div>
        `;
    }

    async viewLoanDetails(loanId) {
        try {
            // Correct API path (file resides under api/includes)
            const response = await apiService.get(`includes/loan-tracking.php?loan_id=${loanId}`);
            if (response.success) {
                this.currentLoanId = loanId;
                this.displayLoanDetails(response);
                const modal = new bootstrap.Modal(document.getElementById('loanDetailsModal'), { backdrop: true, keyboard: true });
                modal.show();
            } else {
                this.showAlert('Error loading loan details: ' + response.message, 'danger');
            }
        } catch (error) {
            console.error('Error loading loan details:', error);
            this.showAlert('Failed to load loan details.', 'danger');
        }
    }

    displayLoanDetails(data) {
        const loan = data.loan;
        const documents = data.documents;
        const tracking = data.tracking;

        const content = `
            <div class="row">
                <div class="col-md-6">
                    <h6 class="text-primary">Loan Information</h6>
                    <table class="table table-sm">
                        <tr><td><strong>Application No:</strong></td><td>${loan.loan_application_no}</td></tr>
                        <tr><td><strong>Application Date:</strong></td><td>${this.formatDate(loan.loan_application_date)}</td></tr>
                        <tr><td><strong>Status:</strong></td><td>${this.formatStatus(loan.loan_status_id, loan.loan_status_name)}</td></tr>
                        <tr><td><strong>Current Step:</strong></td><td>${loan.current_step_name}</td></tr>
                        <tr><td><strong>Amount Can Pay:</strong></td><td>${this.formatAmount(loan.loan_amount_can_pay)}</td></tr>
                        <tr><td><strong>Reason:</strong></td><td>${loan.loan_reason || 'N/A'}</td></tr>
                        <tr><td><strong>Promised Payment Date:</strong></td><td>${this.formatDate(loan.loan_promised_payment_date)}</td></tr>
                    </table>
                </div>
                <div class="col-md-6">
                    <h6 class="text-primary">Student Information</h6>
                    <table class="table table-sm">
                        <tr><td><strong>Name:</strong></td><td>${loan.student_first_name} ${loan.student_last_name}</td></tr>
                        <tr><td><strong>School ID:</strong></td><td>${loan.student_school_id}</td></tr>
                        <tr><td><strong>Program:</strong></td><td>${loan.program_name || 'N/A'}</td></tr>
                        <tr><td><strong>Year Level:</strong></td><td>${loan.year_level_name || 'N/A'}</td></tr>
                        <tr><td><strong>Campus:</strong></td><td>${loan.campus_name || 'N/A'}</td></tr>
                        <tr><td><strong>Contact:</strong></td><td>${loan.student_contact_number || 'N/A'}</td></tr>
                        <tr><td><strong>Email:</strong></td><td>${loan.student_email || 'N/A'}</td></tr>
                    </table>
                </div>
            </div>
            <div class="row mt-3">
                <div class="col-md-6">
                    <h6 class="text-primary">Guardian Information</h6>
                    <table class="table table-sm">
                        <tr><td><strong>Name:</strong></td><td>${loan.guardian_name || 'N/A'}</td></tr>
                        <tr><td><strong>Contact:</strong></td><td>${loan.guardian_contact || 'N/A'}</td></tr>
                        <tr><td><strong>Relationship:</strong></td><td>${loan.relationship_name || 'N/A'}</td></tr>
                    </table>
                </div>
                <div class="col-md-6">
                    <h6 class="text-primary">Documents</h6>
                    ${this.formatDocumentsList(documents)}
                </div>
            </div>
            <div class="row mt-3">
                <div class="col-md-6">
                    <h6 class="text-primary">Balance Information</h6>
                    <table class="table table-sm">
                        <tr>
                            <td><strong>Total Balance:</strong></td>
                            <td>${loan.balance_total_balance !== null && loan.balance_total_balance !== undefined ? this.formatAmount(loan.balance_total_balance) : 'N/A'}</td>
                        </tr>
                        <tr>
                            <td><strong>Remaining Balance:</strong></td>
                            <td>${loan.balance_remaining_balance !== null && loan.balance_remaining_balance !== undefined ? `<span class="badge ${Number(loan.balance_remaining_balance) > 0 ? 'bg-danger' : 'bg-success'}">${this.formatAmount(loan.balance_remaining_balance)}</span>` : 'N/A'}</td>
                        </tr>
                    </table>
                </div>
            </div>
            <div class="row mt-3">
                <div class="col-12">
                    <h6 class="text-primary">Application Timeline</h6>
                    ${this.formatTimeline(tracking)}
                </div>
            </div>
        `;

        document.getElementById('loanDetailsContent').innerHTML = content;
        this.initDocPreviews();
    }

    formatDocumentsList(documents) {
        if (!documents || documents.length === 0) {
            return '<p class="text-muted">No documents uploaded</p>';
        }

        const validIdDocs = documents.filter(d => (d.doc_type_name || '').toLowerCase() === 'valid id');
        const otherDocs = documents.filter(d => (d.doc_type_name || '').toLowerCase() !== 'valid id');

        const renderDoc = (doc) => `
            <div class="d-flex align-items-center justify-content-between mb-3 p-2 border rounded doc-row"
                 data-file-path="${doc.loan_document_file_path}"
                 data-doc-id="${doc.loan_document_id}"
                 data-verified="${doc.loan_document_is_verified ? 1 : 0}">
                <div class="d-flex align-items-center">
                    <div class="me-3 text-primary" style="font-size:20px"><i class="bi bi-file-earmark-image"></i></div>
                    <div>
                        <div class="fw-semibold">${doc.loan_document_file_name || 'Document'}</div>
                        <div class="text-muted small">${doc.doc_type_name || ''}</div>
                        <div class="mt-1">${doc.loan_document_is_verified ? '<span class="badge bg-success">Verified</span>' : '<span class="badge bg-secondary">Unverified</span>'}</div>
                    </div>
                </div>
                <div class="text-muted small">Click to view</div>
            </div>`;

        let html = '';
        if (validIdDocs.length) {
            html += '<div class="mb-2"><span class="badge bg-success">Valid ID</span></div>';
            html += validIdDocs.map(renderDoc).join('');
            if (otherDocs.length) html += '<hr class="my-2">';
        }
        html += otherDocs.map(renderDoc).join('');
        // Ensure previews are bound after this HTML is injected
        setTimeout(() => this.initDocPreviews(), 0);
        return html || '<p class="text-muted">No documents uploaded</p>';
    }

    initDocPreviews() {
        // Remove previous bindings by cloning nodes or just attach idempotently
        const rows = document.querySelectorAll('#loanDetailsContent .doc-row');
        if (!rows || rows.length === 0) return;

        // Shared preview element
        let preview = document.getElementById('docHoverPreview');
        if (!preview) {
            preview = document.createElement('div');
            preview.id = 'docHoverPreview';
            preview.style.position = 'fixed';
            preview.style.zIndex = '1060';
            preview.style.padding = '6px';
            preview.style.background = '#fff';
            preview.style.border = '1px solid rgba(0,0,0,.15)';
            preview.style.borderRadius = '6px';
            preview.style.boxShadow = '0 4px 12px rgba(0,0,0,.15)';
            preview.style.display = 'none';
            preview.style.pointerEvents = 'none';
            preview.innerHTML = '<img id="docHoverImg" src="" style="max-width:260px; max-height:180px; display:block;">';
            document.body.appendChild(preview);
        }
        const imgEl = preview.querySelector('#docHoverImg');

        const show = (e, src) => {
            if (imgEl) imgEl.src = src;
            preview.style.display = 'block';
            move(e);
        };
        const hide = () => { preview.style.display = 'none'; };
        const move = (e) => {
            const pad = 12;
            let x = e.clientX + pad;
            let y = e.clientY + pad;
            const rect = preview.getBoundingClientRect();
            const vw = window.innerWidth, vh = window.innerHeight;
            if (x + rect.width > vw) x = e.clientX - rect.width - pad;
            if (y + rect.height > vh) y = e.clientY - rect.height - pad;
            preview.style.left = x + 'px';
            preview.style.top = y + 'px';
        };

        rows.forEach(row => {
            if (row._hoverBound) return; // prevent double-binding
            row._hoverBound = true;
            row.addEventListener('mouseenter', (e) => {
                const src = '../../' + (row.getAttribute('data-file-path') || '');
                show(e, src);
            });
            row.addEventListener('mousemove', move);
            row.addEventListener('mouseleave', hide);
        });
    }

    formatTimeline(tracking) {
        if (!tracking || tracking.length === 0) {
            return '<p class="text-muted">No tracking information available</p>';
        }

        const timeline = tracking.map(item => `
            <div class="d-flex mb-2">
                <div class="me-3">
                    <div class="step-indicator step-completed">✓</div>
                </div>
                <div class="flex-grow-1">
                    <strong>${item.loan_tracking_action}</strong><br>
                    <small class="text-muted">${item.step_name} - ${this.formatDate(item.loan_tracking_created_at)}</small><br>
                    <small class="text-muted">${this.sanitizeText(item.loan_tracking_remarks || '')}</small>
                </div>
            </div>
        `).join('');

        return timeline;
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    

    viewDocument(filePath) {
        const img = document.getElementById('documentImage');
        const link = document.getElementById('downloadLink');
        if (!img || !link) return;
        const fullPath = `../../${filePath}`;
        img.src = fullPath;
        link.removeAttribute('href');
        link.setAttribute('download', '');
        if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
            const modal = new bootstrap.Modal(document.getElementById('documentModal'), { backdrop: true, keyboard: true });
            modal.show();
        } else {
            document.getElementById('documentModal').classList.add('show');
            document.getElementById('documentModal').style.display = 'block';
        }
    }

    async toggleVerifyDocument(documentId, verify) {
        try {
            const res = await apiService.post('csdl/loan-documents.php', {
                action: 'verify',
                document_id: documentId,
                verify: verify ? 1 : 0
            });
            if (res.success) {
                // Refresh current loan details to update document list
                if (this.currentLoanId) {
                    const data = await apiService.get(`includes/loan-tracking.php?loan_id=${this.currentLoanId}`);
                    if (data.success) {
                        // Re-render just the documents section inside the modal
                        const docsHtml = this.formatDocumentsList(data.documents);
                        const container = document.querySelector('#loanDetailsContent .row:nth-child(2) .col-md-6:last-child');
                        if (container) {
                            container.innerHTML = `<h6 class="text-primary">Documents</h6>${docsHtml}`;
                            this.initDocPreviews();
                        } else {
                            // Fallback: redraw entire modal
                            this.displayLoanDetails(data);
                        }
                        this.showAlert(verify ? 'Document verified.' : 'Verification removed.', 'success');
                    }
                }
            } else {
                this.showAlert(res.message || 'Failed to update verification.', 'danger');
            }
        } catch (e) {
            console.error('toggleVerifyDocument failed', e);
            this.showAlert('Server error while updating verification.', 'danger');
        }
    }

    async processLoan(loanId) {
        this.currentLoanId = loanId;
        
        // Show processing modal with form
        const content = `
            <div class="row">
                <div class="col-12">
                    <h6 class="text-primary mb-3">Process Loan Application</h6>
                    <form id="processLoanForm">
                        <div class="mb-3">
                            <label for="action" class="form-label">Action</label>
                            <select class="form-select" id="action" required>
                                <option value="">Select action...</option>
                                <option value="approve">Approve</option>
                                <option value="decline">Decline</option>
                            </select>
                        </div>
                        <div class="mb-3">
                            <label for="remarks" class="form-label">Remarks</label>
                            <textarea class="form-control" id="remarks" rows="3" placeholder="Enter your remarks..." required></textarea>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.getElementById('loanDetailsContent').innerHTML = content;
        const modal = new bootstrap.Modal(document.getElementById('loanDetailsModal'), { backdrop: true, keyboard: true });
        modal.show();
    }

    async submitLoanProcessing() {
        console.log('submitLoanProcessing called');
        const action = document.getElementById('action').value;
        const remarks = document.getElementById('remarks').value;
        
        console.log('Action:', action);
        console.log('Remarks:', remarks);
        console.log('Current Loan ID:', this.currentLoanId);

        if (!action || !remarks) {
            this.showAlert('Please fill in all required fields.', 'warning');
            return;
        }

        try {
            console.log('Making API call to loan-verification.php');
            const payload = {
                loan_id: this.currentLoanId,
                action: action,
                remarks: remarks
            };
            console.log('Payload:', payload);
            
            const response = await apiService.post('csdl/loan-verification.php', payload);
            console.log('API Response:', response);

            if (response.success) {
                this.showAlert(`Loan ${action}d successfully!`, 'success');
                // Close modal safely
                if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                    const modal = bootstrap.Modal.getInstance(document.getElementById('loanDetailsModal'));
                    if (modal) {
                        modal.hide();
                    } else {
                        // Fallback: hide modal manually
                        document.getElementById('loanDetailsModal').classList.remove('show');
                        document.getElementById('loanDetailsModal').style.display = 'none';
                        document.body.classList.remove('modal-open');
                    }
                } else {
                    // Fallback: hide modal manually
                    document.getElementById('loanDetailsModal').classList.remove('show');
                    document.getElementById('loanDetailsModal').style.display = 'none';
                    document.body.classList.remove('modal-open');
                }
                await this.refreshData();
            } else {
                this.showAlert('Error processing loan: ' + response.message, 'danger');
            }
        } catch (error) {
            console.error('Error processing loan:', error);
            this.showAlert('Failed to process loan.', 'danger');
        }
    }

    async trackLoan(loanId) {
        try {
            const response = await apiService.get(`includes/loan-tracking.php?loan_id=${loanId}`);
            if (response.success) {
                this.displayTrackingModal(response);
            } else {
                this.showAlert('Error loading tracking information: ' + response.message, 'danger');
            }
        } catch (error) {
            console.error('Error loading tracking:', error);
            this.showAlert('Failed to load tracking information.', 'danger');
        }
    }

    displayTrackingModal(data) {
        const content = `
            <div class="row">
                <div class="col-12">
                    <h6 class="text-primary mb-3">Loan Application Timeline</h6>
                    ${this.formatDetailedTimeline(data)}
                </div>
            </div>
        `;

        document.getElementById('loanDetailsContent').innerHTML = content;
        const modal = new bootstrap.Modal(document.getElementById('loanDetailsModal'), { backdrop: true, keyboard: true });
        modal.show();
    }

    formatDetailedTimeline(data) {
        const { tracking, approvals, workflow_steps } = data;
        
        let timeline = '';
        
        // Add workflow steps with status
        workflow_steps.forEach(step => {
            const statusClass = step.step_status === 'completed' ? 'step-completed' : 
                               step.step_status === 'current' ? 'step-current' : 'step-pending';
            
            timeline += `
                <div class="d-flex mb-3">
                    <div class="me-3">
                        <div class="step-indicator ${statusClass}">${step.step_order}</div>
                    </div>
                    <div class="flex-grow-1">
                        <strong>${step.step_name}</strong><br>
                        <small class="text-muted">Responsible: ${step.responsible_role}</small><br>
                        <small class="text-muted">Status: ${step.step_status}</small>
                        ${step.approval_remarks ? `<br><small class="text-muted">Remarks: ${step.approval_remarks}</small>` : ''}
                    </div>
                </div>
            `;
        });

        return timeline;
    }

    async updateStatistics() {
        const stats = {
            total: this.loansData.length,
            pending: this.loansData.filter(loan => loan.loan_status_id === 1).length,
            approved: this.loansData.filter(loan => loan.loan_status_id === 3).length,
            completed: this.loansData.filter(loan => loan.loan_current_step_id === 5).length
        };

        document.getElementById('totalLoans').textContent = stats.total;
        document.getElementById('pendingLoans').textContent = stats.pending;
        document.getElementById('approvedLoans').textContent = stats.approved;
        document.getElementById('completedLoans').textContent = stats.completed;
    }

    updateStatisticsFromAPI(statistics) {
        document.getElementById('totalLoans').textContent = statistics.total_loans || 0;
        document.getElementById('pendingLoans').textContent = statistics.pending_loans || 0;
        document.getElementById('approvedLoans').textContent = statistics.approved_loans || 0;
        document.getElementById('completedLoans').textContent = statistics.completed_loans || 0;
    }

    clearStatistics() {
        // Clear statistics when there's an auth error
        document.getElementById('totalLoans').textContent = '0';
        document.getElementById('pendingLoans').textContent = '0';
        document.getElementById('approvedLoans').textContent = '0';
        document.getElementById('completedLoans').textContent = '0';
    }

    async reloadData() {
        // Method to reload data after session restoration
        try {
            await this.loadLoans();
            this.applyFilters();
            await this.updateStatistics();
        } catch (error) {
            console.error('Error reloading data:', error);
        }
    }

    applyFilters() {
        // Legacy no-op: external filters removed; table-level search handles filtering
        this.updateTableWithData(this.loansData);
    }

    clearFilters() {
        const searchInput = document.getElementById('loansSearchInput');
        if (searchInput) searchInput.value = '';
        this.updateTableWithData(this.loansData);
    }

    updateTableWithData(data) {
        const tbody = document.querySelector('#loansTable tbody');
        if (tbody) {
            const rowsHtml = data.map(loan => {
                const cells = [
                    this.formatControlNumber(loan.loan_application_no),
                    this.formatStudentInfo(loan),
                    this.formatGuardianInfo(loan),
                    this.formatAmount(loan.loan_amount_can_pay),
                    this.formatStatus(loan.loan_status_id, loan.loan_status_name),
                    this.formatCurrentStep(loan.loan_current_step_id, loan.current_step_name),
                    this.formatDate(loan.loan_application_date),
                    this.formatActions(loan)
                ];
                return `<tr class="align-middle row-clickable" data-loan-id="${loan.loan_id}">${cells.map((c, index) => {
                    // Center align the Actions column (last column)
                    const className = index === cells.length - 1 ? 'text-center' : '';
                    return `<td class="${className}">${c}</td>`;
                }).join('')}</tr>`;
            }).join('');
            tbody.innerHTML = rowsHtml;
        }
    }

    exportLoans(rows){
        const headers=['Control No','Student','Guardian','Amount Can Pay','Status','Current Step','Application Date'];
        const csv=[headers.join(',')].concat(rows.map(r=>{
            const student=`${r.student_first_name||''} ${r.student_last_name||''} (${r.student_school_id||''})`;
            const guardian=`${r.guardian_name||''} / ${r.guardian_contact||''}`;
            const amount=`${parseFloat(r.loan_amount_can_pay||0)}`;
            const status=r.loan_status_name||'';
            const step=r.current_step_name||'';
            const date=r.loan_application_date||'';
            const vals=[r.loan_application_no||'',student,guardian,amount,status,step,date];
            return vals.map(v=> '"'+String(v).replaceAll('"','""')+'"').join(',');
        })).join('\n');
        const xlsBody=rows.map(r=>{
            const student=`${r.student_first_name||''} ${r.student_last_name||''} (${r.student_school_id||''})`;
            const guardian=`${r.guardian_name||''} / ${r.guardian_contact||''}`;
            const amount=`${parseFloat(r.loan_amount_can_pay||0).toLocaleString('en-PH',{minimumFractionDigits:2})}`;
            const status=r.loan_status_name||'';
            const step=r.current_step_name||'';
            const date=r.loan_application_date||'';
            return `<tr><td>${r.loan_application_no||''}</td><td>${student}</td><td>${guardian}</td><td>${amount}</td><td>${status}</td><td>${step}</td><td>${date}</td></tr>`;
        }).join('');
        const xlsHtml=`<table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${xlsBody}</tbody></table>`;
        const docHtml=`<html><body>${xlsHtml}</body></html>`;
        const download=(blob,name)=>{ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); };

        Swal.fire({
            title: 'Export Loans',
            input: 'select',
            inputOptions: {
                csv: 'CSV (.csv)',
                xls: 'Excel (.xls)',
                doc: 'Word (.doc)',
                pdf: 'PDF (.pdf)'
            },
            inputPlaceholder: 'Select format',
            showCancelButton: true,
            confirmButtonText: 'Export',
            confirmButtonColor: '#03600f'
        }).then(res=>{
            if(!res.isConfirmed) return;
            const choice=res.value;
            if(choice==='csv') return download(new Blob([csv],{type:'text/csv'}),'loans.csv');
            if(choice==='xls') return download(new Blob([xlsHtml],{type:'application/vnd.ms-excel'}),'loans.xls');
            if(choice==='doc') return download(new Blob([docHtml],{type:'application/msword'}),'loans.doc');
            if(choice==='pdf'){
                const { jsPDF } = window.jspdf||{}; if(!jsPDF){ return download(new Blob([xlsHtml],{type:'application/vnd.ms-excel'}),'loans.xls'); }
                const doc=new jsPDF({unit:'pt',format:'a4'}); doc.setFontSize(14); doc.text('Loan Applications',40,40);
                const body=rows.map(r=>{ const student=`${r.student_first_name||''} ${r.student_last_name||''} (${r.student_school_id||''})`; const guardian=`${r.guardian_name||''} / ${r.guardian_contact||''}`; const amount=`${parseFloat(r.loan_amount_can_pay||0).toLocaleString('en-PH',{minimumFractionDigits:2})}`; const status=r.loan_status_name||''; const step=r.current_step_name||''; const date=r.loan_application_date||''; return [r.loan_application_no||'',student,guardian,amount,status,step,date]; });
                doc.autoTable({ startY:60, head:[headers], body }); doc.save('loans.pdf');
            }
        });
    }

    // New: custom filter/sort/pagination
    getFilteredSortedPaged() {
        const statusVal = (document.getElementById('loanStatusFilter')?.value || '').trim();
        const stepVal = (document.getElementById('loanStepFilter')?.value || '').trim();
        const dateVal = (document.getElementById('loanDateFilter')?.value || '').trim();
        const q = (document.getElementById('loansSearchInput')?.value || '').toLowerCase();

        let items = this.loansData.filter(loan => {
            if (statusVal && String(loan.loan_status_id) !== statusVal) return false;
            if (stepVal && String(loan.loan_current_step_id) !== stepVal) return false;
            if (dateVal && loan.loan_application_date !== dateVal) return false;
            if (q) {
                const hay = `${loan.loan_application_no||''} ${loan.student_first_name||''} ${loan.student_last_name||''} ${loan.student_school_id||''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        // Sorting
        const sortKey = this.sortKey;
        const sortDir = this.sortDir || 'asc';
        if (sortKey) {
            items.sort((a, b) => {
                const av = (a[sortKey] ?? '').toString().toLowerCase();
                const bv = (b[sortKey] ?? '').toString().toLowerCase();
                if (av < bv) return sortDir === 'asc' ? -1 : 1;
                if (av > bv) return sortDir === 'asc' ? 1 : -1;
                return 0;
            });
        }

        // Paging
        const pageSize = parseInt(document.getElementById('loansPageSize')?.value || '25');
        const currentPage = this.currentPage || 1;
        const max = Math.max(1, Math.ceil(items.length / pageSize));
        this.currentPage = Math.min(currentPage, max);
        const start = (this.currentPage - 1) * pageSize;
        const pageItems = items.slice(start, start + pageSize);

        const pageInfoEl = document.getElementById('loansPageInfo');
        if (pageInfoEl) pageInfoEl.textContent = `${items.length === 0 ? 0 : start + 1}-${Math.min(start + pageSize, items.length)} of ${items.length}`;

        const totalBadge=document.getElementById('totalCount');
        if(totalBadge){
            const total=items.length||0;
            totalBadge.textContent = `${total} loan${total!==1?'s':''}`;
        }

        return pageItems;
    }

    applyFilters() {
        const data = this.getFilteredSortedPaged();
        this.updateTableWithData(data);
    }

    clearFilters() {
        const sEl = document.getElementById('loanStatusFilter'); if (sEl) sEl.value = '';
        const stepEl = document.getElementById('loanStepFilter'); if (stepEl) stepEl.value = '';
        const dEl = document.getElementById('loanDateFilter'); if (dEl) dEl.value = '';
        const qEl = document.getElementById('loansSearchInput'); if (qEl) qEl.value = '';
        this.currentPage = 1;
        this.applyFilters();
    }

    async refreshData() {
        const btn = document.getElementById('refreshDataBtn');
        const originalHtml = btn?.innerHTML;
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="bi bi-arrow-clockwise spin me-1"></i>Refreshing...';
        }
        try {
            await this.loadLoans();
            await this.updateStatistics();
            Swal.fire({
                icon: 'success',
                title: 'Data Refreshed!',
                text: 'Loan data has been updated successfully.',
                timer: 1500,
                showConfirmButton: false,
                toast: true,
                position: 'top-end'
            });
        } catch (error) {
            Swal.fire({
                icon: 'error',
                title: 'Refresh Failed',
                text: 'Failed to refresh loan data. Please try again.',
                timer: 3000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end'
            });
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = originalHtml;
            }
        }
    }

    // Removed Excel export per requirements

    setupEventListeners() {
        // Add event listeners for buttons
        document.getElementById('refreshDataBtn')?.addEventListener('click', () => this.refreshData());
        // Wire up filters & search
        document.getElementById('loanStatusFilter')?.addEventListener('change', () => { this.currentPage = 1; this.applyFilters(); });
        document.getElementById('loanStepFilter')?.addEventListener('change', () => { this.currentPage = 1; this.applyFilters(); });
        document.getElementById('loanDateFilter')?.addEventListener('change', () => { this.currentPage = 1; this.applyFilters(); });
        document.getElementById('loansSearchInput')?.addEventListener('input', () => { this.currentPage = 1; this.applyFilters(); });
        document.getElementById('loansPageSize')?.addEventListener('change', () => { this.currentPage = 1; this.applyFilters(); });
        document.getElementById('loansPrev')?.addEventListener('click', () => { if ((this.currentPage||1) > 1) { this.currentPage--; this.applyFilters(); } });
        document.getElementById('loansNext')?.addEventListener('click', () => { this.currentPage = (this.currentPage||1) + 1; this.applyFilters(); });

        // Sortable headers
        document.querySelectorAll('#loansTable thead th.sortable')?.forEach(th => {
            th.addEventListener('click', () => {
                const key = th.getAttribute('data-sort');
                if (this.sortKey === key) {
                    this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
                } else {
                    this.sortKey = key; this.sortDir = 'asc';
                }
                document.querySelectorAll('#loansTable thead th.sortable').forEach(h => h.classList.remove('sort-asc','sort-desc'));
                th.classList.add(this.sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
                this.applyFilters();
            });
        });
        document.getElementById('processLoanBtn')?.addEventListener('click', () => this.handleProcessLoanButton());
        document.getElementById('exportLoansBtn')?.addEventListener('click', ()=>{ const rows=this.getFilteredSortedPaged().length?this.getFilteredSortedPaged():this.loansData; this.exportLoans(rows); });
        
        // Profile manager handles logout
        this.profileManager.bindLogout('logoutBtn');
        
        // Add event listeners for dynamic buttons (delegated)
        document.addEventListener('click', (e) => {
            const actionEl = e.target.closest('[data-action]');
            if (actionEl) {
                const action = actionEl.getAttribute('data-action');
                const loanId = actionEl.getAttribute('data-loan-id');
                if (action === 'process') return this.processLoan(loanId);
                if (action === 'track') return this.trackLoan(loanId);
            } else if (e.target.closest('.row-clickable')) {
                const rowEl = e.target.closest('.row-clickable');
                const loanId = rowEl.getAttribute('data-loan-id');
                // Avoid triggering when clicking inside dropdown/buttons
                if (e.target.closest('.dropdown') || e.target.closest('button') || e.target.closest('a')) return;
                this.viewLoanDetails(loanId);
            } else if (e.target.closest('.verify-doc-btn')) {
                const btn = e.target.closest('.verify-doc-btn');
                const docId = parseInt(btn.dataset.docId, 10);
                const verify = btn.dataset.verify === '1';
                this.toggleVerifyDocument(docId, verify);
            } else if (e.target.closest('.doc-row')) {
                const row = e.target.closest('.doc-row');
                const filePath = row.getAttribute('data-file-path');
                const docId = parseInt(row.getAttribute('data-doc-id'), 10);
                const verified = row.getAttribute('data-verified') === '1';
                this.viewDocument(filePath);
                // Attach verify button state in document modal footer
                const dl = document.getElementById('downloadLink');
                if (dl) {
                    dl.textContent = verified ? 'Verified' : 'Verify';
                    dl.className = verified ? 'btn btn-success disabled' : 'btn btn-success';
                    dl.toggleAttribute('disabled', verified);
                    dl.setAttribute('data-doc-id', String(docId));
                    dl.setAttribute('data-verify', '1');
                }
            } else if (e.target.closest('.view-docs-btn')) {
                const loanId = e.target.closest('.view-docs-btn').dataset.loanId;
                this.viewDocuments(loanId);
            }
        });

        // Modal verify button handler
        document.getElementById('documentModal')?.addEventListener('click', (e) => {
            const btn = e.target.closest('#downloadLink');
            if (!btn) return;
            const docId = parseInt(btn.getAttribute('data-doc-id') || '0', 10);
            const verify = true; // always verify; unverify disabled
            if (docId > 0 && !btn.disabled) this.toggleVerifyDocument(docId, verify);
        });
    }

    showAlert(message, type = 'info') {
        const map = { danger: 'error', error: 'error', success: 'success', info: 'info', warning: 'warning' };
        const icon = map[type] || 'info';
        if (window.Swal) {
            Swal.fire({
                toast: true,
                icon,
                title: message,
                position: 'top-end',
                showConfirmButton: false,
                timer: 2000,
                timerProgressBar: true
            });
        } else {
            // Fallback minimal toast without close button
            const el = document.createElement('div');
            el.className = 'position-fixed bg-dark text-white rounded px-3 py-2';
            el.style.cssText = 'top:20px;right:20px;z-index:9999;opacity:0.95;';
            el.textContent = message;
            document.body.appendChild(el);
            setTimeout(() => el.remove(), 2000);
        }
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new LoanManagement();
});

// Export the class for potential use in other modules
export default LoanManagement;
