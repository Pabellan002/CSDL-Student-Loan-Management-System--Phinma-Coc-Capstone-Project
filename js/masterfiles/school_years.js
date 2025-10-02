import UsersProfileManager from '../modules/csdl/usersProfileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionManager.js
import { listSchoolYearsApi, schoolYearsMetaApi, schoolYearsStatsApi, createSchoolYearApi, updateSchoolYearApi, deleteSchoolYearApi, setSchoolYearStatusApi } from '../modules/csdl/schoolYearsService.js';
import SessionChecker from '../auth/sessionChecker.js';

let items=[]; let filtered=[]; let semesters=[]; let page=1; let pageSize=25; let sortKey='sy_code'; let sortAsc=true;

function compareBy(a,b,k){
    if(k==='semester_name'){
        const sa = semesters.find(x=>x.semester_id==a.sy_semester_id)?.semester_name||'';
        const sb = semesters.find(x=>x.semester_id==b.sy_semester_id)?.semester_name||'';
        return sa.toLowerCase()<sb.toLowerCase()?-1: sa.toLowerCase()>sb.toLowerCase()?1:0;
    }
    const va=(a[k]??'').toString().toLowerCase(); const vb=(b[k]??'').toString().toLowerCase(); if(va<vb)return-1;if(va>vb)return 1;return 0;
}
function applyFilters(){
    const q=(document.getElementById('sySearch')?.value||'').toLowerCase().trim();
    const status=(document.getElementById('syStatusFilter')?.value||'');
    const semFilter=(document.getElementById('sySemesterFilter')?.value||'');
    filtered = items.filter(sy=>{
        const hay=`${sy.sy_code}`.toLowerCase();
        const matchQ=(q===''||hay.includes(q));
        const matchSt=(status==='all'||status===''|| 
            (status==='active' && sy.sy_is_active) || 
            (status==='inactive' && !sy.sy_is_active));
        const matchSem=(semFilter==='all'||semFilter===''|| String(sy.sy_semester_id)===String(semFilter));
        return matchQ && matchSt && matchSem;
    });
    const sortMap={ code:'sy_code', semester:'semester_name', start:'sy_start_date', end:'sy_end_date', status:'sy_is_active' };
    const key = sortMap[sortKey] || sortKey;
    filtered.sort((a,b)=>(sortAsc?1:-1)*compareBy(a,b,key));
    page=1; renderTable();
}
function renderTable(){ const tbody=document.querySelector('#syTable tbody'); if(!tbody) return; tbody.innerHTML=''; pageSize=parseInt(document.getElementById('syPageSize').value,10)||25; const start=(page-1)*pageSize; const pageItems=filtered.slice(start,start+pageSize); pageItems.forEach(sy=>{ const semName=semesters.find(x=>x.semester_id==sy.sy_semester_id)?.semester_name||'-'; const tr=document.createElement('tr'); tr.classList.add('align-middle'); tr.style.cursor='pointer'; tr.addEventListener('click',()=>openViewModal(sy)); const isActive = !!sy.sy_is_active; tr.innerHTML=`<td>${sy.sy_code}</td><td>${semName}</td><td>${sy.sy_start_date||'-'}</td><td>${sy.sy_end_date||'-'}</td><td><span class=\"badge ${isActive? 'bg-success':'bg-secondary'}\">${isActive?'Active':'Inactive'}</span></td><td><div class=\"dropdown\" onclick=\"event.stopPropagation()\"><button class=\"btn btn-sm btn-outline-secondary dropdown-toggle\" data-bs-toggle=\"dropdown\">...</button><ul class=\"dropdown-menu dropdown-menu-end\"><li><a class=\"dropdown-item\" href=\"#\" onclick=\"event.stopPropagation(); window.schoolYearsPage.openEditById(${sy.sy_id})\"><i class=\"bi bi-pencil me-2\"></i>Edit</a></li><li><a class=\"dropdown-item\" href=\"#\" onclick=\"event.stopPropagation(); window.schoolYearsPage.toggleStatus(${sy.sy_id}, ${isActive?0:1})\"><i class=\"bi bi-toggle2-on me-2\"></i>${isActive?'Deactivate':'Activate'}</a></li><li><hr class=\"dropdown-divider\"></li><li><a class=\"dropdown-item text-danger\" href=\"#\" onclick=\"event.stopPropagation(); window.schoolYearsPage.deleteById(${sy.sy_id})\"><i class=\"bi bi-trash me-2\"></i>Delete</a></li></ul></div></td>`; tbody.appendChild(tr); }); const info=document.getElementById('syPageInfo'); if(info) info.textContent=`${filtered.length===0?0:(start+1)}-${Math.min(start+pageSize,filtered.length)} of ${filtered.length}`; const totalEl=document.getElementById('totalCount'); if(totalEl){ const total=(filtered?.length||items?.length||0); totalEl.textContent=`${total} school year${total!==1?'s':''}`; } }
;(()=>{ const totalEl=document.getElementById('totalCount'); if(totalEl){ const total=(filtered?.length||items?.length||0); totalEl.textContent=`${total} school year${total!==1?'s':''}`; }})();

