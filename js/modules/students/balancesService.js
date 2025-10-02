import apiService from '../../services/apiService.js';

class BalancesService {
    constructor() {
        this.balanceData = [];
        this.currentPage = 1;
        this.pageSize = 25;
        this.totalPages = 1;
    }

    async loadBalances() {
        try {
            console.log('Loading balances...');
            const response = await apiService.get('student/balances.php');
            console.log('Balances response:', response);
            
            if (response && response.success) {
                this.balanceData = response.data?.balances || [];
                this.totalPages = Math.ceil(this.balanceData.length / this.pageSize);
                // Initialize count badge on load
                this.updateCountBadge(this.balanceData.length);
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
                return response;
            } else {
                throw new Error(response?.message || 'Failed to load student info');
            }
        } catch (error) {
            console.error('Error loading student info:', error);
            throw error;
        }
    }

    populateBalanceData(data) {
        try {
            console.log('Populating balance data:', data);
            
            // Update overview cards with correct data structure from balances API
            const totalBalanceEl = document.getElementById('totalBalance');
            const remainingBalanceEl = document.getElementById('remainingBalance');
            const outstandingLoansEl = document.getElementById('outstandingLoans');
            const currentBalanceEl = document.getElementById('currentBalance');
            
            const totalBalance = data.data?.total_balance || 0;
            const remainingBalance = data.data?.remaining_balance || 0;
            const outstandingLoans = data.data?.outstanding_loans || 0;
            const currentBalance = data.data?.current_balance || 0;
            
            console.log('Balance card values from API:', {
                totalBalance,
                remainingBalance,
                outstandingLoans,
                currentBalance,
                data: data.data
            });
            
            if (totalBalanceEl) {
                totalBalanceEl.textContent = this.formatCurrency(totalBalance);
                console.log(`Updated totalBalance to: ${this.formatCurrency(totalBalance)}`);
            }
            if (remainingBalanceEl) {
                remainingBalanceEl.textContent = this.formatCurrency(remainingBalance);
                console.log(`Updated remainingBalance to: ${this.formatCurrency(remainingBalance)}`);
            }
            if (outstandingLoansEl) {
                outstandingLoansEl.textContent = outstandingLoans;
                console.log(`Updated outstandingLoans to: ${outstandingLoans}`);
            }
            if (currentBalanceEl) {
                currentBalanceEl.textContent = this.formatCurrency(currentBalance);
                console.log(`Updated currentBalance to: ${this.formatCurrency(currentBalance)}`);
            }
            
            // Render table
            this.renderTable();
            
        } catch (error) {
            console.error('Error populating balance data:', error);
        }
    }

