import StudentSidebarManager from '../modules/students/studentSidebarManager.js';
import StudentProfileManager from '../modules/students/studentProfileManager.js';
import StudentNotificationManager from '../modules/students/studentNotificationManager.js';
import BalancesService from '../modules/students/balancesService.js';
import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';

class StudentBalances {
    constructor() {
        // Enforce session via shared SessionChecker
        try { const sc = new SessionChecker(); sc.init(); } catch {}
        this.sidebar = new StudentSidebarManager();
        this.profile = new StudentProfileManager();
        this.notifications = new StudentNotificationManager();
        this.balancesService = new BalancesService();
        this.sessionTimeout = new window.SessionTimeoutManager();
        this.init();
    }

    async init() {
        try {
            console.log('StudentBalances: Initializing...');
            // Session is enforced by SessionChecker; no local check required

            // Profile manager handles logout automatically
            // Notifications are initialized automatically in constructor
            await this.loadBalances();
            this.bindEvents();
            this.updateCountBadge();
            
            console.log('StudentBalances initialization complete');
        } catch (error) {
            console.error('Error initializing balances:', error);
            // If there's an error, redirect to login
            window.location.href = '../auth/login.html';
        }
    }

    // Removed local checkSession; SessionChecker handles this globally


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

    getInitials(fullName) {
        if (!fullName || fullName === 'Student') {
            return 'S';
        }
        
        const names = fullName.trim().split(' ');
        if (names.length === 1) {
            return names[0].charAt(0).toUpperCase();
        } else if (names.length === 2) {
            return (names[0].charAt(0) + names[1].charAt(0)).toUpperCase();
        } else {
            return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase();
        }
    }

    async loadBalances() {
        try {
            const response = await this.balancesService.loadBalances();
            this.balancesService.populateBalanceData(response);
            this.updateCountBadge();
            await this.loadStudentInfo();
        } catch (error) {
            console.error('Error loading balances:', error);
            this.balancesService.setDefaultStudentInfo();
        }
    }

