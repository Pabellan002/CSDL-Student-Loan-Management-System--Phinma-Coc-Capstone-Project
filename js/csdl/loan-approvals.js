let approvalsTable = null;
let approvalsData = [];
let filteredData = [];
let statusOptions = [];
let stepOptions = [];
let sessionTimeout = null;

// Pagination variables (matching working pattern)
let currentPage = 1;
let pageSize = 25;

document.addEventListener('DOMContentLoaded', async () => {
	// Initialize session timeout
	sessionTimeout = new SessionTimeoutManager();
	
	await initializeMeta();
	await loadApprovals();
	bindEvents();
});

async function initializeMeta() {
	try {
		const [statusRes, stepsRes] = await Promise.all([
			axios.get('../../api/csdl/loan-approvals.php?action=statuses'),
			axios.get('../../api/csdl/loan-approvals.php?action=steps')
		]);
		statusOptions = statusRes.data?.data || [];
		stepOptions = stepsRes.data?.data || [];

		fillSelect('filterStatus', [{ id: '', name: 'All Statuses' }, ...statusOptions.map(s => ({ id: s.status_id, name: s.status_name }))]);
		fillSelect('filterStep', [{ id: '', name: 'All Steps' }, ...stepOptions.map(s => ({ id: s.step_id, name: s.step_name }))]);
		fillSelect('modalStatus', statusOptions.map(s => ({ id: s.status_id, name: s.status_name })));
	} catch (err) {
		console.error('initializeMeta failed', err);
		Swal.fire('Error', 'Failed to load approval metadata.', 'error');
	}
}

function fillSelect(id, options) {
	const el = document.getElementById(id);
	el.innerHTML = '';
	options.forEach(opt => {
		const o = document.createElement('option');
		o.value = opt.id;
		o.textContent = opt.name;
		el.appendChild(o);
	});
}

async function loadApprovals() {
	try {
		const params = new URLSearchParams();
		const step = document.getElementById('filterStep').value;
		const status = document.getElementById('filterStatus').value;
		const date = document.getElementById('filterDate').value;
		const q = document.getElementById('searchInput').value.trim();
		if (step) params.set('step_id', step);
		if (status) params.set('status_id', status);
		if (date) params.set('date', date);
		if (q) params.set('q', q);

		const res = await axios.get('../../api/csdl/loan-approvals.php?action=list&' + params.toString());
		approvalsData = res.data?.data || [];
		filteredData = [...approvalsData]; // Copy for pagination
		const totalApprovalsEl = document.getElementById('totalApprovals');
		if (totalApprovalsEl) {
			totalApprovalsEl.textContent = `${approvalsData.length} approvals`;
			totalApprovalsEl.className = 'badge bg-success-subtle text-success border';
		}
		updateStats(approvalsData);
		renderTable();
	} catch (err) {
		console.error('loadApprovals failed', err);
		Swal.fire('Error', 'Failed to load approvals.', 'error');
	}
}

// Refresh with toast notification
async function refreshApprovals() {
	try {
		await loadApprovals();
		// Show success toast
		Swal.fire({
			icon: 'success',
			title: 'Refreshed',
			text: 'Approvals data has been refreshed successfully.',
			timer: 2000,
			showConfirmButton: false,
			toast: true,
			position: 'top-end'
		});
	} catch (err) {
		console.error('refreshApprovals failed', err);
		Swal.fire({
			icon: 'error',
			title: 'Error',
			text: 'Failed to refresh approvals data.',
			timer: 2000,
			showConfirmButton: false,
			toast: true,
			position: 'top-end'
		});
	}
}

