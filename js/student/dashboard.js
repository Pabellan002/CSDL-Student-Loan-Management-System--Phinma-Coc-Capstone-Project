import StudentSidebarManager from '../modules/students/studentSidebarManager.js';
import StudentProfileManager from '../modules/students/studentProfileManager.js';
import StudentNotificationManager from '../modules/students/studentNotificationManager.js';
import DashboardService from '../modules/students/dashboardService.js';
// SessionTimeoutManager is available globally from sessionManager.js
import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';

class StudentDashboard {
    constructor() {
        // Enforce session via shared SessionChecker
        try { const sc = new SessionChecker(); sc.init(); } catch {}
        this.sidebar = new StudentSidebarManager();
        this.profile = new StudentProfileManager();
        this.notifications = new StudentNotificationManager();
        this.dashboardService = new DashboardService();
        this.sessionTimeout = new window.SessionTimeoutManager();
        console.log('SessionTimeoutManager initialized:', this.sessionTimeout);
        this.init();
    }

    async init() {
        try {
            console.log('StudentDashboard: Initializing...');
            
            // Session is enforced by SessionChecker; no local check required

            // Profile manager handles logout automatically
            // No need to load notifications since we're using Web Push only
            await this.loadBalances();
            this.bindEvents();
            
            // Initialize calendar
            this.initCalendar();
            this.startRealTimeUpdates();
        } catch (e) {
            console.error('Student dashboard init failed', e);
            // If there's an error, redirect to login
            window.location.href = '../auth/login.html';
        }
    }

    // Removed local checkSession; SessionChecker handles this globally

    bindEvents() {
        // Search and filters
        const search = document.getElementById('searchLoans');
        const yearFilter = document.getElementById('yearFilter');
        const statusFilter = document.getElementById('statusFilter');
        const itemsPerPage = document.getElementById('itemsPerPage');
        
        if (search) search.addEventListener('input', () => {
            this.renderLoanHistory();
            this.showToast('Results filtered by search term', 'info');
        });
        if (yearFilter) yearFilter.addEventListener('change', () => {
            this.renderLoanHistory();
            this.showToast('Results filtered by year', 'info');
        });
        if (statusFilter) statusFilter.addEventListener('change', () => {
            this.renderLoanHistory();
            this.showToast('Results filtered by status', 'info');
        });
        if (itemsPerPage) itemsPerPage.addEventListener('change', () => {
            this.currentPage = 1;
            this.renderLoanHistory();
            this.showToast(`Showing ${itemsPerPage.value} items per page`, 'info');
        });
        
        // Pagination
        const prevBtn = document.getElementById('prevPage');
        const nextBtn = document.getElementById('nextPage');
        
        if (prevBtn) prevBtn.addEventListener('click', () => {
            if (this.currentPage > 1) {
                this.currentPage--;
                this.renderLoanHistory();
                this.showToast(`Navigated to page ${this.currentPage}`, 'info');
            }
        });
        
        if (nextBtn) nextBtn.addEventListener('click', () => {
            const totalPages = Math.ceil((this.loanHistory || []).length / parseInt(document.getElementById('itemsPerPage')?.value || '10', 10));
            if (this.currentPage < totalPages) {
                this.currentPage++;
                this.renderLoanHistory();
                this.showToast(`Navigated to page ${this.currentPage}`, 'info');
            }
        });
        
        // Mobile sidebar functionality
        this.bindMobileSidebarEvents();
        
        // Populate filters
        this.populateFilters();
    }

