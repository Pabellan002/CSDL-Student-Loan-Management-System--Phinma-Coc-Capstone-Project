import StudentSidebarManager from '../modules/students/studentSidebarManager.js';
import StudentProfileManager from '../modules/students/studentProfileManager.js';
import StudentNotificationManager from '../modules/students/studentNotificationManager.js';
import LoansService from '../modules/students/loansService.js';
import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';

class StudentLoans {
    constructor() {
        // Enforce session via shared SessionChecker
        try { const sc = new SessionChecker(); sc.init(); } catch {}
        this.sidebar = new StudentSidebarManager();
        this.profile = new StudentProfileManager();
        this.notifications = new StudentNotificationManager();
        this.loansService = new LoansService();
        this.sessionTimeout = new window.SessionTimeoutManager();
        this.init();
    }

    async init() {
        try {
            console.log('StudentLoans: Initializing...');
            // Session is enforced by SessionChecker; no local check required

            // Profile manager handles logout automatically
            // Notifications are initialized automatically in constructor
            await this.loadLoans();
            this.bindEvents();
            this.updateCountBadge();
            
            console.log('StudentLoans initialization complete');
        } catch (e) {
            console.error('Student loans init failed', e);
            window.location.href = '../auth/login.html';
        }
    }

    // Removed local checkSession; SessionChecker handles this globally


    
    getInitials(fullName) {
        if (!fullName || fullName === 'Student') {
            return 'S';
        }
        const names = fullName.trim().split(' ');
        if (names.length === 1) {
            return names[0].charAt(0).toUpperCase();
        }
        return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase();
    }

    async loadLoans() {
        try {
            const response = await this.loansService.loadLoans();
            this.loansService.populateLoanSummary(response.data?.loans || []);
            this.loansService.populateLoanTable();
            this.updateCountBadge();
            await this.loadStudentInfo();
        } catch (error) {
            console.error('Error loading loans:', error);
            this.loansService.setDefaultStudentInfo();
        }
    }

    async loadStudentInfo() {
        try {
            const response = await this.loansService.loadStudentInfo();
            if (response?.success && response?.student) {
                this.populateStudentInfo(response.student);
                if (this.profile) {
                    this.profile.setStudentData(response.student);
                }
            }
        } catch (error) {
            console.error('Error loading student info:', error);
        }
    }

    populateStudentInfo(student) {
        console.log('Populating student info:', student);
        
        if (!student || !student.full_name) {
            console.warn('No student data provided');
            return;
        }

        const displayName = student.full_name || (student.student_first_name + ' ' + student.student_last_name) || 'Student';
        const initials = this.getInitials(displayName);
        
        // Update header and sidebar profile
        const headerAvatar = document.getElementById('headerUserAvatarImg');
        const headerName = document.getElementById('headerUserName');
        const sidebarAvatar = document.getElementById('sidebarProfileAvatar');
        const sidebarName = document.getElementById('sidebarProfileName');
        const sidebarRole = document.getElementById('sidebarProfileRole');
        
        if (headerAvatar) {
            headerAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=32`;
        }
        
        if (headerName) {
            headerName.textContent = displayName;
        }
        
        if (sidebarAvatar) {
            sidebarAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=64`;
        }
        
        if (sidebarName) {
            sidebarName.textContent = displayName;
        }
        
        if (sidebarRole) {
            sidebarRole.textContent = 'Student';
        }
        
        console.log('Student profile updated:', { displayName, initials });
    }

    populateLoanData() {
        // Update total count badge
        const totalCountElement = document.getElementById('totalCount');
        if (totalCountElement) {
            totalCountElement.textContent = `${this.loansData.length} loans`;
        }
    }

    updateStatistics() {
        const stats = this.calculateStatistics();
        
        document.getElementById('approvedLoans').textContent = stats.approved;
        document.getElementById('pendingLoans').textContent = stats.pending;
        document.getElementById('rejectedLoans').textContent = stats.rejected;
        document.getElementById('totalLoans').textContent = stats.total;
    }

    calculateStatistics() {
        const stats = {
            approved: 0,
            pending: 0,
            rejected: 0,
            total: this.loansData.length
        };

        this.loansData.forEach(loan => {
            if (loan.status === 'approved' || loan.status === 'disbursed') {
                stats.approved++;
            } else if (loan.status === 'pending') {
                stats.pending++;
            } else if (loan.status === 'rejected' || loan.status === 'declined') {
                stats.rejected++;
            }
        });

        return stats;
    }

