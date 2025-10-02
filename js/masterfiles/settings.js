import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionManager.js
import { listSettingsApi, updateSettingApi } from '../modules/csdl/settingsService.js';

let currentUser=null; let settings=[];

function setVal(id,val){ const el=document.getElementById(id); if(el) el.value=val??''; }

async function loadSession(){ 
    try {
        console.log('Loading session data...');
        const res = await apiService.get('auth/check-session.php'); 
        if(res?.success){ 
            currentUser=res.user||res; 
            const nameParts=(currentUser.full_name||'').trim().split(/\s+/); 
            setVal('pf_school_id', currentUser.school_id); 
            setVal('pf_first_name', nameParts[0]||''); 
            setVal('pf_middle_name', nameParts.length>2?nameParts.slice(1,-1).join(' '):''); 
            setVal('pf_last_name', nameParts.length?nameParts[nameParts.length-1]:'' ); 
            setVal('pf_email', currentUser.email||''); 
            setVal('pf_contact', currentUser.contact_number||''); 
            const nameEl=document.getElementById('sidebarProfileName'); 
            const roleEl=document.getElementById('sidebarProfileRole'); 
            if(nameEl) nameEl.textContent=currentUser.full_name||'User'; 
            if(roleEl) roleEl.textContent=currentUser.role_name||'Staff'; 
            const sidebarAvatarEl=document.getElementById('sidebarProfileAvatar');
            if(sidebarAvatarEl){
                const src=`https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.full_name||'User')}&background=198754&color=fff&size=64`;
                sidebarAvatarEl.src=src;
                sidebarAvatarEl.alt=currentUser.full_name||'User';
            }
            const headerNameEl=document.getElementById('headerUserName'); 
            const headerAvatarEl=document.getElementById('headerUserAvatarImg'); 
            if(headerNameEl) headerNameEl.textContent=currentUser.full_name||'User'; 
            if(headerAvatarEl){ 
                const src=`https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.full_name||'User')}&background=198754&color=fff&size=32`; 
                headerAvatarEl.src=src; 
                headerAvatarEl.alt=currentUser.full_name||'User'; 
            } 
            console.log('Session loaded successfully');
        } else {
            console.error('Session check failed:', res);
        }
    } catch (error) {
        console.error('Failed to load session:', error);
    }
}

async function loadSettings(){
    try {
        console.log('Loading settings data...');
        const res = await listSettingsApi();
        console.log('Settings response:', res);
        settings = res?.data || [];
        console.log('Settings loaded:', settings.length);
        renderSettings();
    } catch (error) {
        console.error('Failed to load settings:', error);
        Swal.fire({
            icon: 'error',
            title: 'Load Failed',
            text: 'Failed to load settings data. Please try again.',
            confirmButtonText: 'OK'
        });
    }
}

// unified renderer lives below

async function updateProfile(){ const payload={ user_id: currentUser?.user_id, school_id: document.getElementById('pf_school_id').value, role_id: currentUser?.role_id||1, first_name: document.getElementById('pf_first_name').value, middle_name: document.getElementById('pf_middle_name').value, last_name: document.getElementById('pf_last_name').value, date_of_birth: null, gender: 'Other', contact_number: document.getElementById('pf_contact').value, email: document.getElementById('pf_email').value, campus_id: null }; const pwd=document.getElementById('pf_password').value; const pwd2=document.getElementById('pf_password2').value; if(pwd||pwd2){ if(pwd!==pwd2){ Swal.fire({icon:'error',title:'Passwords do not match'}); return; } payload.password=pwd; }
    const res = await apiService.post('csdl/users.php?action=update', payload); if(!res?.success) throw new Error(res?.message||'Failed to update'); Swal.fire({icon:'success',title:'Profile updated',timer:1200,showConfirmButton:false}); }

function bind(){
  document.getElementById('updateProfileBtn')?.addEventListener('click', updateProfile);
  document.getElementById('logoutBtn')?.addEventListener('click', async (e)=>{
    e.preventDefault();
    const result = await Swal.fire({
      title: 'Log Out?',
      text: 'You will be signed out of your session. Are you sure you want to continue?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes, Log Out',
      cancelButtonText: 'Cancel',
      customClass: {
        popup: 'swal2-custom-popup',
        actions: 'd-flex gap-2',
        confirmButton: 'btn btn-success px-4',
        cancelButton: 'btn btn-secondary px-4'
      },
      buttonsStyling: false,
      reverseButtons: true
    });

    if (!result.isConfirmed) return;
    try {
      const res = await apiService.post('auth/logout.php');
      // Show success toast then redirect
      await Swal.fire({
        icon: 'success',
        title: 'Logged out successfully',
        text: 'You have been signed out.',
        timer: 1500,
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        customClass: { popup: 'swal2-custom-popup' }
      });
    } catch {}
    window.location.href = '../auth/login.html';
  });
}

function renderSettings(){ const tb=document.getElementById('settingsTbody'); if(!tb) return; tb.innerHTML=''; settings.forEach(s=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td class="text-nowrap"><code>${s.setting_key}</code></td><td><input class="form-control form-control-sm" value="${String(s.setting_value??'')}" data-key="${s.setting_key}"></td><td class="small text-muted">${s.setting_description||''}</td><td class="text-center"><button class="btn btn-sm btn-success" data-save="${s.setting_key}"><i class="bi bi-save"></i></button></td>`; tb.appendChild(tr); }); tb.querySelectorAll('button[data-save]').forEach(btn=>{ btn.addEventListener('click', async()=>{ const key=btn.getAttribute('data-save'); const val=tb.querySelector(`input[data-key=\"${CSS.escape(key)}\"]`)?.value??''; btn.disabled=true; const orig=btn.innerHTML; btn.innerHTML='<i class="bi bi-arrow-repeat spin"></i>'; try{ await updateSettingApi(key,val); Swal.fire({icon:'success',title:'Saved',timer:800,showConfirmButton:false}); }catch(e){ Swal.fire({icon:'error',title:'Save failed',text:e?.message||'Error'}); }finally{ btn.disabled=false; btn.innerHTML=orig; } }); }); tb.querySelectorAll('input[data-key]').forEach(inp=>{ inp.addEventListener('change', async()=>{ const key=inp.dataset.key; const val=inp.value; try{ await updateSettingApi(key,val); inp.classList.add('is-valid'); setTimeout(()=>inp.classList.remove('is-valid'), 600); }catch(e){ inp.classList.add('is-invalid'); setTimeout(()=>inp.classList.remove('is-invalid'), 1200); } }); }); }

(async function init(){
  // Enforce session on masterfiles pages
  try { const sc = new SessionChecker(); await sc.init(); } catch {}
  // Initialize session timeout
  const sessionTimeout = new window.SessionTimeoutManager();
  
  // Initialize sidebar manager so minimize/toggle works like other pages
  new SidebarManager();
  bind();
  await loadSession();
  await loadSettings();
})();


