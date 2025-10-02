import apiService from '../../services/apiService.js';

class LoansService {
    constructor() {
        this.loansData = [];
        this.currentPage = 1;
        this.pageSize = 25;
        this.totalPages = 1;
    }

    async loadLoans() {
        try {
            console.log('Loading loans...');
            const response = await apiService.get('student/loans.php');
            console.log('Loans response:', response);
            
            if (response && response.success) {
                this.loansData = response.data?.loans || [];
                this.totalPages = Math.ceil(this.loansData.length / this.pageSize);
                return response;
            } else {
                throw new Error(response?.message || 'Failed to load loans');
            }
        } catch (error) {
            console.error('Error loading loans:', error);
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

    populateLoanSummary(loans) {
        try {
            console.log('Populating loan summary with loans:', loans);
            
            // Calculate summary counts (using proper case status names from API)
            const approvedCount = loans.filter(loan => 
                loan.loan_status && loan.loan_status.toLowerCase().includes('approved')
            ).length;
            const pendingCount = loans.filter(loan => 
                loan.loan_status && loan.loan_status.toLowerCase().includes('pending')
            ).length;
            const rejectedCount = loans.filter(loan => 
                loan.loan_status && (loan.loan_status.toLowerCase().includes('rejected') || 
                                   loan.loan_status.toLowerCase().includes('declined'))
            ).length;
            const totalCount = loans.length;
            
            console.log('Loan summary counts:', {
                approved: approvedCount,
                pending: pendingCount,
                rejected: rejectedCount,
                total: totalCount
            });
            
            // Update summary cards
            const approvedEl = document.getElementById('approvedLoans');
            const pendingEl = document.getElementById('pendingLoans');
            const rejectedEl = document.getElementById('rejectedLoans');
            const totalEl = document.getElementById('totalLoans');
            
            if (approvedEl) {
                approvedEl.textContent = approvedCount;
                console.log(`Updated approved loans to: ${approvedCount}`);
            }
            if (pendingEl) {
                pendingEl.textContent = pendingCount;
                console.log(`Updated pending loans to: ${pendingCount}`);
            }
            if (rejectedEl) {
                rejectedEl.textContent = rejectedCount;
                console.log(`Updated rejected loans to: ${rejectedCount}`);
            }
            if (totalEl) {
                totalEl.textContent = totalCount;
                console.log(`Updated total loans to: ${totalCount}`);
            }
            
        } catch (error) {
            console.error('Error populating loan summary:', error);
        }
    }

    populateLoanTable() {
        const tableBody = document.getElementById('loanTableBody');
        if (!tableBody) return;

        const startIndex = (this.currentPage - 1) * this.pageSize;
        const endIndex = startIndex + this.pageSize;
        const pageData = this.loansData.slice(startIndex, endIndex);

        tableBody.innerHTML = '';

        if (pageData.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-muted py-4">
                        <i class="bi bi-inbox fs-1 d-block mb-2"></i>
                        No loan applications found
                    </td>
                </tr>
            `;
            return;
        }

        pageData.forEach((loan, index) => {
            const row = document.createElement('tr');
            row.className = 'clickable-row';
            row.style.cursor = 'pointer';
            
            row.innerHTML = `
                <td>${loan.loan_application_no || 'N/A'}</td>
                <td>${this.formatCurrency(loan.loan_amount_can_pay || 0)}</td>
                <td><span class="badge ${this.getStatusBadgeClass(loan.loan_status)}">${loan.loan_status || 'N/A'}</span></td>
                <td>${loan.loan_application_date ? new Date(loan.loan_application_date).toLocaleDateString() : 'N/A'}</td>
                <td>${loan.application_period || 'N/A'}</td>
            `;
            
            // Add click event for viewing details
            row.addEventListener('click', () => {
                this.viewLoanDetails(loan);
            });
            
            tableBody.appendChild(row);
        });

        this.updatePaginationInfo();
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
            this.populateLoanTable();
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

    generateProgressTracker(loan) {
        // Define the complete workflow steps
        const workflowSteps = [
            {
                id: 1,
                name: 'CSDL Verification',
                description: 'Initial verification by CSDL staff',
                icon: 'bi-person-check',
                color: 'success'
            },
            {
                id: 2,
                name: 'Assessment Review',
                description: 'Student balance verification by Assessment',
                icon: 'bi-clipboard-check',
                color: 'info'
            },
            {
                id: 3,
                name: 'Finance Review',
                description: 'Financial review and approval by Finance',
                icon: 'bi-calculator',
                color: 'warning'
            },
            {
                id: 4,
                name: 'COO/Controller Approval',
                description: 'COO or Controller approval required for large amounts',
                icon: 'bi-shield-check',
                color: 'primary'
            },
            {
                id: 5,
                name: 'Completed',
                description: 'Loan process completed',
                icon: 'bi-check-circle',
                color: 'success'
            }
        ];

        const currentStepId = loan.loan_current_step_id || 1;
        const currentStep = workflowSteps.find(step => step.id === currentStepId);
        
        return `
            <div class="progress-steps">
                ${workflowSteps.map((step, index) => {
                    const isCompleted = step.id < currentStepId;
                    const isCurrent = step.id === currentStepId;
                    const isPending = step.id > currentStepId;
                    
                    let stepClass = 'progress-step';
                    let iconClass = `bi ${step.icon}`;
                    let statusClass = '';
                    let statusText = '';
                    
                    if (isCompleted) {
                        stepClass += ' completed';
                        iconClass += ' text-white';
                        statusClass = 'bg-success text-white';
                        statusText = 'Completed';
                    } else if (isCurrent) {
                        stepClass += ' current';
                        iconClass += ' text-white';
                        statusClass = 'bg-warning text-dark';
                        statusText = 'Current Step';
                    } else {
                        stepClass += ' pending';
                        iconClass += ' text-muted';
                        statusClass = 'bg-light text-muted';
                        statusText = 'Pending';
                    }
                    
                    return `
                        <div class="${stepClass}">
                            <div class="step-marker ${statusClass}">
                                <i class="${iconClass}"></i>
                            </div>
                            <div class="step-content">
                                <h6 class="step-title ${isCurrent ? 'text-warning fw-bold' : isCompleted ? 'text-success' : 'text-muted'}">
                                    ${step.name}
                                </h6>
                                <p class="step-description text-muted small mb-1">${step.description}</p>
                                <span class="badge ${statusClass.replace('text-white', '').replace('text-dark', '').replace('text-muted', '')}">
                                    ${statusText}
                                </span>
                            </div>
                            ${index < workflowSteps.length - 1 ? `
                                <div class="step-connector ${isCompleted ? 'completed' : 'pending'}"></div>
                            ` : ''}
                        </div>
                    `;
                }).join('')}
            </div>
            
            ${currentStep ? `
                <div class="current-step-info mt-4 p-3 bg-warning bg-opacity-10 border border-warning border-opacity-25 rounded">
                    <div class="d-flex align-items-center">
                        <i class="bi bi-info-circle text-warning me-2"></i>
                        <div>
                            <h6 class="mb-1 text-warning">Currently at: ${currentStep.name}</h6>
                            <p class="mb-0 text-muted small">${currentStep.description}</p>
                        </div>
                    </div>
                </div>
            ` : ''}
        `;
    }

    viewLoanDetails(loan) {
        // Populate modal with loan details
        const modal = document.getElementById('loanDetailsModal');
        if (!modal) return;

        // Update modal content
        const modalTitle = modal.querySelector('.modal-title');
        const modalBody = modal.querySelector('.modal-body');

        if (modalTitle) {
            modalTitle.innerHTML = `<i class="bi bi-file-earmark-text me-2"></i>Loan Details - ${loan.loan_application_no || 'N/A'}`;
        }

        // Update the loan details content div with improved design
        const loanDetailsContent = document.getElementById('loanDetailsContent');
        if (loanDetailsContent) {
            loanDetailsContent.innerHTML = `
                <!-- Application Information Card -->
                <div class="card mb-4 border-0 shadow-sm">
                    <div class="card-header bg-light border-0">
                        <h6 class="mb-0 text-success fw-bold">
                            <i class="bi bi-file-earmark-text me-2"></i>Application Information
                        </h6>
                    </div>
                    <div class="card-body">
                        <div class="row g-3">
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-hash text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Application Number</small>
                                        <span class="fw-semibold">${loan.loan_application_no || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-calendar-event text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Application Date</small>
                                        <span class="fw-semibold">${loan.loan_application_date ? new Date(loan.loan_application_date).toLocaleDateString() : 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-currency-dollar text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Amount Requested</small>
                                        <span class="fw-bold text-success fs-5">${this.formatCurrency(loan.loan_amount_can_pay || 0)}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-clock text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Application Period</small>
                                        <span class="fw-semibold">${loan.application_period || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-12">
                                <div class="d-flex align-items-start">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-chat-text text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Reason</small>
                                        <span class="fw-semibold">${loan.loan_reason || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Loan Progress Tracker Card -->
                <div class="card mb-4 border-0 shadow-sm">
                    <div class="card-header bg-light border-0">
                        <h6 class="mb-0 text-success fw-bold">
                            <i class="bi bi-diagram-3 me-2"></i>Loan Progress Tracker
                        </h6>
                    </div>
                    <div class="card-body">
                        <div class="progress-tracker">
                            ${this.generateProgressTracker(loan)}
                        </div>
                    </div>
                </div>

                <!-- Status Information Card -->
                <div class="card mb-4 border-0 shadow-sm">
                    <div class="card-header bg-light border-0">
                        <h6 class="mb-0 text-success fw-bold">
                            <i class="bi bi-flag me-2"></i>Status Information
                        </h6>
                    </div>
                    <div class="card-body">
                        <div class="row g-3">
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-flag text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Status</small>
                                        <span class="badge ${this.getStatusBadgeClass(loan.loan_status)}">${loan.loan_status || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-list-ol text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Current Step</small>
                                        <span class="fw-semibold">${loan.current_step_name || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-check-circle text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Approval Date</small>
                                        <span class="fw-semibold">${loan.loan_approval_date ? new Date(loan.loan_approval_date).toLocaleDateString() : 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-calendar-x text-warning me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Due Date</small>
                                        <span class="fw-semibold">${loan.loan_due_date ? new Date(loan.loan_due_date).toLocaleDateString() : 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-calendar-check text-primary me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Promised Payment Date</small>
                                        <span class="fw-semibold">${loan.loan_promised_payment_date ? new Date(loan.loan_promised_payment_date).toLocaleDateString() : 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Agreements Card -->
                <div class="card mb-4 border-0 shadow-sm">
                    <div class="card-header bg-light border-0">
                        <h6 class="mb-0 text-success fw-bold">
                            <i class="bi bi-shield-check me-2"></i>Agreements
                        </h6>
                    </div>
                    <div class="card-body">
                        <div class="row g-3">
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-shield-lock text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Data Privacy Consent</small>
                                        <span class="badge ${loan.loan_data_privacy_consent ? 'bg-success' : 'bg-secondary'}">
                                            ${loan.loan_data_privacy_consent ? 'Yes' : 'No'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="d-flex align-items-center">
                                    <div class="flex-shrink-0">
                                        <i class="bi bi-file-text text-success me-2"></i>
                                    </div>
                                    <div>
                                        <small class="text-muted d-block">Promissory Agreement</small>
                                        <span class="badge ${loan.loan_promissory_agreement ? 'bg-success' : 'bg-secondary'}">
                                            ${loan.loan_promissory_agreement ? 'Yes' : 'No'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Tracking History Card -->
                <div class="card border-0 shadow-sm">
                    <div class="card-header bg-light border-0">
                        <h6 class="mb-0 text-success fw-bold">
                            <i class="bi bi-clock-history me-2"></i>Tracking History
                        </h6>
                    </div>
                    <div class="card-body">
                        ${loan.tracking_history && loan.tracking_history.length > 0 ? `
                            <div class="timeline">
                                ${loan.tracking_history.map((track, index) => `
                                    <div class="timeline-item ${index === loan.tracking_history.length - 1 ? 'timeline-item-last' : ''}">
                                        <div class="timeline-marker bg-success"></div>
                                        <div class="timeline-content">
                                            <div class="d-flex justify-content-between align-items-start">
                                                <div>
                                                    <h6 class="mb-1 text-success">${track.loan_tracking_action || 'Action'}</h6>
                                                    <p class="mb-1 text-muted small">${track.step_name || 'Step'}</p>
                                                    ${track.loan_tracking_remarks ? `<p class="mb-1 small">${track.loan_tracking_remarks}</p>` : ''}
                                                </div>
                                                <small class="text-muted">${track.loan_tracking_created_at ? new Date(track.loan_tracking_created_at).toLocaleDateString() : ''}</small>
                                            </div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        ` : `
                            <div class="text-center text-muted py-3">
                                <i class="bi bi-inbox fs-1 d-block mb-2"></i>
                                <p class="mb-0">No tracking history available</p>
                            </div>
                        `}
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

export default LoansService;
