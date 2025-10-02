import apiService from '../../services/apiService.js';

export async function listCampusesApi() {
    return await apiService.get('csdl/campuses.php?action=list');
}

export async function campusesStatsApi() {
    return await apiService.get('csdl/campuses.php?action=stats');
}

export async function createCampusApi(payload) {
    return await apiService.post('csdl/campuses.php?action=create', payload);
}

export async function updateCampusApi(payload) {
    return await apiService.post('csdl/campuses.php?action=update', payload);
}

export async function deleteCampusApi(campus_id) {
    return await apiService.post('csdl/campuses.php?action=delete', { campus_id });
}

export async function setCampusStatusApi(campus_id, is_active) {
    return await apiService.post('csdl/campuses.php?action=set_status', { campus_id, is_active });
}

export async function exportCampuses(format='csv') {
    return { success: true };
}


