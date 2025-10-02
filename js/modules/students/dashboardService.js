import apiService from '../../services/apiService.js';

class DashboardService {
    constructor() {
        this.balanceData = [];
        this.loanData = [];
        this.studentInfo = {};
    }

    async loadBalances() {
        try {
            console.log('Loading balances...');
            const response = await apiService.get('student/balances.php');
            console.log('Balances response:', response);
            
            if (response && response.success) {
                this.balanceData = response.data?.balances || [];
                return response;
            } else {
                throw new Error(response?.message || 'Failed to load balances');
            }
        } catch (error) {
            console.error('Error loading balances:', error);
            throw error;
        }
    }

    async loadStudentInfo() {
        try {
            console.log('Loading student info...');
            const response = await apiService.get('student/dashboard.php');
            console.log('Student info response:', response);
            
            if (response && response.success) {
                this.studentInfo = response.student || {};
                return response;
            } else {
                throw new Error(response?.message || 'Failed to load student info');
            }
        } catch (error) {
            console.error('Error loading student info:', error);
            throw error;
        }
    }

    async loadLoans() {
        try {
            console.log('Loading loans...');
            const response = await apiService.get('student/loans.php');
            console.log('Loans response:', response);
            
            if (response && response.success) {
                this.loanData = response.data?.loans || [];
                return response;
            } else {
                throw new Error(response?.message || 'Failed to load loans');
            }
        } catch (error) {
            console.error('Error loading loans:', error);
            throw error;
        }
    }

    populateBalanceCards(data) {
        try {
            console.log('Populating balance cards with data:', data);
            
            // Update overview cards - using the correct element IDs from the dashboard
            const currentBalanceEl = document.getElementById('statCurrent');
            const totalBalanceEl = document.getElementById('statTotal');
            const remainingBalanceEl = document.getElementById('statRemaining');
            const outstandingLoansEl = document.getElementById('statOutstanding');
            
            // Use the correct data structure from the balances API
            const currentBalance = data.data?.current_balance || 0;
            const totalBalance = data.data?.total_balance || 0;
            const remainingBalance = data.data?.remaining_balance || 0;
            const outstandingLoans = data.data?.outstanding_loans || 0;
            
            console.log('Balance card values from API:', {
                currentBalance,
                totalBalance,
                remainingBalance,
                outstandingLoans,
                data: data.data
            });
            
            if (currentBalanceEl) {
                currentBalanceEl.textContent = this.formatCurrency(currentBalance);
                console.log(`Updated statCurrent to: ${this.formatCurrency(currentBalance)}`);
            }
            if (totalBalanceEl) {
                totalBalanceEl.textContent = this.formatCurrency(totalBalance);
                console.log(`Updated statTotal to: ${this.formatCurrency(totalBalance)}`);
            }
            if (remainingBalanceEl) {
                remainingBalanceEl.textContent = this.formatCurrency(remainingBalance);
                console.log(`Updated statRemaining to: ${this.formatCurrency(remainingBalance)}`);
            }
            if (outstandingLoansEl) {
                outstandingLoansEl.textContent = outstandingLoans;
                console.log(`Updated statOutstanding to: ${outstandingLoans}`);
            }
            
        } catch (error) {
            console.error('Error populating balance cards:', error);
        }
    }

    populateLoanCards(data) {
        try {
            console.log('Populating loan cards:', data);
            
            const loanCardsContainer = document.getElementById('loanCardsContainer');
            if (!loanCardsContainer) return;

            if (!data || data.length === 0) {
                loanCardsContainer.innerHTML = `
                    <div class="col-12">
                        <div class="card text-center py-4">
                            <div class="card-body">
                                <i class="bi bi-inbox fs-1 text-muted mb-3"></i>
                                <h5 class="text-muted">No loan applications found</h5>
                                <p class="text-muted">You haven't submitted any loan applications yet.</p>
                            </div>
                        </div>
                    </div>
                `;
                return;
            }

            loanCardsContainer.innerHTML = data.map(loan => `
                <div class="col-md-6 col-lg-4 mb-3">
                    <div class="card h-100 loan-card" style="cursor: pointer;" data-loan-id="${loan.loan_id}">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-start mb-2">
                                <h6 class="card-title mb-0">${loan.loan_application_no || 'N/A'}</h6>
                                <span class="badge ${this.getStatusBadgeClass(loan.loan_status_name)}">${loan.loan_status_name || 'N/A'}</span>
                            </div>
                            <p class="card-text">
                                <small class="text-muted">Amount: ${this.formatCurrency(loan.loan_amount_can_pay || 0)}</small><br>
                                <small class="text-muted">Date: ${loan.loan_application_date ? new Date(loan.loan_application_date).toLocaleDateString() : 'N/A'}</small>
                            </p>
                        </div>
                    </div>
                </div>
            `).join('');

            // Add click events to loan cards
            loanCardsContainer.querySelectorAll('.loan-card').forEach(card => {
                card.addEventListener('click', () => {
                    const loanId = card.dataset.loanId;
                    const loan = data.find(l => l.loan_id == loanId);
                    if (loan) {
                        this.viewLoanDetails(loan);
                    }
                });
            });

        } catch (error) {
            console.error('Error populating loan cards:', error);
        }
    }