    showToast(message, type = 'info') {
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



    populateFilters() {
        // Populate year filter
        const yearFilter = document.getElementById('yearFilter');
        if (yearFilter && this.loanHistory) {
            const years = [...new Set(this.loanHistory.map(loan => loan.sy_code || loan.school_year_code).filter(Boolean))];
            yearFilter.innerHTML = '<option value="">All Years</option>' + 
                years.map(year => `<option value="${year}">${year}</option>`).join('');
        }
    }

    bindMobileSidebarEvents() {
        const mobileToggle = document.getElementById('mobileSidebarToggle');
        const sidebar = document.getElementById('sidebarMenu');
        const overlay = document.getElementById('mobileSidebarOverlay');
        
        if (mobileToggle) {
            mobileToggle.addEventListener('click', () => {
                sidebar.classList.add('show');
                overlay.classList.add('show');
                document.body.style.overflow = 'hidden';
            });
        }
        
        if (overlay) {
            overlay.addEventListener('click', () => {
                this.closeMobileSidebar();
            });
        }
        
        // Close sidebar when clicking on navigation links
        const navLinks = sidebar.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                if (window.innerWidth < 768) {
                    this.closeMobileSidebar();
                }
            });
        });
        
        // Handle window resize
        window.addEventListener('resize', () => {
            if (window.innerWidth >= 768) {
                this.closeMobileSidebar();
            }
        });
    }
    
    closeMobileSidebar() {
        const sidebar = document.getElementById('sidebarMenu');
        const overlay = document.getElementById('mobileSidebarOverlay');
        
        if (sidebar) sidebar.classList.remove('show');
        if (overlay) overlay.classList.remove('show');
        document.body.style.overflow = '';
    }

    async loadBalances() {
        try {
            // Load balance data
            const balanceResponse = await this.dashboardService.loadBalances();
            this.dashboardService.populateBalanceCards(balanceResponse);
            
            // Load student info for profile display
            const studentResponse = await this.dashboardService.loadStudentInfo();
            if (studentResponse?.success && studentResponse?.student) {
                this.dashboardService.populateStudentProfile(studentResponse.student);
                this.populateStudentInfo(studentResponse.student);
                if (this.profile) {
                    this.profile.setStudentData(studentResponse.student);
                }
            }
            
            // Load loan data for summary and history table
            const loanResponse = await this.dashboardService.loadLoans();
            if (loanResponse?.success && loanResponse?.data?.loans) {
                this.loanHistory = loanResponse.data.loans;
                this.dashboardService.populateLoanSummary(loanResponse.data.loans);
                this.renderLoanHistory();
            }
            
        } catch (e) {
            console.error('Failed loading balances:', e);
            this.dashboardService.setDefaultStudentInfo();
        }
    }

    updateStats() {
        console.log('Updating stats with rows:', this.rows);
        const latest = this.rows?.[0] || {};
        const sum = (keyCandidates) => this.rows.reduce((acc, r) => {
            const val = keyCandidates.reduce((v,k)=> (v ?? r[k]), undefined);
            const num = Number(val);
            return acc + (isFinite(num) ? num : 0);
        }, 0);

        const current = Number(latest.balance_current_balance ?? latest.current_balance ?? 0);
        const total = Number(latest.balance_total_balance ?? latest.total_balance ?? 0);
        const remaining = total - current;
        const outstanding = this.rows.filter(r => {
            const remaining = Number(r.balance_remaining_balance ?? 0);
            return remaining > 0;
        }).length;

        console.log('Calculated stats:', { current, total, remaining, outstanding });

        const fmt = (v) => `₱${(Number(v)||0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
        const set = (id, v) => { 
            const el = document.getElementById(id); 
            if (el) {
                el.textContent = v;
                console.log(`Set ${id} to: ${v}`);
            } else {
                console.warn(`Element with ID '${id}' not found`);
            }
        };
        set('statCurrent', fmt(current));
        set('statTotal', fmt(total));
        set('statRemaining', fmt(remaining));
        set('statOutstanding', outstanding);
    }

    populateStudentInfo(student) {
        console.log('Populating student info:', student);
        console.log('Student program_name:', student.program_name);
        console.log('Student full_name:', student.full_name);
        console.log('Student email:', student.student_email);
        const set = (id, v) => { 
            const el = document.getElementById(id); 
            if (el) {
                el.textContent = v || '-';
                console.log(`Set ${id} to: ${v}`);
            } else {
                console.warn(`Element with ID '${id}' not found`);
            }
        };
        
        // Basic student information - using student_school_id as the main Student ID
        set('studentInfoStudentId', student.student_school_id || student.student_id || '-');
        set('studentInfoName', student.full_name || student.student_first_name + ' ' + student.student_last_name || '-');
        set('studentInfoEmail', student.student_email || '-');
        set('studentInfoContact', student.student_contact_number || '-');
        set('studentInfoCourse', student.program_name || '-');
        set('studentInfoYearLevel', student.year_level_name || '-');
        set('studentInfoCampus', student.campus_name || '-');
        set('studentInfoScholarship', student.scholarship_name || '-');
        
        // Update profile displays
        const displayName = student.full_name || (student.student_first_name + ' ' + student.student_last_name) || 'Student';
        const initials = this.getInitials(displayName);
        
        // Update profile photo
        const profilePhoto = document.getElementById('profilePhoto');
        const profileName = document.getElementById('profileName');
        const profileRole = document.getElementById('profileRole');
        
        if (profilePhoto) profilePhoto.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=120`;
        if (profileName) profileName.textContent = displayName;
        if (profileRole) profileRole.textContent = 'Student';
        
        // Update header and sidebar profile
        const headerAvatar = document.getElementById('headerUserAvatarImg');
        const sidebarAvatar = document.getElementById('sidebarProfileAvatar');
        const sidebarName = document.getElementById('sidebarProfileName');
        
        if (headerAvatar) headerAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=32`;
        if (sidebarAvatar) sidebarAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=64`;
        if (sidebarName) sidebarName.textContent = displayName;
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

    populateLoanSummary() {
        console.log('Populating loan summary with data:', this.rows);
        const set = (id, v) => { 
            const el = document.getElementById(id); 
            if (el) {
                el.textContent = v;
                console.log(`Set ${id} to: ${v}`);
            } else {
                console.warn(`Element with ID '${id}' not found`);
            }
        };
        
        // Use dashboard service to load and populate loan data
        this.dashboardService.loadLoans().then(response => {
            if (response?.success && response?.data?.loans) {
                this.dashboardService.populateLoanSummary(response.data.loans);
                this.dashboardService.populateLoanTable(response.data.loans);
            }
        }).catch(error => {
            console.error('Error loading loan summary:', error);
        });
    }

    renderLoanHistory() {
        console.log('Rendering loan history with data:', this.loanHistory);
        const tbody = document.querySelector('#loanHistoryTableBody');
        if (!tbody) {
            console.warn('Loan history table body not found');
            return;
        }
        
        const q = (document.getElementById('searchLoans')?.value || '').toLowerCase();
        const yearFilter = document.getElementById('yearFilter')?.value || '';
        const statusFilter = document.getElementById('statusFilter')?.value || '';
        
        let loans = (this.loanHistory || []).filter(loan => {
            // Search filter
            const hay = `${loan.loan_application_no || ''} ${loan.sy_code || loan.school_year_code || ''} ${loan.loan_status_name || ''}`.toLowerCase();
            if (q && !hay.includes(q)) return false;
            
            // Year filter
            if (yearFilter && loan.sy_code !== yearFilter) return false;
            
            // Status filter
            if (statusFilter) {
                const status = loan.loan_status_name || loan.status || '';
                if (status.toLowerCase() !== statusFilter.toLowerCase()) return false;
            }
            
            return true;
        });
        
        console.log('Filtered loans for history table:', loans);
        
        // Pagination
        const pageSize = parseInt(document.getElementById('itemsPerPage')?.value || '10', 10);
        const totalPages = Math.ceil(loans.length / pageSize);
        const currentPage = Math.min(this.currentPage || 1, totalPages || 1);
        const start = (currentPage - 1) * pageSize;
        const end = start + pageSize;
        const pageLoans = loans.slice(start, end);
        
        // Update pagination controls
        this.updatePagination(currentPage, totalPages);
        
        if (!pageLoans.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-5"><i class="bi bi-inbox fs-1 d-block mb-3"></i><h6 class="text-muted">No loan applications found</h6><p class="text-muted small mb-0">Try adjusting your search or filter criteria</p></td></tr>';
            return;
        }
        
        const fmt = (v) => `₱${(Number(v)||0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
        const getStatusBadge = (status) => {
            const statusLower = (status || '').toLowerCase();
            
            if (statusLower.includes('approved')) {
                return '<span class="badge bg-success">Approved</span>';
            } else if (statusLower.includes('pending')) {
                return '<span class="badge bg-warning">Pending</span>';
            } else if (statusLower.includes('rejected')) {
                return '<span class="badge bg-danger">Rejected</span>';
            } else if (statusLower.includes('paid')) {
                return '<span class="badge bg-info">Paid</span>';
            } else {
                return '<span class="badge bg-secondary">Unknown</span>';
            }
        };
        
        const formatDate = (dateStr) => {
            if (!dateStr) return '-';
            try {
                return new Date(dateStr).toLocaleDateString('en-PH');
            } catch {
                return dateStr;
            }
        };
        
        tbody.innerHTML = pageLoans.map(loan => {
            const amount = Number(loan.loan_amount_can_pay || loan.amount || 0);
            const status = loan.loan_status_name || loan.status || '';
            
            return `
            <tr class="clickable-row" style="cursor: pointer;" data-loan-id="${loan.loan_id}" onclick="window.studentDashboard.viewLoanDetails('${loan.loan_id}')">
                <td class="align-middle">
                    <div class="d-flex align-items-center">
                        <i class="bi bi-file-earmark-text text-success me-2"></i>
                        <span class="fw-semibold">${loan.loan_application_no || loan.application_number || 'N/A'}</span>
                    </div>
                </td>
                <td class="text-end align-middle">
                    <span class="fw-bold text-success">${fmt(amount)}</span>
                </td>
                <td class="text-center align-middle">
                    ${getStatusBadge(status)}
                </td>
                <td class="text-center align-middle">
                    <span class="text-muted">${formatDate(loan.loan_application_date || loan.application_date)}</span>
                </td>
                <td class="text-center align-middle">
                    <span class="badge bg-success-subtle text-success">${loan.app_period_name || loan.application_period || 'Regular'}</span>
                </td>
                <td class="text-center align-middle">
                    <span class="text-muted small">${formatDate(loan.loan_updated_at || loan.updated_at)}</span>
                </td>
            </tr>
        `;
        }).join('');
        
        console.log('Loan history table rendered successfully');
    }

    updatePagination(currentPage, totalPages) {
        const prevBtn = document.getElementById('prevPage');
        const nextBtn = document.getElementById('nextPage');
        const pageInfo = document.getElementById('pageInfo');
        
        if (prevBtn) prevBtn.disabled = currentPage <= 1;
        if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
        if (pageInfo) pageInfo.textContent = `Page ${currentPage} of ${totalPages || 1}`;
        
        // Store current page
        this.currentPage = currentPage;
    }

    // Calendar functionality
    initCalendar() {
        this.currentDate = new Date();
        this.calendarDate = new Date();
        this.selectedDate = null;
        
        this.bindCalendarEvents();
        this.renderCalendar();
        this.updateCalendarHeader();
    }

    bindCalendarEvents() {
        const prevBtn = document.getElementById('prevMonth');
        const nextBtn = document.getElementById('nextMonth');
        const todayBtn = document.getElementById('todayBtn');

        if (prevBtn) {
            prevBtn.addEventListener('click', () => this.navigateMonth(-1));
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => this.navigateMonth(1));
        }

        if (todayBtn) {
            todayBtn.addEventListener('click', () => this.goToToday());
        }
    }

    navigateMonth(direction) {
        this.calendarDate.setMonth(this.calendarDate.getMonth() + direction);
        this.renderCalendar();
        this.updateCalendarHeader();
    }

    goToToday() {
        this.calendarDate = new Date();
        this.renderCalendar();
        this.updateCalendarHeader();
    }

    updateCalendarHeader() {
        const monthYearEl = document.getElementById('currentMonthYear');
        if (monthYearEl) {
            const monthNames = [
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'
            ];
            const month = monthNames[this.calendarDate.getMonth()];
            const year = this.calendarDate.getFullYear();
            monthYearEl.textContent = `${month} ${year}`;
        }
    }

    renderCalendar() {
        const calendarBody = document.getElementById('calendarBody');
        if (!calendarBody) return;

        const year = this.calendarDate.getFullYear();
        const month = this.calendarDate.getMonth();
        
        // Get first day of month and number of days
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();
        const startingDayOfWeek = firstDay.getDay();

        // Clear calendar
        calendarBody.innerHTML = '';

        // Add empty cells for days before the first day of the month
        for (let i = 0; i < startingDayOfWeek; i++) {
            const prevMonth = new Date(year, month, 0);
            const prevMonthDay = prevMonth.getDate() - startingDayOfWeek + i + 1;
            const dayEl = this.createDayElement(prevMonthDay, true, false);
            calendarBody.appendChild(dayEl);
        }

        // Add days of current month
        for (let day = 1; day <= daysInMonth; day++) {
            const isToday = this.isToday(year, month, day);
            const hasEvents = this.hasEventsOnDate(year, month, day);
            const dayEl = this.createDayElement(day, false, isToday, hasEvents);
            calendarBody.appendChild(dayEl);
        }

        // Add empty cells for days after the last day of the month
        const totalCells = calendarBody.children.length;
        const remainingCells = 42 - totalCells; // 6 weeks * 7 days
        for (let day = 1; day <= remainingCells; day++) {
            const dayEl = this.createDayElement(day, true, false);
            calendarBody.appendChild(dayEl);
        }
    }

    createDayElement(day, isOtherMonth, isToday, hasEvents = false) {
        const dayEl = document.createElement('div');
        dayEl.className = 'calendar-day';
        dayEl.textContent = day;

        if (isOtherMonth) {
            dayEl.classList.add('other-month');
        }

        if (isToday) {
            dayEl.classList.add('today');
        }

        if (hasEvents) {
            dayEl.classList.add('has-events');
        }

        // Add click event
        if (!isOtherMonth) {
            dayEl.addEventListener('click', () => this.selectDate(day));
        }

        return dayEl;
    }

    isToday(year, month, day) {
        const today = new Date();
        return today.getFullYear() === year && 
               today.getMonth() === month && 
               today.getDate() === day;
    }

    hasEventsOnDate(year, month, day) {
        // This can be extended to check for loan due dates, payment dates, etc.
        // For now, we'll add some sample events
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        // Sample events - in a real app, this would come from the API
        const sampleEvents = [
            '2024-01-15', '2024-01-20', '2024-01-25',
            '2024-02-01', '2024-02-10', '2024-02-15'
        ];
        
        return sampleEvents.includes(dateStr);
    }

    selectDate(day) {
        // Remove previous selection
        const prevSelected = document.querySelector('.calendar-day.selected');
        if (prevSelected) {
            prevSelected.classList.remove('selected');
        }

        // Add selection to clicked day
        const clickedDay = event.target;
        clickedDay.classList.add('selected');
        
        // Update selected date
        this.selectedDate = new Date(this.calendarDate.getFullYear(), this.calendarDate.getMonth(), day);
        console.log('Selected date:', this.selectedDate);
    }

    // Real-time updates
    startRealTimeUpdates() {
        // Update calendar every minute to ensure current date highlighting is accurate
        setInterval(() => {
            this.renderCalendar();
        }, 60000); // Update every minute
    }

    // View loan details
    viewLoanDetails(loanId) {
        console.log('Viewing loan details for ID:', loanId);
        
        // Find the loan data
        const loan = this.loanHistory?.find(l => l.loan_id == loanId);
        if (!loan) {
            this.showToast('Loan not found', 'error');
            return;
        }

        // Show modal with loan details using Bootstrap modal
        const modal = new bootstrap.Modal(document.getElementById('loanDetailsModal'));
        const content = document.getElementById('loanDetailsContent');
        
        content.innerHTML = this.generateLoanDetailsHTML(loan);
        modal.show();
    }

    generateLoanDetailsHTML(loan) {
        const formatDate = (dateStr) => {
            if (!dateStr) return 'N/A';
            try {
                const date = new Date(dateStr);
                return date.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                });
            } catch (error) {
                return 'N/A';
            }
        };

        const formatCurrency = (amount) => {
            return new Intl.NumberFormat('en-PH', {
                style: 'currency',
                currency: 'PHP',
                minimumFractionDigits: 2
            }).format(amount);
        };

        const getStatusClass = (status) => {
            const statusLower = (status || '').toLowerCase();
            if (statusLower.includes('approved')) return 'bg-success';
            if (statusLower.includes('disbursed')) return 'bg-info';
            if (statusLower.includes('pending')) return 'bg-warning';
            if (statusLower.includes('rejected')) return 'bg-danger';
            return 'bg-secondary';
        };

        const getStatusText = (status) => {
            const statusLower = (status || '').toLowerCase();
            if (statusLower.includes('approved')) return 'Approved';
            if (statusLower.includes('disbursed')) return 'Disbursed';
            if (statusLower.includes('pending')) return 'Pending';
            if (statusLower.includes('rejected')) return 'Rejected';
            return 'Unknown';
        };

        return `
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
                                            <h5 class="mb-1 fw-bold">${loan.loan_application_no || loan.application_number || 'N/A'}</h5>
                                            <p class="text-muted mb-0">Application submitted on ${formatDate(loan.loan_application_date || loan.application_date)}</p>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-md-4 text-md-end">
                                    <div class="mb-2">
                                        <span class="text-muted small">Loan Amount</span>
                                        <div class="h4 mb-0 fw-bold text-success">${formatCurrency(loan.loan_amount_can_pay || loan.amount || 0)}</div>
                                    </div>
                                    <span class="badge ${getStatusClass(loan.loan_status_name || loan.status)} fs-6 px-3 py-2">
                                        ${getStatusText(loan.loan_status_name || loan.status)}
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
                                <div class="fw-bold text-dark">${loan.loan_application_no || loan.application_number || 'N/A'}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Application Date</label>
                                <div class="text-dark">${formatDate(loan.loan_application_date || loan.application_date)}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Application Period</label>
                                <div class="text-dark">${loan.app_period_name || loan.application_period || 'Regular'}</div>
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
                                <label class="form-label text-muted small fw-semibold">Current Status</label>
                                <div class="text-dark">${getStatusText(loan.loan_status_name || loan.status)}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Application Date</label>
                                <div class="text-dark">${formatDate(loan.loan_application_date || loan.application_date)}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label text-muted small fw-semibold">Last Updated</label>
                                <div class="text-dark">${formatDate(loan.loan_updated_at || loan.updated_at)}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    formatCurrency(amount) {
        return `₱${(Number(amount) || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
    }
}

// Global function for quick actions
function scrollToBalances() {
    const loanHistoryTable = document.querySelector('#loanHistoryTable');
    if (loanHistoryTable) {
        loanHistoryTable.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'start' 
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, creating StudentDashboard...');
    window.studentDashboard = new StudentDashboard();
});