    async loadStudentInfo() {
        try {
            const response = await this.balancesService.loadStudentInfo();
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

    populateBalanceData() {
        console.log('Populating balance data:', this.balanceData);
        
        // Calculate totals from actual balance data from database
        const totalBalance = this.balanceData.reduce((sum, balance) => {
            const total = parseFloat(balance.balance_total_balance || 0);
            return sum + total;
        }, 0);
        
        const remainingBalance = this.balanceData.reduce((sum, balance) => {
            const remaining = parseFloat(balance.balance_remaining_balance || 0);
            return sum + remaining;
        }, 0);
        
        const currentBalance = this.balanceData.reduce((sum, balance) => {
            const current = parseFloat(balance.balance_current_balance || 0);
            return sum + current;
        }, 0);
        
        const outstandingLoans = this.balanceData.filter(balance => {
            const remaining = parseFloat(balance.balance_remaining_balance || 0);
            return remaining > 0;
        }).length;

        console.log('Calculated totals:', { totalBalance, remainingBalance, currentBalance, outstandingLoans });

        // Update overview cards with null checks
        const totalBalanceEl = document.getElementById('totalBalance');
        const remainingBalanceEl = document.getElementById('remainingBalance');
        const currentBalanceEl = document.getElementById('currentBalance');
        const outstandingLoansEl = document.getElementById('outstandingLoans');

        if (totalBalanceEl) {
            totalBalanceEl.textContent = this.formatCurrency(totalBalance);
            console.log('Updated totalBalance:', this.formatCurrency(totalBalance));
        }
        if (remainingBalanceEl) {
            remainingBalanceEl.textContent = this.formatCurrency(remainingBalance);
            console.log('Updated remainingBalance:', this.formatCurrency(remainingBalance));
        }
        if (currentBalanceEl) {
            currentBalanceEl.textContent = this.formatCurrency(currentBalance);
            console.log('Updated currentBalance:', this.formatCurrency(currentBalance));
        }
        if (outstandingLoansEl) {
            outstandingLoansEl.textContent = outstandingLoans.toString();
            console.log('Updated outstandingLoans:', outstandingLoans);
        }
    }

    populateBalanceTable() {
        // Use custom pagination instead of DataTables pagination
        this.renderTable();
        this.updatePaginationInfo();
        this.updateCountBadge();
        
        // Store reference for global access
        window.studentBalances = this;
    }

    renderTable() {
        const tbody = document.querySelector('#balanceTable tbody');
        const startIndex = (this.currentPage - 1) * this.pageSize;
        const endIndex = startIndex + this.pageSize;
        const pageData = this.balanceData.slice(startIndex, endIndex);

        console.log('Rendering table with data:', pageData);
        console.log('Total balance data:', this.balanceData);

        if (pageData.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-muted py-4">
                        <i class="bi bi-inbox me-2"></i>No balance records found
                    </td>
                </tr>
            `;
            this.setCountBadge(0, Array.isArray(this.balanceData) ? this.balanceData.length : 0);
            return;
        }

        tbody.innerHTML = pageData.map(balance => {
            console.log('Rendering balance row:', balance);
            console.log('Advice to pay value:', balance.balance_advice_to_pay);
            
            const remainingBalance = parseFloat(balance.balance_remaining_balance || 0);
            const adviceAmount = parseFloat(balance.balance_advice_to_pay || 0);
            
            console.log('Remaining balance:', remainingBalance, 'Advice amount:', adviceAmount);
            
            let adviseToPayCell = '';
            if (remainingBalance <= 0) {
                adviseToPayCell = '<span class="text-success fw-semibold">Fully Paid</span>';
            } else {
                if (adviceAmount > 0) {
                    adviseToPayCell = `<span class="fw-bold text-warning">${this.formatCurrency(adviceAmount)}</span>`;
                } else {
                    adviseToPayCell = '<span class="text-muted">N/A</span>';
                }
            }
            
            return `
            <tr class="balance-row" data-balance-id="${balance.balance_id}" style="cursor: pointer;">
                <td class="align-middle">
                    <div class="fw-semibold">${balance.sy_code || 'N/A'}</div>
                    <small class="text-muted">${balance.sy_start_date ? `${balance.sy_start_date} - ${balance.sy_end_date}` : 'N/A'}</small>
                </td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_total_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_remaining_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_previous_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_current_balance || 0)}</td>
                <td class="text-center align-middle">${adviseToPayCell}</td>
            </tr>
        `;
        }).join('');

        // Add click event listeners to table rows
        this.bindTableRowEvents();

        // Update count badge based on displayed rows vs total
        this.setCountBadge(pageData.length, Array.isArray(this.balanceData) ? this.balanceData.length : 0);
    }

    bindTableRowEvents() {
        const rows = document.querySelectorAll('.balance-row');
        rows.forEach(row => {
            row.addEventListener('click', () => {
                const balanceId = row.getAttribute('data-balance-id');
                this.viewBalanceDetails(parseInt(balanceId));
            });
        });
    }

    updatePaginationInfo() {
        const totalRecords = this.balanceData ? this.balanceData.length : 0;
        this.totalPages = Math.max(1, Math.ceil(totalRecords / this.pageSize));
        
        // Ensure currentPage is valid
        if (!this.currentPage || this.currentPage < 1) {
            this.currentPage = 1;
        }
        if (this.currentPage > this.totalPages) {
            this.currentPage = this.totalPages;
        }
        
        console.log('Pagination info:', { totalRecords, currentPage: this.currentPage, totalPages: this.totalPages, pageSize: this.pageSize });
        
        // Count badge is updated by service to reflect total only
        
        // Update page info if element exists
        const pageInfoElement = document.getElementById('balancePageInfo');
        if (pageInfoElement) {
            pageInfoElement.textContent = `Page ${this.currentPage} of ${this.totalPages}`;
        }
        
        // Update pagination buttons if they exist
        const prevBtn = document.getElementById('balancePrevPage');
        const nextBtn = document.getElementById('balanceNextPage');
        
        if (prevBtn) {
            prevBtn.disabled = this.currentPage === 1;
            prevBtn.classList.toggle('disabled', this.currentPage === 1);
        }
        if (nextBtn) {
            nextBtn.disabled = this.currentPage === this.totalPages;
            nextBtn.classList.toggle('disabled', this.currentPage === this.totalPages);
        }
    }

    showFallbackTable() {
        const tbody = document.querySelector('#balanceTable tbody');
        
        if (!this.balanceData || this.balanceData.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-muted py-4">
                        <i class="bi bi-inbox me-2"></i>No balance records found
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = this.balanceData.map(balance => {
            const remainingBalance = parseFloat(balance.balance_remaining_balance || 0);
            const adviceAmount = parseFloat(balance.balance_advice_to_pay || 0);
            
            let adviseToPayCell = '';
            if (remainingBalance <= 0) {
                adviseToPayCell = '<span class="text-success fw-semibold">Fully Paid</span>';
            } else {
                if (adviceAmount > 0) {
                    adviseToPayCell = `<span class="fw-bold text-warning">${this.formatCurrency(adviceAmount)}</span>`;
                } else {
                    adviseToPayCell = '<span class="text-muted">N/A</span>';
                }
            }
            
            return `
            <tr class="balance-row" data-balance-id="${balance.balance_id}" style="cursor: pointer;">
                <td class="align-middle">
                    <div class="fw-semibold">${balance.sy_code || 'N/A'}</div>
                    <small class="text-muted">${balance.sy_start_date ? `${balance.sy_start_date} - ${balance.sy_end_date}` : 'N/A'}</small>
                </td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_total_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_remaining_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_previous_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_current_balance || 0)}</td>
                <td class="text-center align-middle">${adviseToPayCell}</td>
            </tr>
        `;
        }).join('');

        // Add click event listeners to table rows
        this.bindFallbackTableEvents();
        
        // Store reference for global access
        window.studentBalances = this;
    }

    bindFallbackTableEvents() {
        const rows = document.querySelectorAll('.balance-row');
        rows.forEach(row => {
            row.addEventListener('click', () => {
                const balanceId = row.getAttribute('data-balance-id');
                this.viewBalanceDetails(parseInt(balanceId));
            });
        });
    }

    viewBalanceDetails(balanceId) {
        const balance = this.balanceData.find(b => b.balance_id === balanceId);
        if (!balance) return;

        const modalContent = document.getElementById('balanceDetailsContent');
        modalContent.innerHTML = this.generateBalanceDetailsHTML(balance);

        const modal = new bootstrap.Modal(document.getElementById('balanceDetailsModal'));
        modal.show();
    }

    generateBalanceDetailsHTML(balance) {
        const paidAmount = (balance.balance_total_balance || 0) - (balance.balance_remaining_balance || 0);
        const progressPercentage = balance.balance_total_balance > 0 ? 
            ((paidAmount / balance.balance_total_balance) * 100).toFixed(1) : 0;

        return `
            <div class="text-center mb-4">
                <div class="rounded-circle bg-success bg-opacity-10 d-inline-flex align-items-center justify-content-center" style="width:80px;height:80px;">
                    <i class="bi bi-wallet2 text-success" style="font-size: 2.5rem;"></i>
                </div>
                <h4 class="mt-3 mb-2">${balance.sy_code || 'N/A'}</h4>
                <div class="d-inline-flex gap-2 align-items-center mb-3">
                    <span class="badge bg-success-subtle text-success fs-6">${balance.sy_code || 'N/A'}</span>
                    <span class="badge bg-secondary fs-6">${balance.sy_start_date || 'N/A'} - ${balance.sy_end_date || 'N/A'}</span>
                </div>
            </div>

