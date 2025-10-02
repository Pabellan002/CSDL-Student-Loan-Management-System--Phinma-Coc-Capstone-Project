import apiService from '../services/apiService.js';
import SessionChecker from '../auth/sessionChecker.js';
import { listEmployeesApi, employeesStatsApi, employeesMetaApi, createEmployeeApi, updateEmployeeApi, deleteEmployeeApi, exportEmployees, setEmployeeStatusApi } from '../modules/csdl/employeesService.js';
import UsersProfileManager from '../modules/csdl/usersProfileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionTimeout.js
import { escapeHtml } from '../modules/csdl/usersUiHelpers.js';

let userModal;
let allUsers = [];
let filteredUsers = [];
let pageSize = 25;
let currentPage = 1;
let sortKey = '';
let sortDir = 'asc';

document.addEventListener('DOMContentLoaded', async () => {
    // Enforce session on masterfiles pages
    try { const sc = new SessionChecker(); await sc.init(); } catch {}
    // Initialize session timeout
    const sessionTimeout = new SessionTimeoutManager();
    
    // Initialize sidebar manager
    const sidebarManager = new SidebarManager();
    console.log('SidebarManager initialized for users page');
    
    userModal = new bootstrap.Modal(document.getElementById('userModal'));
    document.getElementById('btnAddUser').addEventListener('click', onAddUser);
    document.getElementById('refreshBtn').addEventListener('click', refreshData);
    document.getElementById('saveUserBtn').addEventListener('click', saveUser);
    
    // Add password toggle event listener
    const togglePasswordBtn = document.getElementById('togglePassword');
    if (togglePasswordBtn) {
        togglePasswordBtn.addEventListener('click', togglePasswordVisibility);
    }
    // Logout handled by UsersProfileManager.bindLogout below
    // Sidebar minimize is now handled by SidebarManager
    await UsersProfileManager.setCurrentUserProfile();
    UsersProfileManager.bindLogout('logoutBtn');
    await loadMeta();
    await loadUsers();
    await loadStats();
    // Notifications are handled via Web Push; polling removed

    // Filters & search
    const roleSel = document.getElementById('filterRole');
    const campusSel = document.getElementById('campusFilter');
    const statusSel = document.getElementById('statusFilter');
    const searchInput = document.getElementById('usersSearchInput');
    const pageSizeSel = document.getElementById('pageSizeSelect');
    const prevBtn = document.getElementById('usersPrevPage');
    const nextBtn = document.getElementById('usersNextPage');
    const exportBtn = document.getElementById('btnExportUsers');
    if (roleSel) roleSel.addEventListener('change', applyFilters);
    if (campusSel) campusSel.addEventListener('change', applyFilters);
    if (statusSel) statusSel.addEventListener('change', applyFilters);
    if (searchInput) searchInput.addEventListener('input', applyFilters);
    if (pageSizeSel) pageSizeSel.addEventListener('change', () => { pageSize = parseInt(pageSizeSel.value); currentPage = 1; renderUsers(); });
    if (prevBtn) prevBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderUsers(); }});
    if (nextBtn) nextBtn.addEventListener('click', () => { const max = Math.max(1, Math.ceil(filteredUsers.length / pageSize)); if (currentPage < max) { currentPage++; renderUsers(); }});
    // Backward compatibility if old export button exists
    if (exportBtn) exportBtn.addEventListener('click', onExportClick);
    // New Import/Export chooser
    document.getElementById('importExportBtn')?.addEventListener('click', onImportExportClick);
    document.getElementById('employeesCsvInput')?.addEventListener('change', onCsvFileSelected);

    // Edit from view modal
    document.getElementById('editUserFromView')?.addEventListener('click', () => {
        if (window.currentViewUser) {
            bootstrap.Modal.getInstance(document.getElementById('viewUserModal')).hide();
            editUserRow(window.currentViewUser.employee_id);
        }
    });

    // Sortable headers
    document.querySelectorAll('#usersTable thead th.sortable').forEach(th => {
        th.addEventListener('click', () => {
            const key = th.getAttribute('data-sort');
            if (sortKey === key) {
                sortDir = sortDir === 'asc' ? 'desc' : 'asc';
            } else {
                sortKey = key; sortDir = 'asc';
            }
            document.querySelectorAll('#usersTable thead th.sortable').forEach(h => h.classList.remove('sort-asc','sort-desc'));
            th.classList.add(sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
            renderUsers();
        });
    });


});

async function loadUsers() {
    try {
        const response = await listEmployeesApi();
        if (!response || !response.success) throw new Error('Failed to load users');
        allUsers = response.data || [];
        buildFilterOptions(allUsers);
        applyFilters();
    } catch (e) {
        console.error(e);
        Swal.fire('Error', 'Failed to load users', 'error');
    }
}