    getStatusBadgeClass(status) {
        const statusLower = (status || '').toLowerCase();
        if (statusLower.includes('approved')) return 'bg-success';
        if (statusLower.includes('declined') || statusLower.includes('rejected')) return 'bg-danger';
        if (statusLower.includes('pending')) return 'bg-warning';
        if (statusLower.includes('review')) return 'bg-info';
        return 'bg-secondary';
    }

    viewLoanDetails(loan) {
        // Populate modal with loan details
        const modal = document.getElementById('loanDetailsModal');
        if (!modal) return;

        // Update modal content
        const modalTitle = modal.querySelector('.modal-title');
        const modalBody = modal.querySelector('.modal-body');

        if (modalTitle) {
            modalTitle.textContent = `Loan Details - ${loan.loan_application_no || 'N/A'}`;
        }

        if (modalBody) {
            modalBody.innerHTML = `
                <div class="row">
                    <div class="col-md-6">
                        <h6>Application Information</h6>
                        <p><strong>Application Number:</strong> ${loan.loan_application_no || 'N/A'}</p>
                        <p><strong>Application Date:</strong> ${loan.loan_application_date ? new Date(loan.loan_application_date).toLocaleDateString() : 'N/A'}</p>
                        <p><strong>Amount Requested:</strong> ${this.formatCurrency(loan.loan_amount_can_pay || 0)}</p>
                        <p><strong>Reason:</strong> ${loan.loan_reason || 'N/A'}</p>
                        <p><strong>Application Period:</strong> ${loan.app_period_name || 'N/A'}</p>
                    </div>
                    <div class="col-md-6">
                        <h6>Status Information</h6>
                        <p><strong>Status:</strong> <span class="badge ${this.getStatusBadgeClass(loan.loan_status_name)}">${loan.loan_status_name || 'N/A'}</span></p>
                        <p><strong>Current Step:</strong> ${loan.current_step_name || 'N/A'}</p>
                        <p><strong>Approval Date:</strong> ${loan.loan_approval_date ? new Date(loan.loan_approval_date).toLocaleDateString() : 'N/A'}</p>
                        <p><strong>Due Date:</strong> ${loan.loan_due_date ? new Date(loan.loan_due_date).toLocaleDateString() : 'N/A'}</p>
                        <p><strong>Promised Payment Date:</strong> ${loan.loan_promised_payment_date ? new Date(loan.loan_promised_payment_date).toLocaleDateString() : 'N/A'}</p>
                    </div>
                </div>
            `;
        }

        // Show modal
        const bsModal = new bootstrap.Modal(modal);
        bsModal.show();
    }

