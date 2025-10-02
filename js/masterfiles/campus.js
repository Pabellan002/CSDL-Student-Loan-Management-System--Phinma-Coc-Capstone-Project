import UsersProfileManager from '../modules/csdl/usersProfileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionManager.js
import apiService from '../services/apiService.js';
import { listCampusesApi, campusesStatsApi, createCampusApi, updateCampusApi, deleteCampusApi, exportCampuses, setCampusStatusApi } from '../modules/csdl/campusesService.js';
import SessionChecker from '../auth/sessionChecker.js';

async function initHeaderSidebarProfile() { await UsersProfileManager.setCurrentUserProfile(); }

// Initialize sidebar manager
const sidebarManager = new SidebarManager();

let items = []; let filtered = []; let page = 1; let pageSize = 25; let sortKey = 'campus_code'; let sortAsc = true;

function compareBy(a,b,k){ const va=(a[k]??'').toString().toLowerCase(); const vb=(b[k]??'').toString().toLowerCase(); if(va<vb)return-1;if(va>vb)return 1;return 0; }

function applyFilters(){ const statusVal=(document.getElementById('campusStatusFilter')?.value||''); const initial=(document.getElementById('campusCodeInitialFilter')?.value||''); const q=(document.getElementById('campusSearch')?.value||'').toLowerCase().trim(); filtered = items.filter(c=>{ const matchesStatus = statusVal==='' || String(c.is_active)===String(statusVal); const code=(c.campus_code||'').toUpperCase(); let matchesInitial=true; if(initial){ const first=code.charAt(0); const inRange=(a,b)=> first>=a && first<=b; if(initial==='A-E') matchesInitial=inRange('A','E'); else if(initial==='F-J') matchesInitial=inRange('F','J'); else if(initial==='K-O') matchesInitial=inRange('K','O'); else if(initial==='P-T') matchesInitial=inRange('P','T'); else if(initial==='U-Z') matchesInitial=inRange('U','Z'); } const hay = `${c.campus_code} ${c.campus_name} ${c.address||''}`.toLowerCase(); const matchesQ = q==='' || hay.includes(q); return matchesStatus && matchesInitial && matchesQ; }); filtered.sort((a,b) => (sortAsc?1:-1)*compareBy(a,b,sortKey)); page=1; renderTable(); }

 function renderTable(){ const tbody=document.querySelector('#campusTable tbody'); tbody.innerHTML=''; pageSize=parseInt(document.getElementById('campusPageSize').value,10)||25; const start=(page-1)*pageSize; const pageItems=filtered.slice(start,start+pageSize); pageItems.forEach(c=>{ const tr=document.createElement('tr'); tr.classList.add('align-middle'); tr.style.cursor='pointer'; tr.addEventListener('click',(e)=>{ if(e.target.closest('.dropdown')||e.target.closest('button')) return; openViewModal(c); }); const isActive = String(c.is_active)==='1'||c.is_active===1||c.is_active===true; tr.innerHTML=`<td>${c.campus_code}</td><td>${c.campus_name}</td><td>${c.address||''}</td><td><span class="badge ${isActive? 'bg-success':'bg-secondary'}">${isActive?'Active':'Inactive'}</span></td><td><div class="dropdown"><button class="btn btn-sm btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown">...</button><ul class="dropdown-menu dropdown-menu-end"><li><a class="dropdown-item" href="#" data-id="${c.campus_id}" data-action="edit"><i class="bi bi-pencil me-2"></i>Edit</a></li><li><a class="dropdown-item" href="#" data-id="${c.campus_id}" data-action="toggle"><i class="bi bi-toggle2-on me-2"></i>${isActive?'Deactivate':'Activate'}</a></li><li><hr class="dropdown-divider"></li><li><a class="dropdown-item text-danger" href="#" data-id="${c.campus_id}" data-action="delete"><i class="bi bi-trash me-2"></i>Delete</a></li></ul></div></td>`; tbody.appendChild(tr); }); const info=document.getElementById('campusPageInfo'); if(info) info.textContent=`${filtered.length===0?0:(start+1)}-${Math.min(start+pageSize,filtered.length)} of ${filtered.length}`; const totalCountEl=document.getElementById('totalCount'); if(totalCountEl){ const total=filtered.length||items.length||0; totalCountEl.textContent=`${total} campus${total!==1?'es':''}`; } }

function bindSorting(){ document.querySelectorAll('#campusTable thead th.sortable').forEach(th=>{ th.addEventListener('click',()=>{ sortKey=th.getAttribute('data-sort'); sortAsc = sortKey===th.getAttribute('data-sort') ? !sortAsc : true; applyFilters(); }); }); }

