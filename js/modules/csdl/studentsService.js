import apiService from '../../services/apiService.js';

export async function listStudentsApi() {
    return await apiService.get('csdl/students.php?action=list');
}

export async function studentsStatsApi() {
    return await apiService.get('csdl/students.php?action=stats');
}

export async function studentsMetaApi() {
    return await apiService.get('csdl/students.php?action=meta');
}

export async function createStudentApi(data) {
    return await apiService.post('csdl/students.php?action=create', data);
}

export async function updateStudentApi(data) {
    return await apiService.post('csdl/students.php?action=update', data);
}

export async function deleteStudentApi(student_id) {
    return await apiService.post('csdl/students.php?action=delete', { student_id });
}

export async function setStudentStatusApi(student_id, is_active) {
    return await apiService.post('csdl/students.php?action=set_status', { student_id, is_active });
}

export async function exportStudents(format='csv') {
    return await apiService.get(`csdl/students.php?action=export&format=${format}`);
}

export async function changePasswordApi(student_id, new_password) {
    return await apiService.post('csdl/students.php?action=change_password', { 
        student_id, 
        new_password 
    });
}