// Render table (matching working pattern from employees/students)
function renderTable(dataToRender = null) {
	const tbody = document.querySelector('#approvalsTable tbody');
	if (!tbody) return;
	
	// Use provided data or calculate pagination from filteredData
	let pageData;
	if (dataToRender) {
		pageData = dataToRender;
	} else {
		pageSize = parseInt(document.getElementById('approvalsPageSize')?.value || '25', 10);
		const max = Math.max(1, Math.ceil(filteredData.length / pageSize));
		if (currentPage > max) currentPage = max;
		const start = (currentPage - 1) * pageSize;
		pageData = filteredData.slice(start, start + pageSize);
		
		// Update page info (matching employees format)
		const info = document.getElementById('approvalsPageInfo');
		if (info) info.textContent = `${filteredData.length === 0 ? 0 : start + 1}-${Math.min(start + pageSize, filteredData.length)} of ${filteredData.length}`;
	}
	
	// Render the table rows
	tbody.innerHTML = '';
	for (const row of pageData) {
		const tr = document.createElement('tr');
		tr.innerHTML = `
			<td><input type="checkbox" class="form-check-input" value="${row.approval_id}"></td>
			<td>
				<div class="d-flex align-items-center">
					<i class="bi bi-file-earmark-text text-success me-2"></i>
					<span class="fw-bold text-primary">${escapeHtml(row.loan_application_no || '')}</span>
				</div>
			</td>
			<td>${escapeHtml(row.student_full_name || '')}</td>
			<td>${escapeHtml(row.step_name || '')}</td>
			<td>${escapeHtml(row.status_name || '')}</td>
			<td>${escapeHtml(row.processed_by_name || '')}</td>
			<td>${row.approval_date_processed ? new Date(row.approval_date_processed).toLocaleString() : ''}</td>
			<td class="text-center">
				<div class="dropdown d-inline-block">
					<button class="btn btn-sm btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false" style="min-width: 40px;">
						<i class="bi bi-three-dots-vertical"></i>
					</button>
					<ul class="dropdown-menu dropdown-menu-end">
						<li><a class="dropdown-item" href="#" data-action="process" data-id="${row.approval_id}"><i class="bi bi-pencil-square me-2"></i>Process</a></li>
						<li><a class="dropdown-item" href="#" data-action="view" data-id="${row.approval_id}"><i class="bi bi-eye me-2"></i>View Details</a></li>
						<li><hr class="dropdown-divider"></li>
						<li><a class="dropdown-item" href="#" data-action="timeline" data-id="${row.approval_id}"><i class="bi bi-clock-history me-2"></i>Timeline</a></li>
					</ul>
				</div>
			</td>
		`;
		tbody.appendChild(tr);
	}
}

function updateStats(rows) {
	const pending = rows.filter(r => Number(r.approval_status_id) === 1).length;
	const approvedToday = rows.filter(r => Number(r.approval_status_id) === 3 && isToday(r.approval_date_processed)).length;
	const declinedToday = rows.filter(r => Number(r.approval_status_id) === 4 && isToday(r.approval_date_processed)).length;
	const processed = rows.filter(r => r.approval_date_processed).length;
	const elPending = document.getElementById('statPending');
	const elApproved = document.getElementById('statApprovedToday');
	const elDeclined = document.getElementById('statDeclinedToday');
	const elProcessed = document.getElementById('statProcessed');
	if (elPending) elPending.textContent = pending;
	if (elApproved) elApproved.textContent = approvedToday;
	if (elDeclined) elDeclined.textContent = declinedToday;
	if (elProcessed) elProcessed.textContent = processed;
}

function isToday(ts) {
	if (!ts) return false;
	const d = new Date(ts);
	const now = new Date();
	return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}


function bindEvents() {
	document.getElementById('filterStep').addEventListener('change', () => { currentPage = 1; loadApprovals(); });
	document.getElementById('filterStatus').addEventListener('change', () => { currentPage = 1; loadApprovals(); });
	document.getElementById('filterDate').addEventListener('change', () => { currentPage = 1; loadApprovals(); });
	document.getElementById('searchInput').addEventListener('input', debounce(() => { currentPage = 1; loadApprovals(); }, 300));
	document.getElementById('refreshApprovalsBtn').addEventListener('click', refreshApprovals);
	document.getElementById('exportApprovalsBtn').addEventListener('click', exportApprovals);
	document.getElementById('approvalsTable').addEventListener('click', onTableClick);
	
	// Pagination events (exactly like employees/students)
	const pageSizeSel = document.getElementById('approvalsPageSize');
	const prevBtn = document.getElementById('approvalsPrevPage');
	const nextBtn = document.getElementById('approvalsNextPage');
	
	if (pageSizeSel) pageSizeSel.addEventListener('change', () => { 
		pageSize = parseInt(pageSizeSel.value); 
		currentPage = 1; 
		renderTable(); 
	});
	if (prevBtn) prevBtn.addEventListener('click', () => { 
		if (currentPage > 1) { 
			currentPage--; 
			renderTable(); 
		}
	});
	if (nextBtn) nextBtn.addEventListener('click', () => { 
		const max = Math.max(1, Math.ceil(filteredData.length / pageSize)); 
		if (currentPage < max) { 
			currentPage++; 
			renderTable(); 
		}
	});
}

