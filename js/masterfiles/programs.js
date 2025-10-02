import { listProgramsApi, programsMetaApi, programsStatsApi, createProgramApi, updateProgramApi, deleteProgramApi, exportPrograms, setProgramStatusApi } from '../modules/csdl/programsService.js';
import UsersProfileManager from '../modules/csdl/usersProfileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionManager.js
import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';

// Basic header/sidebar profile init reused from dashboard/users patterns
async function initHeaderSidebarProfile() { await UsersProfileManager.setCurrentUserProfile(); }

// Sidebar minimize behavior is now handled by SidebarManager

// State
let programs = [];
let departments = [];
let filtered = [];
let programFilterOptions = [];
let sortKey = 'program_code';
let sortAsc = true;
let page = 1;
let pageSize = 25;

// Helpers
function compareBy(a, b, key) {
	const va = (a[key] ?? '').toString().toLowerCase();
	const vb = (b[key] ?? '').toString().toLowerCase();
	if (va < vb) return -1; if (va > vb) return 1; return 0;
}

function applyFilters() {
	const deptId = document.getElementById('filterDepartment').value;
	const statusVal = (document.getElementById('filterStatus')?.value || '');
	const programVal = (document.getElementById('filterProgram')?.value || '').trim();
	const q = document.getElementById('programsSearchInput').value.trim().toLowerCase();
	filtered = programs.filter(p => {
		const matchesDept = deptId === '' || String(p.department_id) === String(deptId);
		const matchesStatus = statusVal === '' || String(p.program_status ?? p.is_active)===statusVal;
		const matchesProgram = programVal === '' || String(p.program_id) === String(programVal) || (p.program_code?.toLowerCase() === programVal.toLowerCase());
		const hay = `${p.program_code} ${p.program_name} ${p.department_name}`.toLowerCase();
		const matchesQ = q === '' || hay.includes(q);
		return matchesDept && matchesStatus && matchesProgram && matchesQ;
	});
	filtered.sort((a,b) => (sortAsc ? 1 : -1) * compareBy(a,b,sortKey));
	page = 1;
	renderTable();
}

function renderTable() {
	const tbody = document.querySelector('#programsTable tbody');
	tbody.innerHTML = '';
	pageSize = parseInt(document.getElementById('programsPageSize').value, 10) || 25;
	const start = (page - 1) * pageSize;
	const pageItems = filtered.slice(start, start + pageSize);
	// Update total count badge
	const totalCountEl = document.getElementById('totalCount');
	if (totalCountEl) {
		const total = filtered.length || programs.length || 0;
		totalCountEl.textContent = `${total} program${total !== 1 ? 's' : ''}`;
	}
	pageItems.forEach(c => {
		const tr = document.createElement('tr');
		tr.classList.add('align-middle');
		tr.style.cursor = 'pointer';
		tr.addEventListener('click', (e) => {
			if (e.target.closest('.dropdown') || e.target.closest('button')) return;
			openViewModal(c);
		});
		const isActive = String(c.program_status) === '1' || c.program_status === 1 || c.program_status === true || String(c.is_active) === '1' || c.is_active === 1 || c.is_active === true;
		tr.innerHTML = `
			<td>${c.program_code}</td>
			<td>${c.program_name}</td>
			<td>${c.department_name}</td>
			<td>${renderStatusBadge(c)}</td>
			<td>
				<div class="dropdown">
					<button class="btn btn-sm btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown">...</button>
					<ul class="dropdown-menu dropdown-menu-end">
						<li><a class="dropdown-item" href="#" data-id="${c.program_id}" data-action="edit"><i class="bi bi-pencil me-2"></i>Edit</a></li>
						<li><a class="dropdown-item" href="#" data-id="${c.program_id}" data-action="toggle-status"><i class="bi bi-toggle2-on me-2"></i>${isActive ? 'Deactivate' : 'Activate'}</a></li>
						<li><hr class="dropdown-divider"></li>
						<li><a class="dropdown-item text-danger" href="#" data-id="${c.program_id}" data-action="delete"><i class="bi bi-trash me-2"></i>Delete</a></li>
					</ul>
				</div>
			</td>`;
		tbody.appendChild(tr);
	});
	const info = document.getElementById('programsPageInfo');
	info.textContent = `${filtered.length === 0 ? 0 : (start + 1)}-${Math.min(start + pageSize, filtered.length)} of ${filtered.length}`;
}
function renderStatusBadge(program) {
    const active = String(program.program_status) === '1' || program.program_status === 1 || program.program_status === true || String(program.is_active) === '1' || program.is_active === 1 || program.is_active === true;
    const cls = active ? 'bg-success' : 'bg-secondary';
    const label = active ? 'Active' : 'Inactive';
    return `<span class="badge ${cls}">${label}</span>`;
}


