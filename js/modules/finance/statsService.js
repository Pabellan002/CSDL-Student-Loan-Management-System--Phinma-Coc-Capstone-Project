// Finance Stats Service (ESM)
import apiService from '../../services/apiService.js';

export async function fetchStats(params = {}) {
    const from = params.from || '';
    const to = params.to || '';
    const url = `finance/dashboard.php?operation=getStats${from||to?`&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`:''}`;
    const res = await apiService.get(url);
    if (res?.success) return res.data || {};
    return {};
}

export async function fetchRecentLoans(limit = 10) {
    try {
        const res = await apiService.get('finance/loan-finance.php');
        if (res?.success) return (res.loans || []).slice(0, limit);
    } catch {}
    return [];
}

export async function fetchMonthlyApplications(endYm = '') {
    try {
        const url = endYm && /\d{4}-\d{2}/.test(endYm)
            ? `finance/dashboard.php?operation=getMonthlyApplications&end=${encodeURIComponent(endYm)}`
            : 'finance/dashboard.php?operation=getMonthlyApplications';
        const res = await apiService.get(url);
        return res?.monthly || [];
    } catch {
        return [];
    }
}

export default { fetchStats, fetchRecentLoans, fetchMonthlyApplications };