function onTableClick(e) {
	const actionEl = e.target.closest('[data-action]');
	if (!actionEl) return;
	const id = actionEl.getAttribute('data-id');
	const action = actionEl.dataset.action;
	
	switch(action) {
		case 'process':
			openProcessModal(id);
			break;
		case 'view':
			viewApprovalDetails(id);
			break;
		case 'timeline':
			showApprovalTimeline(id);
			break;
	}
}

function openProcessModal(approvalId) {
	const modalEl = document.getElementById('approvalModal');
	const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
	modalEl.dataset.id = approvalId;
	document.getElementById('modalAmount').value = '';
	document.getElementById('modalRemarks').value = '';
	// default to Approved if exists
	const approved = statusOptions.find(s => s.status_name?.toLowerCase() === 'approved');
	if (approved) document.getElementById('modalStatus').value = approved.status_id;
	const saveBtn = document.getElementById('modalSaveBtn');
	saveBtn.onclick = async () => {
		await saveApproval(approvalId);
		modal.hide();
	};
	modal.show();
}

async function saveApproval(approvalId) {
	try {
		const payload = {
			approval_id: approvalId,
			status_id: Number(document.getElementById('modalStatus').value) || null,
			amount_approved: document.getElementById('modalAmount').value || null,
			remarks: document.getElementById('modalRemarks').value || null
		};
		const res = await axios.post('../../api/csdl/loan-approvals.php?action=process', payload);
		if (res.data?.success) {
			Swal.fire({ icon: 'success', title: 'Saved', text: 'Approval updated successfully', timer: 1200, showConfirmButton: false });
			await loadApprovals();
		} else {
			throw new Error(res.data?.message || 'Save failed');
		}
	} catch (err) {
		console.error('saveApproval failed', err);
		Swal.fire('Error', err.message || 'Failed to save approval.', 'error');
	}
}

// Export approvals data
function exportApprovals() {
	if (approvalsData.length === 0) {
		Swal.fire('No Data', 'No approvals data to export.', 'info');
		return;
	}

	const headers = ['Control No', 'Student', 'Step', 'Status', 'Processed By', 'Processed At'];
	const csvData = approvalsData.map(row => [
		row.loan_application_no || '',
		row.student_full_name || '',
		row.step_name || '',
		row.status_name || '',
		row.processed_by_name || '',
		row.approval_date_processed ? new Date(row.approval_date_processed).toLocaleString() : ''
	]);

	const csv = [headers.join(','), ...csvData.map(row => row.map(cell => `"${cell}"`).join(','))].join('\n');
	
	// Create and download CSV file
	const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
	const link = document.createElement('a');
	const url = URL.createObjectURL(blob);
	link.setAttribute('href', url);
	link.setAttribute('download', `loan_approvals_${new Date().toISOString().split('T')[0]}.csv`);
	link.style.visibility = 'hidden';
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
}

// View approval details (placeholder)
function viewApprovalDetails(approvalId) {
	Swal.fire('Info', 'View details functionality will be implemented soon.', 'info');
}

// Show approval timeline (placeholder)
function showApprovalTimeline(approvalId) {
	Swal.fire('Info', 'Timeline functionality will be implemented soon.', 'info');
}

function debounce(fn, wait) {
	let t;
	return (...args) => {
		clearTimeout(t);
		t = setTimeout(() => fn.apply(null, args), wait);
	};
}

function escapeHtml(str) {
	return String(str).replace(/[&<>"]+/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[s]));
}


