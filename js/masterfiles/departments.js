import { listDepartmentsApi, departmentsStatsApi, createDepartmentApi, updateDepartmentApi, deleteDepartmentApi, exportDepartments, setDepartmentStatusApi } from '../modules/csdl/departmentsService.js';
import UsersProfileManager from '../modules/csdl/usersProfileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionManager.js
import SessionChecker from '../auth/sessionChecker.js';

let departments = [];
let filtered = [];
let page = 1;
let pageSize = 25;
let sortKey = 'department_code';
let sortAsc = true;


function compareBy(a, b, key) {
	const va = (a[key] ?? '').toString().toLowerCase();
	const vb = (b[key] ?? '').toString().toLowerCase();
	if (va < vb) return -1; if (va > vb) return 1; return 0;
}

function applyFilters() {
    const initial = document.getElementById('deptInitialFilter')?.value || '';
    const q = document.getElementById('deptSearchInput')?.value.trim().toLowerCase() || '';
    filtered = departments.filter(d => {
        const code = (d.department_code || '').toUpperCase();
        let matchInitial = true;
        if (initial) {
            const first = code.charAt(0);
            const inRange = (from,to)=> first >= from && first <= to;
            if (initial === 'A-E') matchInitial = inRange('A','E');
            else if (initial === 'F-J') matchInitial = inRange('F','J');
            else if (initial === 'K-O') matchInitial = inRange('K','O');
            else if (initial === 'P-T') matchInitial = inRange('P','T');
            else if (initial === 'U-Z') matchInitial = inRange('U','Z');
        }
        const hay = `${d.department_code || ''} ${d.department_name || ''} ${d.department_head || ''}`.toLowerCase();
        const matchQ = q === '' || hay.includes(q);
        return matchInitial && matchQ;
    });
	filtered.sort((a,b) => (sortAsc ? 1 : -1) * compareBy(a,b,sortKey));
    page = 1;
    renderTable();
}

function setSort(key){
    if (sortKey === key) {
        sortAsc = !sortAsc;
    } else {
        sortKey = key;
        sortAsc = true;
    }
    applyFilters();
}

function renderTable() {
	const tbody = document.querySelector('#departmentsTable tbody');
    if (!tbody) return;
    pageSize = parseInt(document.getElementById('departmentsPageSize').value || '25', 10);
	const start = (page - 1) * pageSize;
	const pageItems = filtered.slice(start, start + pageSize);
    tbody.innerHTML = pageItems.map(d => {
        const isActive = String(d.departments_status) === '1' || d.departments_status === 1 || d.departments_status === true;
        const statusBadge = isActive ? '<span class="badge bg-success">Active</span>' : '<span class="badge bg-secondary">Inactive</span>';
        return `
        <tr class="align-middle" style="cursor:pointer" onclick="window.departmentsPage.openViewModal(${d.department_id})">
            <td>${d.department_code || ''}</td>
            <td>${d.department_name || ''}</td>
            <td>${d.department_head || '-'}</td>
            <td>${statusBadge}</td>
            <td>
                <div class="dropdown" onclick="event.stopPropagation()">
                    <button class="btn btn-sm btn-outline-secondary dropdown-toggle" data-bs-toggle="dropdown">...</button>
					<ul class="dropdown-menu dropdown-menu-end">
                        <li><a class="dropdown-item" href="#" onclick="window.departmentsPage.openEditModal(${d.department_id})"><i class="bi bi-pencil me-2"></i>Edit</a></li>
                        <li><a class="dropdown-item" href="#" onclick="window.departmentsPage.toggleDepartmentStatus(${d.department_id}, ${isActive ? 0 : 1}); event.stopPropagation();"><i class="bi bi-toggle2-on me-2"></i>${isActive ? 'Deactivate' : 'Activate'}</a></li>
						<li><hr class="dropdown-divider"></li>
                        <li><a class="dropdown-item text-danger" href="#" onclick="window.departmentsPage.deleteDepartment(${d.department_id})"><i class="bi bi-trash me-2"></i>Delete</a></li>
					</ul>
				</div>
            </td>
        </tr>
    `}).join('');
	const info = document.getElementById('departmentsPageInfo');
	info.textContent = `${filtered.length === 0 ? 0 : (start + 1)}-${Math.min(start + pageSize, filtered.length)} of ${filtered.length}`;
	const totalCountEl = document.getElementById('totalCount');
	if (totalCountEl) {
		const total = filtered.length || departments.length || 0;
		totalCountEl.textContent = `${total} department${total !== 1 ? 's' : ''}`;
	}
}