function resetForm(){ document.getElementById('sy_id').value=''; document.getElementById('sy_code').value=''; document.getElementById('sy_semester_id').value=''; document.getElementById('sy_start_date').value=''; document.getElementById('sy_end_date').value=''; }
function fillSemesters(){ const sel=document.getElementById('sy_semester_id'); if(sel){ sel.innerHTML = '<option value="">Select semester...</option>' + semesters.map(s=>`<option value="${s.semester_id}">${s.semester_name}</option>`).join(''); } const filterSel=document.getElementById('sySemesterFilter'); if(filterSel){ filterSel.innerHTML = '<option value="all">All Semesters</option>' + semesters.map(s=>`<option value="${s.semester_id}">${s.semester_name}</option>`).join(''); } }
function openAddModal(){ resetForm(); document.getElementById('syModalTitle').textContent='Add School Year'; new bootstrap.Modal(document.getElementById('syModal')).show(); }
function openEditModal(sy){ resetForm(); document.getElementById('syModalTitle').textContent='Edit School Year'; document.getElementById('sy_id').value=sy.sy_id; document.getElementById('sy_code').value=sy.sy_code; document.getElementById('sy_semester_id').value=sy.sy_semester_id; document.getElementById('sy_start_date').value=sy.sy_start_date||''; document.getElementById('sy_end_date').value=sy.sy_end_date||''; new bootstrap.Modal(document.getElementById('syModal')).show(); }
function openViewModal(sy){
    const semName=semesters.find(x=>x.semester_id==sy.sy_semester_id)?.semester_name||'-';
    const set=(id, val)=>{ const el=document.getElementById(id); if(el) el.textContent=val??'-'; };
    set('viewSyCode', sy.sy_code);
    set('viewSySemester', semName);
    set('viewSyStart', sy.sy_start_date||'-');
    set('viewSyEnd', sy.sy_end_date||'-');
    set('viewSyStatus', sy.sy_is_active?'Active':'Inactive');
    const m = new bootstrap.Modal(document.getElementById('syViewModal'), { backdrop: true, keyboard: true });
    m.show();
}

async function saveSY(){ 
    const id=parseInt(document.getElementById('sy_id').value||'0',10); 
    const payload={ 
        sy_id:id, 
        sy_code:document.getElementById('sy_code').value.trim(), 
        sy_semester_id:parseInt(document.getElementById('sy_semester_id').value,10), 
        sy_start_date:document.getElementById('sy_start_date').value||null, 
        sy_end_date:document.getElementById('sy_end_date').value||null 
    }; 
    try{ 
        if(!payload.sy_code||!payload.sy_semester_id) throw new Error('Please complete required fields'); 
        if(id>0) await updateSchoolYearApi(payload); 
        else await createSchoolYearApi(payload); 
        bootstrap.Modal.getInstance(document.getElementById('syModal'))?.hide(); 
        await loadData(); 
        Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: id > 0 ? 'School year updated successfully' : 'School year created successfully',
            confirmButtonText: 'OK',
            customClass: { 
                popup: 'swal2-custom-popup',
                confirmButton: 'btn btn-success px-4 py-2' 
            },
            buttonsStyling: false,
            timer: 2000,
            timerProgressBar: true,
            showConfirmButton: false
        });
    } catch(e){ 
        Swal.fire({
            icon: 'error',
            title: 'Error!',
            text: (e?.response?.data?.message || e.message || 'Unknown error'),
            confirmButtonText: 'Close',
            customClass: { 
                popup: 'swal2-custom-popup',
                confirmButton: 'btn btn-danger px-4 py-2' 
            },
            buttonsStyling: false
        });
    } 
}

