import apiService from '../../services/apiService.js';

export async function listDepartmentsApi() {
    return await apiService.get('csdl/departments.php?action=list');
}

export async function departmentsStatsApi() {
    return await apiService.get('csdl/departments.php?action=stats');
}

export async function createDepartmentApi(payload) {
    return await apiService.post('csdl/departments.php?action=create', payload);
}

export async function updateDepartmentApi(payload) {
    return await apiService.post('csdl/departments.php?action=update', payload);
}

export async function deleteDepartmentApi(department_id) {
    return await apiService.post('csdl/departments.php?action=delete', { department_id });
}

export async function setDepartmentStatusApi(department_id, departments_status) {
    return await apiService.post('csdl/departments.php?action=set_status', { department_id, departments_status });
}

export async function exportDepartments(format='csv') {
    // Optional: implement server export later
    return { success: true };
}