    renderTable() {
        const tableBody = document.getElementById('balanceTableBody');
        if (!tableBody) return;

        const startIndex = (this.currentPage - 1) * this.pageSize;
        const endIndex = startIndex + this.pageSize;
        const pageData = this.balanceData.slice(startIndex, endIndex);

        tableBody.innerHTML = '';

        if (pageData.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-muted py-4">
                        <i class="bi bi-inbox fs-1 d-block mb-2"></i>
                        No balance records found
                    </td>
                </tr>
            `;
            this.updateCountBadge(this.balanceData.length);
            return;
        }

        pageData.forEach((balance, index) => {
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
            
            const row = document.createElement('tr');
            row.className = 'clickable-row';
            row.style.cursor = 'pointer';
            
            row.innerHTML = `
                <td class="align-middle">
                    <div class="fw-semibold">${balance.sy_code || 'N/A'}</div>
                    <small class="text-muted">${balance.sy_start_date ? `${balance.sy_start_date} - ${balance.sy_end_date}` : 'N/A'}</small>
                </td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_total_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_remaining_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_previous_balance || 0)}</td>
                <td class="text-end align-middle">${this.formatCurrency(balance.balance_current_balance || 0)}</td>
                <td class="text-center align-middle">${adviseToPayCell}</td>
            `;
            
            // Add click event for viewing details
            row.addEventListener('click', () => {
                this.viewBalanceDetails(balance);
            });
            
            tableBody.appendChild(row);
        });

        this.updatePaginationInfo();
        this.updateCountBadge(this.balanceData.length);
    }

    updatePaginationInfo() {
        const paginationInfo = document.getElementById('paginationInfo');
        const prevBtn = document.getElementById('prevPage');
        const nextBtn = document.getElementById('nextPage');

        if (paginationInfo) {
            paginationInfo.textContent = `Page ${this.currentPage} of ${this.totalPages}`;
        }

        if (prevBtn) {
            prevBtn.disabled = this.currentPage <= 1;
        }

        if (nextBtn) {
            nextBtn.disabled = this.currentPage >= this.totalPages;
        }
    }

    goToPage(page) {
        if (page >= 1 && page <= this.totalPages) {
            this.currentPage = page;
            this.renderTable();
        }
    }

    viewBalanceDetails(balance) {
        // Populate modal with balance details
        const modal = document.getElementById('balanceDetailsModal');
        if (!modal) return;

        // Update modal content
        const modalTitle = modal.querySelector('.modal-title');
        const modalBody = modal.querySelector('.modal-body');

        if (modalTitle) {
            modalTitle.innerHTML = `<i class="bi bi-wallet2 me-2"></i>Balance Details - ${balance.sy_code || 'N/A'}`;
        }

        // Update the balance details content div with improved design
        const balanceDetailsContent = document.getElementById('balanceDetailsContent');
        if (balanceDetailsContent) {
            balanceDetailsContent.innerHTML = `
                <!-- School Year Information Card -->
                <div class="card mb-4 border-0 shadow-sm">
                    <div class="card-header bg-light border-0">
                        <h6 class="mb-0 text-success fw-bold">
                            <i class="bi bi-calendar3 me-2"></i>School Year Information
                        </h6>
                    </div>
                    <div class="card-body">
                        <div class="row g-3">
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-tag text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Code</small>
                                        <span class="fw-semibold">${balance.sy_code || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-calendar-event text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Application Period</small>
                                        <span class="fw-semibold">${balance.app_period_name || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-calendar-plus text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Start Date</small>
                                        <span class="fw-semibold">${balance.sy_start_date ? new Date(balance.sy_start_date).toLocaleDateString() : 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-calendar-check text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">End Date</small>
                                        <span class="fw-semibold">${balance.sy_end_date ? new Date(balance.sy_end_date).toLocaleDateString() : 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Balance Information Card -->
                <div class="card mb-4 border-0 shadow-sm">
                    <div class="card-header bg-light border-0">
                        <h6 class="mb-0 text-success fw-bold">
                            <i class="bi bi-wallet2 me-2"></i>Balance Information
                        </h6>
                    </div>
                    <div class="card-body">
                        <div class="row g-3">
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-currency-dollar text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Total Balance</small>
                                        <span class="fw-bold text-success fs-5">${this.formatCurrency(balance.balance_total_balance || 0)}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-wallet text-warning me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Remaining Balance</small>
                                        <span class="fw-bold text-warning fs-5">${this.formatCurrency(balance.balance_remaining_balance || 0)}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-arrow-left text-info me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Previous Balance</small>
                                        <span class="fw-bold text-info fs-5">${this.formatCurrency(balance.balance_previous_balance || 0)}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-arrow-right text-primary me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Current Balance</small>
                                        <span class="fw-bold text-primary fs-5">${this.formatCurrency(balance.balance_current_balance || 0)}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-1-circle text-secondary me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">P1 Balance</small>
                                        <span class="fw-bold text-secondary fs-5">${this.formatCurrency(balance.balance_p1_balance || 0)}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-receipt text-danger me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Advice to Pay</small>
                                        <span class="fw-bold text-danger fs-5">${this.formatCurrency(balance.balance_advice_to_pay || 0)}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Additional Information Card -->
                <div class="card border-0 shadow-sm">
                    <div class="card-header bg-light border-0">
                        <h6 class="mb-0 text-success fw-bold">
                            <i class="bi bi-info-circle me-2"></i>Additional Information
                        </h6>
                    </div>
                    <div class="card-body">
                        <div class="row g-3">
                            <div class="col-sm-4">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-award text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">City Scholar</small>
                                        <span class="badge ${balance.balance_is_city_scholar ? 'bg-success' : 'bg-secondary'}">
                                            ${balance.balance_is_city_scholar ? 'Yes' : 'No'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-4">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-building text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">City Balance</small>
                                        <span class="fw-bold text-success fs-5">${this.formatCurrency(balance.balance_city_balance || 0)}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-4">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-clock text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">As of Date</small>
                                        <span class="fw-semibold">${balance.balance_as_of_date ? new Date(balance.balance_as_of_date).toLocaleDateString() : 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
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

    updateCountBadge(total){
        const el = document.getElementById('totalCount');
        if (el) {
            el.textContent = `${total} balances`;
        }
    }

    adviseToPay(balanceId) {
        const balance = this.balanceData.find(b => b.balance_id == balanceId);
        if (!balance) {
            console.error('Balance not found:', balanceId);
            return;
        }

        const adviceAmount = parseFloat(balance.balance_advice_to_pay || 0);
        const remainingBalance = parseFloat(balance.balance_remaining_balance || 0);
        
        let message = '';
        if (adviceAmount > 0) {
            message = `Recommended payment amount: ${this.formatCurrency(adviceAmount)}`;
        } else {
            message = 'Please contact the finance office for payment advice.';
        }
        
        // Use SweetAlert2 for consistency
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: 'Payment Advice',
                html: `
                    <div class="text-start">
                        <p><strong>School Year:</strong> ${balance.sy_code || 'N/A'}</p>
                        <p><strong>Remaining Balance:</strong> ${this.formatCurrency(remainingBalance)}</p>
                        <p><strong>Advice:</strong> ${message}</p>
                    </div>
                `,
                icon: 'info',
                confirmButtonText: 'OK',
                confirmButtonColor: '#198754'
            });
        } else {
            alert(`Payment Advice\n\nSchool Year: ${balance.sy_code || 'N/A'}\nRemaining Balance: ${this.formatCurrency(remainingBalance)}\nAdvice: ${message}`);
        }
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

export default BalancesService;