    populateLoanTable() {
        const tbody = document.querySelector('#loanTable tbody');
        if (!tbody) return;

        if (!this.loansData || this.loansData.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-muted py-4">
                        <i class="bi bi-inbox me-2"></i>No loan applications found
                    </td>
                </tr>
            `;
            this.updatePaginationInfo();
            return;
        }

        // Calculate pagination
        const startIndex = (this.currentPage - 1) * this.pageSize;
        const endIndex = startIndex + this.pageSize;
        const pageData = this.loansData.slice(startIndex, endIndex);

        tbody.innerHTML = pageData.map(loan => `
            <tr class="clickable-row" style="cursor: pointer;" data-loan-id="${loan.loan_id}">
                <td>
                    <div class="d-flex align-items-center">
                        <i class="bi bi-file-earmark-text text-success me-2"></i>
                        <span class="fw-semibold">${loan.application_number || 'N/A'}</span>
                    </div>
                </td>
                <td>
                    <span class="fw-bold text-success">${this.formatCurrency(loan.amount || 0)}</span>
                </td>
                <td>
                    <span class="badge ${this.getStatusClass(loan.status)}">
                        ${this.getStatusText(loan.status)}
                    </span>
                </td>
                <td>
                    <span class="text-muted">${this.formatDate(loan.application_date) || 'N/A'}</span>
                </td>
                <td>
                    <span class="text-muted">${loan.application_period || 'Regular'}</span>
                </td>
            </tr>
        `).join('');

        this.updatePaginationInfo();
        this.updateCountBadge();
    }

    showLoanDetails(loanId) {
        const loan = this.loansData.find(l => l.loan_id == loanId);
        if (!loan) return;

        const modal = new bootstrap.Modal(document.getElementById('loanDetailsModal'));
        const content = document.getElementById('loanDetailsContent');
        
        content.innerHTML = `
            <!-- Loan Summary Card -->
            <div class="row mb-4">
                <div class="col-12">
                    <div class="card border-0 bg-light">
                        <div class="card-body p-4">
                            <div class="row align-items-center">
                                <div class="col-md-8">
                                    <div class="d-flex align-items-center mb-2">
                                        <div class="bg-success rounded-circle p-2 me-3">
                                            <i class="bi bi-file-earmark-text text-white fs-5"></i>
                                        </div>
                                        <div>
                                            <h5 class="mb-1 fw-bold">${loan.application_number || 'N/A'}</h5>
                                            <p class="text-muted mb-0">Application submitted on ${this.formatDate(loan.application_date) || 'N/A'}</p>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-md-4 text-md-end">
                                    <div class="mb-2">
                                        <span class="text-muted small">Loan Amount</span>
                                        <div class="h4 mb-0 fw-bold text-success">${this.formatCurrency(loan.amount || 0)}</div>
                                    </div>
                                    <span class="badge ${this.getStatusClass(loan.status)} fs-6 px-3 py-2">
                                        ${this.getStatusText(loan.status)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Detailed Information -->
            <div class="row">
                <div class="col-md-6">
                    <div class="card border-0 shadow-sm">
                        <div class="card-header bg-white border-0 pb-0">
                            <h6 class="mb-0 fw-semibold text-success">
                                <i class="bi bi-info-circle me-2"></i>Application Information
                            </h6>
                        </div>
                        <div class="card-body">
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Application Number</label>
                                <div class="fw-bold text-dark">${loan.application_number || 'N/A'}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Application Date</label>
                                <div class="text-dark">${this.formatDate(loan.application_date) || 'N/A'}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Application Period</label>
                                <div class="text-dark">${loan.application_period || 'Regular'}</div>
                            </div>
                            <div class="mb-0">
                                <label class="form-label text-muted small fw-semibold">Reason</label>
                                <div class="text-dark">${loan.reason || 'N/A'}</div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="card border-0 shadow-sm">
                        <div class="card-header bg-white border-0 pb-0">
                            <h6 class="mb-0 fw-semibold text-success">
                                <i class="bi bi-calendar-check me-2"></i>Loan Timeline
                            </h6>
                        </div>
                        <div class="card-body">
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Current Step</label>
                                <div class="text-dark">${loan.current_step || 'Application Submitted'}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Due Date</label>
                                <div class="text-dark">${this.formatDate(loan.due_date) || 'N/A'}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Approval Date</label>
                                <div class="text-dark">${this.formatDate(loan.approval_date) || 'N/A'}</div>
                            </div>
                            <div class="mb-0">
                                <label class="form-label text-muted small fw-semibold">Progress</label>
                                <div class="d-flex align-items-center">
                                    <div class="progress flex-grow-1 me-2" style="height: 8px;">
                                        <div class="progress-bar bg-success" style="width: ${loan.progress || 0}%"></div>
                                    </div>
                                    <span class="text-muted small">${loan.progress || 0}%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Progress Steps -->
            <div class="mt-4">
                <div class="card border-0 shadow-sm">
                    <div class="card-header bg-white border-0 pb-0">
                        <h6 class="mb-0 fw-semibold text-success">
                            <i class="bi bi-diagram-3 me-2"></i>Application Progress
                        </h6>
                    </div>
                    <div class="card-body">
                        <div class="step-indicator">
                            <div class="step ${loan.progress >= 20 ? 'completed' : loan.progress >= 10 ? 'current' : 'pending'}">
                                <div class="step-number">1</div>
                                <small>Application Submitted</small>
                            </div>
                            <div class="step-line"></div>
                            <div class="step ${loan.progress >= 40 ? 'completed' : loan.progress >= 30 ? 'current' : 'pending'}">
                                <div class="step-number">2</div>
                                <small>Under Review</small>
                            </div>
                            <div class="step-line"></div>
                            <div class="step ${loan.progress >= 60 ? 'completed' : loan.progress >= 50 ? 'current' : 'pending'}">
                                <div class="step-number">3</div>
                                <small>Approval</small>
                            </div>
                            <div class="step-line"></div>
                            <div class="step ${loan.progress >= 80 ? 'completed' : loan.progress >= 70 ? 'current' : 'pending'}">
                                <div class="step-number">4</div>
                                <small>Disbursement</small>
                            </div>
                            <div class="step-line"></div>
                            <div class="step ${loan.progress >= 100 ? 'completed' : loan.progress >= 90 ? 'current' : 'pending'}">
                                <div class="step-number">5</div>
                                <small>Completed</small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        modal.show();
    }

    getStatusClass(status) {
        switch (status) {
            case 'approved': return 'bg-success';
            case 'disbursed': return 'bg-info';
            case 'pending': return 'bg-warning';
            case 'rejected': return 'bg-danger';
            default: return 'bg-secondary';
        }
    }

    getStatusText(status) {
        switch (status) {
            case 'approved': return 'Approved';
            case 'disbursed': return 'Disbursed';
            case 'pending': return 'Pending';
            case 'rejected': return 'Rejected';
            default: return 'Unknown';
        }
    }

    formatCurrency(amount) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP',
            minimumFractionDigits: 2
        }).format(amount);
    }

    showError(message) {
        Swal.fire({
            title: 'Error',
            text: message,
            icon: 'error',
            confirmButtonText: 'OK'
        });
    }

    showSuccess(message) {
        Swal.fire({
            title: 'Success',
            text: message,
            icon: 'success',
            timer: 2000,
            showConfirmButton: false
        });
    }

    bindEvents() {
        // Pagination events
        const pageSizeElement = document.getElementById('loanPageSize');
        if (pageSizeElement) {
            pageSizeElement.addEventListener('change', (e) => {
                this.loansService.pageSize = parseInt(e.target.value);
                this.loansService.currentPage = 1;
                this.loansService.populateLoanTable();
                this.updateCountBadge();
            });
        }

        const prevPageElement = document.getElementById('loanPrevPage');
        if (prevPageElement) {
            prevPageElement.addEventListener('click', () => {
                this.loansService.goToPage(this.loansService.currentPage - 1);
                this.updateCountBadge();
            });
        }

        const nextPageElement = document.getElementById('loanNextPage');
        if (nextPageElement) {
            nextPageElement.addEventListener('click', () => {
                this.loansService.goToPage(this.loansService.currentPage + 1);
                this.updateCountBadge();
            });
        }

        // Table row click events using event delegation
        const loanTable = document.getElementById('loanTable');
        if (loanTable) {
            loanTable.addEventListener('click', (e) => {
                const row = e.target.closest('.clickable-row');
                if (row) {
                    const loanId = row.getAttribute('data-loan-id');
                    if (loanId) {
                        this.loansService.viewLoanDetails(loanId);
                    }
                }
            });
        }

        console.log('StudentLoans: Events bound');
    }

    updateCountBadge(){
        try{
            const total = Array.isArray(this.loansService?.loansData) ? this.loansService.loansData.length : 0;
            const el = document.getElementById('totalCount');
            if(el){ el.textContent = `${total} loans`; }
        }catch(e){ /* no-op */ }
    }

    updatePaginationInfo() {
        const pageInfo = document.getElementById('loanPageInfo');
        const prevBtn = document.getElementById('loanPrevPage');
        const nextBtn = document.getElementById('loanNextPage');

        if (pageInfo) {
            pageInfo.textContent = `Page ${this.currentPage || 1} of ${this.totalPages || 1}`;
        }

        if (prevBtn) {
            prevBtn.disabled = (this.currentPage || 1) <= 1;
        }

        if (nextBtn) {
            nextBtn.disabled = (this.currentPage || 1) >= (this.totalPages || 1);
        }
    }

    formatDate(dateString) {
        if (!dateString) return 'N/A';
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        } catch (error) {
            return 'N/A';
        }
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new StudentLoans();
});
