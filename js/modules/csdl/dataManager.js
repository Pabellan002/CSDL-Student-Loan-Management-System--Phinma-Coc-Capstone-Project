// Data Manager for CSDL Dashboard
import apiService from '../../services/apiService.js';

class DataManager {
    constructor() {
        this.dashboardData = {
            stats: {},
            recentApplications: [],
            departmentStats: [],
            loanRanges: []
        };
    }

    async loadAllDashboardData() {
        try {
            // Load all data in parallel
            const [stats, enrolledCounts, applicationCounts, recentApplications, departmentStats, loanRanges] = await Promise.all([
                this.loadDashboardStats(),
                this.loadEnrolledCounts(),
                this.loadApplicationCounts(),
                this.loadRecentApplications(),
                this.loadDepartmentStats(),
                this.loadLoanAmountRanges()
            ]);

            this.dashboardData = {
                stats,
                enrolledCounts,
                applicationCounts,
                recentApplications,
                departmentStats,
                loanRanges
            };

            return this.dashboardData;
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
            throw error;
        }
    }

    async loadDashboardStats() {
        try {
            const response = await apiService.get('csdl/dashboard.php?operation=getStats');
            if (response.success && response.data) {
                return response.data;
            }
            return {
                totalStudents: 0,
                activeLoans: 0,
                pendingApplications: 0,
                rejectedLoans: 0,
                totalUsers: 0,
                totalLoans: 0,
                recentActivity: 0,
                avgLoanAmount: 0
            };
        } catch (error) {
            console.error('Failed to load dashboard stats:', error);
            return {
                totalStudents: 0,
                activeLoans: 0,
                pendingApplications: 0,
                rejectedLoans: 0,
                totalUsers: 0,
                totalLoans: 0,
                recentActivity: 0,
                avgLoanAmount: 0
            };
        }
    }

    async loadEnrolledCounts() {
        try {
            const response = await apiService.get('csdl/dashboard.php?operation=getEnrolledCounts');
            return response.data || { totalEnrolled: 0, freshmen: 0, upperclassmen: 0 };
        } catch (error) {
            console.error('Failed to load enrolled counts:', error);
            return { totalEnrolled: 0, freshmen: 0, upperclassmen: 0 };
        }
    }

    async loadApplicationCounts() {
        try {
            const response = await apiService.get('csdl/dashboard.php?operation=getApplicationCounts');
            return response.data || { applicants: 0, applications: 0, approvedApplications: 0 };
        } catch (error) {
            console.error('Failed to load application counts:', error);
            return { applicants: 0, applications: 0, approvedApplications: 0 };
        }
    }

    async loadRecentApplications() {
        try {
            const data = await apiService.get('csdl/dashboard.php?operation=getRecentApplications');
            return data.recentApplications || [];
        } catch (error) {
            console.error('Failed to load recent applications:', error);
            return [];
        }
    }

    async loadDepartmentStats() {
        try {
            const data = await apiService.get('csdl/departments.php?action=departmentStats');
            return data.data || [];
        } catch (error) {
            console.error('Failed to load department stats:', error);
            return [];
        }
    }

    async loadEmployeeDepartmentStats() {
        try {
            const data = await apiService.get('csdl/employees.php?action=departmentStats');
            return data.data || [];
        } catch (error) {
            console.error('Failed to load employee department stats:', error);
            return [];
        }
    }

    async loadLoanAmountRanges() {
        try {
            const data = await apiService.get('csdl/dashboard.php?operation=getLoanAmountRanges');
            return data.loanRanges || [];
        } catch (error) {
            console.error('Failed to load loan amount ranges:', error);
            return [];
        }
    }

    async loadMonthlyApplications() {
        try {
            const endPicker = document.getElementById('monthlyEndPicker');
            const end = endPicker && endPicker.value ? endPicker.value : '';
            const url = end ? `csdl/dashboard.php?operation=getMonthlyApplications&end=${encodeURIComponent(end)}` : 'csdl/dashboard.php?operation=getMonthlyApplications';
            const data = await apiService.get(url);
            return data.monthly || [];
        } catch (error) {
            console.error('Failed to load monthly applications:', error);
            return [];
        }
    }

