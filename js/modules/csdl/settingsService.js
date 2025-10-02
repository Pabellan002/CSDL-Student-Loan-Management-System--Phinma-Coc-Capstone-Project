import apiService from '../../services/apiService.js';

export async function listSettingsApi(){ return await apiService.get('csdl/settings.php?action=list'); }
export async function updateSettingApi(setting_key, setting_value){ return await apiService.post('csdl/settings.php?action=update', { setting_key, setting_value }); }
export async function bulkUpdateSettingsApi(items){ return await apiService.post('csdl/settings.php?action=bulk_update', { items }); }


