import apiService from '../services/apiService.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
import ProfileManager from '../modules/csdl/profileManager.js';
// SessionTimeoutManager is available globally from sessionTimeout.js

async function loadStats(){
    try{
        const res = await apiService.get('csdl/dashboard.php?operation=getStats');
        if(!res?.success) throw new Error(res?.message||'Failed to load stats');
        const d = res.data||{};
        const setText=(id,val)=>{ const el=document.getElementById(id); if(el) el.textContent=val; };
        setText('statTotalLoans', d.totalLoans??0);
        setText('statPending', d.pendingApplications??0);
        setText('statActive', d.activeLoans??0);
        setText('statStudents', d.totalStudents??0);
        setText('statAvg', new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(d.avgLoanAmount||0));
        setText('statRecent', d.recentActivity??0);
    }catch(e){
        Swal.fire({ icon:'error', title:'Load Failed', text:'Unable to load assessment dashboard stats.', toast:true, position:'top-end', showConfirmButton:false, timer:2500 });
    }
}

async function refreshData(){
    const btn=document.getElementById('refreshBtn');
    const orig=btn?.innerHTML;
    if(btn){ btn.disabled=true; btn.innerHTML='<i class=\"bi bi-arrow-clockwise spin me-1\"></i>Refreshing...'; }
    try{
        await loadStats();
        Swal.fire({ icon:'success', title:'Data Refreshed!', text:'Assessment dashboard data updated.', toast:true, position:'top-end', showConfirmButton:false, timer:1500 });
    }catch(e){
        Swal.fire({ icon:'error', title:'Refresh Failed', text:'Unable to refresh assessment dashboard.', toast:true, position:'top-end', showConfirmButton:false, timer:2500 });
    }finally{
        if(btn){ btn.disabled=false; btn.innerHTML=orig; }
    }
}

function bind(){
    document.getElementById('refreshBtn')?.addEventListener('click', refreshData);
}

(async function init(){
    // Initialize session timeout
    const sessionTimeout = new SessionTimeoutManager();
    
    new SidebarManager();
    const profile = new ProfileManager();
    try {
        const sess = await apiService.get('auth/check-session.php');
        if (sess?.success && (sess.user||sess)) {
            profile.setUserData(sess.user || sess);
            profile.bindLogout('logoutBtn');
        }
    } catch {}
    // Notifications are handled via Web Push; polling removed
    bind();
    await loadStats();
})();


