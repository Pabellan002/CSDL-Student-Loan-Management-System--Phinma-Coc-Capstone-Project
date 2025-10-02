import apiService from '../../services/apiService.js';

export async function listScholarshipsApi() {
    return await apiService.get('csdl/scholarships.php?action=list');
}

export async function scholarshipsStatsApi() {
    return await apiService.get('csdl/scholarships.php?action=stats');
}

export async function createScholarshipApi(payload) {
    return await apiService.post('csdl/scholarships.php?action=create', payload);
}

export async function updateScholarshipApi(payload) {
    return await apiService.post('csdl/scholarships.php?action=update', payload);
}

export async function deleteScholarshipApi(scholarship_id) {
    return await apiService.post('csdl/scholarships.php?action=delete', { scholarship_id });
}

export async function setScholarshipStatusApi(scholarship_id, is_active) {
    return await apiService.post('csdl/scholarships.php?action=set_status', { scholarship_id, is_active });
}

export async function exportScholarships(format='csv') {
    return { success: true };
}