function resetForm(){ 
	document.getElementById('campus_id').value=''; 
	document.getElementById('campus_code').value=''; 
	document.getElementById('campus_name').value=''; 
	document.getElementById('address').value=''; 
	// contact_number field removed - not in database schema
}

function openAddModal(){ 
	resetForm(); 
	document.getElementById('campusModalTitle').textContent='Add Campus'; 
	document.getElementById('statusFieldContainer').style.display = 'none'; // Hide status field for Add
	new bootstrap.Modal(document.getElementById('campusModal')).show(); 
}

function openEditModal(c){ 
	resetForm(); 
	document.getElementById('campusModalTitle').textContent='Edit Campus'; 
	document.getElementById('campus_id').value=c.campus_id; 
	document.getElementById('campus_code').value=c.campus_code; 
	document.getElementById('campus_name').value=c.campus_name; 
	document.getElementById('address').value=c.address||''; 
	// contact_number field removed - not in database schema
	// Show status field for edit mode
	document.getElementById('statusFieldContainer').style.display = 'block';
	const statusField = document.getElementById('is_active');
	if (statusField) {
		statusField.value=String(c.is_active?1:0);
	}
	new bootstrap.Modal(document.getElementById('campusModal')).show(); 
}

function openViewModal(c){ 
    const m=new bootstrap.Modal(document.getElementById('viewCampusModal'), { backdrop: true, keyboard: true }); 
	document.getElementById('viewCampusName').textContent=c.campus_name; 
	document.getElementById('viewCampusCode').textContent=c.campus_code; 
	document.getElementById('viewCampusCodeText').textContent=c.campus_code; 
    const isActive = (String(c.is_active)==='1'||c.is_active===1||c.is_active===true);
    const statusBadge = document.getElementById('viewCampusStatusBadge'); if (statusBadge) { statusBadge.className = 'badge ' + (isActive? 'bg-success':'bg-secondary'); statusBadge.textContent = isActive? 'Active':'Inactive'; }
    const nameText = document.getElementById('viewCampusNameText'); if (nameText) nameText.textContent = c.campus_name || '';
	document.getElementById('viewCampusAddress').textContent=(c.address||c.campus_address||'-'); 
	m.show(); 
}

async function saveCampus(){ 
	const id=parseInt(document.getElementById('campus_id').value||'0',10); 
	const payload={ 
		campus_id:id, 
		campus_code:document.getElementById('campus_code').value.trim(), 
		campus_name:document.getElementById('campus_name').value.trim(), 
		address:document.getElementById('address').value.trim(), 
		// contact_number field removed - not in database schema
		is_active: id > 0 ? parseInt(document.getElementById('is_active')?.value || '1', 10) : 1 // Auto active for new records
	}; 
	try { 
		if(!payload.campus_code||!payload.campus_name) throw new Error('Please complete required fields'); 
		if(id>0) await updateCampusApi(payload); 
		else await createCampusApi(payload); 
		bootstrap.Modal.getInstance(document.getElementById('campusModal'))?.hide(); 
		await loadData(); 
		Swal.fire({ 
			icon:'success', 
			title:'Success!', 
			text: id > 0 ? 'Campus updated successfully' : 'Campus created successfully',
			confirmButtonText:'OK', 
			customClass:{
				popup: 'swal2-custom-popup',
				confirmButton:'btn btn-success px-4 py-2'
			}, 
			buttonsStyling:false, 
			timer:2000,
			timerProgressBar: true,
			showConfirmButton: false
		}); 
	} catch(e) { 
		Swal.fire({ 
			icon:'error', 
			title:'Error!', 
			text:(e?.response?.data?.message||e.message||'Unknown error'), 
			confirmButtonText:'Close', 
			customClass:{
				popup: 'swal2-custom-popup',
				confirmButton:'btn btn-danger px-4 py-2'
			}, 
			buttonsStyling:false 
		}); 
	} 
}

