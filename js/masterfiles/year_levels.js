import UsersProfileManager from '../modules/csdl/usersProfileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionManager.js
import { listYearLevelsApi, yearLevelsMetaApi, yearLevelsStatsApi, createYearLevelApi, updateYearLevelApi, deleteYearLevelApi } from '../modules/csdl/yearLevelsService.js';
import SessionChecker from '../auth/sessionChecker.js';

let items=[]; let filtered=[]; let meta={types:[]}; let page=1; let pageSize=25; let sortKey='year_level_code'; let sortAsc=true;

function compareBy(a,b,k){ const va=(a[k]??'').toString().toLowerCase(); const vb=(b[k]??'').toString().toLowerCase(); if(va<vb)return-1;if(va>vb)return 1;return 0; }
function applyFilters(){ const q=(document.getElementById('ylSearch')?.value||'').toLowerCase().trim(); const type=(document.getElementById('ylTypeFilter')?.value||''); filtered = items.filter(yl=>{ const hay=`${yl.year_level_code||''} ${yl.year_level_name||''} ${yl.year_level_type||''}`.toLowerCase(); const matchQ = q===''||hay.includes(q); const matchType = type==='all'||type===''|| String(yl.year_level_type)===String(type); return matchQ && matchType; }); filtered.sort((a,b)=>(sortAsc?1:-1)*compareBy(a,b,sortKey)); page=1; renderTable(); }
function renderTable(){ const tbody=document.querySelector('#ylTable tbody'); if(!tbody) return; tbody.innerHTML=''; pageSize=parseInt(document.getElementById('ylPageSize').value,10)||25; const start=(page-1)*pageSize; const pageItems=filtered.slice(start,start+pageSize); pageItems.forEach(yl=>{ const tr=document.createElement('tr'); tr.classList.add('align-middle'); tr.style.cursor='pointer'; tr.addEventListener('click',()=>openViewModal(yl)); const badgeClass = yl.year_level_type==='college' ? 'bg-success' : (yl.year_level_type==='senior_high' ? 'bg-success' : 'bg-secondary'); const typeLabel=(yl.year_level_type||'-').replace('_',' '); const typeBadge = `<span class="badge ${badgeClass}">${typeLabel}</span>`; tr.innerHTML=`<td>${yl.year_level_code||'-'}</td><td>${yl.year_level_name||'-'}</td><td>${typeBadge}</td><td class="text-end"><div class="dropdown" onclick="event.stopPropagation()"><button class="btn btn-sm btn-outline-secondary dropdown-toggle" data-bs-toggle="dropdown">...</button><ul class="dropdown-menu dropdown-menu-end"><li><a class="dropdown-item" href="#" onclick="event.stopPropagation(); window.yearLevelsPage.openEdit(${yl.year_level_id})"><i class="bi bi-pencil me-2"></i>Edit</a></li><li><hr class="dropdown-divider"></li><li><a class="dropdown-item text-danger" href="#" onclick="event.stopPropagation(); window.yearLevelsPage.delete(${yl.year_level_id})"><i class="bi bi-trash me-2"></i>Delete</a></li></ul></div></td>`; tbody.appendChild(tr); }); const info=document.getElementById('ylPageInfo'); if(info) info.textContent=`${filtered.length===0?0:(start+1)}-${Math.min(start+pageSize,filtered.length)} of ${filtered.length}`; const totalEl=document.getElementById('totalCount'); if(totalEl){ const total=(filtered?.length||items?.length||0); totalEl.textContent=`${total} year level${total!==1?'s':''}`; } }
;(()=>{ const totalEl=document.getElementById('totalCount'); if(totalEl){ const total=(filtered?.length||items?.length||0); totalEl.textContent=`${total} year level${total!==1?'s':''}`; }})();