async function deleteSY(id){ 
    const ok=await Swal.fire({
        icon:'warning',
        title:'Delete School Year?',
        text:'This action cannot be undone. Are you sure you want to delete this school year?',
        showCancelButton:true,
        confirmButtonText:'Yes, Delete',
        cancelButtonText:'Cancel',
        customClass:{
            popup:'swal2-custom-popup',
            confirmButton:'btn btn-danger px-3',
            cancelButton:'btn btn-secondary px-3 me-2'
        },
        buttonsStyling:false,
        reverseButtons:true
    }); 
    if(!ok.isConfirmed) return; 
    try{ 
        await deleteSchoolYearApi(id); 
        await loadData(); 
        Swal.fire({
            icon:'success',
            title:'Deleted!',
            text:'School year has been deleted successfully',
            timer:2000,
            showConfirmButton:false,
            timerProgressBar:true,
            customClass:{
                popup:'swal2-custom-popup'
            }
        });
    }catch(e){ 
        Swal.fire({
            icon:'error',
            title:'Delete Failed!',
            text:(e?.response?.data?.message||e.message||'Unknown error'),
            confirmButtonText:'Close',
            customClass:{
                popup:'swal2-custom-popup',
                confirmButton:'btn btn-danger px-4 py-2'
            },
            buttonsStyling:false
        });
    } 
}

async function loadData(){ 
    try {
        console.log('Loading school years data...');
        const [metaRes, listRes, statsRes] = await Promise.all([
            schoolYearsMetaApi(), 
            listSchoolYearsApi(), 
            schoolYearsStatsApi()
        ]);
        console.log('Meta response:', metaRes);
        console.log('List response:', listRes);
        console.log('Stats response:', statsRes);
        
        semesters = metaRes?.data?.semesters || [];
        fillSemesters();
        items = listRes?.data || [];
        console.log('School years loaded:', items.length);
        console.log('Semesters loaded:', semesters.length);
        applyFilters();
        
        const t = statsRes?.data?.total ?? items.length ?? 0;
        const a = statsRes?.data?.active ?? items.filter(s => s.sy_is_active).length;
        const inactive = Math.max(t - a, 0);
        
        const totalEl = document.getElementById('syTotal');
        const activeEl = document.getElementById('syActive');
        const inactiveEl = document.getElementById('syInactive');
        const semEl = document.getElementById('sySemesters');
        
        if (totalEl) totalEl.textContent = t;
        if (activeEl) activeEl.textContent = a;
        if (inactiveEl) inactiveEl.textContent = inactive;
        if (semEl) semEl.textContent = semesters.length;
        
        console.log('Stats updated:', { total: t, active: a, inactive, semesters: semesters.length });
    } catch (error) {
        console.error('Failed to load school years data:', error);
        Swal.fire({
            icon: 'error',
            title: 'Load Failed',
            text: 'Failed to load school years data. Please try again.',
            confirmButtonText: 'OK'
        });
    }
}

function handleActionClick(e){ const a=e.target.closest('a[data-action]'); if(!a) return; e.preventDefault(); const id=parseInt(a.getAttribute('data-id'),10); const act=a.getAttribute('data-action'); const sy=items.find(x=>x.sy_id===id); if(act==='edit') openEditModal(sy); else if(act==='delete') deleteSY(id); }

function setSort(key){ if(sortKey===key){ sortAsc=!sortAsc; } else { sortKey=key; sortAsc=true; } applyFilters(); }