    formatCurrency(amount) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(amount);
    }

    populateStudentProfile(student) {
        try {
            console.log('Populating student profile with student:', student);
            
            // Update student profile information with correct element IDs
            const elements = {
                'profileName': student.full_name || '-',
                'profileRole': 'Student',
                'studentInfoStudentId': student.student_school_id || '-',
                'studentInfoName': student.full_name || '-',
                'studentInfoEmail': student.student_email || '-',
                'studentInfoContact': student.student_contact_number || '-',
                'studentInfoCourse': student.program_name || '-',
                'studentInfoYearLevel': student.year_level_name || '-',
                'studentInfoCampus': student.campus_name || '-',
                'studentInfoScholarship': student.scholarship_name || '-'
            };

            Object.entries(elements).forEach(([id, value]) => {
                const element = document.getElementById(id);
                if (element) {
                    element.textContent = value;
                    console.log(`Updated ${id} to: ${value}`);
                } else {
                    console.warn(`Element with ID '${id}' not found`);
                }
            });

            // Update profile avatar
            const profilePhoto = document.getElementById('profilePhoto');
            if (profilePhoto && student.full_name) {
                const initials = this.getInitials(student.full_name);
                profilePhoto.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=100`;
                console.log(`Updated profile photo with initials: ${initials}`);
            }

        } catch (error) {
            console.error('Error populating student profile:', error);
        }
    }

    populateLoanSummary(loans) {
        try {
            console.log('Populating loan summary with loans:', loans);
            
            // Calculate loan summary statistics
            const totalLoans = loans.length;
            
            const paidLoans = loans.filter(loan => {
                const status = (loan.loan_status || '').toLowerCase();
                return status.includes('completed') || status.includes('paid');
            }).length;
            
            const approvedLoans = loans.filter(loan => {
                const status = (loan.loan_status || '').toLowerCase();
                return status.includes('approved') || status.includes('disbursed');
            }).length;
            
            const pendingLoans = loans.filter(loan => {
                const status = (loan.loan_status || '').toLowerCase();
                return status.includes('pending') || status.includes('under review') || status.includes('processing');
            }).length;
            
            const activeLoans = Math.max(0, approvedLoans - paidLoans);
            
            console.log('Loan summary calculations:', {
                totalLoans,
                paidLoans,
                approvedLoans,
                pendingLoans,
                activeLoans
            });
            
            // Update loan summary cards with correct element IDs
            const elements = {
                'summaryTotalLoans': totalLoans,
                'summaryPaidLoans': paidLoans,
                'summaryActiveLoans': activeLoans,
                'summaryPendingLoans': pendingLoans
            };

            Object.entries(elements).forEach(([id, value]) => {
                const element = document.getElementById(id);
                if (element) {
                    element.textContent = value;
                    console.log(`Updated ${id} to: ${value}`);
                } else {
                    console.warn(`Element with ID '${id}' not found`);
                }
            });

        } catch (error) {
            console.error('Error populating loan summary:', error);
        }
    }

    populateLoanTable(loans) {
        try {
            console.log('Populating loan table with loans:', loans);
            
            const tbody = document.querySelector('#balancesTableBody');
            if (!tbody) {
                console.warn('Table body element #balancesTableBody not found');
                return;
            }

            if (!loans || loans.length === 0) {
                console.log('No loans data, showing empty state');
                tbody.innerHTML = `
                    <tr>
                        <td colspan="10" class="text-center text-muted py-5">
                            <i class="bi bi-inbox fs-1 d-block mb-3"></i>
                            <h6 class="text-muted">No loan records found</h6>
                            <p class="text-muted small mb-0">Your loan applications and balances will appear here</p>
                        </td>
                    </tr>
                `;
                return;
            }

            console.log(`Rendering ${loans.length} loan records in table`);
            
            tbody.innerHTML = loans.map(loan => {
                const statusBadge = this.getStatusBadgeClass(loan.loan_status);
                const statusText = loan.loan_status || 'N/A';
                
                return `
                    <tr>
                        <td class="text-nowrap">${loan.loan_application_no || 'N/A'}</td>
                        <td class="text-nowrap">N/A</td>
                        <td class="text-nowrap">N/A</td>
                        <td class="text-nowrap">${loan.application_period || 'N/A'}</td>
                        <td class="text-nowrap">${this.formatCurrency(loan.loan_amount_can_pay || 0)}</td>
                        <td class="text-nowrap">₱0.00</td>
                        <td class="text-nowrap">${this.formatCurrency(loan.loan_amount_can_pay || 0)}</td>
                        <td class="text-nowrap"><span class="badge ${statusBadge}">${statusText}</span></td>
                        <td class="text-nowrap">${loan.loan_application_date ? new Date(loan.loan_application_date).toLocaleDateString() : 'N/A'}</td>
                        <td class="text-nowrap">${loan.loan_updated_at ? new Date(loan.loan_updated_at).toLocaleDateString() : 'N/A'}</td>
                    </tr>
                `;
            }).join('');

            console.log('Loan table populated successfully');

        } catch (error) {
            console.error('Error populating loan table:', error);
        }
    }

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

export default DashboardService;
