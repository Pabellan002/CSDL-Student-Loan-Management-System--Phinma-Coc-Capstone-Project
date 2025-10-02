import apiService from '../services/apiService.js';
import SessionTimeoutManager from '../modules/sessionTimeout.js';
import { listSettingsApi, updateSettingApi } from '../modules/csdl/settingsService.js';

let currentUser=null; let settings=[];

function renderSettings(){ const tb=document.getElementById('settingsTbody'); if(!tb) return; tb.innerHTML=''; settings.forEach(s=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td class="text-nowrap"><code>${s.setting_key}</code></td><td><input class="form-control form-control-sm" value="${String(s.setting_value??'')}" data-key="${s.setting_key}"></td><td class="small text-muted">${s.setting_description||''}</td><td class="text-center"><button class="btn btn-sm btn-success" data-save="${s.setting_key}"><i class="bi bi-save"></i></button></td>`; tb.appendChild(tr); }); tb.querySelectorAll('button[data-save]').forEach(btn=>{ btn.addEventListener('click', async()=>{ const key=btn.getAttribute('data-save'); const val=tb.querySelector(`input[data-key="${CSS.escape(key)}"]`)?.value??''; btn.disabled=true; const orig=btn.innerHTML; btn.innerHTML='<i class="bi bi-arrow-repeat spin"></i>'; try{ await updateSettingApi(key,val); Swal.fire({icon:'success',title:'Saved',timer:800,showConfirmButton:false}); }catch(e){ Swal.fire({icon:'error',title:'Save failed',text:e?.message||'Error'}); }finally{ btn.disabled=false; btn.innerHTML=orig; } }); }); tb.querySelectorAll('input[data-key]').forEach(inp=>{ inp.addEventListener('change', async()=>{ const key=inp.dataset.key; const val=inp.value; try{ await updateSettingApi(key,val); inp.classList.add('is-valid'); setTimeout(()=>inp.classList.remove('is-valid'), 600); }catch(e){ inp.classList.add('is-invalid'); setTimeout(()=>inp.classList.remove('is-invalid'), 1200); } }); }); }

async function load(){ const sess = await apiService.get('auth/check-session.php'); if(sess?.success){ currentUser=sess.user||sess; const nameEl=document.getElementById('sidebarProfileName'); const roleEl=document.getElementById('sidebarProfileRole'); if(nameEl) nameEl.textContent=currentUser.full_name||'User'; if(roleEl) roleEl.textContent=currentUser.role_name||'Staff'; } const res=await listSettingsApi(); settings=res?.data||[]; renderSettings(); }

(async function init(){ 
	// Initialize session timeout
	const sessionTimeout = new SessionTimeoutManager();
	
	await load(); 
})();