            <!-- Balance Summary Cards -->
            <div class="row g-3 mb-4">
                <div class="col-md-3">
                    <div class="card border-success">
                        <div class="card-body text-center">
                            <i class="bi bi-currency-dollar text-success fs-4 mb-2"></i>
                            <h6 class="card-title text-muted">Total Balance</h6>
                            <h5 class="text-success">${this.formatCurrency(balance.balance_total_balance || 0)}</h5>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card border-warning">
                        <div class="card-body text-center">
                            <i class="bi bi-wallet2 text-warning fs-4 mb-2"></i>
                            <h6 class="card-title text-muted">Remaining</h6>
                            <h5 class="text-warning">${this.formatCurrency(balance.balance_remaining_balance || 0)}</h5>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card border-info">
                        <div class="card-body text-center">
                            <i class="bi bi-check-circle text-info fs-4 mb-2"></i>
                            <h6 class="card-title text-muted">Paid Amount</h6>
                            <h5 class="text-info">${this.formatCurrency(paidAmount)}</h5>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card border-primary">
                        <div class="card-body text-center">
                            <i class="bi bi-percent text-primary fs-4 mb-2"></i>
                            <h6 class="card-title text-muted">Progress</h6>
                            <h5 class="text-primary">${progressPercentage}%</h5>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Progress Bar -->
            <div class="mb-4">
                <h6 class="text-success mb-3"><i class="bi bi-bar-chart me-2"></i>Payment Progress</h6>
                <div class="progress" style="height: 20px;">
                    <div class="progress-bar bg-success" role="progressbar" style="width: ${progressPercentage}%" aria-valuenow="${progressPercentage}" aria-valuemin="0" aria-valuemax="100">
                        ${progressPercentage}% Complete
                    </div>
                </div>
                <div class="d-flex justify-content-between mt-2">
                    <small class="text-muted">Paid: ${this.formatCurrency(paidAmount)}</small>
                    <small class="text-muted">Remaining: ${this.formatCurrency(balance.balance_remaining_balance || 0)}</small>
                </div>
            </div>