// Export helpers
function downloadBlob(blob, filename){ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); }
function toCSV(rows){ if(!rows||rows.length===0) return ''; const headers=Object.keys(rows[0]); const esc=v=>`"${String(v??'').replaceAll('"','""')}"`; const lines=[headers.join(',')]; rows.forEach(r=>lines.push(headers.map(h=>esc(r[h])).join(','))); return lines.join('\n'); }
function toXLS(rows){ return toCSV(rows); }
function toDOC(rows){ const headers=Object.keys(rows[0]||{Code:'Code',Semester:'Semester',Start:'Start',End:'End'}); const th=headers.map(h=>`<th>${h}</th>`).join(''); const trs=(rows||[]).map(r=>`<tr>${headers.map(h=>`<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join(''); const html=`<html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`; return new Blob([html],{type:'application/msword'}); }
function toPDFPlaceholder(){ return new Blob(["Export school years as PDF is not implemented in-browser."],{type:'text/plain'}); }

async function onExportClick(){
    const { value, isConfirmed } = await Swal.fire({
        title: 'Export School Years',
        input: 'select',
        inputOptions: { csv: 'CSV', xls: 'Excel (.xls)', doc: 'Word (.doc)', pdf: 'PDF (.pdf)' },
        inputValue: 'csv',
        showCancelButton: true,
        confirmButtonText: 'Export',
        cancelButtonText: 'Cancel',
        customClass: { popup: 'swal2-custom-popup', actions: 'd-flex gap-2', confirmButton: 'btn btn-success px-4', cancelButton: 'btn btn-secondary px-4' },
        buttonsStyling: false
    });
    if (!isConfirmed) return;
    const data = filtered.length ? filtered : items;
    const rows = data.map(r=>{
        const sem=semesters.find(x=>x.semester_id==r.sy_semester_id)?.semester_name||'';
        return {
            Code: r.sy_code||'',
            Semester: sem,
            Start: r.sy_start_date||'',
            End: r.sy_end_date||''
        };
    });
    if (value === 'csv') {
        const headers = Object.keys(rows[0] || { Code:'', Semester:'', Start:'', End:'' });
        const esc = v => '"' + String(v ?? '').replaceAll('"','""') + '"';
        const csv = [headers.join(',')].concat(rows.map(r => headers.map(h => esc(r[h])).join(','))).join('\n');
        downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'school_years.csv');
        return;
    }
    if (value === 'xls') {
        downloadBlob(new Blob([toXLS(rows)], { type: 'text/csv;charset=utf-8;' }), 'school_years.xls');
        return;
    }
    if (value === 'doc') {
        downloadBlob(toDOC(rows), 'school_years.doc');
        return;
    }
    if (value === 'pdf') {
        try {
            // Check if jsPDF is available
            if (typeof window.jspdf === 'undefined' || !window.jspdf.jsPDF) {
                console.error('jsPDF library not loaded');
                Swal.fire({
                    icon: 'error',
                    title: 'PDF Export Failed',
                    text: 'PDF library not loaded. Please refresh the page and try again.',
                    confirmButtonText: 'OK'
                });
                return;
            }

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
            doc.setFontSize(16);
            doc.text('School Years Report', 40, 40);
            
            const body = rows.map(r => [
                r.Code || '',
                r.Semester || '',
                r.Start || '',
                r.End || ''
            ]);
            
            doc.autoTable({ 
                startY: 60, 
                head: [['School Year Code','Semester','Start Date','End Date']], 
                body,
                styles: { 
                    fontSize: 10,
                    cellPadding: 4,
                    overflow: 'linebreak',
                    halign: 'left'
                },
                headStyles: { 
                    fontSize: 10,
                    fillColor: [52, 152, 219],
                    textColor: [255, 255, 255],
                    fontStyle: 'bold'
                },
                columnStyles: {
                    0: { cellWidth: 120 }, // School Year Code
                    1: { cellWidth: 100 }, // Semester
                    2: { cellWidth: 100 }, // Start Date
                    3: { cellWidth: 100 }  // End Date
                },
                margin: { top: 60, right: 40, bottom: 40, left: 40 }
            });  
            doc.save('school_years.pdf');
        } catch (error) {
            console.error('PDF export error:', error);
            Swal.fire({
                icon: 'error',
                title: 'PDF Export Failed',
                text: 'Failed to export PDF. Please try again.',
                confirmButtonText: 'OK'
            });
        }
        return;
    }
}