function bindSorting() {
	document.querySelectorAll('#programsTable thead th.sortable').forEach(th => {
		th.addEventListener('click', () => {
			sortKey = th.getAttribute('data-sort');
			sortAsc = sortKey === th.getAttribute('data-sort') ? !sortAsc : true;
			applyFilters();
		});
	});
}

function fillDepartmentsSelect() {
	const sel = document.getElementById('filterDepartment');
	sel.innerHTML = '<option value="">All Departments</option>' + departments.map(d => `<option value="${d.department_id}">${d.department_name}</option>`).join('');
	const selForm = document.getElementById('department_id');
	selForm.innerHTML = departments.map(d => `<option value="${d.department_id}">${d.department_name}</option>`).join('');
	const courseSel = document.getElementById('filterCourse');
	if (courseSel) {
		programFilterOptions = programs.map(p => ({ id: p.program_id, label: `${p.program_code} — ${p.program_name}` }));
		courseSel.innerHTML = '<option value="">All Programs</option>' + programFilterOptions.map(p => `<option value="${p.id}">${p.label}</option>`).join('');
	}
}

function resetForm() {
	document.getElementById('program_id').value = '';
	document.getElementById('program_code').value = '';
	document.getElementById('program_name').value = '';
	const dept = document.getElementById('department_id');
	if (dept.options.length) dept.selectedIndex = 0;
}

function openAddModal() {
	resetForm();
	document.getElementById('programModalTitle').textContent = 'Add Program';
	new bootstrap.Modal(document.getElementById('programModal')).show();
}

function openEditModal(program) {
	resetForm();
	document.getElementById('programModalTitle').textContent = 'Edit Program';
	document.getElementById('program_id').value = program.program_id;
	document.getElementById('program_code').value = program.program_code;
	document.getElementById('program_name').value = program.program_name;
	document.getElementById('department_id').value = program.department_id;
	new bootstrap.Modal(document.getElementById('programModal')).show();
}

function openViewModal(program) {
    const modalEl = document.getElementById('viewProgramModal');
    if (!modalEl) return;
    const set = (id, val='') => { const el = document.getElementById(id); if (el) el.textContent = val ?? ''; };
    set('viewProgramName', program.program_name || '');
    set('viewProgramCode', program.program_code || '');
    set('viewProgramCodeText', program.program_code || '');
    set('viewProgramNameText', program.program_name || '');
    set('viewDepartmentName', program.department_name || '');
    const isActive = String(program.program_status)==='1'||program.program_status===1||program.program_status===true||String(program.is_active)==='1'||program.is_active===1||program.is_active===true;
    const statusEl = document.getElementById('viewProgramStatus'); if (statusEl) { statusEl.className = 'badge ' + (isActive? 'bg-success':'bg-secondary'); statusEl.textContent = isActive? 'Active':'Inactive'; }
    // Created field removed from modal; skip setting it
    new bootstrap.Modal(modalEl, { backdrop: true, keyboard: true }).show();
}