            <!-- Detailed Information -->
            <div class="row g-3">
                <div class="col-md-6">
                    <h6 class="text-success mb-3"><i class="bi bi-info-circle me-2"></i>Balance Information</h6>
                    <div class="list-group list-group-flush">
                        <div class="list-group-item d-flex justify-content-between align-items-center px-0">
                            <span class="fw-semibold">Total Balance</span>
                            <span class="text-success fw-bold">${this.formatCurrency(balance.balance_total_balance || 0)}</span>
                        </div>
                        <div class="list-group-item d-flex justify-content-between align-items-center px-0">
                            <span class="fw-semibold">Remaining Balance</span>
                            <span class="text-warning fw-bold">${this.formatCurrency(balance.balance_remaining_balance || 0)}</span>
                        </div>
                        <div class="list-group-item d-flex justify-content-between align-items-center px-0">
                            <span class="fw-semibold">Paid Amount</span>
                            <span class="text-info fw-bold">${this.formatCurrency(paidAmount)}</span>
                        </div>
                    </div>
                </div>
                <div class="col-md-6">
                    <h6 class="text-success mb-3"><i class="bi bi-arrow-left-right me-2"></i>Balance History</h6>
                    <div class="list-group list-group-flush">
                        <div class="list-group-item d-flex justify-content-between align-items-center px-0">
                            <span class="fw-semibold">Previous Balance</span>
                            <span class="text-secondary fw-bold">${this.formatCurrency(balance.balance_previous_balance || 0)}</span>
                        </div>
                        <div class="list-group-item d-flex justify-content-between align-items-center px-0">
                            <span class="fw-semibold">Current Balance</span>
                            <span class="text-primary fw-bold">${this.formatCurrency(balance.balance_current_balance || 0)}</span>
                        </div>
                        <div class="list-group-item d-flex justify-content-between align-items-center px-0">
                            <span class="fw-semibold">Payment Progress</span>
                            <span class="text-success fw-bold">${progressPercentage}%</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Additional Details -->
            ${balance.balance_as_of_date ? `
            <div class="mt-4">
                <h6 class="text-success mb-3"><i class="bi bi-calendar me-2"></i>Additional Information</h6>
                <div class="row">
                    <div class="col-md-6">
                        <div class="mb-2">
                            <label class="form-label fw-semibold text-muted small mb-0">As of Date</label>
                            <div>${new Date(balance.balance_as_of_date).toLocaleDateString('en-PH')}</div>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="mb-2">
                            <label class="form-label fw-semibold text-muted small mb-0">Last Updated</label>
                            <div>${balance.balance_updated_at ? new Date(balance.balance_updated_at).toLocaleDateString('en-PH') : 'N/A'}</div>
                        </div>
                    </div>
                </div>
            </div>
            ` : ''}
        `;
    }

    bindEvents() {
        // Page size change (if element exists)
        const pageSizeElement = document.getElementById('balancePageSize');
        if (pageSizeElement) {
            pageSizeElement.addEventListener('change', (e) => {
                this.balancesService.pageSize = parseInt(e.target.value);
                this.balancesService.currentPage = 1; // Reset to first page
                this.balancesService.renderTable();
                this.balancesService.updatePaginationInfo();
                this.updateCountBadge();
            });
        }

        // Pagination buttons (if elements exist)
        const prevPageElement = document.getElementById('balancePrevPage');
        if (prevPageElement) {
            prevPageElement.addEventListener('click', () => {
                this.balancesService.goToPage(this.balancesService.currentPage - 1);
                this.updateCountBadge();
            });
        }

        const nextPageElement = document.getElementById('balanceNextPage');
        if (nextPageElement) {
            nextPageElement.addEventListener('click', () => {
                this.balancesService.goToPage(this.balancesService.currentPage + 1);
                this.updateCountBadge();
            });
        }

        // Student modules handle sidebar and profile functionality
    }

    updateCountBadge(){
        try{
            const total = Array.isArray(this.balancesService?.balanceData) ? this.balancesService.balanceData.length : 0;
            const el = document.getElementById('totalCount');
            if(el){ el.textContent = `${total} balances`; }
        }catch(e){ /* no-op */ }
    }


    formatCurrency(amount) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(amount);
    }

    showError(message) {
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: message,
            confirmButtonColor: '#198754'
        });
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new StudentBalances();
});