async function handleActionClick(e){ 
    const a=e.target.closest('a[data-action]'); 
	if(!a) return; 
	e.preventDefault(); 
	const id=parseInt(a.getAttribute('data-id'),10); 
	const action=a.getAttribute('data-action'); 
	const c=items.find(x=>x.campus_id===id); 
    if(action==='edit') openEditModal(c); 
    else if(action==='toggle'){
        const next = (String(c.is_active)==='1'||c.is_active===1||c.is_active===true) ? 0 : 1;
        const r = await Swal.fire({ icon: next? 'question':'warning', title: `${next? 'Activate':'Deactivate'} Campus?`, text:`Are you sure you want to ${next? 'activate':'deactivate'} this campus?`, showCancelButton:true, confirmButtonText: next? 'Activate':'Deactivate', cancelButtonText:'Cancel', customClass:{ popup:'swal2-custom-popup', actions:'d-flex gap-2', confirmButton:'btn btn-success px-3', cancelButton:'btn btn-secondary px-3' }, buttonsStyling:false, reverseButtons:true });
        if (!r.isConfirmed) return;
        try{ await setCampusStatusApi(id, next); await loadData(); Swal.fire({ icon:'success', title: next ? 'Activated' : 'Deactivated', text: `Campus has been ${next ? 'activated' : 'deactivated'}.`, timer:1500, showConfirmButton:false, toast:true, position:'top-end' }); }catch(err){ Swal.fire({icon:'error', title:'Action failed', text:(err?.response?.data?.message||err.message||'Unknown error')}); }
    }
	else if(action==='delete'){ 
        const ok=await Swal.fire({ 
			icon:'warning', 
			title:'Delete Campus?', 
			text:'This action cannot be undone. Are you sure you want to delete this campus?',
			showCancelButton:true, 
			confirmButtonText:'Yes, Delete', 
			cancelButtonText:'Cancel', 
			customClass:{
                popup: 'swal2-custom-popup',
                actions: 'd-flex gap-2',
                confirmButton:'btn btn-danger px-4 py-2',
                cancelButton:'btn btn-secondary px-4 py-2'
			}, 
			buttonsStyling:false,
			reverseButtons: true
		}); 
		if(ok.isConfirmed){ 
			try { 
				await deleteCampusApi(id); 
				await loadData(); 
				Swal.fire({ 
					icon:'success', 
					title:'Deleted!',
					text: 'Campus has been deleted successfully',
					timer:2000, 
					showConfirmButton:false,
					timerProgressBar: true,
					customClass:{
						popup: 'swal2-custom-popup'
					}
				}); 
			} catch(e){ 
				Swal.fire({ 
					icon:'error', 
					title:'Delete Failed!', 
					text:(e?.response?.data?.message||e.message||'Unknown error'),
					confirmButtonText:'Close',
					customClass:{
						popup: 'swal2-custom-popup',
						confirmButton:'btn btn-danger px-4 py-2'
					},
					buttonsStyling:false
				}); 
			} 
		} 
	} 
}

// Refresh data
async function refreshData() {
	const refreshBtn = document.getElementById('refreshBtn');
	const originalContent = refreshBtn?.innerHTML;
	
	// Show loading state
	if (refreshBtn) {
		refreshBtn.disabled = true;
		refreshBtn.innerHTML = '<i class="bi bi-arrow-clockwise spin me-1"></i>Refreshing...';
	}
	
	try {
		await loadData();
		
		// Show success message
		Swal.fire({
			icon: 'success',
			title: 'Data Refreshed!',
			text: 'Campus data has been updated successfully.',
			timer: 1500,
			showConfirmButton: false,
			toast: true,
			position: 'top-end'
		});
	} catch (error) {
		console.error('Error refreshing data:', error);
		
		// Show error message
		Swal.fire({
			icon: 'error',
			title: 'Refresh Failed',
			text: 'Failed to refresh campus data. Please try again.',
			timer: 3000,
			showConfirmButton: false,
			toast: true,
			position: 'top-end'
		});
	} finally {
		// Restore button state
		if (refreshBtn) {
			refreshBtn.disabled = false;
			refreshBtn.innerHTML = originalContent;
		}
	}
}

async function loadData(){ 
    try {
        console.log('Loading campus data...');
        const listRes = await listCampusesApi();
        console.log('List response:', listRes);
        items = Array.isArray(listRes?.data) ? listRes.data : [];
        console.log('Campuses loaded:', items.length);
        applyFilters();
        
        // Compute card stats from loaded items to ensure accuracy
        const total = items.length;
        const active = items.filter(c => String(c.is_active)==='1' || c.is_active===1 || c.is_active===true).length;
        const inactive = total - active;
        
        const totalEl = document.getElementById('campusTotal');
        const activeEl = document.getElementById('campusActive');
        const inactiveEl = document.getElementById('campusInactive');
        
        if (totalEl) totalEl.textContent = total;
        if (activeEl) activeEl.textContent = active;
        if (inactiveEl) inactiveEl.textContent = inactive;
        
        console.log('Stats updated:', { total, active, inactive });
    } catch (error) {
        console.error('Failed to load campus data:', error);
        Swal.fire({
            icon: 'error',
            title: 'Load Failed',
            text: 'Failed to load campus data. Please try again.',
            confirmButtonText: 'OK'
        });
    }
}