async function saveProgram() {
	const id = parseInt(document.getElementById('program_id').value || '0', 10);
	const payload = {
		program_id: id,
		program_code: document.getElementById('program_code').value.trim(),
		program_name: document.getElementById('program_name').value.trim(),
		department_id: parseInt(document.getElementById('department_id').value, 10)
	};
	try {
		if (!payload.program_code || !payload.program_name || !payload.department_id) throw new Error('Please complete required fields');
		if (id > 0) {
			await updateProgramApi(payload);
		} else {
			await createProgramApi(payload);
		}
		bootstrap.Modal.getInstance(document.getElementById('programModal'))?.hide();
		await loadData();
		Swal.fire({
			icon: 'success',
			title: 'Success!',
			text: id > 0 ? 'Program updated successfully' : 'Program created successfully',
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
	} catch (e) {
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

async function handleActionClick(e) {
	const a = e.target.closest('a[data-action]');
	if (!a) return;
	e.preventDefault();
	const id = parseInt(a.getAttribute('data-id'), 10);
	const action = a.getAttribute('data-action');
	const program = programs.find(p => p.program_id === id);
	if (action === 'edit') {
		openEditModal(program);
    } else if (action === 'toggle-status') {
        const active = String(program.program_status) === '1' || program.program_status === 1 || program.program_status === true || String(program.is_active) === '1' || program.is_active === 1 || program.is_active === true;
        const next = active ? 0 : 1;
        const r = await Swal.fire({ icon: next ? 'question' : 'warning', title: `${next? 'Activate':'Deactivate'} Program?`, text: `Are you sure you want to ${next? 'activate':'deactivate'} this program?`, showCancelButton:true, confirmButtonText: next? 'Activate':'Deactivate', cancelButtonText:'Cancel', customClass:{ popup:'swal2-custom-popup', actions:'d-flex gap-2', confirmButton:'btn btn-success px-3', cancelButton:'btn btn-secondary px-3' }, buttonsStyling:false, reverseButtons:true });
        if (!r.isConfirmed) return;
        try {
            await setProgramStatusApi(id, next);
            await loadData();
            Swal.fire({ icon: 'success', title: next ? 'Activated' : 'Deactivated', text: `Program has been ${next ? 'activated' : 'deactivated'}.`, timer: 1500, showConfirmButton: false, toast: true, position: 'top-end' });
        } catch (e) { Swal.fire({ icon: 'error', title: 'Action failed', text: (e?.response?.data?.message || e.message || 'Unknown error') }); }
	} else if (action === 'delete') {
		const ok = await Swal.fire({
			icon: 'warning',
			title: 'Delete Program?',
			text: 'This action cannot be undone. Are you sure you want to delete this program?',
			showCancelButton: true,
			confirmButtonText: 'Yes, Delete',
			cancelButtonText: 'Cancel',
			customClass: { popup: 'swal2-custom-popup', confirmButton: 'btn btn-danger px-3', cancelButton: 'btn btn-secondary px-3 me-2' },
			buttonsStyling: false,
			reverseButtons: true
		});
		if (ok.isConfirmed) {
			try {
				await deleteProgramApi(id);
				await loadData();
				Swal.fire({ 
					icon: 'success', 
					title: 'Deleted!',
					text: 'Program has been deleted successfully',
					timer: 2000, 
					showConfirmButton: false,
					timerProgressBar: true,
					customClass: {
						popup: 'swal2-custom-popup'
					}
				});
			} catch (e) {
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
			text: 'Program data has been updated successfully.',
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
			text: 'Failed to refresh course data. Please try again.',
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

async function loadData() {
    let metaRes = {}, listRes = {}, statsRes = {};
    try { metaRes = await programsMetaApi(); } catch {}
    try { listRes = await listProgramsApi(); } catch (e) { console.error('Programs list failed', e); }
    try { statsRes = await programsStatsApi(); } catch (e) { console.error('Programs stats failed', e); }
    departments = metaRes?.data?.departments || metaRes?.departments || [];
    if (listRes && listRes.success === false && listRes.message) {
        try { Swal.fire({ icon: 'error', title: 'Load Programs Failed', text: listRes.message }); } catch {}
    }
    programs = Array.isArray(listRes?.data) ? listRes.data : (Array.isArray(listRes) ? listRes : []);
	fillDepartmentsSelect();
	applyFilters();
    try {
        document.getElementById('statTotalPrograms').textContent = (statsRes?.data?.total ?? 0);
        // Departments count from meta
        document.getElementById('statDepartments').textContent = departments.length ?? 0;
        const activeEl = document.getElementById('statActivePrograms');
        const inactiveEl = document.getElementById('statInactivePrograms');
        if (activeEl) activeEl.textContent = (statsRes?.data?.active ?? 0);
        if (inactiveEl) inactiveEl.textContent = (statsRes?.data?.inactive ?? 0);
    } catch {}
}

function exportCsv(rows) {
	const headers = ['Code','Program Name','Department'];
	const csv = [headers.join(',')].concat(rows.map(r => [r.program_code, r.program_name, r.department_name].map(v => '"' + (v ?? '').toString().replaceAll('"','""') + '"').join(','))).join('\n');
	downloadBlob(csv, 'text/csv;charset=utf-8;', 'programs.csv');
}

function exportXls(rows) {
	let html = '<table><thead><tr><th>Code</th><th>Program Name</th><th>Department</th></tr></thead><tbody>' +
		rows.map(r => `<tr><td>${r.program_code || ''}</td><td>${r.program_name || ''}</td><td>${r.department_name || ''}</td></tr>`).join('') +
		'</tbody></table>';
	downloadBlob(html, 'application/vnd.ms-excel', 'programs.xls');
}

function exportDoc(rows) {
	let html = '<html><body><table border="1" cellspacing="0" cellpadding="4"><thead><tr><th>Code</th><th>Program Name</th><th>Department</th></tr></thead><tbody>' +
		rows.map(r => `<tr><td>${r.program_code || ''}</td><td>${r.program_name || ''}</td><td>${r.department_name || ''}</td></tr>`).join('') +
		'</tbody></table></body></html>';
	downloadBlob(html, 'application/msword', 'programs.doc');
}

function exportPdf(rows) {
	const { jsPDF } = window.jspdf;
	const doc = new jsPDF({ unit: 'pt', format: 'a4' });
	doc.setFontSize(14);
	doc.text('Programs', 40, 40);
	doc.autoTable({
		startY: 60,
		head: [['Code','Program Name','Department']],
		body: rows.map(r => [r.program_code || '', r.program_name || '', r.department_name || ''])
	});
	doc.save('programs.pdf');
}

function downloadBlob(content, mime, filename) {
	const blob = new Blob([content], { type: mime });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	URL.revokeObjectURL(url);
}

function bindEvents() {
	document.getElementById('filterDepartment').addEventListener('change', applyFilters);
	const courseSel = document.getElementById('filterCourse');
	if (courseSel) courseSel.addEventListener('change', applyFilters);
	document.getElementById('programsSearchInput').addEventListener('input', applyFilters);
	const statusSel = document.getElementById('filterStatus');
	if (statusSel) statusSel.addEventListener('change', applyFilters);
	document.getElementById('refreshBtn').addEventListener('click', refreshData);
	document.getElementById('programsPageSize').addEventListener('change', () => { page = 1; renderTable(); });
	document.getElementById('programsPrevPage').addEventListener('click', () => { if (page > 1) { page--; renderTable(); } });
	document.getElementById('programsNextPage').addEventListener('click', () => {
		const maxPage = Math.ceil(filtered.length / pageSize) || 1;
		if (page < maxPage) { page++; renderTable(); }
	});
	document.getElementById('btnAddProgram').addEventListener('click', openAddModal);
	document.getElementById('saveProgramBtn').addEventListener('click', saveProgram);
	document.querySelector('#programsTable tbody').addEventListener('click', handleActionClick);
	document.getElementById('btnExportPrograms').addEventListener('click', async () => {
		const { value: type } = await Swal.fire({
			title: 'Export Programs',
			input: 'select',
			inputOptions: { csv: 'CSV', xls: 'Excel (.xls)', doc: 'Word (.doc)', pdf: 'PDF (.pdf)' },
			inputValue: 'csv',
			showCancelButton: true,
			confirmButtonText: 'Export',
			cancelButtonText: 'Cancel',
			customClass: { popup: 'swal2-custom-popup', confirmButton: 'btn btn-success px-3 me-2', cancelButton: 'btn btn-secondary px-3' },
			buttonsStyling: false
		});
		if (!type) return;
		if (type === 'csv') return exportCsv(filtered);
		if (type === 'xls') return exportXls(filtered);
		if (type === 'doc') return exportDoc(filtered);
		if (type === 'pdf') return exportPdf(filtered);
	});
	UsersProfileManager.bindLogout('logoutBtn');
	bindSorting();
}

(async function init() {
	// Initialize session timeout
	const sessionTimeout = new window.SessionTimeoutManager();
	// Enforce session on masterfiles pages
	try { const sc = new SessionChecker(); await sc.init(); } catch {}
	
	// Initialize sidebar manager after DOM is ready
	setTimeout(() => {
		const sidebarManager = new SidebarManager();
		console.log('SidebarManager initialized for programs page');
	}, 50);
	
	await initHeaderSidebarProfile();
	bindEvents();
	await loadData();
})();

function onLogoutConfirm(e) {
	e.preventDefault();
	Swal.fire({
		title: 'Log Out?',
		text: 'You will be signed out of your session. Are you sure you want to continue?',
		icon: 'question',
		showCancelButton: true,
		confirmButtonText: 'Yes, Log Out',
		cancelButtonText: 'Cancel',
		customClass: { popup: 'swal2-custom-popup', confirmButton: 'btn btn-primary px-3', cancelButton: 'btn btn-secondary px-3 me-2' },
		buttonsStyling: false,
		reverseButtons: true
	}).then(async (r) => {
		if (!r.isConfirmed) return;
		try { await apiService.post('auth/logout.php', {}); } catch {}
		window.location.href = '../auth/login.html';
	});
}