    // UI Update Methods
    updateDashboardStats(stats) {
        const totalStudents = document.getElementById('totalStudents');
        const activeLoans = document.getElementById('activeLoans');
        const pendingApplications = document.getElementById('pendingApplications');
        const rejectedLoans = document.getElementById('rejectedLoans');
        const totalUsers = document.getElementById('totalUsers');
        const totalLoans = document.getElementById('totalLoans');
        const recentActivity = document.getElementById('recentActivity');
        const avgLoanAmount = document.getElementById('avgLoanAmount');
        
        if (totalStudents) totalStudents.textContent = stats.totalStudents || 0;
        if (activeLoans) activeLoans.textContent = stats.activeLoans || 0;
        if (pendingApplications) pendingApplications.textContent = stats.pendingApplications || 0;
        if (rejectedLoans) rejectedLoans.textContent = stats.rejectedLoans || 0;
        if (totalUsers) totalUsers.textContent = stats.totalUsers || 0;
        if (totalLoans) totalLoans.textContent = stats.totalLoans || 0;
        if (recentActivity) recentActivity.textContent = stats.recentActivity || 0;
        if (avgLoanAmount) avgLoanAmount.textContent = `₱${parseFloat(stats.avgLoanAmount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
    }

    updateEnrolledCounts(data) {
        const totalEnrolled = document.getElementById('totalEnrolled');
        const freshmen = document.getElementById('freshmenCount');
        const upper = document.getElementById('upperclassmenCount');
        if (totalEnrolled) totalEnrolled.textContent = data.totalEnrolled || 0;
        if (freshmen) freshmen.textContent = data.freshmen || 0;
        if (upper) upper.textContent = data.upperclassmen || 0;
    }

    updateApplicationCounts(data) {
        const applicants = document.getElementById('numApplicants');
        const applications = document.getElementById('numApplications');
        const approved = document.getElementById('numApprovedApplications');
        if (applicants) applicants.textContent = data.applicants || 0;
        if (applications) applications.textContent = data.applications || 0;
        if (approved) approved.textContent = data.approvedApplications || 0;
    }

    updateRecentApplications(applications) {
        const tbody = document.getElementById('recentApplications');
        
        if (!tbody) return;
        
        if (applications.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No recent applications</td></tr>';
            return;
        }

        const applicationsHTML = applications.map(app => `
            <tr>
                <td>${app.student_school_id || 'N/A'}</td>
                <td>${app.student_first_name} ${app.student_last_name}</td>
                <td>₱${this.formatNumber(app.loan_amount_can_pay || 0)}</td>
                <td><span class="badge bg-${this.getStatusColor(app.loan_status_name)}">${app.loan_status_name}</span></td>
                <td>${this.formatDate(app.loan_application_date)}</td>
                
            </tr>
        `).join('');

        tbody.innerHTML = applicationsHTML;

        // Row click -> open in Student Loans (same as student loans behavior)
        Array.from(tbody.querySelectorAll('tr')).forEach((tr, idx) => {
            const app = applications[idx];
            tr.style.cursor = 'pointer';
            tr.addEventListener('click', () => {
                window.location.href = '../csdl/loan-management.html?loan_id=' + encodeURIComponent(app.loan_id);
            });
        });
    }

    updateDepartmentStats(departments) {
        // Render real-time chart instead of table
        const ctx = document.getElementById('deptRealtimeChart');
        if (!ctx) return;
        const arr = Array.isArray(departments) ? departments : [];
        const labels = arr.map(d => d.department_name || 'N/A');
        const values = arr.map(d => Number(d.student_count || 0));
        if (!this._deptChart) {
            this._deptChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Students',
                        data: values,
                        backgroundColor: 'rgba(3, 96, 15, 0.5)',
                        borderColor: '#03600f',
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: { beginAtZero: true }
                    }
                }
            });
        } else {
            this._deptChart.data.labels = labels;
            this._deptChart.data.datasets[0].data = values;
            this._deptChart.update();
        }
    }

    async renderEmployeeDepartmentChart() {
        const ctx = document.getElementById('employeeDeptChart');
        if (!ctx) return;
        const data = await this.loadEmployeeDepartmentStats();
        const labels = (data || []).map(d => d.department_name || 'N/A');
        const values = (data || []).map(d => Number(d.employee_count || d.count || 0));
        if (!this._empDeptChart) {
            this._empDeptChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Employees',
                        data: values,
                        backgroundColor: 'rgba(3, 96, 15, 0.5)',
                        borderColor: '#03600f',
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: { beginAtZero: true }
                    }
                }
            });
        } else {
            this._empDeptChart.data.labels = labels;
            this._empDeptChart.data.datasets[0].data = values;
            this._empDeptChart.update();
        }
    }

    updateLoanRanges(ranges) {
        // no-op (removed table)
    }

    async renderMonthlyApplicationsChart() {
        const ctx = document.getElementById('monthlyApplicationsChart');
        if (!ctx) return;
        const data = await this.loadMonthlyApplications();
        // Build a continuous 12-month range ending at picker value (or last data point / current month)
        const endPicker = document.getElementById('monthlyEndPicker');
        let endYm = (endPicker && endPicker.value) ? endPicker.value : '';
        if (!endYm) {
            // fallback to last data point or current month
            endYm = (data.length > 0 ? data[data.length - 1].ym : new Date().toISOString().slice(0,7));
        }
        const [endYear, endMonth] = endYm.split('-').map(Number);
        const endDate = new Date(endYear, (endMonth || 1) - 1, 1);
        const months = [];
        for (let i = 11; i >= 0; i--) {
            const d = new Date(endDate);
            d.setMonth(d.getMonth() - i);
            const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            months.push(ym);
        }
        const countMap = Object.fromEntries((data || []).map(d => [d.ym, Number(d.count || 0)]));
        const labels = months;
        const values = months.map(m => countMap[m] || 0);
        if (!this._monthlyChart) {
            this._monthlyChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: 'Applications',
                        data: values,
                        borderColor: '#03600f',
                        backgroundColor: 'rgba(3,96,15,0.15)',
                        tension: 0.25,
                        fill: true,
                        pointRadius: 3
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true } }
                }
            });
        } else {
            this._monthlyChart.data.labels = labels;
            this._monthlyChart.data.datasets[0].data = values;
            this._monthlyChart.update();
        }
    }

    // Utility Methods
    getStatusColor(status) {
        const statusColors = {
            'pending': 'warning',
            'approved': 'success',
            'rejected': 'danger',
            'processing': 'info'
        };
        return statusColors[status.toLowerCase()] || 'secondary';
    }

    formatNumber(number) {
        return new Intl.NumberFormat('en-PH').format(number);
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-PH', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    // Public methods
    getDashboardData() {
        return this.dashboardData;
    }

    async refreshData() {
        return await this.loadAllDashboardData();
    }
}

export default DataManager;
