import apiService from '../../services/apiService.js';

export async function listProgramsApi() {
    return await apiService.get('csdl/programs.php?action=list');
}

export async function programsMetaApi() {
    return await apiService.get('csdl/programs.php?action=meta');
}

export async function programsStatsApi() {
    return await apiService.get('csdl/programs.php?action=stats');
}

export async function createProgramApi(data) {
    return await apiService.post('csdl/programs.php?action=create', data);
}

export async function updateProgramApi(data) {
    return await apiService.post('csdl/programs.php?action=update', data);
}

export async function deleteProgramApi(program_id) {
    return await apiService.post('csdl/programs.php?action=delete', { program_id });
}

export async function setProgramStatusApi(program_id, program_status) {
    return await apiService.post('csdl/programs.php?action=set_status', { program_id, program_status });
}

export async function exportPrograms(format='csv') {
    return await apiService.get(`csdl/programs.php?action=export&format=${format}`);
}


