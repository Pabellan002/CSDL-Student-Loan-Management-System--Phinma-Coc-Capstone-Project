import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
import ProfileManager from '../modules/csdl/profileManager.js';
import { fetchStats, fetchRecentLoans, fetchMonthlyApplications } from '../modules/finance/statsService.js';
import dashboardService from '../modules/finance/dashboardService.js';
// SessionTimeoutManager is available globally from sessionTimeout.js

async function loadStats(){
    try{
        const d = await fetchStats();
        const set=(id,val)=>{ const el=document.getElementById(id); if(el) el.textContent=val; };
        // Finance-specific queue metrics with new IDs
        set('statInFinance', d.inFinanceReview??0);
        set('statSentToCoo', d.sentToCoo??0);
        set('statCompletedToday', d.completedToday??0);
        set('statDeclinedToday', d.declinedToday??0);

        // Render charts
        renderCharts(d);
        // Departments with Students chart
        try{
            const dep = await dashboardService.getDepartmentStudentStats();
            const ctx = document.getElementById('chartDeptStudents');
            if (ctx) dashboardService.renderBarChart(ctx, dep.labels||[], dep.values||[], '#198754');
        }catch{}
        // Recent loans
        try{ const loans = await fetchRecentLoans(10); renderRecentLoans(loans); }catch{}
        // High vs Low balances chart
        try{
            const hl = await dashboardService.getBalancesHighLow();
            const ctx = document.getElementById('chartBalancesHighLow');
            if (ctx) dashboardService.renderSimpleBar(ctx, hl.labels, hl.values, '#198754');
        }catch{}
    }catch(e){
        Swal.fire({ icon:'error', title:'Load Failed', text:'Unable to load finance dashboard stats.', toast:true, position:'top-end', showConfirmButton:false, timer:2500 });
    }
}

function adjustLayouts(){
    try{
        const deptCard = document.getElementById('cardDept');
        const recentBody = document.getElementById('recentLoansBody');
        const monthlyCard = document.getElementById('cardMonthly');
        const highLowBody = document.getElementById('highLowBody');
        if (deptCard && recentBody){
            const h = deptCard.getBoundingClientRect().height;
            const max = Math.max(120, h - 60);
            recentBody.style.maxHeight = `${Math.floor(max)}px`;
        }
        if (monthlyCard && highLowBody){
            const h2 = monthlyCard.getBoundingClientRect().height;
            const max2 = Math.max(120, h2 - 60);
            highLowBody.style.maxHeight = `${Math.floor(max2)}px`;
            highLowBody.style.overflowY = 'auto';
        }
        ['chartDeptStudents','chartLoansCombined','chartBalancesHighLow'].forEach(id=>{
            const c = document.getElementById(id);
            if (c && c._chart && typeof c._chart.resize === 'function'){
                c._chart.resize();
            }
        });
    }catch{}
}

// Observe size changes on key containers to adjust layout proactively
function observeContainers(){
    try{
        const targets = [document.getElementById('cardDept'), document.getElementById('cardMonthly')];
        if (window.ResizeObserver){
            const ro = new ResizeObserver(()=> adjustLayouts());
            targets.forEach(t=>{ if (t) ro.observe(t); });
        }
    }catch{}
}