function previousPage(){ if (page>1){ page--; renderTable(); } }
function nextPage(){ const max=Math.ceil(filtered.length/pageSize)||1; if(page<max){ page++; renderTable(); } }

function resetForm(){
    ['department_id','department_code','department_name','department_head'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
}

function openAddModal(){ resetForm(); document.getElementById('departmentModalTitle').textContent='Add Department'; new bootstrap.Modal(document.getElementById('departmentModal')).show(); }
function openEditModal(id){
    const d = departments.find(x=>String(x.department_id)===String(id));
    if(!d) return;
	resetForm();
    document.getElementById('departmentModalTitle').textContent='Edit Department';
	document.getElementById('department_id').value = d.department_id;
    document.getElementById('department_code').value = d.department_code || '';
    document.getElementById('department_name').value = d.department_name || '';
	document.getElementById('department_head').value = d.department_head || '';
	new bootstrap.Modal(document.getElementById('departmentModal')).show();
}
function openViewModal(id){
    const d = departments.find(x=>String(x.department_id)===String(id));
    if(!d) return;
    const nameEl = document.getElementById('viewDeptName'); if (nameEl) nameEl.textContent = d.department_name || '';
    const codeBadgeEl = document.getElementById('viewDeptCode'); if (codeBadgeEl) codeBadgeEl.textContent = d.department_code || '';
    const codeTextEl = document.getElementById('viewDeptCodeText'); if (codeTextEl) codeTextEl.textContent = d.department_code || '';
    const headEl = document.getElementById('viewDeptHead'); if (headEl) headEl.textContent = d.department_head || '-';
    const nameTextEl = document.getElementById('viewDeptNameText'); if (nameTextEl) nameTextEl.textContent = d.department_name || '';
    const statusEl = document.getElementById('viewDeptStatus'); if (statusEl) { const isActive = String(d.departments_status)==='1'||d.departments_status===1||d.departments_status===true; statusEl.className = 'badge ' + (isActive? 'bg-success':'bg-secondary'); statusEl.textContent = isActive? 'Active':'Inactive'; }
    new bootstrap.Modal(document.getElementById('viewDepartmentModal'), { backdrop: true, keyboard: true }).show();
}

async function saveDepartment(){
	const payload = {
        department_id: document.getElementById('department_id').value || undefined,
		department_code: document.getElementById('department_code').value.trim(),
		department_name: document.getElementById('department_name').value.trim(),
        department_head: document.getElementById('department_head').value.trim() || null
    };
    if(!payload.department_code || !payload.department_name){
        return Swal.fire({icon:'warning', title:'Please complete required fields', customClass:{popup:'swal2-custom-popup', confirmButton:'btn btn-warning px-3'}, buttonsStyling:false});
    }
    try{
        if(payload.department_id){ await updateDepartmentApi(payload); }
        else { await createDepartmentApi(payload); }
        bootstrap.Modal.getInstance(document.getElementById('departmentModal')).hide();
		await loadData();
        Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: payload.department_id ? 'Department updated successfully' : 'Department created successfully',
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

async function deleteDepartment(id){
    const ok = await Swal.fire({
        icon: 'warning',
        title: 'Delete Department?',
        text: 'This action cannot be undone. Are you sure you want to delete this department?',
        showCancelButton: true,
        confirmButtonText: 'Yes, Delete',
        cancelButtonText: 'Cancel',
        customClass: { 
            popup: 'swal2-custom-popup', 
            confirmButton: 'btn btn-danger px-3', 
            cancelButton: 'btn btn-secondary px-3 me-2' 
        },
        buttonsStyling: false,
        reverseButtons: true
    });
    if(!ok.isConfirmed) return;
    try{ 
        await deleteDepartmentApi(id); 
        await loadData(); 
        Swal.fire({ 
            icon: 'success', 
            title: 'Deleted!',
            text: 'Department has been deleted successfully',
            timer: 2000, 
            showConfirmButton: false,
            timerProgressBar: true,
            customClass: {
                popup: 'swal2-custom-popup'
            }
        });
    } catch(e){ 
        Swal.fire({ 
            icon: 'error', 
            title: 'Delete Failed!', 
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

async function toggleDepartmentStatus(departmentId, nextStatus){
    const r = await Swal.fire({ icon: nextStatus? 'question':'warning', title: `${nextStatus? 'Activate':'Deactivate'} Department?`, text:`Are you sure you want to ${nextStatus? 'activate':'deactivate'} this department?`, showCancelButton:true, confirmButtonText: nextStatus? 'Activate':'Deactivate', cancelButtonText:'Cancel', customClass:{ popup:'swal2-custom-popup', actions:'d-flex gap-2', confirmButton:'btn btn-success px-3', cancelButton:'btn btn-secondary px-3' }, buttonsStyling:false, reverseButtons:true });
    if (!r.isConfirmed) return;
    try{ await setDepartmentStatusApi(departmentId, nextStatus); await loadData(); Swal.fire({ icon:'success', title: nextStatus? 'Activated':'Deactivated', text:`Department has been ${nextStatus? 'activated':'deactivated'}.`, timer:1500, showConfirmButton:false, toast:true, position:'top-end' }); }catch(e){ Swal.fire({ icon:'error', title:'Action failed', text:(e?.response?.data?.message||e.message||'Unknown error') }); }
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
			text: 'Department data has been updated successfully.',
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
			text: 'Failed to refresh department data. Please try again.',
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
        console.log('Loading departments data...');
        const [listRes, statsRes] = await Promise.all([
            listDepartmentsApi(),
            departmentsStatsApi()
        ]);
        
        console.log('List response:', listRes);
        console.log('Stats response:', statsRes);
        
        const raw = listRes?.data;
        departments = Array.isArray(raw?.data)
            ? raw.data
            : Array.isArray(raw?.departments)
                ? raw.departments
                : Array.isArray(raw)
                    ? raw
                    : [];
        
        console.log('Departments loaded:', departments.length);
        applyFilters();
        
        // Update statistics
        const stats = statsRes?.data;
        if (stats) {
            document.getElementById('statTotalDepartments').textContent = stats.total ?? 0;
            document.getElementById('statPrograms').textContent = stats.courses ?? 0;
            const activeEl = document.getElementById('statActiveDepartments'); 
            if (activeEl) activeEl.textContent = stats.active ?? 0;
            const inactiveEl = document.getElementById('statInactiveDepartments'); 
            if (inactiveEl) inactiveEl.textContent = stats.inactive ?? 0;
            const recentEl = document.getElementById('statRecentDepartments');
            if (recentEl) recentEl.textContent = stats.recent ?? 0;
            
            console.log('Stats updated:', stats);
        }
    } catch (error) {
        console.error('Failed to load departments data:', error);
        Swal.fire({
            icon: 'error',
            title: 'Load Failed',
            text: 'Failed to load departments data. Please try again.',
            confirmButtonText: 'OK'
        });
    }
}

function bind(){
    document.getElementById('deptInitialFilter')?.addEventListener('change', applyFilters);
    document.getElementById('deptSearchInput')?.addEventListener('input', applyFilters);
    document.getElementById('refreshBtn')?.addEventListener('click', refreshData);
    document.getElementById('departmentsPageSize')?.addEventListener('change', ()=>{ page=1; renderTable(); });
    document.getElementById('departmentsPrevPage')?.addEventListener('click', previousPage);
    document.getElementById('departmentsNextPage')?.addEventListener('click', nextPage);
    document.getElementById('btnAddDepartment')?.addEventListener('click', openAddModal);
    document.getElementById('saveDepartmentBtn')?.addEventListener('click', saveDepartment);
    document.getElementById('btnExportDepartments')?.addEventListener('click', onExportClick);
    // Sidebar minimize is now handled by SidebarManager
    // Header sort bindings
    document.querySelectorAll('#departmentsTable thead th.sortable')?.forEach(th => {
        th.style.cursor = 'pointer';
        const key = th.getAttribute('data-sort');
        th.addEventListener('click', ()=> setSort(key));
    });
    window.departmentsPage = { openAddModal, openEditModal, openViewModal, deleteDepartment, previousPage, nextPage, toggleDepartmentStatus };
}

function downloadBlob(blob, filename){ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); }
function toCSV(rows){ if(!rows||rows.length===0) return ''; const headers=Object.keys(rows[0]); const esc=v=>`"${String(v??'').replaceAll('"','""')}"`; const lines=[headers.join(',')]; rows.forEach(r=>{ lines.push(headers.map(h=>esc(r[h])).join(',')); }); return lines.join('\n'); }
function toXLS(rows){ return toCSV(rows); }
function toDOC(rows){ const headers=Object.keys(rows[0]||{department_code:'Code',department_name:'Department',department_head:'Department Head'}); const th=headers.map(h=>`<th>${h}</th>`).join(''); const trs=(rows||[]).map(r=>`<tr>${headers.map(h=>`<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join(''); const html=`<html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`; return new Blob([html],{type:'application/msword'}); }
function toPDFPlaceholder(){ return new Blob(["Export departments as PDF is not implemented in-browser."],{type:'text/plain'}); }
async function onExportClick(){
    const { value, isConfirmed } = await Swal.fire({
        title: 'Export Departments',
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
    const data = filtered.length ? filtered : departments;
    const rows = data.map(d=>({ Code: d.department_code||'', Department: d.department_name||'', 'Department Head': d.department_head||'' }));
    if (value === 'csv') {
        const headers = Object.keys(rows[0] || { Code:'', Department:'', 'Department Head':'' });
        const esc = v => '"' + String(v ?? '').replaceAll('"','""') + '"';
        const csv = [headers.join(',')].concat(rows.map(r => headers.map(h => esc(r[h])).join(','))).join('\n');
        downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'departments.csv');
        return;
    }
    if (value === 'xls') {
        const headers = Object.keys(rows[0] || { Code:'', Department:'', 'Department Head':'' });
        const th = headers.map(h=>`<th>${h}</th>`).join('');
        const trs = rows.map(r => `<tr>${headers.map(h => `<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join('');
        const html = `<table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
        downloadBlob(new Blob([html], { type: 'application/vnd.ms-excel' }), 'departments.xls');
        return;
    }
    if (value === 'doc') {
        const headers = Object.keys(rows[0] || { Code:'', Department:'', 'Department Head':'' });
        const th = headers.map(h=>`<th>${h}</th>`).join('');
        const trs = rows.map(r => `<tr>${headers.map(h => `<td>${String(r[h]??'')}</td>`).join('')}</tr>`).join('');
        const html = `<html><body><table border="1" cellspacing="0" cellpadding="4"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
        downloadBlob(new Blob([html], { type: 'application/msword' }), 'departments.doc');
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
            doc.text('Departments Report', 40, 40);
            
            const body = rows.map(r => [
                r.Code || '',
                r.Department || '',
                r['Department Head'] || ''
            ]);
            
            doc.autoTable({ 
                startY: 60, 
                head: [['Department Code','Department Name','Department Head']], 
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
                    0: { cellWidth: 100 }, // Department Code
                    1: { cellWidth: 200 }, // Department Name
                    2: { cellWidth: 150 }  // Department Head
                },
                margin: { top: 60, right: 40, bottom: 40, left: 40 }
            });
            
            doc.save('departments.pdf');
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

// Sidebar toggle is now handled by SidebarManager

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
})();

