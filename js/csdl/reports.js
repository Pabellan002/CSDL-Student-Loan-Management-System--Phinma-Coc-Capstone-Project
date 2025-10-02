import apiService from '../services/apiService.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';

let statusChart, monthlyChart, campusChart;
let currentReportData = null;
let currentReportType = null;
let sessionTimeout = null;
async function loadCharts() {
    try {
        const chartsRes = await apiService.get('csdl/reports.php?operation=getDashboardCharts');
        
        if (chartsRes?.success) {
            // Status breakdown chart
            const statusCtx = document.getElementById('chartStatus');
            if (statusCtx && chartsRes.statusBreakdown) {
                const statusData = chartsRes.statusBreakdown;
                const labels = statusData.map(item => item.loan_status_name || 'Unknown');
                const values = statusData.map(item => parseInt(item.count));
                const colors = ['#ffc107', '#28a745', '#dc3545', '#6c757d', '#17a2b8'];
                
                statusChart = new Chart(statusCtx, {
                    type: 'doughnut',
                    data: {
                        labels: labels,
                        datasets: [{
                            data: values,
                            backgroundColor: colors.slice(0, labels.length),
                            borderWidth: 2,
                            borderColor: '#fff'
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: {
                                    padding: 20,
                                    usePointStyle: true
                                }
                            }
                        }
                    }
                });
            }

            // Monthly applications chart
            const monthlyCtx = document.getElementById('chartMonthly');
            if (monthlyCtx && chartsRes.monthlyApplications) {
                const monthlyData = chartsRes.monthlyApplications;
                const labels = monthlyData.map(item => {
                    const date = new Date(item.month + '-01');
                    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                });
                const values = monthlyData.map(item => parseInt(item.count));
                
                monthlyChart = new Chart(monthlyCtx, {
                    type: 'line',
                    data: {
                        labels: labels,
                        datasets: [{
                            label: 'Applications',
                            data: values,
                            borderColor: '#03600f',
                            backgroundColor: 'rgba(3, 96, 15, 0.1)',
                            tension: 0.4,
                            fill: true,
                            pointBackgroundColor: '#03600f',
                            pointBorderColor: '#fff',
                            pointBorderWidth: 2,
                            pointRadius: 5
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: {
                            y: {
                                beginAtZero: true,
                                ticks: {
                                    stepSize: 1
                                }
                            }
                        },
                        plugins: {
                            legend: {
                                display: false
                            }
                        }
                    }
                });
            }

            // Campus distribution chart removed - replaced with quick export buttons
        }
    } catch (e) {
        console.error('Error loading charts:', e);
        showError('Failed to load dashboard charts');
    }
}

// Load campus options for filters
async function loadCampusOptions() {
    try {
        const res = await apiService.get('csdl/campuses.php?action=list');
        const campusSelect = document.getElementById('campusFilter');
        
        if (campusSelect && res?.success && Array.isArray(res.data)) {
            campusSelect.innerHTML = '<option value="">All Campuses</option>';
            res.data.forEach(campus => {
                const option = document.createElement('option');
                option.value = campus.campus_id;
                option.textContent = campus.campus_name;
                campusSelect.appendChild(option);
            });
        }
    } catch (e) {
        console.error('Error loading campus options:', e);
    }
}

// Generate report based on selected criteria
async function generateReport() {
    const reportType = document.getElementById('reportType')?.value;
    const dateFrom = document.getElementById('dateFrom')?.value || '';
    const dateTo = document.getElementById('dateTo')?.value || '';
    const campusId = document.getElementById('campusFilter')?.value || '';
    
    if (!reportType) {
        showError('Please select a report type');
        return;
    }
    
    try {
        showLoading();
        
        // Map report types to correct operation names
        const operationMap = {
            'loans': 'getLoanReports',
            'students': 'getStudentReports',
            'employees': 'getEmployeeReports',
            'financial': 'getFinancialReports',
            'campus': 'getCampusReports',
            'programs': 'getCourseReports'
        };
        
        const operation = operationMap[reportType] || `get${reportType.charAt(0).toUpperCase() + reportType.slice(1)}Reports`;
        console.log('Report Type:', reportType, 'Operation:', operation);
        let url = `csdl/reports.php?operation=${operation}`;
        const params = new URLSearchParams();
        
        if (dateFrom) params.append('dateFrom', dateFrom);
        if (dateTo) params.append('dateTo', dateTo);
        if (campusId) params.append('campusId', campusId);
        
        if (params.toString()) {
            url += '&' + params.toString();
        }
        
        const res = await apiService.get(url);
        
        if (res?.success && res.data && res.data.length > 0) {
            console.log('Report data fetched:', res.data.length, 'records');
            
            // Get format from dropdown
            const formatSelect = document.getElementById('format');
            const format = formatSelect ? formatSelect.value : 'csv';
            console.log('Export format:', format);
            
            // Create and download file immediately
            const timestamp = new Date().toISOString().split('T')[0];
            let blob, filename;
            
            if (format === 'csv') {
                const csvContent = toCSV(res.data);
                blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                filename = `${reportType}_report_${timestamp}.csv`;
            } else if (format === 'excel') {
                blob = toExcel(res.data);
                filename = `${reportType}_report_${timestamp}.xls`;
            } else if (format === 'word') {
                blob = toWord(res.data);
                filename = `${reportType}_report_${timestamp}.doc`;
            } else if (format === 'pdf') {
                blob = toPDF(res.data, `${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report`);
                filename = `${reportType}_report_${timestamp}.pdf`;
            } else {
                throw new Error('Unsupported export format: ' + format);
            }
            
            console.log('File created:', filename, 'Size:', blob.size);
            
            // Force download
            const downloadUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(downloadUrl);
            
            console.log('Download completed!');
            
        } else {
            showError(res?.message || 'No data available for the selected criteria');
        }
    } catch (e) {
        console.error('Error generating report:', e);
        showError('Failed to generate report');
    } finally {
        hideLoading();
    }
}

// Display report results in table format - DISABLED (now using direct export)
function displayReportResults_DISABLED(data, reportType, summary = null) {
    const resultsContainer = document.getElementById('reportResults');
    
    if (!data || data.length === 0) {
        resultsContainer.innerHTML = `
            <div class="text-center text-muted py-5">
                <i class="bi bi-inbox display-4 mb-3"></i>
                <p class="mb-0">No data found for the selected criteria</p>
            </div>
        `;
        return;
    }
    
    let tableHtml = '';
    
    // Add summary if available
    if (summary) {
        tableHtml += `
            <div class="row g-3 mb-4">
                <div class="col-md-3">
                    <div class="card bg-light">
                        <div class="card-body text-center">
                            <h5 class="card-title text-success">${summary.total_loans || 0}</h5>
                            <p class="card-text small mb-0">Total Records</p>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card bg-light">
                        <div class="card-body text-center">
                            <h5 class="card-title text-warning">${summary.pending_loans || 0}</h5>
                            <p class="card-text small mb-0">Pending</p>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card bg-light">
                        <div class="card-body text-center">
                            <h5 class="card-title text-success">${summary.approved_loans || 0}</h5>
                            <p class="card-text small mb-0">Approved</p>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card bg-light">
                        <div class="card-body text-center">
                            <h5 class="card-title text-primary">₱${(summary.total_approved_amount || 0).toLocaleString()}</h5>
                            <p class="card-text small mb-0">Total Amount</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    // Create table
    const headers = Object.keys(data[0]);
    const headerRow = headers.map(header => 
        `<th class="text-nowrap">${header.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</th>`
    ).join('');
    
    const dataRows = data.map(row => {
        const cells = headers.map(header => {
            let value = row[header] || '';
            if (typeof value === 'number' && header.toLowerCase().includes('amount')) {
                value = '₱' + value.toLocaleString();
            } else if (typeof value === 'string' && value.includes('-') && value.match(/^\d{4}-\d{2}-\d{2}/)) {
                value = new Date(value).toLocaleDateString();
            }
            return `<td>${value}</td>`;
        }).join('');
        return `<tr>${cells}</tr>`;
    }).join('');
    
    tableHtml += `
        <div class="table-responsive">
            <table class="table table-hover table-striped">
                <thead class="table-success">
                    <tr>${headerRow}</tr>
                </thead>
                <tbody>
                    ${dataRows}
                </tbody>
            </table>
        </div>
        <div class="mt-3">
            <small class="text-muted">
                <i class="bi bi-info-circle me-1"></i>
                Showing ${data.length} record(s)
            </small>
        </div>
    `;
    
    resultsContainer.innerHTML = tableHtml;
}

// Export functions
function downloadBlob(blob, filename) {
    console.log('downloadBlob called with:', filename, 'blob size:', blob.size);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    console.log('Clicking download link...');
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    console.log('Download initiated for:', filename);
}

// Convert data to CSV format
function toCSV(data) {
    if (!data || data.length === 0) return '';
    const headers = Object.keys(data[0]);
    const esc = v => `"${String(v ?? '').replaceAll('"','""')}"`;
    const lines = [headers.join(',')];
    data.forEach(r => lines.push(headers.map(h => esc(r[h])).join(',')));
    return lines.join('\n');
}

// Convert data to Excel format
function toExcel(data) {
    if (!data || data.length === 0) return '';
    const headers = Object.keys(data[0] || {});
    const th = headers.map(h => `<th>${h}</th>`).join('');
    const trs = data.map(r => `<tr>${headers.map(h => `<td>${String(r[h] ?? '')}</td>`).join('')}</tr>`).join('');
    const html = `<table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
    return new Blob([html], { type: 'application/vnd.ms-excel' });
}

// Convert data to Word format
function toWord(data) {
    if (!data || data.length === 0) return '';
    const headers = Object.keys(data[0] || {});
    const th = headers.map(h => `<th>${h}</th>`).join('');
    const trs = data.map(r => `<tr>${headers.map(h => `<td>${String(r[h] ?? '')}</td>`).join('')}</tr>`).join('');
    const html = `<html><head><meta charset="utf-8"></head><body><table border="1" cellspacing="0" cellpadding="4"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
    return new Blob([html], { type: 'application/msword' });
}

// Convert data to PDF format
function toPDF(data, title) {
    try {
        if (typeof window.jspdf === 'undefined' || !window.jspdf.jsPDF) {
            throw new Error('jsPDF library not loaded');
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
        doc.setFontSize(16);
        doc.text(title || 'Report', 40, 40);
        
        if (!data || data.length === 0) {
            doc.text('No data available', 40, 80);
            return doc.output('blob');
        }
        
        const headers = Object.keys(data[0]);
        const body = data.map(row => headers.map(header => row[header] || ''));
        
        doc.autoTable({ 
            startY: 60, 
            head: [headers], 
            body,
            styles: { 
                fontSize: 8,
                cellPadding: 3,
                overflow: 'linebreak',
                halign: 'left'
            },
            headStyles: { 
                fontSize: 8,
                fillColor: [52, 152, 219],
                textColor: [255, 255, 255],
                fontStyle: 'bold'
            },
            margin: { top: 60, right: 40, bottom: 40, left: 40 }
        });
        
        return doc.output('blob');
    } catch (error) {
        console.error('PDF generation error:', error);
        throw error;
    }
}

// Get export format from dropdown
function getExportFormat() {
    // Check main format dropdown first
    const mainFormatSelect = document.getElementById('format');
    console.log('Main format select:', mainFormatSelect?.value);
    if (mainFormatSelect && mainFormatSelect.value) {
        return mainFormatSelect.value;
    }
    
    // Fallback to export format dropdown
    const exportFormatSelect = document.getElementById('exportFormat');
    console.log('Export format select:', exportFormatSelect?.value);
    return exportFormatSelect ? exportFormatSelect.value : 'csv';
}

// Export data with selected format
async function exportData(reportType, format = null) {
    console.log('exportData called with:', reportType, format);
    try {
        const selectedFormat = format || getExportFormat();
        console.log('Selected format:', selectedFormat);
        const dateFrom = document.getElementById('dateFrom')?.value || '';
        const dateTo = document.getElementById('dateTo')?.value || '';
        const campusId = document.getElementById('campusFilter')?.value || '';
        
        // Map report types to correct operation names
        const operationMap = {
            'loans': 'getLoanReports',
            'students': 'getStudentReports',
            'employees': 'getEmployeeReports',
            'financial': 'getFinancialReports',
            'campus': 'getCampusReports',
            'programs': 'getCourseReports'
        };
        
        const operation = operationMap[reportType] || `get${reportType.charAt(0).toUpperCase() + reportType.slice(1)}Reports`;
        console.log('Report Type:', reportType, 'Operation:', operation);
        let url = `csdl/reports.php?operation=${operation}`;
        const params = new URLSearchParams();
        
        if (dateFrom) params.append('dateFrom', dateFrom);
        if (dateTo) params.append('dateTo', dateTo);
        if (campusId) params.append('campusId', campusId);
        
        if (params.toString()) {
            url += '&' + params.toString();
        }
        
        const res = await apiService.get(url);
        
        if (!res?.success || !res.data || res.data.length === 0) {
            showError('No data available to export');
            return;
        }
        
        const data = res.data;
        const timestamp = new Date().toISOString().split('T')[0];
        let blob, filename;
        
        switch (selectedFormat) {
            case 'csv':
                blob = new Blob([toCSV(data)], { type: 'text/csv;charset=utf-8;' });
                filename = `${reportType}_export_${timestamp}.csv`;
                break;
            case 'excel':
                blob = toExcel(data);
                filename = `${reportType}_export_${timestamp}.xls`;
                break;
            case 'word':
                blob = toWord(data);
                filename = `${reportType}_export_${timestamp}.doc`;
                break;
            case 'pdf':
                blob = toPDF(data, `${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report`);
                filename = `${reportType}_export_${timestamp}.pdf`;
                break;
            default:
                throw new Error('Unsupported export format');
        }
        
        console.log('Downloading file:', filename, 'Blob size:', blob.size);
        downloadBlob(blob, filename);
        showSuccess(`Export completed: ${filename}`);
        
    } catch (e) {
        console.error('Export error:', e);
        showError(e.message || 'Failed to export data');
    }
}

// Quick export functions - Direct export without table display
async function exportLoans() {
    console.log('Direct export: Loans');
    await directExport('loans');
}

async function exportStudents() {
    console.log('Direct export: Students');
    await directExport('students');
}

async function exportEmployees() {
    console.log('Direct export: Employees');
    await directExport('employees');
}

async function exportFinancial() {
    console.log('Direct export: Financial');
    await directExport('financial');
}

async function exportCampus() {
    console.log('Direct export: Campus');
    await directExport('campus');
}

async function exportPrograms() {
    console.log('Direct export: Programs');
    await directExport('programs');
}

// Export current displayed data
async function exportCurrentData() {
    console.log('=== EXPORT CURRENT DATA START ===');
    console.log('currentReportData:', currentReportData);
    console.log('currentReportType:', currentReportType);
    
    if (!currentReportData || !currentReportType) {
        console.log('No current data available');
        showError('No data to export. Please generate a report first.');
        return;
    }
    
    if (!currentReportData.length) {
        console.log('Current data is empty');
        showError('No data to export. Report is empty.');
        return;
    }
    
    // Get format from dropdown
    const formatSelect = document.getElementById('format');
    const format = formatSelect ? formatSelect.value : 'csv';
    console.log('Selected format:', format);
    
    const timestamp = new Date().toISOString().split('T')[0];
    let blob, filename;
    
    try {
        console.log('Creating export file...');
        
        if (format === 'csv') {
            const csvContent = toCSV(currentReportData);
            console.log('CSV content length:', csvContent.length);
            blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            filename = `${currentReportType}_export_${timestamp}.csv`;
        } else if (format === 'excel') {
            blob = toExcel(currentReportData);
            filename = `${currentReportType}_export_${timestamp}.xls`;
        } else if (format === 'word') {
            blob = toWord(currentReportData);
            filename = `${currentReportType}_export_${timestamp}.doc`;
        } else if (format === 'pdf') {
            blob = toPDF(currentReportData, `${currentReportType.charAt(0).toUpperCase() + currentReportType.slice(1)} Report`);
            filename = `${currentReportType}_export_${timestamp}.pdf`;
        } else {
            throw new Error('Unsupported export format: ' + format);
        }
        
        console.log('Blob created:', blob);
        console.log('Blob size:', blob.size);
        console.log('Filename:', filename);
        
        // Force download
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        console.log('Triggering download...');
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        console.log('Download completed!');
        
    } catch (e) {
        console.error('Export error:', e);
        showError('Export failed: ' + e.message);
    }
    
    console.log('=== EXPORT CURRENT DATA END ===');
}

// Direct export function - fetches data and downloads immediately
async function directExport(reportType) {
    console.log('=== DIRECT EXPORT START ===');
    console.log('Report type:', reportType);
    
    try {
        // Show loading
        showLoading();
        
        // Get current filter values
        const dateFrom = document.getElementById('dateFrom')?.value || '';
        const dateTo = document.getElementById('dateTo')?.value || '';
        const campusId = document.getElementById('campusFilter')?.value || '';
        
        // Get format from dropdown
        const formatSelect = document.getElementById('format');
        const format = formatSelect ? formatSelect.value : 'csv';
        console.log('Export format:', format);
        
        // Map report types to correct operation names
        const operationMap = {
            'loans': 'getLoanReports',
            'students': 'getStudentReports',
            'employees': 'getEmployeeReports',
            'financial': 'getFinancialReports',
            'campus': 'getCampusReports',
            'programs': 'getCourseReports'
        };
        
        const operation = operationMap[reportType] || `get${reportType.charAt(0).toUpperCase() + reportType.slice(1)}Reports`;
        console.log('API operation:', operation);
        
        // Build API URL
        let url = `csdl/reports.php?operation=${operation}`;
        const params = new URLSearchParams();
        
        if (dateFrom) params.append('dateFrom', dateFrom);
        if (dateTo) params.append('dateTo', dateTo);
        if (campusId) params.append('campusId', campusId);
        
        if (params.toString()) {
            url += '&' + params.toString();
        }
        
        console.log('Fetching data from:', url);
        
        // Fetch data directly
        const res = await apiService.get(url);
        
        if (!res?.success || !res.data || res.data.length === 0) {
            showError('No data available to export');
            return;
        }
        
        console.log('Data fetched:', res.data.length, 'records');
        
        // Create and download file immediately
        const timestamp = new Date().toISOString().split('T')[0];
        let blob, filename;
        
        if (format === 'csv') {
            const csvContent = toCSV(res.data);
            blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            filename = `${reportType}_export_${timestamp}.csv`;
        } else if (format === 'excel') {
            blob = toExcel(res.data);
            filename = `${reportType}_export_${timestamp}.xls`;
        } else if (format === 'word') {
            blob = toWord(res.data);
            filename = `${reportType}_export_${timestamp}.doc`;
        } else if (format === 'pdf') {
            blob = toPDF(res.data, `${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report`);
            filename = `${reportType}_export_${timestamp}.pdf`;
        } else {
            throw new Error('Unsupported export format: ' + format);
        }
        
        console.log('File created:', filename, 'Size:', blob.size);
        
        // Force download
        const downloadUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(downloadUrl);
        
        console.log('Download completed!');
        
    } catch (e) {
        console.error('Direct export error:', e);
        showError('Export failed: ' + e.message);
    } finally {
        hideLoading();
    }
    
    console.log('=== DIRECT EXPORT END ===');
}

// Test function - call this from console to test export
window.testExport = function() {
    console.log('Testing export with current data...');
    if (currentReportData && currentReportType) {
        console.log('Data available, calling exportCurrentData...');
        exportCurrentData();
    } else {
        console.log('No data available. Please generate a report first.');
    }
};

// Utility functions
function getInitials(fullName) {
    if (!fullName || fullName === 'User') {
        return 'U';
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

function showLoading() {
    const generateBtn = document.getElementById('generateBtn');
    if (generateBtn) {
        generateBtn.disabled = true;
        generateBtn.innerHTML = '<i class="bi bi-hourglass-split me-1"></i>Generating...';
    }
}

function hideLoading() {
    const generateBtn = document.getElementById('generateBtn');
    if (generateBtn) {
        generateBtn.disabled = false;
        generateBtn.innerHTML = '<i class="bi bi-file-earmark-arrow-down me-1"></i>Generate';
    }
}

function showError(message) {
    Swal.fire({
        icon: 'error',
        title: 'Error',
        text: message,
        timer: 3000,
        toast: true,
        position: 'top-end',
        showConfirmButton: false
    });
}

function showSuccess(message) {
    Swal.fire({
        icon: 'success',
        title: 'Success',
        text: message,
        timer: 2000,
        toast: true,
        position: 'top-end',
        showConfirmButton: false
    });
}

// Event binding
function bindEvents() {
    // Generate report
    document.getElementById('generateBtn')?.addEventListener('click', generateReport);
    
    // Quick exports
    document.getElementById('exportLoans')?.addEventListener('click', () => {
        console.log('Export Loans button clicked');
        exportLoans();
    });
    document.getElementById('exportStudents')?.addEventListener('click', () => {
        console.log('Export Students button clicked');
        exportStudents();
    });
    document.getElementById('exportEmployees')?.addEventListener('click', () => {
        console.log('Export Employees button clicked');
        exportEmployees();
    });
    document.getElementById('exportFinancial')?.addEventListener('click', () => {
        console.log('Export Financial button clicked');
        exportFinancial();
    });
    document.getElementById('exportCampus')?.addEventListener('click', () => {
        console.log('Export Campus button clicked');
        exportCampus();
    });
    document.getElementById('exportPrograms')?.addEventListener('click', () => {
        console.log('Export Programs button clicked');
        exportPrograms();
    });
    
    // Export current data
    const exportCurrentBtn = document.getElementById('exportCurrentData');
    console.log('Looking for exportCurrentData button...');
    console.log('Button found:', exportCurrentBtn);
    if (exportCurrentBtn) {
        console.log('Export Current button found and event listener added');
        exportCurrentBtn.addEventListener('click', () => {
            console.log('Export Current Data button clicked');
            exportCurrentData();
        });
    } else {
        console.log('Export Current button NOT found!');
        // Let's see what buttons are available
        const allButtons = document.querySelectorAll('button');
        console.log('All buttons on page:', Array.from(allButtons).map(btn => ({ id: btn.id, text: btn.textContent.trim() })));
    }
    
    // Refresh data
    document.getElementById('refreshData')?.addEventListener('click', () => {
        if (currentReportType) {
            generateReport();
        } else {
            loadCharts();
        }
    });
    
    // Set default date range (last 30 days)
    const today = new Date();
    const thirtyDaysAgo = new Date(today.getTime() - (30 * 24 * 60 * 60 * 1000));
    
    document.getElementById('dateTo').value = today.toISOString().split('T')[0];
    document.getElementById('dateFrom').value = thirtyDaysAgo.toISOString().split('T')[0];
}

// Initialize the application
(async function init() {
    console.log('Reports page initializing...');
    console.log('DOM ready state:', document.readyState);
    
    // Wait for DOM to be fully loaded
    if (document.readyState === 'loading') {
        console.log('Waiting for DOM to load...');
        await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve));
    }
    
    // Initialize session timeout
    sessionTimeout = new SessionTimeoutManager();
    
    // Initialize sidebar manager
  new SidebarManager();
    
    // Bind events
    console.log('Binding events...');
    bindEvents();
    
    // Load initial data
    await Promise.all([
        loadCharts(),
        loadCampusOptions()
    ]);
    
    // Load user session
    try {
    const sess = await apiService.get('auth/check-session.php');
        if (sess?.success) {
            const user = sess.user || sess;
            const fullName = user.full_name || user.user_full_name || 'User';
            const roleName = user.role_name || 'Staff';
            
            // Update sidebar profile
            const sidebarNameEl = document.getElementById('sidebarProfileName');
            const sidebarRoleEl = document.getElementById('sidebarProfileRole');
            const sidebarAvatarEl = document.getElementById('sidebarProfileAvatar');
            
            if (sidebarNameEl) sidebarNameEl.textContent = fullName;
            if (sidebarRoleEl) sidebarRoleEl.textContent = roleName;
            if (sidebarAvatarEl) {
                const initials = getInitials(fullName);
                const src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=64`;
                sidebarAvatarEl.src = src;
                sidebarAvatarEl.alt = fullName;
            }
            
            // Update header profile
            const headerNameEl = document.getElementById('headerUserName');
            const headerAvatarEl = document.getElementById('headerUserAvatarImg');
            
            if (headerNameEl) headerNameEl.textContent = fullName;
            if (headerAvatarEl) {
                const initials = getInitials(fullName);
                const src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=32`;
                headerAvatarEl.src = src;
                headerAvatarEl.alt = fullName;
            }
        }
    } catch (e) {
        console.error('Session check failed:', e);
    }
    
    // Setup logout
    const logout = document.getElementById('logoutBtn');
    if (logout) {
        logout.addEventListener('click', async (e) => {
            e.preventDefault();
            const result = await Swal.fire({
                title: 'Log Out?',
                text: 'You will be signed out of your session. Are you sure you want to continue?',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Yes, Log Out',
                cancelButtonText: 'Cancel',
                customClass: {
                    popup: 'swal2-custom-popup',
                    actions: 'd-flex gap-2',
                    confirmButton: 'btn btn-success px-4',
                    cancelButton: 'btn btn-secondary px-4'
                },
                buttonsStyling: false,
                reverseButtons: true
            });
            
            if (!result.isConfirmed) return;
            
            try {
                await apiService.post('auth/logout.php');
                await Swal.fire({
                    icon: 'success',
                    title: 'Logged out successfully',
                    text: 'You have been signed out.',
                    timer: 1500,
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    customClass: { popup: 'swal2-custom-popup' }
                });
            } catch (e) {
                console.error('Logout error:', e);
            }
            
            window.location.href = '../auth/login.html';
        });
    }
})();
