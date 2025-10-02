import UsersProfileManager from '../modules/csdl/usersProfileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionManager.js
import apiService from '../services/apiService.js';
import { listScholarshipsApi, scholarshipsStatsApi, createScholarshipApi, updateScholarshipApi, deleteScholarshipApi, exportScholarships, setScholarshipStatusApi } from '../modules/csdl/scholarshipsService.js';
import SessionChecker from '../auth/sessionChecker.js';

async function initHeaderSidebarProfile(){ await UsersProfileManager.setCurrentUserProfile(); }

// Initialize sidebar manager
const sidebarManager = new SidebarManager();

let items=[]; let filtered=[]; let page=1; let pageSize=25; let sortKey='scholarship_code'; let sortAsc=true;
function compareBy(a,b,k){ const va=(a[k]??'').toString().toLowerCase(); const vb=(b[k]??'').toString().toLowerCase(); if(va<vb) return -1; if(va>vb) return 1; return 0; }
function applyFilters(){ const statusVal=(document.getElementById('schStatusFilter')?.value||''); const q=(document.getElementById('schSearch')?.value||'').toLowerCase().trim(); filtered = items.filter(s=>{ const matchesStatus = statusVal==='' || String(s.is_active)===String(statusVal); const hay = `${s.scholarship_code} ${s.scholarship_name} ${s.description||''}`.toLowerCase(); const matchesQ = q==='' || hay.includes(q); return matchesStatus && matchesQ; }); filtered.sort((a,b)=>(sortAsc?1:-1)*compareBy(a,b,sortKey)); page=1; renderTable(); }
function renderTable(){ const tbody=document.querySelector('#schTable tbody'); tbody.innerHTML=''; pageSize=parseInt(document.getElementById('schPageSize').value,10)||25; const start=(page-1)*pageSize; const pageItems=filtered.slice(start,start+pageSize); pageItems.forEach(s=>{ const tr=document.createElement('tr'); tr.classList.add('align-middle'); tr.style.cursor='pointer'; tr.addEventListener('click',(e)=>{ if(e.target.closest('.dropdown')||e.target.closest('button')) return; openViewModal(s); }); const isActive = String(s.is_active)==='1'||s.is_active===1||s.is_active===true; tr.innerHTML=`<td>${s.scholarship_code}</td><td>${s.scholarship_name}</td><td><span class="badge ${isActive?'bg-success':'bg-secondary'}">${isActive?'Active':'Inactive'}</span></td><td><div class="dropdown"><button class="btn btn-sm btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown">...</button><ul class="dropdown-menu dropdown-menu-end"><li><a class="dropdown-item" href="#" data-id="${s.scholarship_id}" data-action="edit"><i class="bi bi-pencil me-2"></i>Edit</a></li><li><a class="dropdown-item" href="#" data-id="${s.scholarship_id}" data-action="toggle"><i class="bi bi-toggle2-on me-2"></i>${isActive?'Deactivate':'Activate'}</a></li><li><hr class="dropdown-divider"></li><li><a class="dropdown-item text-danger" href="#" data-id="${s.scholarship_id}" data-action="delete"><i class="bi bi-trash me-2"></i>Delete</a></li></ul></div></td>`; tbody.appendChild(tr); }); const info=document.getElementById('schPageInfo'); if(info) info.textContent=`${filtered.length===0?0:(start+1)}-${Math.min(start+pageSize,filtered.length)} of ${filtered.length}`; const totalEl=document.getElementById('totalCount'); if(totalEl){ const total=(filtered.length||items.length||0); totalEl.textContent=`${total} scholarship${total!==1?'s':''}`; } }
function bindSorting(){ document.querySelectorAll('#schTable thead th.sortable').forEach(th=>{ th.addEventListener('click',()=>{ sortKey=th.getAttribute('data-sort'); sortAsc=sortKey===th.getAttribute('data-sort') ? !sortAsc : true; applyFilters(); }); }); }
function resetForm(){ 
	document.getElementById('scholarship_id').value=''; 
	document.getElementById('scholarship_code').value=''; 
	document.getElementById('scholarship_name').value=''; 
	document.getElementById('description').value=''; 
}
function openAddModal(){ 
	resetForm(); 
	document.getElementById('schModalTitle').textContent='Add Scholarship'; 
	document.getElementById('statusFieldContainer').style.display = 'none'; // Hide status field for Add
	new bootstrap.Modal(document.getElementById('schModal')).show(); 
}
function openEditModal(s){ 
	resetForm(); 
	document.getElementById('schModalTitle').textContent='Edit Scholarship'; 
	document.getElementById('scholarship_id').value=s.scholarship_id; 
	document.getElementById('scholarship_code').value=s.scholarship_code; 
	document.getElementById('scholarship_name').value=s.scholarship_name; 
	document.getElementById('description').value=s.description||''; 
	const pct=document.getElementById('percentage'); if(pct) pct.value = (s.percentage ?? '');
	// Show status field for edit mode
	document.getElementById('statusFieldContainer').style.display = 'block';
	const statusField = document.getElementById('sch_is_active');
	if (statusField) {
		statusField.value=String(s.is_active?1:0);
	}
	new bootstrap.Modal(document.getElementById('schModal')).show(); 
}
function openViewModal(s){
    const m=new bootstrap.Modal(document.getElementById('viewSchModal'), { backdrop: true, keyboard: true }); 
	document.getElementById('viewSchName').textContent=s.scholarship_name;
	document.getElementById('viewSchCode').textContent=s.scholarship_code;
	document.getElementById('viewSchCodeText').textContent=s.scholarship_code;
    const isActive = String(s.is_active)==='1'||s.is_active===1||s.is_active===true;
    const statusBadge = document.getElementById('viewSchStatusBadge'); if (statusBadge) { statusBadge.className = 'badge ' + (isActive? 'bg-success':'bg-secondary'); statusBadge.textContent = isActive? 'Active':'Inactive'; }
    const nameText = document.getElementById('viewSchNameText'); if (nameText) nameText.textContent = s.scholarship_name || '';
    document.getElementById('viewSchDesc').textContent=s.description||'-';
    const pctEl=document.getElementById('viewSchPercentage'); if(pctEl) pctEl.textContent = (s.percentage!=null? `${s.percentage}%` : '-');
	m.show();
}
async function saveScholar(){ 
	const id=parseInt(document.getElementById('scholarship_id').value||'0',10); 
	const payload={ 
		scholarship_id:id, 
		scholarship_code:document.getElementById('scholarship_code').value.trim(), 
		scholarship_name:document.getElementById('scholarship_name').value.trim(), 
		description:document.getElementById('description').value.trim(), 
		percentage: (document.getElementById('percentage')?.value ? parseInt(document.getElementById('percentage').value,10) : undefined),
		is_active: id > 0 ? parseInt(document.getElementById('sch_is_active')?.value || '1', 10) : 1 // Auto active for new records
	}; 
	try { 
		if(!payload.scholarship_code||!payload.scholarship_name) throw new Error('Please complete required fields'); 
		if(id>0) await updateScholarshipApi(payload); 
		else await createScholarshipApi(payload); 
		bootstrap.Modal.getInstance(document.getElementById('schModal'))?.hide(); 
		await loadData(); 
		Swal.fire({ 
			icon:'success', 
			title:'Success!', 
			text: id > 0 ? 'Scholarship updated successfully' : 'Scholarship created successfully',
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
	} catch(e){ 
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
	const s=items.find(x=>x.scholarship_id===id); 
    if(action==='edit') openEditModal(s); 
    else if(action==='toggle'){
        const next = (String(s.is_active)==='1'||s.is_active===1||s.is_active===true) ? 0 : 1;
        const confirmTitle = next ? 'Activate Scholarship?' : 'Deactivate Scholarship?';
        const confirmText = next ? 'Are you sure you want to activate this scholarship?' : 'Are you sure you want to deactivate this scholarship?';
        const confirmBtn = next ? 'Yes, Activate' : 'Yes, Deactivate';
        const res = await Swal.fire({
            icon:'question',
            title: confirmTitle,
            text: confirmText,
            showCancelButton:true,
            confirmButtonText: confirmBtn,
            cancelButtonText:'Cancel',
            customClass:{
                popup: 'swal2-custom-popup',
                confirmButton:'btn btn-success px-4 py-2 ms-2',
                cancelButton:'btn btn-secondary px-4 py-2 me-2'
            },
            buttonsStyling:false,
            reverseButtons:true
        });
        if(!res.isConfirmed) return;
        try{
            await setScholarshipStatusApi(id, next);
            await loadData();
            Swal.fire({
                icon:'success',
                title: next ? 'Activated' : 'Deactivated',
                text: `Scholarship has been ${next ? 'activated' : 'deactivated'}.`,
                timer:1500,
                showConfirmButton:false,
                toast:true,
                position:'top-end'
            });
        }catch(err){
            Swal.fire({icon:'error', title:'Action failed', text:(err?.response?.data?.message||err.message||'Unknown error')});
        }
    }
	else if(action==='delete'){ 
		const ok=await Swal.fire({ 
			icon:'warning', 
			title:'Delete Scholarship?', 
			text:'This action cannot be undone. Are you sure you want to delete this scholarship?',
			showCancelButton:true, 
			confirmButtonText:'Yes, Delete', 
			cancelButtonText:'Cancel', 
			customClass:{
				popup: 'swal2-custom-popup',
				confirmButton:'btn btn-danger px-4 py-2 ms-2',
				cancelButton:'btn btn-secondary px-4 py-2 me-2'
			}, 
			buttonsStyling:false,
			reverseButtons: true
		}); 
		if(ok.isConfirmed){ 
			try { 
				await deleteScholarshipApi(id); 
				await loadData(); 
				Swal.fire({ 
					icon:'success', 
					title:'Deleted!',
					text: 'Scholarship has been deleted successfully',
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
			text: 'Scholarship data has been updated successfully.',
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
			text: 'Failed to refresh scholarship data. Please try again.',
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
        console.log('Loading scholarships data...');
        const listRes = await listScholarshipsApi();
        console.log('List response:', listRes);
        items = Array.isArray(listRes?.data) ? listRes.data : [];
        console.log('Scholarships loaded:', items.length);
        applyFilters();
        
        const total = items.length;
        const active = items.filter(s => String(s.is_active)==='1' || s.is_active===1 || s.is_active===true).length;
        const inactive = total - active;
        
        const totalEl = document.getElementById('schTotal');
        const activeEl = document.getElementById('schActive');
        const inactiveEl = document.getElementById('schInactive');
        
        if (totalEl) totalEl.textContent = total;
        if (activeEl) activeEl.textContent = active;
        if (inactiveEl) inactiveEl.textContent = inactive;
        
        console.log('Stats updated:', { total, active, inactive });
    } catch (error) {
        console.error('Failed to load scholarships data:', error);
        Swal.fire({
            icon: 'error',
            title: 'Load Failed',
            text: 'Failed to load scholarships data. Please try again.',
            confirmButtonText: 'OK'
        });
    }
}
function bindEvents(){ 
	document.getElementById('schStatusFilter').addEventListener('change', applyFilters); 
	document.getElementById('schSearch').addEventListener('input', applyFilters); 
	document.getElementById('refreshBtn').addEventListener('click', refreshData);
	document.getElementById('schPageSize').addEventListener('change',()=>{ page=1; renderTable(); }); 
	document.getElementById('schPrevPage').addEventListener('click',()=>{ if(page>1){ page--; renderTable(); } }); 
	document.getElementById('schNextPage').addEventListener('click',()=>{ const max=Math.ceil(filtered.length/pageSize)||1; if(page<max){ page++; renderTable(); } }); 
	document.getElementById('btnAddScholar').addEventListener('click', openAddModal); 
	document.getElementById('saveScholarBtn').addEventListener('click', saveScholar); 
	document.querySelector('#schTable tbody').addEventListener('click', handleActionClick); 
	document.getElementById('btnExportScholar').addEventListener('click', onExportClick); 
	UsersProfileManager.bindLogout('logoutBtn'); 
	bindSorting(); 
}

// Export helpers
function downloadBlob(blob, filename){ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); }
function toCSV(rows){ if(!rows||rows.length===0) return ''; const headers=Object.keys(rows[0]); const esc=v=>`"${String(v??'').replaceAll('"','""')}"`; const lines=[headers.join(',')]; rows.forEach(r=>lines.push(headers.map(h=>esc(r[h])).join(','))); return lines.join('\n'); }
function toXLS(rows){ return toCSV(rows); }
function toDOC(rows){ const headers=Object.keys(rows[0]||{scholarship_code:'Code',scholarship_name:'Scholarship',description:'Description'}); const th=headers.map(h=>`<th>${h}</th>`).join(''); const trs=(rows||[]).map(r=>`<tr>${headers.map(h=>`<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join(''); const html=`<html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`; return new Blob([html],{type:'application/msword'}); }
function toPDFPlaceholder(){ return new Blob(["Export scholarships as PDF is not implemented in-browser."],{type:'text/plain'}); }
async function onExportClick(){
    const { value, isConfirmed } = await Swal.fire({
        title: 'Export Scholarships',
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
    const rows = (filtered.length? filtered: items).map(s=>({ Code: s.scholarship_code||'', Scholarship: s.scholarship_name||'', Description: s.description||'' }));
    if (value === 'csv') {
        const headers = Object.keys(rows[0] || { Code:'', Scholarship:'', Description:'' });
        const esc = v => '"' + String(v ?? '').replaceAll('"','""') + '"';
        const csv = [headers.join(',')].concat(rows.map(r => headers.map(h => esc(r[h])).join(','))).join('\n');
        downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'scholarships.csv');
        return;
    }
    if (value === 'xls') {
        const headers = Object.keys(rows[0] || { Code:'', Scholarship:'', Description:'' });
        const th = headers.map(h=>`<th>${h}</th>`).join('');
        const trs = rows.map(r => `<tr>${headers.map(h => `<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join('');
        const html = `<table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
        downloadBlob(new Blob([html], { type: 'application/vnd.ms-excel' }), 'scholarships.xls');
        return;
    }
    if (value === 'doc') {
        const headers = Object.keys(rows[0] || { Code:'', Scholarship:'', Description:'' });
        const th = headers.map(h=>`<th>${h}</th>`).join('');
        const trs = rows.map(r => `<tr>${headers.map(h => `<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join('');
        const html = `<html><body><table border=\"1\" cellspacing=\"0\" cellpadding=\"4\"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
        downloadBlob(new Blob([html], { type: 'application/msword' }), 'scholarships.doc');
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
            doc.text('Scholarships Report', 40, 40);
            
            const body = rows.map(r => [
                r.Code || '',
                r.Scholarship || '',
                r.Description || ''
            ]);
            
            doc.autoTable({ 
                startY: 60, 
                head: [['Scholarship Code','Scholarship Name','Description']], 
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
                    0: { cellWidth: 120 }, // Scholarship Code
                    1: { cellWidth: 200 }, // Scholarship Name
                    2: { cellWidth: 300 }  // Description
                },
                margin: { top: 60, right: 40, bottom: 40, left: 40 }
            });
            
            doc.save('scholarships.pdf');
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
function onLogoutConfirm(e){ 
	e.preventDefault(); 
	Swal.fire({ 
		title:'Log Out?', 
		text:'You will be signed out of your session. Are you sure you want to continue?', 
		icon:'question', 
		showCancelButton:true, 
		confirmButtonText:'Yes, Log Out', 
		cancelButtonText:'Cancel', 
		customClass:{
			popup: 'swal2-custom-popup',
			confirmButton:'btn btn-success px-4 py-2 ms-2',
			cancelButton:'btn btn-secondary px-4 py-2 me-2'
		}, 
		buttonsStyling:false,
		reverseButtons: true
	}).then(async r=>{ 
		if(!r.isConfirmed) return; 
		try { 
			await apiService.post('auth/logout.php', {}); 
		} catch {} 
		window.location.href='../auth/login.html'; 
	}); 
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