function renderCharts(data){
    if (!window.Chart) return;
    // Monthly chart only (aligned with Admin CSDL)
    const combo = document.getElementById('chartLoansCombined');
    if (combo){
        // Pull monthly applications from backend endpoint
        const endPicker = document.getElementById('monthPicker');
        const endYm = (endPicker && endPicker.value) ? endPicker.value : '';
        // We cannot await inside this render function synchronously; call async IIFE
        (async ()=>{
            const rows = await fetchMonthlyApplications(endYm);
            // Build a continuous 12-month range ending at selected (or last data/current month)
            let finalEnd = endYm || (rows.length? rows[rows.length-1].ym : new Date().toISOString().slice(0,7));
            const [ey, em] = finalEnd.split('-').map(Number);
            const base = new Date(ey, (em||1)-1, 1);
            const months = [];
            for(let i=11;i>=0;i--){ const d=new Date(base); d.setMonth(d.getMonth()-i); months.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`); }
            const countMap = Object.fromEntries((rows||[]).map(r=>[r.ym, Number(r.count||0)]));
            const labels = months.map(m=>{ const [y,mm]=m.split('-'); return new Date(`${y}-${mm}-01`).toLocaleString('en-PH',{month:'short'}); });
            const monthly = months.map(m=> countMap[m]||0);
        if (combo._chart) combo._chart.destroy();
        combo._chart = new Chart(combo, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label:'Applications',
                    data: monthly,
                    borderColor:'#03600f',
                    backgroundColor:'rgba(3,96,15,0.15)',
                    tension:0.25,
                    fill:true,
                    pointRadius:3
                }]
            },
            options: { 
                responsive:true, 
                plugins:{ 
                    legend:{ display:false }, 
                    tooltip:{ callbacks:{ title:(ctx)=>{ const idx=ctx[0].dataIndex; return `${labels[idx]}`; } } } 
                }, 
                scales:{ 
                    y:{ beginAtZero:true }, 
                    x:{ ticks:{ autoSkip:false, maxRotation:0 } } 
                } 
            }
        });
        })();
    }

    // Removed High vs Low balances chart per new requirements
}

function renderRecentLoans(rows){
    const tbody = document.querySelector('#recentLoansTable tbody');
    if (!tbody) return;
    const safe = (v)=> (v===undefined||v===null)?'':String(v);
    tbody.innerHTML = (rows||[]).slice(0,10).map(r=>{
        const student = `${safe(r.student_first_name)} ${safe(r.student_last_name)} (${safe(r.student_school_id)})`;
        const status = r.loan_status_name||'';
        const amount = new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(parseFloat(r.loan_amount_can_pay||0));
        const date = r.loan_application_date || '';
        return `<tr><td>${safe(r.loan_application_no)}</td><td>${student}</td><td>${status}</td><td>${amount}</td><td>${date}</td></tr>`;
    }).join('');
}

async function refreshData(){
    const btn=document.getElementById('refreshBtn');
    const orig=btn?.innerHTML;
    if(btn){ btn.disabled=true; btn.innerHTML='<i class="bi bi-arrow-clockwise spin me-1"></i>Refreshing...'; }
    try{
        await loadStats();
        Swal.fire({ icon:'success', title:'Data Refreshed!', text:'Finance dashboard data updated.', toast:true, position:'top-end', showConfirmButton:false, timer:1500 });
    }catch(e){
        Swal.fire({ icon:'error', title:'Refresh Failed', text:'Unable to refresh finance dashboard.', toast:true, position:'top-end', showConfirmButton:false, timer:2500 });
    }finally{
        if(btn){ btn.disabled=false; btn.innerHTML=orig; }
    }
}

function bind(){
    const mp = document.getElementById('monthPicker');
    if (mp){
        if (!mp.value){ mp.value = new Date().toISOString().slice(0,7); }
        mp.addEventListener('change', ()=> renderCharts({}));
    }
}

(async function init(){
    // Initialize session timeout
    const sessionTimeout = new SessionTimeoutManager();
    
    // Initialize layout managers
    new SidebarManager();
    const profile = new ProfileManager();
    // Ensure authenticated session first
    try {
        const checker = new SessionChecker();
        if (checker.init) await checker.init();
        if (checker.ensureAuthenticated) await checker.ensureAuthenticated();
        if (checker.checkSession) await checker.checkSession();
    } catch(_) {}
    try {
        // Standard session check (will redirect on 401 via apiService interceptors)
        const sess = await apiService.get('auth/check-session.php');
        if (sess?.success && (sess.user||sess)) { profile.setUserData(sess.user||sess); profile.bindLogout('logoutBtn'); }
    } catch {}
    // Notifications are handled via Web Push; polling removed
    bind();
    await loadStats();
    // Keep layout responsive across mobile <-> desktop switches
    adjustLayouts();
    window.addEventListener('resize', adjustLayouts);
    window.addEventListener('orientationchange', adjustLayouts);
    setTimeout(adjustLayouts, 200);
    observeContainers();
    // Auto-refresh monthly chart every 60s
    setInterval(()=>{ renderCharts({}); }, 60000);
})();