function bindEvents(){ 
    document.getElementById('campusStatusFilter').addEventListener('change', applyFilters); 
    document.getElementById('campusCodeInitialFilter')?.addEventListener('change', applyFilters); 
    document.getElementById('campusSearch').addEventListener('input', applyFilters); 
	document.getElementById('refreshBtn').addEventListener('click', refreshData);
	document.getElementById('campusPageSize').addEventListener('change', ()=>{ page=1; renderTable(); }); 
	document.getElementById('campusPrevPage').addEventListener('click', ()=>{ if(page>1){ page--; renderTable(); } }); 
	document.getElementById('campusNextPage').addEventListener('click', ()=>{ const max = Math.ceil(filtered.length / pageSize) || 1; if(page < max){ page++; renderTable(); } }); 
	document.getElementById('btnAddCampus').addEventListener('click', openAddModal); 
	document.getElementById('saveCampusBtn').addEventListener('click', saveCampus); 
	document.querySelector('#campusTable tbody').addEventListener('click', handleActionClick); 
	document.getElementById('btnExportCampuses').addEventListener('click', onExportClick); 
	UsersProfileManager.bindLogout('logoutBtn'); 
	bindSorting(); 
}

// Export helpers
function downloadBlob(blob, filename){ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); }
function toCSV(rows){ if(!rows||rows.length===0) return ''; const headers=Object.keys(rows[0]); const esc=v=>`"${String(v??'').replaceAll('"','""')}"`; const lines=[headers.join(',')]; rows.forEach(r=>lines.push(headers.map(h=>esc(r[h])).join(','))); return lines.join('\n'); }
function toXLS(rows){ return toCSV(rows); }
function toDOC(rows){ const headers=Object.keys(rows[0]||{campus_code:'Code',campus_name:'Campus',address:'Address'}); const th=headers.map(h=>`<th>${h}</th>`).join(''); const trs=(rows||[]).map(r=>`<tr>${headers.map(h=>`<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join(''); const html=`<html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`; return new Blob([html],{type:'application/msword'}); }
function toPDFPlaceholder(){ return new Blob(["Export campuses as PDF is not implemented in-browser."],{type:'text/plain'}); }
async function onExportClick(){
    const { value, isConfirmed } = await Swal.fire({
        title: 'Export Campuses',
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
    const rows = data.map(c=>({
        Code: c.campus_code||'',
        Campus: c.campus_name||'',
        Address: (c.address||c.campus_address||'')
    }));
    if (value === 'csv') {
        const headers = Object.keys(rows[0] || { Code:'', Campus:'', Address:'' });
        const esc = v => '"' + String(v ?? '').replaceAll('"','""') + '"';
        const csv = [headers.join(',')].concat(rows.map(r => headers.map(h => esc(r[h])).join(','))).join('\n');
        downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'campuses.csv');
        return;
    }
    if (value === 'xls') {
        const headers = Object.keys(rows[0] || { Code:'', Campus:'', Address:'' });
        const th = headers.map(h=>`<th>${h}</th>`).join('');
        const trs = rows.map(r => `<tr>${headers.map(h => `<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join('');
        const html = `<table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
        downloadBlob(new Blob([html], { type: 'application/vnd.ms-excel' }), 'campuses.xls');
        return;
    }
    if (value === 'doc') {
        const headers = Object.keys(rows[0] || { Code:'', Campus:'', Address:'' });
        const th = headers.map(h=>`<th>${h}</th>`).join('');
        const trs = rows.map(r => `<tr>${headers.map(h => `<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join('');
        const html = `<html><body><table border="1" cellspacing="0" cellpadding="4"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
        downloadBlob(new Blob([html], { type: 'application/msword' }), 'campuses.doc');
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
            doc.text('Campuses Report', 40, 40);
            
            const body = rows.map(r => [
                r.Code || '',
                r.Campus || '',
                r.Address || ''
            ]);
            
            doc.autoTable({ 
                startY: 60, 
                head: [['Campus Code','Campus Name','Address']], 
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
                    0: { cellWidth: 100 }, // Campus Code
                    1: { cellWidth: 200 }, // Campus Name
                    2: { cellWidth: 250 }  // Address
                },
                margin: { top: 60, right: 40, bottom: 40, left: 40 }
            });
            
            doc.save('campuses.pdf');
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

(async function init(){ 
	// Initialize session timeout
	const sessionTimeout = new window.SessionTimeoutManager();
	// Enforce session on masterfiles pages
	try { const sc = new SessionChecker(); await sc.init(); } catch {}
	
	await initHeaderSidebarProfile(); 
	bindEvents(); 
	await loadData(); 
})();