async function refreshData() {
    const refreshBtn = document.getElementById('refreshBtn');
    const originalContent = refreshBtn?.innerHTML;
    
    // Show loading state
    if (refreshBtn) {
        refreshBtn.disabled = true;
        refreshBtn.innerHTML = '<i class="bi bi-arrow-clockwise spin me-1"></i>Refreshing...';
    }
    
    try {
        await loadMeta();
        await loadUsers();
        await loadStats();
        
        // Show success message
        Swal.fire({
            icon: 'success',
            title: 'Data Refreshed!',
            text: 'Staff data has been updated successfully.',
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
            text: 'Failed to refresh staff data. Please try again.',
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

async function loadStats() {
    // Compute stats from currently loaded users to ensure accuracy with the list
    try {
        const total = allUsers.length;
        const roleCounts = allUsers.reduce((acc, u) => {
            const role = (u.role_name || '').toUpperCase();
            if (role === 'CSDL') acc.csdl++;
            else if (role === 'ASSESSMENT') acc.assessment++;
            else if (role === 'FINANCE') acc.finance++;
            else if (role === 'COO') acc.coo++;
            return acc;
        }, { csdl: 0, assessment: 0, finance: 0, coo: 0 });

        setText('statTotalUsers', total);
        const active = allUsers.filter(u => u.account_status_id == 1).length;
        const inactive = total - active;
        setText('statActiveEmployees', active);
        setText('statInactiveEmployees', inactive);

        // Update total count badge
        const totalCountEl = document.getElementById('totalCount');
        if (totalCountEl) {
            totalCountEl.textContent = `${total} employee${total !== 1 ? 's' : ''}`;
        }
    } catch (error) {
        console.error('Error computing stats:', error);
    }
}

// moved to usersProfileManager.js

// moved to usersUiHelpers.js

// moved to usersNotificationManager.js

// moved to usersProfileManager.js

async function loadMeta() {
    try {
        const response = await employeesMetaApi();
        if (response && response.success) {
            const data = response.data || {};
            console.log('Meta data loaded:', data);
            fillSelect('role_id', data.roles);
            fillSelect('gender_id', data.genders);
            fillSelect('campus_id', data.campuses);
            // Populate Campus filter
            const campusSel = document.getElementById('campusFilter');
            if (campusSel) {
                campusSel.innerHTML = '<option value="">All Campuses</option>' + (data.campuses||[]).map(c => `<option value="${c.id}">${c.campus_name}</option>`).join('');
            }
            // Ensure All Departments option exists by default; role filter populated from users list below as well
        }
    } catch (error) {
        console.error('Error loading meta:', error);
    }
}

function fillSelect(id, items, valueKey = 'id') {
    const sel = document.getElementById(id);
    if (!sel) return;
    
    sel.innerHTML = '';
    (items || []).forEach(it => {
        const opt = document.createElement('option');
        const v = it[valueKey] ?? it[Object.keys(it)[0]];
        opt.value = v;
        opt.textContent = it.role_name || it.gender_name || it.status_name || it.department_name || it.program_name || it.campus_name || v;
        sel.appendChild(opt);
    });
}

function onAddUser() {
    document.getElementById('userModalTitle').textContent = 'Add Employee';
    document.getElementById('userForm').reset();
    document.getElementById('employee_id').value = '';
    // Show password field for add mode
    const passwordRow = document.getElementById('passwordRow');
    if (passwordRow) {
        passwordRow.style.display = 'block';
        passwordRow.classList.remove('d-none');
    }
    // Default password mirrors Employee ID as user types
    const passwordField = document.getElementById('password');
    const schoolIdField = document.getElementById('school_id');
    passwordField.readOnly = true;
    passwordField.style.backgroundColor = '#f8f9fa';
    passwordField.style.cursor = 'not-allowed';
    passwordField.value = schoolIdField?.value || '';
    if (schoolIdField) {
        // Rebind input listener to mirror value
        schoolIdField.addEventListener('input', () => {
            passwordField.value = schoolIdField.value.trim();
        }, { passive: true });
    }
    // Reset password visibility to hidden
    passwordField.type = 'password';
    document.getElementById('passwordToggleIcon').className = 'bi bi-eye';
    
    // Ensure toggle button event listener is bound
    const toggleBtn = document.getElementById('togglePassword');
    if (toggleBtn) {
        // Remove any existing listeners and add new one
        toggleBtn.replaceWith(toggleBtn.cloneNode(true));
        document.getElementById('togglePassword').addEventListener('click', togglePasswordVisibility);
    }
    
    // ensure campus resets
    const cSel = document.getElementById('campus_id');
    if (cSel) cSel.value = '';
    setFormReadOnly(false);
    userModal.show();
}

function onRowAction(e) {
    e.preventDefault();
    const id = parseInt(e.currentTarget.getAttribute('data-id'));
    const action = e.currentTarget.getAttribute('data-action');
    if (action === 'edit') {
        editUserRow(id);
    } else if (action === 'delete') {
        deleteUserConfirm(id);
    } else if (action === 'toggle_status') {
        const status = parseInt(e.currentTarget.getAttribute('data-status'));
        toggleStatusConfirm(id, status);
    }
}

function statusLabel(id) {
    if (id == 1) return 'Active';
    if (id == 0) return 'Inactive';
    return 'Unknown';
}

function buildFilterOptions(users) {
    // Departments (Roles)
    const roleSel = document.getElementById('filterRole');
    if (roleSel) {
        const unique = [...new Map(users.map(u => [u.role_id, u.role_name])).entries()].map(([id, name]) => ({ id, name }));
        roleSel.innerHTML = '<option value="">All Departments</option>' + unique.map(r => `<option value="${r.id}">${escapeHtml(r.name)}</option>`).join('');
    }
}

function applyFilters() {
    const roleVal = (document.getElementById('filterRole')?.value || '').trim();
    const campusVal = (document.getElementById('campusFilter')?.value || '').trim();
    const statusVal = (document.getElementById('statusFilter')?.value || '').trim();
    const q = (document.getElementById('usersSearchInput')?.value || '').toLowerCase();

    filteredUsers = allUsers.filter(u => {
        if (roleVal && String(u.role_id) !== roleVal) return false;
        if (campusVal && String(u.campus_id) !== campusVal) return false;
        if (statusVal !== '' && String(u.account_status_id) !== statusVal) return false;
        
        if (q) {
            const hay = `${u.school_id} ${u.full_name} ${u.role_name} ${u.gender_name} ${u.email || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });
    
    currentPage = 1;
    renderUsers();
}

function renderUsers() {
    const tbody = document.querySelector('#usersTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    // Sorting
    let items = [...filteredUsers];
    if (sortKey) {
        items.sort((a, b) => {
            const av = (a[sortKey] ?? '').toString().toLowerCase();
            const bv = (b[sortKey] ?? '').toString().toLowerCase();
            if (av < bv) return sortDir === 'asc' ? -1 : 1;
            if (av > bv) return sortDir === 'asc' ? 1 : -1;
            return 0;
        });
    }

    const max = Math.max(1, Math.ceil(items.length / pageSize));
    if (currentPage > max) currentPage = max;
    const start = (currentPage - 1) * pageSize;
    const pageItems = items.slice(start, start + pageSize);

    // Show empty state if no items
    if (pageItems.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-muted py-5">
                    <div class="d-flex flex-column align-items-center">
                        <i class="bi bi-person-badge fs-1 text-muted mb-3"></i>
                        <h6 class="text-muted mb-2">No Employees Found</h6>
                        <p class="text-muted small mb-3">Start by adding your first employee or adjust your filters</p>
                        <button class="btn btn-success btn-sm" id="btnAddUserEmpty">
                            <i class="bi bi-plus-lg me-1"></i>
                            Add First Employee
                        </button>
                    </div>
                </td>
            </tr>
        `;
        
        // Add event listener for empty state button
        const addBtn = document.getElementById('btnAddUserEmpty');
        if (addBtn) {
            addBtn.addEventListener('click', onAddUser);
        }
        return;
    }

    pageItems.forEach(u => {
        const tr = document.createElement('tr');
        tr.classList.add('align-middle');
        tr.style.cursor = 'pointer';
        tr.addEventListener('click', (e) => {
            if (e.target.closest('.dropdown') || e.target.closest('button')) return;
            viewUserDetails(u);
        });
        tr.innerHTML = `
            <td>${u.school_id ?? ''}</td>
            <td>${escapeHtml(u.full_name)}</td>
            <td>${escapeHtml(u.role_name)}</td>
            <td>${escapeHtml(u.gender_name)}</td>
            <td>${escapeHtml(u.campus_name ?? '')}</td>
            <td>${escapeHtml(u.email ?? '')}</td>
                            <td><span class="badge bg-${u.account_status_id==1?'success':'secondary'}">${statusLabel(u.account_status_id)}</span></td>
            <td class="text-center">
                <div class="dropdown d-inline-block">
                    <button class="btn btn-sm btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false" style="min-width: 40px;">
                        <i class="bi bi-three-dots-vertical"></i>
                    </button>
                    <ul class="dropdown-menu dropdown-menu-end">
                        <li><a class="dropdown-item" href="#" data-id="${u.employee_id}" data-action="edit"><i class="bi bi-pencil me-2"></i>Edit</a></li>
                        <li><a class="dropdown-item" href="#" data-id="${u.employee_id}" data-status="${u.account_status_id==1?0:1}" data-action="toggle_status"><i class="bi ${u.account_status_id==1?'bi-pause-circle':'bi-play-circle'} me-2"></i>${u.account_status_id==1?'Deactivate':'Reactivate'}</a></li>
                        <li><hr class="dropdown-divider"></li>
                        <li><a class="dropdown-item text-danger" href="#" data-id="${u.employee_id}" data-action="delete"><i class="bi bi-trash me-2"></i>Delete</a></li>
                    </ul>
                </div>
            </td>`;
        tbody.appendChild(tr);
    });

    tbody.querySelectorAll('[data-action]').forEach(el => el.addEventListener('click', (e)=>{ e.preventDefault(); e.stopPropagation(); onRowAction(e); }));

    const info = document.getElementById('usersPageInfo');
    if (info) info.textContent = `${items.length === 0 ? 0 : start + 1}-${Math.min(start + pageSize, items.length)} of ${items.length}`;
}

async function editUserRow(id) {
    // load list then find (for simplicity)
    const response = await apiService.get('csdl/employees.php?action=list');
    const u = (response.data || []).find(x => x.employee_id == id);
    if (!u) return;
    document.getElementById('userModalTitle').textContent = 'Edit Employee';
    document.getElementById('employee_id').value = u.employee_id;
    setValue('school_id', u.school_id);
    setValue('role_id', u.role_id);
    // account_status_id hidden from modal; server defaults to Active
    setValue('first_name', u.first_name);
    setValue('middle_name', u.middle_name || '');
    setValue('last_name', u.last_name);
    setValue('gender_id', u.gender);
    setValue('date_of_birth', u.date_of_birth || '');
    setValue('email', u.email || '');
    setValue('contact_number', u.contact_number || '');
    // Hide password field completely for edit mode
    const passwordRow = document.getElementById('passwordRow');
    if (passwordRow) {
        passwordRow.style.display = 'none';
    }
    setValue('campus_id', u.campus_id || '');
    setFormReadOnly(false);
    userModal.show();
}

function viewUserDetails(u) {
    // Populate the new view modal
    document.getElementById('viewUserAvatar').src = `https://ui-avatars.com/api/?name=${encodeURIComponent(u.full_name||'User')}&background=198754&color=fff&size=120`;
    document.getElementById('viewUserFullName').textContent = u.full_name || 'N/A';
    document.getElementById('viewUserRole').textContent = u.role_name || 'N/A';
    document.getElementById('viewUserSchoolId').textContent = u.school_id || 'N/A';
    
    // Set status badge
    const statusBadge = document.getElementById('viewUserStatus');
    if (u.account_status_id == 1) {
        statusBadge.className = 'badge bg-success rounded-pill';
        statusBadge.innerHTML = '<i class="bi bi-check-circle me-1"></i>Active';
    } else {
        statusBadge.className = 'badge bg-secondary rounded-pill';
        statusBadge.innerHTML = '<i class="bi bi-pause-circle me-1"></i>Inactive';
    }
    
    // Personal Information
    document.getElementById('viewUserFullNameText').textContent = u.full_name || '-';
    document.getElementById('viewUserGender').textContent = u.gender_name || '-';
    document.getElementById('viewUserDOB').textContent = u.date_of_birth ? new Date(u.date_of_birth).toLocaleDateString() : '-';
    
    // Contact Information
    document.getElementById('viewUserSchoolIdText').textContent = u.school_id || '-';
    const campusEl = document.getElementById('viewUserCampus');
    if (campusEl) campusEl.textContent = u.campus_name || '-';
    document.getElementById('viewUserEmail').textContent = u.email || '-';
    document.getElementById('viewUserContact').textContent = u.contact_number || '-';
    document.getElementById('viewUserAccountStatus').textContent = u.account_status_id == 1 ? 'Active' : 'Inactive';
    
    // Account Information
    document.getElementById('viewUserRoleText').textContent = u.role_name || '-';
    
    // Store current user for edit functionality
    window.currentViewUser = u;
    
    // Show the view modal with normal backdrop; allow outside click and ESC to close
    new bootstrap.Modal(document.getElementById('viewUserModal'), { backdrop: true, keyboard: true }).show();
}

function setFormReadOnly(readOnly) {
    const form = document.getElementById('userForm');
    if (!form) return;
    form.querySelectorAll('input, select, textarea').forEach(el => {
        if (el.id === 'employee_id') return; // hidden id stays enabled
        el.disabled = readOnly;
    });
    const saveBtn = document.getElementById('saveUserBtn');
    if (saveBtn) saveBtn.classList.toggle('d-none', readOnly);
}

function setValue(id, v) { const el = document.getElementById(id); if (el) el.value = v; }
function setText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }

async function saveUser() {
    const payload = collectPayload();
    if (!validateClient(payload)) return;
    try {
        let res;
        if (payload.employee_id) {
            res = await updateEmployeeApi(payload);
        } else {
            res = await createEmployeeApi(payload);
        }
        
        if (res && res.success) {
            userModal.hide();
            await loadUsers();
            Swal.fire({ 
                icon: 'success', 
                title: 'Success!', 
                text: 'Staff member saved successfully',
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
        } else {
            throw new Error(res?.message || 'Save failed');
        }
    } catch (e) {
        Swal.fire({ 
            icon: 'error', 
            title: 'Error!', 
			text: e?.response?.data?.message || e.message || 'Save failed',
			confirmButtonText: 'Close',
			customClass: { 
				popup: 'swal2-custom-popup',
				confirmButton: 'btn btn-danger px-4 py-2' 
			},
			buttonsStyling: false
        });
    }
}

function validateClient(p) {
    // basic client-side checks matching server rules
    const required = [p.school_id, p.role_id, p.first_name, p.last_name, p.gender, p.contact_number];
    if (required.some(v => !v || String(v).trim() === '')) {
        Swal.fire({ 
            icon: 'warning', 
            title: 'Missing Data', 
            text: 'Please fill in Employee ID, Department, First/Last name, Gender, and Contact Number.',
			confirmButtonText: 'OK',
			customClass: { 
				popup: 'swal2-custom-popup',
				confirmButton: 'btn btn-warning px-4 py-2' 
			},
			buttonsStyling: false
        });
        return false;
    }
    if (!/^\d{2}-\d{4}-\d{5}$/.test(p.school_id)) {
        Swal.fire({ 
            icon: 'warning', 
            title: 'Invalid Employee ID', 
            text: 'Expected format: XX-XXXX-XXXXX',
			confirmButtonText: 'OK',
			customClass: { 
				popup: 'swal2-custom-popup',
				confirmButton: 'btn btn-warning px-4 py-2' 
			},
			buttonsStyling: false
        });
        return false;
    }
    
    // Only check for duplicate school ID when creating new employees
    if (!p.employee_id) {
        console.log('Checking for duplicates for new employee:', {
            schoolId: p.school_id,
            employeeId: p.employee_id,
            allUsersCount: allUsers.length
        });
        
        const existingUser = allUsers.find(u => u.school_id === p.school_id);
        
        console.log('Found existing user:', existingUser);
        
        if (existingUser) {
        Swal.fire({ 
            icon: 'warning', 
            title: 'Duplicate Employee ID', 
            text: `Employee ID ${p.school_id} already exists for ${existingUser.full_name}.`,
			confirmButtonText: 'OK',
			customClass: { 
				popup: 'swal2-custom-popup',
				confirmButton: 'btn btn-warning px-4 py-2' 
			},
			buttonsStyling: false
        });
        return false;
        }
    }
    
    if (p.email && !/^\S+@\S+\.\S+$/.test(p.email)) {
        Swal.fire({ 
            icon: 'warning', 
            title: 'Invalid Email', 
            text: 'Please enter a valid email address.',
			confirmButtonText: 'OK',
			customClass: { 
				popup: 'swal2-custom-popup',
				confirmButton: 'btn btn-warning px-4 py-2' 
			},
			buttonsStyling: false
        });
        return false;
    }
    
    // Contact number validation - must be exactly 11 digits
    if (p.contact_number && !/^\d{11}$/.test(p.contact_number.replace(/\s/g, ''))) {
        Swal.fire({ 
            icon: 'warning', 
            title: 'Invalid Contact Number', 
            text: 'Contact number must be exactly 11 digits.',
			confirmButtonText: 'OK',
			customClass: { 
				popup: 'swal2-custom-popup',
				confirmButton: 'btn btn-warning px-4 py-2' 
			},
			buttonsStyling: false
        });
        return false;
    }
    
    // Only validate password for new employees (when employee_id is empty)
    if (!p.employee_id && (!p.password || p.password.length < 6)) {
        Swal.fire({ 
            icon: 'warning', 
            title: 'Invalid Password', 
            text: 'Password must be at least 6 characters.',
			confirmButtonText: 'OK',
			customClass: { 
				popup: 'swal2-custom-popup',
				confirmButton: 'btn btn-warning px-4 py-2' 
			},
			buttonsStyling: false
        });
        return false;
    }
    if (p.date_of_birth) {
        const d = new Date(p.date_of_birth);
        const today = new Date();
        if (isNaN(d.getTime()) || d > today) {
            Swal.fire({ 
                icon: 'warning', 
                title: 'Invalid Date of Birth', 
                text: 'DOB cannot be in the future.',
				confirmButtonText: 'OK',
				customClass: { 
					popup: 'swal2-custom-popup',
					confirmButton: 'btn btn-warning px-4 py-2' 
				},
				buttonsStyling: false
            });
            return false;
        }
    }
    return true;
}

function onExportClick(e) {
    e.preventDefault();
    Swal.fire({
        title: 'Export Staff',
        input: 'select',
        inputOptions: { csv: 'CSV', xls: 'Excel (.xls)', doc: 'Word (.doc)', pdf: 'PDF (.pdf)' },
        inputValue: 'csv',
        showCancelButton: true,
        confirmButtonText: 'Export',
        cancelButtonText: 'Cancel',
        customClass: { 
            popup: 'swal2-custom-popup',
            confirmButton: 'btn btn-success px-3 me-2',
            cancelButton: 'btn btn-secondary px-3'
        },
        buttonsStyling: false
    }).then((r) => {
        if (!r.isConfirmed) return;
        const type = r.value;
        exportEmployeesClient(type);
    });
}

// Unified Import/Export chooser
async function onImportExportClick(e){
    e?.preventDefault();
    const r = await Swal.fire({
        title:'Choose Action',
        text:'Would you like to import staff from CSV or export the current list?',
        showDenyButton:true,
        showCancelButton:true,
        confirmButtonText:'Export',
        denyButtonText:'Import',
        cancelButtonText:'Cancel',
        customClass:{ popup:'swal2-custom-popup', confirmButton:'btn btn-success px-4', denyButton:'btn btn-primary px-4 ms-2', cancelButton:'btn btn-secondary px-4 ms-2' },
        buttonsStyling:false
    });
    if (r.isDenied){
        document.getElementById('employeesCsvInput')?.click();
    } else if (r.isConfirmed){
        onExportClick(e||new Event('click'));
    }
}

// CSV selected handler
async function onCsvFileSelected(e){
    const file = e.target.files?.[0];
    if(!file) return;
    try{
        const text = await file.text();
        const rows = parseCsv(text);
        if(rows.length<=1) throw new Error('CSV appears empty.');
        const [headers, ...dataRows] = rows;
        const normalizeHeader = (h)=> String(h||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
        const headerMap = Object.fromEntries(headers.map((h,i)=>[normalizeHeader(h), i]));
        const findIdx = (aliases)=>{
            for(const a of aliases){ const k=normalizeHeader(a); if(headerMap[k]!=null) return headerMap[k]; }
            return null;
        };
        const get = (row, aliases)=>{ const i=findIdx(Array.isArray(aliases)?aliases:[aliases]); return i!=null ? (row[i]??'').toString().trim() : ''; };

        // Aliases per field to support different CSVs/DB exports
        const A = {
            employeeId: ['employee id','employee_id','employee school id','school id','school_id','id'],
            department: ['department','departments','role','role_id','employee_role_id'],
            firstName: ['first name','first_name','firstname','employee_first_name'],
            middleName: ['middle name','middle_name','middlename','employee_middle_name'],
            lastName: ['last name','last_name','lastname','employee_last_name'],
            gender: ['gender','employee_gender'],
            contact: ['contact','contact number','contact_number','employee_contact_number','mobile','mobile_number'],
            email: ['email','email address','employee_email'],
            dob: ['date of birth','date_of_birth','dob','employee_date_of_birth'],
            campus: ['campus','campus_id','employee_campus_id']
        };

        // Validate required presence (using aliases)
        const requiredFailed = [];
        if (findIdx(A.employeeId) == null) requiredFailed.push('employee id');
        if (findIdx(A.department) == null) requiredFailed.push('department');
        if (findIdx(A.firstName) == null) requiredFailed.push('firstname');
        if (findIdx(A.lastName) == null) requiredFailed.push('lastname');
        if (findIdx(A.gender) == null) requiredFailed.push('gender');
        if (findIdx(A.contact) == null) requiredFailed.push('contact');
        if (requiredFailed.length) throw new Error('Missing required columns: ' + requiredFailed.join(', '));
        const toCreate = dataRows.map(r=>({
            school_id: get(r, A.employeeId),
            role_id: findRoleIdByName(get(r, A.department)),
            campus_id: findIdx(A.campus)!=null ? findCampusIdByName(get(r, A.campus)) : undefined,
            first_name: get(r, A.firstName),
            middle_name: findIdx(A.middleName)!=null ? get(r, A.middleName) : '',
            last_name: get(r, A.lastName),
            gender: findGenderIdByName(get(r, A.gender)),
            date_of_birth: findIdx(A.dob)!=null ? parseDateFlexible(get(r, A.dob)) : '',
            email: findIdx(A.email)!=null ? get(r, A.email) : '',
            contact_number: fixContact(get(r, A.contact)),
            account_status_id: 1
        })).filter(p => p.school_id && p.role_id && p.first_name && p.last_name && p.gender && p.contact_number);

        const total = toCreate.length;
        let success=0, failed=0; const failures=[];
        Swal.fire({ title:'Importing...', html:`<div id="impProg" class="progress"><div class="progress-bar progress-bar-striped progress-bar-animated bg-success" style="width:0%"></div></div><div class="mt-2 small"><span id="impCount">0</span> / ${total}</div>`, allowOutsideClick:false, didOpen:()=>Swal.showLoading() });
        for(let i=0;i<total;i++){
            try{
                await createEmployeeApi({ ...toCreate[i], password: toCreate[i].school_id });
                success++;
            }catch(err){ console.error('Row failed', err?.response?.data || err); failed++; failures.push({ index:i+1, message: (err?.response?.data?.message||err?.message||'Unknown error') }); }
            const pct = Math.round(((i+1)/total)*100);
            const bar = document.querySelector('#impProg .progress-bar');
            const cnt = document.getElementById('impCount');
            if(bar) bar.style.width = pct + '%';
            if(cnt) cnt.textContent = String(i+1);
        }
        Swal.close();
        await loadUsers();
        const detail = failures.length ? `<div class=\"text-start mt-2\" style=\"max-height:160px;overflow:auto\">${failures.map(f=>`Row ${f.index}: ${escapeHtml(f.message)}`).join('<br>')}</div>` : '';
        Swal.fire({ icon: failed? 'warning':'success', title:'Import complete', html:`${success} imported, ${failed} failed.${detail}` });
    }catch(err){
        console.error(err);
        Swal.fire({ icon:'error', title:'Import failed', text: err?.message || 'Unknown error' });
    }finally{
        e.target.value='';
    }
}

// Shared helpers
function parseCsv(text){
    const rows=[]; let row=[]; let cur=''; let q=false;
    for(let i=0;i<text.length;i++){
        const ch=text[i];
        if(ch==='"'){
            if(q && text[i+1]==='"'){ cur+='"'; i++; }
            else { q=!q; }
        } else if(ch===',' && !q){ row.push(cur); cur=''; }
        else if((ch==='\n'||ch==='\r') && !q){ if(cur!==''||row.length){ row.push(cur); rows.push(row); row=[]; cur=''; } }
        else { cur+=ch; }
    }
    if(cur!==''||row.length){ row.push(cur); rows.push(row); }
    return rows.map(r=> r.map(c=> c.trim()));
}

function parseDateFlexible(value){
    if(!value) return '';
    const v=String(value).trim();
    if(/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    const m=v.match(/^([0-3]?\d)[\/\-]([0-1]?\d)[\/\-](\d{4})$/);
    const m2=v.match(/^([0-1]?\d)[\/\-]([0-3]?\d)[\/\-](\d{4})$/);
    let d,M,y; if(m){ d=+m[1]; M=+m[2]; y=+m[3]; } else if(m2){ M=+m2[1]; d=+m2[2]; y=+m2[3]; } else { const dt=new Date(v); if(!isNaN(dt.getTime())){ const mm=String(dt.getMonth()+1).padStart(2,'0'); const dd=String(dt.getDate()).padStart(2,'0'); const yyyy=dt.getFullYear(); return `${yyyy}-${mm}-${dd}`; } return ''; }
    return `${y}-${String(M).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}

function findRoleIdByName(name){
    const sel=document.getElementById('role_id');
    const options=[...sel?.options||[]];
    const opt=options.find(o=> o.text.trim().toLowerCase()===String(name).toLowerCase());
    return opt? opt.value : '';
}
function findGenderIdByName(name){
    const sel=document.getElementById('gender_id');
    const options=[...sel?.options||[]];
    const opt=options.find(o=> o.text.trim().toLowerCase()===String(name).toLowerCase());
    return opt? opt.value : '';
}
function findCampusIdByName(name){
    const sel=document.getElementById('campus_id');
    const options=[...sel?.options||[]];
    const opt=options.find(o=> o.text.trim().toLowerCase()===String(name).toLowerCase());
    return opt? opt.value : '';
}

function fixContact(value){
    if(!value) return '';
    const digits = String(value).replace(/\D/g,'');
    if (digits.length===10 && digits.startsWith('9')) return '0'+digits; // convert 9XXXXXXXXX to 09XXXXXXXXX
    if (digits.length===11) return digits;
    return digits; // let server validate further
}
function exportEmployeesClient(type) {
    const rows = filteredUsers || allUsers || [];
    // Human-friendly export headers (Title Case, spaces, no status column)
    const headers = [
        'Employee Id','Departments','First Name','Middle Name','Last Name',
        'Date of Birth','Gender','Contact Number','Email','Campus','Created At'
    ];
    const mapRow = (u) => [
        u.school_id ?? '',
        (u.role_name || ''),
        u.first_name ?? '',
        u.middle_name ?? '',
        u.last_name ?? '',
        u.date_of_birth ?? '',
        (u.gender_name || u.gender || ''),
        u.contact_number ?? '',
        u.email ?? '',
        (u.campus_name ?? ''),
        u.created_at ?? ''
    ];
    if (type === 'csv') {
        const csv = [headers.join(',')].concat(rows.map(r => mapRow(r).map(v => '"' + (v ?? '').toString().replaceAll('"','""') + '"').join(','))).join('\n');
        downloadBlob(csv, 'text/csv;charset=utf-8;', 'employees.csv');
        return;
    }
    if (type === 'xls') {
        let html = '<table><thead><tr>' + headers.map(h=>`<th>${h}</th>`).join('') + '</tr></thead><tbody>' +
            rows.map(r => `<tr>${mapRow(r).map(c => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
        downloadBlob(html, 'application/vnd.ms-excel', 'employees.xls');
        return;
    }
    if (type === 'doc') {
        let html = '<html><body><table border="1" cellspacing="0" cellpadding="4"><thead><tr>' + headers.map(h=>`<th>${h}</th>`).join('') + '</tr></thead><tbody>' +
            rows.map(r => `<tr>${mapRow(r).map(c => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('') + '</tbody></table></body></html>';
        downloadBlob(html, 'application/msword', 'employees.doc');
        return;
    }
    if (type === 'pdf') {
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
            doc.text('Employees Export', 40, 40);
            doc.autoTable({ 
                startY: 60, 
                head: [headers], 
                body: rows.map(mapRow),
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
                    0: { cellWidth: 80 },  // Employee Id
                    1: { cellWidth: 110 }, // Departments
                    2: { cellWidth: 100 }, // First Name
                    3: { cellWidth: 100 }, // Middle Name
                    4: { cellWidth: 100 }, // Last Name
                    5: { cellWidth: 90 },  // Date of Birth
                    6: { cellWidth: 70 },  // Gender
                    7: { cellWidth: 110 }, // Contact Number
                    8: { cellWidth: 160 }, // Email
                    9: { cellWidth: 120 }, // Campus
                    10: { cellWidth: 120 } // Created At
                },
                margin: { top: 60, right: 40, bottom: 40, left: 40 }
            });
            doc.save('employees.pdf');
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

function collectPayload() {
    const payload = {
        employee_id: document.getElementById('employee_id').value.trim(),
        school_id: document.getElementById('school_id').value.trim(),
        role_id: document.getElementById('role_id').value,
        campus_id: document.getElementById('campus_id')?.value || undefined,
        first_name: document.getElementById('first_name').value.trim(),
        middle_name: document.getElementById('middle_name').value.trim(),
        last_name: document.getElementById('last_name').value.trim(),
        gender: document.getElementById('gender_id').value,
        date_of_birth: document.getElementById('date_of_birth').value,
        email: document.getElementById('email').value.trim(),
        contact_number: document.getElementById('contact_number').value.trim(),
        password: document.getElementById('passwordRow')?.style.display === 'none' ? undefined : document.getElementById('password')?.value
    };
    
    console.log('Collected payload:', payload);
    return payload;
}

async function deleteUserConfirm(id) {
    const r = await Swal.fire({ 
        icon: 'warning',
        title: 'Delete Staff?', 
        text: 'This action cannot be undone. Are you sure you want to delete this staff member?', 
        showCancelButton: true,
        confirmButtonText: 'Yes, Delete',
        cancelButtonText: 'Cancel',
        customClass: { 
            popup: 'swal2-custom-popup',
            confirmButton: 'btn btn-danger px-4 py-2 ms-2',
            cancelButton: 'btn btn-secondary px-4 py-2 me-2'
        },
        buttonsStyling: false,
        reverseButtons: true
    });
    if (!r.isConfirmed) return;
    try {
        const res = await deleteEmployeeApi(id);
        if (res && res.success) {
            await loadUsers();
        Swal.fire({ 
            icon: 'success', 
            title: 'Deleted!', 
            text: 'Employee has been deleted successfully',
                timer: 2000,
                showConfirmButton: false,
                timerProgressBar: true,
                customClass: {
                    popup: 'swal2-custom-popup'
                }
            });
        } else {
            throw new Error(res?.message || 'Delete failed');
        }
    } catch (e) {
        Swal.fire({ 
            icon: 'error', 
            title: 'Delete Failed!', 
            text: e?.response?.data?.message || e.message || 'Delete failed',
            confirmButtonText: 'Close',
            customClass: { 
                popup: 'swal2-custom-popup',
                confirmButton: 'btn btn-danger px-4 py-2' 
            },
            buttonsStyling: false
        });
    }
}

// changePasswordPrompt removed per requirement

async function toggleStatusConfirm(userId, status){
    const actionLabel = status===1?'Reactivate':'Deactivate';
    const icon = status===1?'question':'warning';
    const r = await Swal.fire({ icon, title: `${actionLabel} Employee?`, text: `Are you sure you want to ${actionLabel.toLowerCase()} this employee account?`, showCancelButton:true, confirmButtonText: actionLabel, cancelButtonText:'Cancel', customClass:{ popup:'swal2-custom-popup', actions:'d-flex gap-2', confirmButton:'btn btn-success px-3', cancelButton:'btn btn-secondary px-3' }, buttonsStyling:false, reverseButtons:true });
    if(!r.isConfirmed) return;
    try{
        const res = await setEmployeeStatusApi(userId, status);
        if(res?.success){
            await loadUsers();
            Swal.fire({
                icon:'success',
                title: status===1 ? 'Account Reactivated!' : 'Account Deactivated!',
                text: status===1 ? 'Employee account has been reactivated successfully.' : 'Employee account has been deactivated successfully.',
                timer:1500,
                showConfirmButton:false,
                toast:true,
                position:'top-end'
            });
        }
        else { throw new Error(res?.message||'Update failed'); }
    }catch(e){
        Swal.fire({
            icon:'error',
            title: status===1 ? 'Reactivation Failed' : 'Deactivation Failed',
            text: e?.response?.data?.message||e.message||`Unable to ${actionLabel.toLowerCase()} account`,
            timer:2500,
            showConfirmButton:false,
            toast:true,
            position:'top-end'
        });
    }
}

// escapeHtml moved to usersUiHelpers.js

function togglePasswordVisibility() {
    const passwordField = document.getElementById('password');
    const toggleIcon = document.getElementById('passwordToggleIcon');
    
    console.log('Toggle clicked, current type:', passwordField.type);
    
    if (passwordField.type === 'password') {
        // Temporarily remove readonly to allow type change
        passwordField.readOnly = false;
        passwordField.type = 'text';
        passwordField.readOnly = true;
        toggleIcon.className = 'bi bi-eye-slash';
        console.log('Password revealed');
    } else {
        // Temporarily remove readonly to allow type change
        passwordField.readOnly = false;
        passwordField.type = 'password';
        passwordField.readOnly = true;
        toggleIcon.className = 'bi bi-eye';
        console.log('Password hidden');
    }
}