function bind(){
    document.getElementById('sySearch')?.addEventListener('input', applyFilters);
    document.getElementById('syStatusFilter')?.addEventListener('change', applyFilters);
    document.getElementById('sySemesterFilter')?.addEventListener('change', applyFilters);
    document.getElementById('refreshBtn')?.addEventListener('click', refreshData);
    document.getElementById('syPageSize')?.addEventListener('change',()=>{page=1;renderTable();});
    document.getElementById('syPrev')?.addEventListener('click',()=>{ if(page>1){ page--; renderTable(); } });
    document.getElementById('syNext')?.addEventListener('click',()=>{ const max=Math.ceil(filtered.length/pageSize)||1; if(page<max){ page++; renderTable(); } });
    document.getElementById('btnAddSY')?.addEventListener('click', openAddModal);
    document.getElementById('saveSYBtn')?.addEventListener('click', saveSY);
    document.getElementById('btnExportSY')?.addEventListener('click', onExportClick);
    document.querySelector('#syTable tbody')?.addEventListener('click', handleActionClick);
    // Header sort bindings
    document.querySelectorAll('#syTable thead th.sortable')?.forEach(th=>{ th.style.cursor='pointer'; const key=th.getAttribute('data-sort'); th.addEventListener('click',()=>setSort(key)); });
}

(async function init(){ 
	// Initialize session timeout
	const sessionTimeout = new window.SessionTimeoutManager();
	// Enforce session on masterfiles pages
	try { const sc = new SessionChecker(); await sc.init(); } catch {}
	
	// Initialize sidebar manager
	const sidebarManager = new SidebarManager();
	
	await UsersProfileManager.setCurrentUserProfile(); 
	UsersProfileManager.bindLogout('logoutBtn'); 
	bind(); 
	await loadData(); 
	
    window.schoolYearsPage={ 
        openEditById:(id)=>{ const sy=items.find(x=>x.sy_id==id); if(sy) openEditModal(sy); }, 
        deleteById:(id)=>{ deleteSY(id); }, 
        openViewModal,
        toggleStatus: async (id, next)=>{ 
            const confirmTitle = next ? 'Activate School Year?' : 'Deactivate School Year?';
            const confirmText = next ? 'Are you sure you want to activate this school year?' : 'Are you sure you want to deactivate this school year?';
            const confirmBtn = next ? 'Yes, Activate' : 'Yes, Deactivate';
            const res = await Swal.fire({
                icon:'question',
                title: confirmTitle,
                text: confirmText,
                showCancelButton:true,
                confirmButtonText: confirmBtn,
                cancelButtonText:'Cancel',
                customClass:{
                    popup:'swal2-custom-popup',
                    confirmButton:'btn btn-success px-4 py-2 ms-2',
                    cancelButton:'btn btn-secondary px-4 py-2 me-2'
                },
                buttonsStyling:false,
                reverseButtons:true
            });
            if(!res.isConfirmed) return;
            try{ 
                await setSchoolYearStatusApi(id, next); 
                await loadData(); 
                Swal.fire({icon:'success', title: next? 'Activated':'Deactivated', text:`School year has been ${next? 'activated':'deactivated'}.`, timer:1500, showConfirmButton:false, toast:true, position:'top-end'});
            }catch(e){ 
                Swal.fire({icon:'error', title:'Action failed', text:(e?.response?.data?.message||e.message||'Unknown error')}); 
            } 
        }
    }; 
})();

async function refreshData(){
    const btn=document.getElementById('refreshBtn');
    const orig=btn?.innerHTML;
    if(btn){ btn.disabled=true; btn.innerHTML='<i class="bi bi-arrow-clockwise spin me-1"></i>Refreshing...'; }
    try{
        await loadData();
        Swal.fire({
            icon:'success',
            title:'Data Refreshed!',
            text:'School year data has been updated successfully.',
            timer:1500,
            showConfirmButton:false,
            toast:true,
            position:'top-end'
        });
    }catch(e){
        Swal.fire({icon:'error',title:'Refresh Failed',text:'Unable to refresh school years.',toast:true,position:'top-end',showConfirmButton:false,timer:2500});
    }finally{
        if(btn){ btn.disabled=false; btn.innerHTML=orig; }
    }
}


