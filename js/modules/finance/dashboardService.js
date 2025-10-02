// Finance Dashboard Service (ESM)
import apiService from '../../services/apiService.js';

export async function getOverviewStats() {
    const res = await apiService.get('csdl/dashboard.php?operation=getStats');
    return res?.success ? (res.data || {}) : {};
}

export async function getMonthlyApplications(params = {}) {
    const from = params.from || '';
    const to = params.to || '';
    const url = `csdl/dashboard.php?operation=getStats${from||to?`&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`:''}`;
    const res = await apiService.get(url);
    if (res?.success) {
        const d = res.data || {};
        return {
            labels: d.months || [],
            values: d.monthlyLoans || []
        };
    }
    return { labels: [], values: [] };
}

export async function getDepartmentStudentStats() {
    try {
        // Use departments endpoint like admin dashboard
        const res = await apiService.get('csdl/departments.php?action=departmentStats');
        if (res?.success) {
            const arr = Array.isArray(res.data) ? res.data : [];
            return {
                labels: arr.map(d=> d.department_name || 'N/A'),
                values: arr.map(d=> Number(d.student_count || d.count || 0))
            };
        }
    } catch {}
    return { labels: [], values: [] };
}

export async function getRecentLoans(limit = 10) {
    try {
        const res = await apiService.get('csdl/loan-management.php');
        if (res?.success) return (res.loans || []).slice(0, limit);
    } catch {}
    return [];
}

export function renderBarChart(ctx, labels, values, color = '#198754') {
    if (!window.Chart || !ctx) return null;
    if (ctx._chart) ctx._chart.destroy();
    ctx._chart = new Chart(ctx, {
        type: 'bar',
        data: { labels, datasets: [{ label: 'Count', data: values, backgroundColor: color }] },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
    return ctx._chart;
}

export function renderLineChart(ctx, labels, values, color = '#198754') {
    if (!window.Chart || !ctx) return null;
    if (ctx._chart) ctx._chart.destroy();
    ctx._chart = new Chart(ctx, {
        type: 'line',
        data: { labels, datasets: [{ label: 'Loans', data: values, borderColor: color, backgroundColor: 'rgba(25,135,84,.15)', fill: true, tension: .3 }] },
        options: { responsive: true, plugins: { legend: { display: false } } }
    });
    return ctx._chart;
}

export function renderRecentLoansTable(tbodyEl, rows) {
    if (!tbodyEl) return;
    const safe = (v)=> (v===undefined||v===null)?'':String(v);
    const statusClass = (s)=>{
        const k=(s||'').toString().toLowerCase();
        if (k.includes('pending')) return 'badge bg-warning text-dark';
        if (k.includes('approved')) return 'badge bg-success';
        if (k.includes('reject')||k.includes('decline')) return 'badge bg-danger';
        return 'badge bg-secondary';
    };
    tbodyEl.innerHTML = (rows||[]).map(r=>{
        const student = `${safe(r.student_first_name)} ${safe(r.student_last_name)} (${safe(r.student_school_id)})`;
        const amount = new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(parseFloat(r.loan_amount_can_pay||0));
        const date = r.loan_application_date || '';
        const status = r.loan_status_name || '';
        return `<tr><td>${safe(r.loan_application_no)}</td><td>${student}</td><td><span class="${statusClass(status)}">${status}</span></td><td>${amount}</td><td>${date}</td></tr>`;
    }).join('');
}

export async function getBalancesHighLow() {
    try{
        const res = await apiService.get('finance/balances.php?action=list');
        const rows = res?.data || [];
        let high=0, low=0;
        rows.forEach(b=>{
            const remaining = parseFloat(b.balance_remaining_balance||0);
            if (remaining >= 5000) high++; else low++;
        });
        return { labels:['High (≥ ₱5,000)','Low (< ₱5,000)'], values:[high, low] };
    }catch{ return { labels:[], values:[] }; }
}

export function renderSimpleBar(ctx, labels, values, color = '#198754'){
    if (!window.Chart || !ctx) return null;
    if (ctx._chart) ctx._chart.destroy();
    ctx._chart = new Chart(ctx, {
        type:'bar',
        data:{ labels, datasets:[{ data: values, backgroundColor: color }] },
        options:{ responsive:true, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true } } }
    });
    return ctx._chart;
}

export default {
    getOverviewStats,
    getMonthlyApplications,
    getDepartmentStudentStats,
    getRecentLoans,
    getBalancesHighLow,
    renderBarChart,
    renderLineChart,
    renderRecentLoansTable,
    renderSimpleBar
};


