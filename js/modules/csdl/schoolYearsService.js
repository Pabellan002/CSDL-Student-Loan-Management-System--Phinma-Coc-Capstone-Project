import apiService from '../../services/apiService.js';

export async function listSchoolYearsApi(){
    return await apiService.get('csdl/school_years.php?action=list');
}
export async function schoolYearsMetaApi(){
    return await apiService.get('csdl/school_years.php?action=meta');
}
export async function schoolYearsStatsApi(){
    return await apiService.get('csdl/school_years.php?action=stats');
}
export async function createSchoolYearApi(payload){
    return await apiService.post('csdl/school_years.php?action=create', payload);
}
export async function updateSchoolYearApi(payload){
    return await apiService.post('csdl/school_years.php?action=update', payload);
}
export async function deleteSchoolYearApi(sy_id){
    return await apiService.post('csdl/school_years.php?action=delete', { sy_id });
}

export async function setSchoolYearStatusApi(sy_id, sy_is_active){
    return await apiService.post('csdl/school_years.php?action=set_status', { sy_id, sy_is_active });
}

