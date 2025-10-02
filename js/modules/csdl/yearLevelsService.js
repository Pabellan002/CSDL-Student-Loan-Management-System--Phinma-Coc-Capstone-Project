import apiService from '../../services/apiService.js';

export async function listYearLevelsApi(){ return await apiService.get('csdl/year_levels.php?action=list'); }
export async function yearLevelsMetaApi(){ return await apiService.get('csdl/year_levels.php?action=meta'); }
export async function yearLevelsStatsApi(){ return await apiService.get('csdl/year_levels.php?action=stats'); }
export async function createYearLevelApi(payload){ return await apiService.post('csdl/year_levels.php?action=create', payload); }
export async function updateYearLevelApi(payload){ return await apiService.post('csdl/year_levels.php?action=update', payload); }
export async function deleteYearLevelApi(year_level_id){ return await apiService.post('csdl/year_levels.php?action=delete', { year_level_id }); }