function resetForm(){ ['year_level_id','year_level_code','year_level_name','year_level_type'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; }); }
function fillMeta(){ const t=document.getElementById('year_level_type'); if(t) t.innerHTML = '<option value="">Select Type</option>' + meta.types.map(x=>`<option value="${x}">${x.replace('_',' ')}</option>`).join(''); }
function openAddModal(){ resetForm(); document.getElementById('ylModalTitle').textContent='Add Year Level'; new bootstrap.Modal(document.getElementById('ylModal')).show(); }
function openEditModal(yl){ resetForm(); document.getElementById('ylModalTitle').textContent='Edit Year Level'; ['year_level_id','year_level_code','year_level_name','year_level_type'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value = (yl[id] ?? ''); }); new bootstrap.Modal(document.getElementById('ylModal')).show(); }
function openViewModal(yl){ const set=(id,val)=>{ const el=document.getElementById(id); if(el) el.textContent=val??'-'; }; set('viewYlCode', yl.year_level_code||'-'); set('viewYlName', yl.year_level_name||'-'); set('viewYlType', (yl.year_level_type||'-').replace('_',' ')); new bootstrap.Modal(document.getElementById('ylViewModal'), { backdrop: true, keyboard: true }).show(); }

async function saveYearLevel(){ 
    const id=parseInt(document.getElementById('year_level_id').value||'0',10); 
    const payload={ 
        year_level_id:id, 
        year_level_code:document.getElementById('year_level_code').value, 
        year_level_name:document.getElementById('year_level_name').value, 
        year_level_type:document.getElementById('year_level_type').value 
    }; 
    try{ 
        if(!payload.year_level_code||!payload.year_level_name||!payload.year_level_type) throw new Error('Please complete required fields'); 
        if(id>0) await updateYearLevelApi(payload); 
        else await createYearLevelApi(payload); 
        bootstrap.Modal.getInstance(document.getElementById('ylModal'))?.hide(); 
        await loadData(); 
        Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: id > 0 ? 'Year level updated successfully' : 'Year level created successfully',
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

async function deleteYearLevel(id){ 
    const ok=await Swal.fire({
        icon:'warning',
        title:'Delete Year Level?',
        text:'This action cannot be undone. Are you sure you want to delete this year level?',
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
        await deleteYearLevelApi(id); 
        await loadData(); 
        Swal.fire({
            icon:'success',
            title:'Deleted!',
            text:'Year level has been deleted successfully',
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
        console.log('Loading year levels data...');
        const [metaRes, listRes, statsRes] = await Promise.all([
            yearLevelsMetaApi(), 
            listYearLevelsApi(), 
            yearLevelsStatsApi()
        ]);
        console.log('Meta response:', metaRes);
        console.log('List response:', listRes);
        console.log('Stats response:', statsRes);
        
        meta = metaRes?.data || {types:[]};
        fillMeta();
        items = listRes?.data || [];
        console.log('Year levels loaded:', items.length);
        applyFilters();
        
        const total = statsRes?.data?.total ?? items.length ?? 0;
        const college = statsRes?.data?.college ?? items.filter(x=>x.year_level_type==='college').length;
        const seniorHigh = (statsRes?.data?.senior_high != null) ? statsRes.data.senior_high : items.filter(x=>x.year_level_type==='senior_high').length;
        
        const totalEl = document.getElementById('ylTotal');
        const collegeEl = document.getElementById('ylCollege');
        const shEl = document.getElementById('ylSeniorHigh');
        
        if (totalEl) totalEl.textContent = total;
        if (collegeEl) collegeEl.textContent = college;
        if (shEl) shEl.textContent = seniorHigh;
        
        console.log('Stats updated:', { total, college, seniorHigh });
    } catch (error) {
        console.error('Failed to load year levels data:', error);
        Swal.fire({
            icon: 'error',
            title: 'Load Failed',
            text: 'Failed to load year levels data. Please try again.',
            confirmButtonText: 'OK'
        });
    }
}

function handleActionClick(e){ const a=e.target.closest('a[data-action]'); if(!a) return; e.preventDefault(); const id=parseInt(a.getAttribute('data-id'),10); const act=a.getAttribute('data-action'); const yl=items.find(x=>x.year_level_id===id); if(act==='edit') openEditModal(yl); else if(act==='delete') deleteYearLevel(id); }

function bind(){ document.getElementById('ylSearch')?.addEventListener('input', applyFilters); document.getElementById('ylTypeFilter')?.addEventListener('change', applyFilters); document.getElementById('refreshBtn')?.addEventListener('click', refreshData); document.getElementById('ylPageSize')?.addEventListener('change',()=>{page=1;renderTable();}); document.getElementById('ylPrev')?.addEventListener('click',()=>{ if(page>1){ page--; renderTable(); } }); document.getElementById('ylNext')?.addEventListener('click',()=>{ const max=Math.ceil(filtered.length/pageSize)||1; if(page<max){ page++; renderTable(); } }); document.getElementById('btnAddYl')?.addEventListener('click', openAddModal); document.getElementById('saveYlBtn')?.addEventListener('click', saveYearLevel); document.getElementById('btnExportYl')?.addEventListener('click', onExportClick); document.querySelector('#ylTable tbody')?.addEventListener('click', handleActionClick); const header=document.querySelector('#ylTable thead tr'); if(header){ header.querySelectorAll('th.sortable')?.forEach(th=>{ th.style.cursor='pointer'; const key=th.getAttribute('data-sort'); th.addEventListener('click',()=>{ if(sortKey===key){ sortAsc=!sortAsc; } else { sortKey=key; sortAsc=true; } applyFilters(); }); }); } }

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
	
	window.yearLevelsPage={ 
		openEdit:(id)=>{ const yl=items.find(x=>x.year_level_id==id); if(yl) openEditModal(yl); }, 
		delete:(id)=>{ deleteYearLevel(id); } 
	}; 
})();

async function refreshData(){
	const btn=document.getElementById('refreshBtn');
	const orig=btn?.innerHTML;
	if(btn){ btn.disabled=true; btn.innerHTML='<i class=\"bi bi-arrow-clockwise spin me-1\"></i>Refreshing...'; }
	try{
		await loadData();
		Swal.fire({
			icon:'success',
			title:'Data Refreshed!',
			text:'Year level data has been updated successfully.',
			timer:1500,
			showConfirmButton:false,
			toast:true,
			position:'top-end'
		});
	}catch(e){
		Swal.fire({icon:'error',title:'Refresh Failed',text:'Unable to refresh year levels.',toast:true,position:'top-end',showConfirmButton:false,timer:2500});
	}finally{
		if(btn){ btn.disabled=false; btn.innerHTML=orig; }
	}
}

// Export helpers
function downloadBlob(blob, filename){ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); }
function toCSV(rows){ if(!rows||rows.length===0) return ''; const headers=Object.keys(rows[0]); const esc=v=>`"${String(v??'').replaceAll('"','""')}"`; const lines=[headers.join(',')]; rows.forEach(r=>lines.push(headers.map(h=>esc(r[h])).join(','))); return lines.join('\n'); }
function toXLS(rows){ return toCSV(rows); }
function toDOC(rows){ const headers=Object.keys(rows[0]||{Code:'Code',Name:'Name',Type:'Type'}); const th=headers.map(h=>`<th>${h}</th>`).join(''); const trs=(rows||[]).map(r=>`<tr>${headers.map(h=>`<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join(''); const html=`<html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`; return new Blob([html],{type:'application/msword'}); }
function toPDFPlaceholder(){ return new Blob(["Export year levels as PDF is not implemented in-browser."],{type:'text/plain'}); }

async function onExportClick(){
    const { value, isConfirmed } = await Swal.fire({
        title: 'Export Year Levels',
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
    const rows = data.map(r=>({ 
        Code: r.year_level_code||'', 
        Name: r.year_level_name||'', 
        Type: (r.year_level_type||'').replace('_',' ') 
    }));
    if (value === 'csv') {
        const headers = Object.keys(rows[0] || { Code:'', Name:'', Type:'' });
        const esc = v => '"' + String(v ?? '').replaceAll('"','""') + '"';
        const csv = [headers.join(',')].concat(rows.map(r => headers.map(h => esc(r[h])).join(','))).join('\n');
        downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'year_levels.csv');
        return;
    }
    if (value === 'xls') {
        downloadBlob(new Blob([toXLS(rows)], { type: 'text/csv;charset=utf-8;' }), 'year_levels.xls');
        return;
    }
    if (value === 'doc') {
        downloadBlob(toDOC(rows), 'year_levels.doc');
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
            doc.text('Year Levels Report', 40, 40);
            
            const body = rows.map(r => [
                r.Code || '',
                r.Name || '',
                r.Type || ''
            ]);
            
            doc.autoTable({ 
                startY: 60, 
                head: [['Year Level Code','Year Level Name','Type']], 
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
                    0: { cellWidth: 120 }, // Year Level Code
                    1: { cellWidth: 200 }, // Year Level Name
                    2: { cellWidth: 150 }  // Type
                },
                margin: { top: 60, right: 40, bottom: 40, left: 40 }
            });
            doc.save('year_levels.pdf');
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
