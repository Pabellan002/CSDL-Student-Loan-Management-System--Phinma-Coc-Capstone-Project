import UsersProfileManager from '../modules/csdl/usersProfileManager.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
// SessionTimeoutManager is available globally from sessionManager.js
import { listStudentsApi, studentsStatsApi, studentsMetaApi, createStudentApi, updateStudentApi, deleteStudentApi, exportStudents, setStudentStatusApi } from '../modules/csdl/studentsService.js';
import SessionChecker from '../auth/sessionChecker.js';

// Initialize header and sidebar profile
async function initHeaderSidebarProfile() { await UsersProfileManager.setCurrentUserProfile(); }

// State variables
let students = [];
let filtered = [];
let meta = {};
let currentPage = 1;
let pageSize = 25;
let sortKey = 'school_id';
let sortAsc = true;

// Utility functions
function compareBy(a, b, key) {
    const va = (a[key] ?? '').toString().toLowerCase();
    const vb = (b[key] ?? '').toString().toLowerCase();
    if (va < vb) return -1;
    if (va > vb) return 1;
    return 0;
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(amount || 0);
}

function formatDate(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-PH');
}

// Filter and search functionality
function applyFilters() {
    const schoolYearVal = document.getElementById('schoolYearFilter')?.value || '';
    const programVal = document.getElementById('programFilter')?.value || '';
    const yearLevelVal = document.getElementById('yearLevelFilter')?.value || '';
    const modalityVal = document.getElementById('modalityFilter')?.value || '';
    const searchVal = document.getElementById('search')?.value || '';
    
    filtered = students.filter(s => {
        // School Year filter - extract year from student_id (format: XX-YYYY-XXXXX)
        if (schoolYearVal) {
            const schoolIdParts = s.school_id ? s.school_id.split('-') : [];
            if (schoolIdParts.length >= 2) {
                const yearFromId = schoolIdParts[1];
                if (yearFromId !== schoolYearVal) return false;
            }
        }
        
        // Program filter
        if (programVal && String(s.program_id) !== String(programVal)) return false;
        
        // Year level filter
        if (yearLevelVal && String(s.year_level_id) !== String(yearLevelVal)) return false;
        
        // Modality filter
        if (modalityVal && String(s.modality) !== String(modalityVal)) return false;
        
        // Search filter
        if (searchVal) {
            const searchTerm = searchVal.toLowerCase();
            const searchableText = `${s.full_name || ''} ${s.program_name || ''} ${s.year_level_name || ''}`.toLowerCase();
            if (!searchableText.includes(searchTerm)) return false;
        }
        
        return true;
    });
    
    // Sort
    filtered.sort((a, b) => (sortAsc ? 1 : -1) * compareBy(a, b, sortKey));
    
    currentPage = 1;
    renderTable();
}

// Sorting helpers
function setSort(key) {
    if (sortKey === key) {
        sortAsc = !sortAsc;
    } else {
        sortKey = key;
        sortAsc = true;
    }
    applyFilters();
}

// Render table
function renderTable() {
    const tbody = document.getElementById('studentsTableBody');
    if (!tbody) return;
    
    pageSize = parseInt(document.getElementById('studentsPageSizeSelect')?.value || '25', 10);
    const max = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (currentPage > max) currentPage = max;
    const start = (currentPage - 1) * pageSize;
    const pageItems = filtered.slice(start, start + pageSize);
    
    if (pageItems.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted py-5">
                    <div class="d-flex flex-column align-items-center">
                        <i class="bi bi-people fs-1 text-muted mb-3"></i>
                        <h6 class="text-muted mb-2">No Students Found</h6>
                        <p class="text-muted small mb-3">Start by adding your first student or adjust your filters</p>
                        <button class="btn btn-success btn-sm" id="btnAddStudentEmpty">
                            <i class="bi bi-plus-lg me-1"></i>
                            Add First Student
                        </button>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = pageItems.map(student => {
        const activeBadge = student.student_is_active ? 
            '<span class="badge bg-success">Active</span>' : 
            '<span class="badge bg-secondary">Inactive</span>';
        const balanceClass = student.total_balance > 0 ? 'text-danger' : 'text-success';
        
        const isActive = student.student_is_active === true || student.student_is_active === 1;
        return `
            <tr style="cursor: pointer;" onclick="window.studentsPage.openViewModal(${student.student_id})">
                <td>${student.school_id || '-'}</td>
                <td>${student.full_name || '-'}</td>
                <td>${student.program_name || '-'}</td>
                <td>${student.year_level_name || '-'}</td>
                <td>${activeBadge}</td>
                <td><span class="badge bg-success">${student.modality || '-'}</span></td>
                <td class="text-center">
                    <div class="dropdown d-inline-block">
                        <button class="btn btn-sm btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" onclick="event.stopPropagation()" style="min-width: 40px;">
                            <i class="bi bi-three-dots-vertical"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end">
                            <li><a class="dropdown-item" href="#" onclick="event.stopPropagation(); window.studentsPage.openEditModal(${student.student_id})">
                                <i class="bi bi-pencil me-2"></i>Edit
                            </a></li>
                            <li><a class="dropdown-item" href="#" onclick="event.stopPropagation(); window.studentsPage.toggleStudentStatus(${student.student_id}, ${isActive ? 0 : 1})">
                                <i class="bi bi-toggle2-on me-2"></i>${isActive ? 'Deactivate' : 'Activate'}
                            </a></li>
                            <li><a class="dropdown-item text-danger" href="#" onclick="event.stopPropagation(); window.studentsPage.deleteStudent(${student.student_id})">
                                <i class="bi bi-trash me-2"></i>Delete
                            </a></li>
                        </ul>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
    
    if (typeof updatePagination === 'function') {
        updatePagination();
    } else {
        const info = document.getElementById('studentsPageInfo');
        if (info) info.textContent = `${filtered.length === 0 ? 0 : start + 1}-${Math.min(start + pageSize, filtered.length)} of ${filtered.length}`;
    }
}

// Get status badge
function getStatusBadge(statusId, statusName) {
    const badges = {
        1: 'bg-success',    // New
        2: 'bg-info',       // Continuing
        3: 'bg-warning',    // Graduate
        4: 'bg-danger',     // Dropped
        5: 'bg-secondary'   // Transferred
    };
    
    const badgeClass = badges[statusId] || 'bg-secondary';
    return `<span class="badge ${badgeClass}">${statusName}</span>`;
}

// Fill select options
function fillSelectOptions() {
    // Fill program filter
    const programFilter = document.getElementById('programFilter');
    if (programFilter && meta.programs) {
        programFilter.innerHTML = '<option value="">All Programs</option>' + 
            meta.programs.map(p => `<option value="${p.program_id}">${p.program_name}</option>`).join('');
    }
    
    // Fill year level filter
    const yearLevelFilter = document.getElementById('yearLevelFilter');
    if (yearLevelFilter && meta.year_levels) {
        yearLevelFilter.innerHTML = '<option value="">All Levels</option>' + 
            meta.year_levels.map(yl => `<option value="${yl.year_level_id}">${yl.year_level_name}</option>`).join('');
    }
    
    // Fill school year filter
    const schoolYearFilter = document.getElementById('schoolYearFilter');
    if (schoolYearFilter) {
        const schoolYears = [];
        for (let year = 2026; year >= 2000; year--) {
            const nextYear = year + 1;
            const shortYear = year.toString().slice(-2) + nextYear.toString().slice(-2);
            schoolYears.push({ display: `${year}-${nextYear}`, value: shortYear });
        }
        schoolYearFilter.innerHTML = '<option value="">All School Years</option>' + 
            schoolYears.map(sy => `<option value="${sy.value}">${sy.display}</option>`).join('');
    }
    
    // Fill modality filter
    const modalityFilter = document.getElementById('modalityFilter');
    if (modalityFilter && meta.modalities) {
        modalityFilter.innerHTML = '<option value="">All Modalities</option>' + 
            meta.modalities.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
    }
    
    // Fill form selects
    fillFormSelects();
}

function fillFormSelects() {
    // Gender
    const genderSelect = document.getElementById('gender_id');
    if (genderSelect && meta.genders) {
        genderSelect.innerHTML = '<option value="">Select Gender</option>' +
            meta.genders.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
    }
    
    // Program
    const programSelect = document.getElementById('program_id');
    if (programSelect && meta.programs) {
        programSelect.innerHTML = '<option value="">Select Program</option>' + 
            meta.programs.map(p => `<option value="${p.program_id}">${p.program_name}</option>`).join('');
    }
    
    // Year Level
    const yearLevelSelect = document.getElementById('year_level_id');
    if (yearLevelSelect && meta.year_levels) {
        yearLevelSelect.innerHTML = '<option value="">Select Year Level</option>' + 
            meta.year_levels.map(yl => `<option value="${yl.year_level_id}">${yl.year_level_name}</option>`).join('');
    }
    
    // School Year
    const sySelect = document.getElementById('sy_id');
    if (sySelect && meta.school_years) {
        sySelect.innerHTML = '<option value="">Select School Year</option>' + 
            meta.school_years.map(sy => `<option value="${sy.sy_id}">${sy.sy_code}</option>`).join('');
    }
    
    // Student Status
    const statusSelect = document.getElementById('student_status_id');
    if (statusSelect && meta.statuses) {
        statusSelect.innerHTML = meta.statuses.map(ss => 
            `<option value="${ss.student_status_id}">${ss.student_status_name}</option>`
        ).join('');
    }
    
    // Scholarship
    const scholarshipSelect = document.getElementById('scholarship_id');
    if (scholarshipSelect && meta.scholarships) {
        scholarshipSelect.innerHTML = '<option value="">No Scholarship</option>' + 
            meta.scholarships.map(s => `<option value="${s.scholarship_id}">${s.scholarship_name}</option>`).join('');
    }
    
    // Campus
    const campusSelect = document.getElementById('campus_id');
    if (campusSelect && meta.campuses) {
        campusSelect.innerHTML = '<option value="">Select Campus</option>' + 
            meta.campuses.map(c => `<option value="${c.campus_id}">${c.campus_name}</option>`).join('');
    }
    
    // Modality
    const modalitySelect = document.getElementById('modality');
    if (modalitySelect && meta.modalities) {
        modalitySelect.innerHTML = meta.modalities.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
    }
}

// Form functions
function resetForm() {
	// helpers to avoid errors when fields are not present in DOM
	const setValueIfExists = (id, value = '') => {
		const el = document.getElementById(id);
		if (el) el.value = value;
	};
	const setCheckedIfExists = (id, checked = false) => {
		const el = document.getElementById(id);
		if (el) el.checked = checked;
	};

	setValueIfExists('student_id', '');
	setValueIfExists('school_id', '');
	setValueIfExists('first_name', '');
	setValueIfExists('middle_name', '');
	setValueIfExists('last_name', '');
	setValueIfExists('gender_id', '');
	setValueIfExists('date_of_birth', '');
	setValueIfExists('contact_number', '');
	setValueIfExists('email', '');
	setValueIfExists('program_id', '');
	setValueIfExists('year_level_id', '');
	setValueIfExists('student_status_id', '1');
	setValueIfExists('modality', 'flex');
	// student_number removed from UI
	setValueIfExists('fb_account', '');
	setValueIfExists('password', '');
	setValueIfExists('scholarship_id', '');
	setValueIfExists('campus_id', '');

}

function openAddModal() {
    resetForm();
    document.getElementById('studentModalTitle').textContent = 'Add Student';
    // Show password field for new students
    const passwordField = document.getElementById('passwordField');
    const passwordInput = document.getElementById('password');
    passwordField.style.display = 'block';
    passwordInput.required = true;
    
    // Set default password AFTER resetForm() clears it (mirror Student ID)
    passwordInput.value = document.getElementById('school_id')?.value || '';
    const schoolIdField = document.getElementById('school_id');
    if (schoolIdField) {
        schoolIdField.addEventListener('input', () => {
            passwordInput.value = schoolIdField.value.trim();
        }, { passive: true });
    }
    passwordInput.readOnly = true;
    passwordInput.style.backgroundColor = '#f8f9fa';
    passwordInput.style.cursor = 'not-allowed';
    // Reset password visibility to hidden
    passwordInput.type = 'password';
    document.getElementById('studentPasswordToggleIcon').className = 'bi bi-eye';
    
    // Ensure toggle button event listener is bound
    const toggleBtn = document.getElementById('toggleStudentPassword');
    if (toggleBtn) {
        // Remove any existing listeners and add new one
        toggleBtn.replaceWith(toggleBtn.cloneNode(true));
        document.getElementById('toggleStudentPassword').addEventListener('click', toggleStudentPasswordVisibility);
    }
    
    // Re-enable all fields for Add
    ;['school_id','first_name','middle_name','last_name','gender_id','date_of_birth',
      'program_id','year_level_id','student_status_id','scholarship_id','campus_id','modality']
        .forEach(id => { const el = document.getElementById(id); if (el) el.disabled = false; });
    
    new bootstrap.Modal(document.getElementById('studentModal')).show();
}

function openEditModal(idOrStudent) {
    const student = typeof idOrStudent === 'object' ? idOrStudent : students.find(s => String(s.student_id) === String(idOrStudent));
    if (!student) return;
    resetForm();
    document.getElementById('studentModalTitle').textContent = 'Edit Student';
    // Hide password field for editing existing students
    document.getElementById('passwordField').style.display = 'none';
    document.getElementById('password').required = false;

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
    set('student_id', student.student_id);
    set('school_id', student.school_id);
    set('first_name', student.first_name);
    set('middle_name', student.middle_name);
    set('last_name', student.last_name);
    set('gender_id', student.gender);
    set('date_of_birth', student.date_of_birth);
    set('contact_number', student.contact_number);
    set('email', student.email);
    set('program_id', student.program_id);
    set('year_level_id', student.year_level_id);
    set('student_status_id', student.student_status_id);
    set('modality', student.modality || 'flex');
    set('scholarship_id', student.scholarship_id);
    set('campus_id', student.campus_id);
    const fb = document.getElementById('fb_account'); if (fb) fb.value = student.fb_account || '';

    new bootstrap.Modal(document.getElementById('studentModal')).show();

    // Disable non-editable fields for Edit
    ;['school_id','first_name','middle_name','last_name','gender_id','date_of_birth',
      'program_id','year_level_id','student_status_id','scholarship_id','campus_id','modality']
        .forEach(id => { const el = document.getElementById(id); if (el) el.disabled = true; });
}

function openViewModal(idOrStudent) {
    const student = typeof idOrStudent === 'object' ? idOrStudent : students.find(s => String(s.student_id) === String(idOrStudent));
    if (!student) return;
    
    const activeStatus = student.student_is_active ? 'Active' : 'Inactive';
    const activeBadge = student.student_is_active ? 
        '<span class="badge bg-success">Active</span>' : 
        '<span class="badge bg-secondary">Inactive</span>';
    
    const content = `
        <div class="row">
            <div class="col-md-6">
                <h6 class="text-primary">Student Information</h6>
                <table class="table table-sm">
                    <tr><td><strong>Student ID:</strong></td><td>${student.school_id || 'N/A'}</td></tr>
                    <tr><td><strong>Name:</strong></td><td>${student.full_name || 'N/A'}</td></tr>
                    <tr><td><strong>Active Status:</strong></td><td>${activeBadge}</td></tr>
                    <tr><td><strong>Student Status:</strong></td><td>${student.student_status || 'N/A'}</td></tr>
                    <tr><td><strong>Modality:</strong></td><td><span class="badge bg-success">${student.modality || 'N/A'}</span></td></tr>
                </table>
            </div>
            <div class="col-md-6">
                <h6 class="text-primary">Personal Information</h6>
                <table class="table table-sm">
                    <tr><td><strong>First Name:</strong></td><td>${student.first_name || 'N/A'}</td></tr>
                    <tr><td><strong>Middle Name:</strong></td><td>${student.middle_name || 'N/A'}</td></tr>
                    <tr><td><strong>Last Name:</strong></td><td>${student.last_name || 'N/A'}</td></tr>
                    <tr><td><strong>Gender:</strong></td><td>${student.gender_name || student.gender || 'N/A'}</td></tr>
                    <tr><td><strong>Date of Birth:</strong></td><td>${student.date_of_birth ? formatDate(student.date_of_birth) : 'N/A'}</td></tr>
                    <tr><td><strong>Contact Number:</strong></td><td>${student.contact_number || 'N/A'}</td></tr>
                    <tr><td><strong>Email Address:</strong></td><td>${student.email || 'N/A'}</td></tr>
                    <tr><td><strong>Facebook Account:</strong></td><td>${student.fb_account || 'N/A'}</td></tr>
                </table>
            </div>
        </div>
            <div class="row mt-3">
                <div class="col-md-12">
                    <h6 class="text-primary">Academic Information</h6>
                    <table class="table table-sm">
                        <tr><td><strong>Program:</strong></td><td>${student.program_name || 'N/A'}</td></tr>
                        <tr><td><strong>Year Level:</strong></td><td>${student.year_level_name || 'N/A'}</td></tr>
                        <tr><td><strong>Scholarship:</strong></td><td>${student.scholarship_name || 'None'}</td></tr>
                        <tr><td><strong>Campus:</strong></td><td>${student.campus_name || 'N/A'}</td></tr>
                    </table>
                </div>
            </div>
    `;
    
    document.getElementById('studentDetailsContent').innerHTML = content;
    new bootstrap.Modal(document.getElementById('viewStudentModal'), { backdrop: true, keyboard: true }).show();
}

async function saveStudent() {
    const isEdit = document.getElementById('student_id').value;
    
    let formData;
    if (isEdit) {
        // For updates, only include editable fields
        formData = {
            student_id: document.getElementById('student_id').value,
            contact_number: document.getElementById('contact_number').value.trim(),
            email: document.getElementById('email').value.trim(),
            fb_account: (document.getElementById('fb_account')?.value || '').trim()
        };
    } else {
        // For new students, include all required fields
        formData = {
            student_id: document.getElementById('student_id').value,
            school_id: document.getElementById('school_id').value.trim(),
            first_name: document.getElementById('first_name').value.trim(),
            middle_name: document.getElementById('middle_name').value.trim(),
            last_name: document.getElementById('last_name').value.trim(),
            gender: document.getElementById('gender_id').value,
            date_of_birth: document.getElementById('date_of_birth').value,
            contact_number: document.getElementById('contact_number').value.trim(),
            email: document.getElementById('email').value.trim(),
            program_id: document.getElementById('program_id').value,
            year_level_id: document.getElementById('year_level_id').value,
            student_status_id: document.getElementById('student_status_id').value,
            modality: document.getElementById('modality').value,
            // student_number removed from UI
            fb_account: (document.getElementById('fb_account')?.value || '').trim(),
            password: document.getElementById('password')?.value || undefined,
            scholarship_id: document.getElementById('scholarship_id')?.value || null,
            campus_id: document.getElementById('campus_id')?.value || null
        };
    }
    
    try {
        // Validate required fields only for new students
        if (!isEdit) {
            const required = ['school_id', 'first_name', 'last_name', 'gender', 'program_id', 'year_level_id'];
            for (const field of required) {
                if (!formData[field]) {
                    throw new Error(`Please fill in all required fields`);
                }
            }
        }
        
        // Validate student ID format only for new students
        if (!isEdit && !/^\d{2}-\d{4}-\d{5}$/.test(formData.school_id)) {
            throw new Error('Student ID must be in format: XX-XXXX-XXXXX');
        }
        
        // Validate contact number if provided
        if (formData.contact_number && !/^\d{11}$/.test(formData.contact_number.replace(/\s/g, ''))) {
            throw new Error('Contact number must be exactly 11 digits');
        }
        
        // Validate email if provided
        if (formData.email && !/^\S+@\S+\.\S+$/.test(formData.email)) {
            throw new Error('Please enter a valid email address');
        }
        
        if (isEdit) {
            await updateStudentApi(formData);
        } else {
            await createStudentApi(formData);
        }
        
        bootstrap.Modal.getInstance(document.getElementById('studentModal')).hide();
        await loadData();
        
        Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: isEdit ? 'Student updated successfully' : 'Student created successfully',
            confirmButtonText: 'OK',
            customClass: { popup: 'swal2-custom-popup', confirmButton: 'btn btn-success px-4 py-2' },
            buttonsStyling: false,
            timer: 2000,
            timerProgressBar: true,
            showConfirmButton: false
        });
        
    } catch (e) {
        Swal.fire({
            icon: 'error',
            title: 'Error!',
            text: e?.response?.data?.message || e.message || 'Unknown error',
            confirmButtonText: 'Close',
            customClass: { popup: 'swal2-custom-popup', confirmButton: 'btn btn-danger px-4 py-2' },
            buttonsStyling: false
        });
    }
}

async function deleteStudent(studentId) {
    const result = await Swal.fire({
        icon: 'warning',
        title: 'Delete Student?',
        text: 'This action cannot be undone. Are you sure you want to delete this student?',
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
    
    if (result.isConfirmed) {
        try {
            await deleteStudentApi(studentId);
            await loadData();
            
            Swal.fire({
                icon: 'success',
                title: 'Deleted!',
                text: 'Student has been deleted successfully',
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
                text: e?.response?.data?.message || e.message || 'Unknown error',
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

async function toggleStudentStatus(studentId, nextStatus){
    const actionLabel = nextStatus===1 ? 'Activate' : 'Deactivate';
    const r = await Swal.fire({
        icon: nextStatus===1 ? 'question' : 'warning',
        title: `${actionLabel} Student?`,
        text: `Are you sure you want to ${actionLabel.toLowerCase()} this student?`,
        showCancelButton: true,
        confirmButtonText: actionLabel,
        cancelButtonText: 'Cancel',
        customClass: { popup: 'swal2-custom-popup', actions: 'd-flex gap-2', confirmButton: 'btn btn-success px-3', cancelButton: 'btn btn-secondary px-3' },
        buttonsStyling: false,
        reverseButtons: true
    });
    if (!r.isConfirmed) return;
    try{
        await setStudentStatusApi(studentId, nextStatus);
        await loadData();
        Swal.fire({ icon:'success', title: nextStatus? 'Activated':'Deactivated', text:`Student has been ${nextStatus? 'activated':'deactivated'}.`, timer:1500, showConfirmButton:false, toast:true, position:'top-end' });
    }catch(e){ Swal.fire({ icon:'error', title:'Action failed', text: (e?.response?.data?.message||e.message||'Unknown error') }); }
}

// Pagination functions
function previousPage() {
    if (currentPage > 1) {
        currentPage--;
        renderTable();
    }
}

function nextPage() {
    const max = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (currentPage < max) {
        currentPage++;
        renderTable();
    }
}

// Clear filters
function clearFilters() {
    document.getElementById('statusFilter').value = '';
    document.getElementById('programFilter').value = '';
    document.getElementById('yearLevelFilter').value = '';
    document.getElementById('search').value = '';
    applyFilters();
}

// Export data
async function exportData() {
    try {
        const result = await Swal.fire({
            title: 'Export Students',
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
        });
        if (!result.isConfirmed || !result.value) return;
        const type = result.value;
        if (type === 'csv') return exportStudentsCsv(filtered);
        if (type === 'xls') return exportStudentsXls(filtered);
        if (type === 'doc') return exportStudentsDoc(filtered);
        if (type === 'pdf') return exportStudentsPdf(filtered);
    } catch (e) {
        Swal.fire({
            icon: 'error',
            title: 'Export Failed',
            text: e.message || 'Export failed',
            confirmButtonText: 'Close',
            customClass: {
                popup: 'swal2-custom-popup',
                confirmButton: 'btn btn-danger px-4 py-2'
            },
            buttonsStyling: false
        });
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

function exportStudentsCsv(rows) {
    const headers = ['Student ID','Name','First Name','Middle Name','Last Name','Date of Birth','Gender','Program','Year Level','Status','Scholarship','Campus','Modality','Email','Contact','Facebook Account','Created Date'];
    const csv = [headers.join(',')].concat(rows.map(r => [
        r.school_id || '', r.full_name || '', r.first_name || '', r.middle_name || '', r.last_name || '',
        r.date_of_birth || '', r.gender || '', r.program_name || '', r.year_level_name || '',
        r.student_status || '', r.scholarship_name || '', r.campus_name || '', r.modality || '', 
        r.email || '', r.contact_number || '', r.fb_account || '', r.created_at || ''
    ].map(v => '"' + (v ?? '').toString().replaceAll('"','""') + '"').join(','))).join('\n');
    downloadBlob(csv, 'text/csv;charset=utf-8;', 'students.csv');
}

function exportStudentsXls(rows) {
    let html = '<table><thead><tr>'+
        '<th>Student ID</th><th>Name</th><th>First Name</th><th>Middle Name</th><th>Last Name</th><th>Date of Birth</th><th>Gender</th><th>Program</th><th>Year Level</th><th>Status</th><th>Scholarship</th><th>Campus</th><th>Modality</th><th>Email</th><th>Contact</th><th>Facebook Account</th><th>Created Date</th>'+
        '</tr></thead><tbody>'+
        rows.map(r => `<tr><td>${r.school_id || ''}</td><td>${r.full_name || ''}</td><td>${r.first_name || ''}</td><td>${r.middle_name || ''}</td><td>${r.last_name || ''}</td><td>${r.date_of_birth || ''}</td><td>${r.gender || ''}</td><td>${r.program_name || ''}</td><td>${r.year_level_name || ''}</td><td>${r.student_status || ''}</td><td>${r.scholarship_name || ''}</td><td>${r.campus_name || ''}</td><td>${r.modality || ''}</td><td>${r.email || ''}</td><td>${r.contact_number || ''}</td><td>${r.fb_account || ''}</td><td>${r.created_at || ''}</td></tr>`).join('')+
        '</tbody></table>';
    downloadBlob(html, 'application/vnd.ms-excel', 'students.xls');
}

function exportStudentsDoc(rows) {
    let html = '<html><body><table border="1" cellspacing="0" cellpadding="4"><thead><tr>'+
        '<th>Student ID</th><th>Name</th><th>First Name</th><th>Middle Name</th><th>Last Name</th><th>Date of Birth</th><th>Gender</th><th>Program</th><th>Year Level</th><th>Status</th><th>Scholarship</th><th>Campus</th><th>Modality</th><th>Email</th><th>Contact</th><th>Facebook Account</th><th>Created Date</th>'+
        '</tr></thead><tbody>'+
        rows.map(r => `<tr><td>${r.school_id || ''}</td><td>${r.full_name || ''}</td><td>${r.first_name || ''}</td><td>${r.middle_name || ''}</td><td>${r.last_name || ''}</td><td>${r.date_of_birth || ''}</td><td>${r.gender || ''}</td><td>${r.program_name || ''}</td><td>${r.year_level_name || ''}</td><td>${r.student_status || ''}</td><td>${r.scholarship_name || ''}</td><td>${r.campus_name || ''}</td><td>${r.modality || ''}</td><td>${r.email || ''}</td><td>${r.contact_number || ''}</td><td>${r.fb_account || ''}</td><td>${r.created_at || ''}</td></tr>`).join('')+
        '</tbody></table></body></html>';
    downloadBlob(html, 'application/msword', 'students.doc');
}

function exportStudentsPdf(rows) {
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
        doc.text('Students Report', 40, 40);
        
        // Use essential columns only for better readability
        const body = rows.map(r => [
            r.school_id || '', 
            r.full_name || '', 
            r.program_name || '', 
            r.year_level_name || '',
            r.student_status || '', 
            r.scholarship_name || '', 
            r.campus_name || '', 
            r.email || '', 
            r.contact_number || ''
        ]);
        
        doc.autoTable({ 
            startY: 60, 
            head: [['Student ID','Name','Program','Year Level','Status','Scholarship','Campus','Email','Contact']], 
            body,
            styles: { 
                fontSize: 9,
                cellPadding: 4,
                overflow: 'linebreak',
                halign: 'left'
            },
            headStyles: { 
                fontSize: 9,
                fillColor: [52, 152, 219],
                textColor: [255, 255, 255],
                fontStyle: 'bold'
            },
            columnStyles: {
                0: { cellWidth: 80 }, // Student ID
                1: { cellWidth: 120 }, // Name
                2: { cellWidth: 100 }, // Program
                3: { cellWidth: 60 },  // Year Level
                4: { cellWidth: 60 },  // Status
                5: { cellWidth: 80 },  // Scholarship
                6: { cellWidth: 100 }, // Campus
                7: { cellWidth: 120 }, // Email
                8: { cellWidth: 80 }   // Contact
            },
            margin: { top: 60, right: 40, bottom: 40, left: 40 }
        });
        doc.save('students.pdf');  
    } catch (error) {
        console.error('PDF export error:', error);
        Swal.fire({
            icon: 'error',
            title: 'PDF Export Failed',
            text: 'Failed to export PDF. Please try again.',
            confirmButtonText: 'OK'
        });
    }
}

// Import/Export chooser handler
async function onImportExportClick(){
    const r = await Swal.fire({
        title:'Choose Action',
        text:'Would you like to import students from CSV or export current list?',
        showDenyButton:true,
        showCancelButton:true,
        confirmButtonText:'Export',
        denyButtonText:'Import',
        cancelButtonText:'Cancel',
        customClass:{ popup:'swal2-custom-popup', confirmButton:'btn btn-success px-4', denyButton:'btn btn-primary px-4 ms-2', cancelButton:'btn btn-secondary px-4 ms-2' },
        buttonsStyling:false
    });
    if (r.isDenied) {
        document.getElementById('studentsCsvInput')?.click();
    } else if (r.isConfirmed) {
        exportData();
    }
}

// CSV file chosen handler
async function onCsvFileSelected(e){
    const file = e.target.files?.[0];
    if(!file){ return; }
    try{
        const text = await file.text();
        const rows = parseCsv(text);
        if(rows.length<=1){ throw new Error('CSV appears empty.'); }
        // Expect headers row
        const [headers, ...dataRows] = rows;
        const headerIndex = Object.fromEntries(headers.map((h,i)=>[h.trim().toLowerCase(), i]));
        const required = ['student id','first name','last name','gender','program','year level'];
        const missing = required.filter(h=> !(h in headerIndex));
        if(missing.length){ throw new Error('Missing required columns: ' + missing.join(', ')); }

        // Map minimal fields; other fields optional
        const toCreate = dataRows.map(r=>({
            school_id: r[headerIndex['student id']]?.trim(),
            first_name: r[headerIndex['first name']]?.trim(),
            middle_name: headerIndex['middle name']!=null ? (r[headerIndex['middle name']]||'').trim() : '',
            last_name: r[headerIndex['last name']]?.trim(),
            gender: r[headerIndex['gender']]?.trim(),
            date_of_birth: headerIndex['date of birth']!=null ? parseDateFlexible(r[headerIndex['date of birth']]) : '',
            program_id: findProgramIdByName((r[headerIndex['program']]||'').trim()),
            year_level_id: findYearLevelIdByName((r[headerIndex['year level']]||'').trim()),
            scholarship_id: headerIndex['scholarship']!=null ? findScholarshipIdByName((r[headerIndex['scholarship']]||'').trim()) : null,
            campus_id: headerIndex['campus']!=null ? findCampusIdByName((r[headerIndex['campus']]||'').trim()) : null,
            student_status_id: headerIndex['status']!=null ? mapStatusNameToId((r[headerIndex['status']]||'').trim()) : 1,
            modality: headerIndex['modality']!=null ? (r[headerIndex['modality']]||'flex').trim() : 'flex',
            email: headerIndex['email']!=null ? (r[headerIndex['email']]||'').trim() : '',
            contact_number: headerIndex['contact']!=null ? (r[headerIndex['contact']]||'').trim() : '',
            fb_account: headerIndex['facebook account']!=null ? (r[headerIndex['facebook account']]||'').trim() : ''
        })).filter(s=> s.school_id && s.first_name && s.last_name && s.gender && s.program_id && s.year_level_id);

        if(toCreate.length===0){ throw new Error('No valid rows to import after validation.'); }

        const total = toCreate.length;
        let success = 0, failed = 0;
        Swal.fire({ title:'Importing...', html:`<div id="impProg" class="progress"><div class="progress-bar progress-bar-striped progress-bar-animated bg-success" style="width:0%"></div></div><div class="mt-2 small"><span id="impCount">0</span> / ${total}</div>`, allowOutsideClick:false, didOpen:()=>Swal.showLoading() });

        for(let i=0;i<total;i++){
            try{
                await createStudentApi(toCreate[i]);
                success++;
            }catch(err){
                console.error('Import row failed', err);
                failed++;
            }
            const pct = Math.round(((i+1)/total)*100);
            const bar = document.querySelector('#impProg .progress-bar');
            const cnt = document.getElementById('impCount');
            if(bar) bar.style.width = pct + '%';
            if(cnt) cnt.textContent = String(i+1);
        }
        Swal.close();
        await loadData();
        Swal.fire({ icon: failed? 'warning':'success', title: 'Import complete', html: `${success} imported, ${failed} failed.` });
    }catch(err){
        console.error(err);
        Swal.fire({ icon:'error', title:'Import failed', text: err?.message || 'Unknown error' });
    }finally{
        // reset input so same file can be selected again
        e.target.value = '';
    }
}

// Simple CSV parser supporting quoted fields
function parseCsv(text){
    const rows = [];
    let row = [];
    let current = '';
    let inQuotes = false;
    for(let i=0;i<text.length;i++){
        const ch = text[i];
        if(ch==='"'){
            if(inQuotes && text[i+1]==='"'){ current += '"'; i++; }
            else { inQuotes = !inQuotes; }
        } else if(ch===',' && !inQuotes){ row.push(current); current=''; }
        else if((ch==='\n' || ch==='\r') && !inQuotes){ if(current!=='' || row.length){ row.push(current); rows.push(row); row=[]; current=''; } }
        else { current += ch; }
    }
    if(current!=='' || row.length){ row.push(current); rows.push(row); }
    // Trim whitespace around cells
    return rows.map(r=> r.map(c=> c.trim()));
}

// Try to parse dates like YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY and normalize to YYYY-MM-DD
function parseDateFlexible(value){
    if(!value) return '';
    const v = String(value).trim();
    // Excel may pass as serial date if already parsed elsewhere; leave as-is
    if(/^\d{4}-\d{2}-\d{2}$/.test(v)) return v; // already ISO
    const m = v.match(/^([0-3]?\d)[\/\-]([0-1]?\d)[\/\-](\d{4})$/); // dd/mm/yyyy or d/m/yyyy
    const m2 = v.match(/^([0-1]?\d)[\/\-]([0-3]?\d)[\/\-](\d{4})$/); // mm/dd/yyyy
    let d, M, y;
    if(m){ d = parseInt(m[1],10); M = parseInt(m[2],10); y = parseInt(m[3],10); }
    else if(m2){ M = parseInt(m2[1],10); d = parseInt(m2[2],10); y = parseInt(m2[3],10); }
    else {
        const dt = new Date(v);
        if(!isNaN(dt.getTime())){
            const mm = String(dt.getMonth()+1).padStart(2,'0');
            const dd = String(dt.getDate()).padStart(2,'0');
            const yyyy = dt.getFullYear();
            return `${yyyy}-${mm}-${dd}`;
        }
        return '';
    }
    const mm = String(M).padStart(2,'0');
    const dd = String(d).padStart(2,'0');
    return `${y}-${mm}-${dd}`;
}

function findProgramIdByName(name){
    const row = (meta.programs||[]).find(p=> String(p.program_name).toLowerCase()===String(name).toLowerCase());
    return row?.program_id || null;
}

function findYearLevelIdByName(name){
    const row = (meta.year_levels||[]).find(yl=> String(yl.year_level_name).toLowerCase()===String(name).toLowerCase());
    return row?.year_level_id || null;
}

function findScholarshipIdByName(name){
    const row = (meta.scholarships||[]).find(s=> String(s.scholarship_name).toLowerCase()===String(name).toLowerCase());
    return row?.scholarship_id || null;
}

function findCampusIdByName(name){
    const row = (meta.campuses||[]).find(c=> String(c.campus_name).toLowerCase()===String(name).toLowerCase());
    return row?.campus_id || null;
}

function mapStatusNameToId(name){
    const map = (meta.statuses||[]).reduce((acc,s)=>{ acc[String(s.student_status_name).toLowerCase()] = s.student_status_id; return acc; },{});
    return map[String(name).toLowerCase()] || 1;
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
            text: 'Student data has been updated successfully.',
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
            text: 'Failed to refresh student data. Please try again.',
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

// Edit from view modal
function editItemFromView() {
    const viewModal = bootstrap.Modal.getInstance(document.getElementById('viewStudentModal'));
    viewModal.hide();
    
    // Find the current student data and open edit modal
    // Since we're using dynamic content now, we need to get the student ID from the modal content
    const studentIdText = document.querySelector('#studentDetailsContent td:nth-child(2)')?.textContent;
    if (studentIdText) {
        const student = students.find(s => String(s.student_id) === String(studentIdText.trim()));
        if (student) {
            openEditModal(student);
        }
    }
}

// Load data
async function loadData() {
    try {
        console.log('Loading students data...');
        
        // Load students data with individual error handling
        let studentsRes, statsRes, metaRes;
        
        try {
            studentsRes = await listStudentsApi();
            console.log('Students API Response:', studentsRes);
            console.log('Students API Raw Response Type:', typeof studentsRes);
            console.log('Students API Raw Response Length:', studentsRes ? studentsRes.length : 'null/undefined');
            if (typeof studentsRes === 'string') {
                console.log('Students API Raw Response (first 100 chars):', studentsRes.substring(0, 100));
                console.log('Students API Raw Response (last 100 chars):', studentsRes.substring(Math.max(0, studentsRes.length - 100)));
            }
        } catch (error) {
            console.error('Error fetching students:', error);
            studentsRes = { success: false, data: [] };
        }
        
        try {
            statsRes = await studentsStatsApi();
            console.log('Stats API Response:', statsRes);
        } catch (error) {
            console.error('Error fetching stats:', error);
            statsRes = { success: false, data: {} };
        }
        
        try {
            metaRes = await studentsMetaApi();
            console.log('Meta API Response:', metaRes);
        } catch (error) {
            console.error('Error fetching meta:', error);
            metaRes = { success: false, data: {} };
        }
        
        // Debug: Log the full response structure
        console.log('Full Students Response:', studentsRes);
        console.log('Full Meta Response:', metaRes);
        console.log('Students Response Type:', typeof studentsRes);
        console.log('Students Response Keys:', studentsRes ? Object.keys(studentsRes) : 'null/undefined');
        console.log('Meta Response Type:', typeof metaRes);
        console.log('Meta Response Keys:', metaRes ? Object.keys(metaRes) : 'null/undefined');
        
        // Fix: Parse string responses as JSON if needed
        if (typeof studentsRes === 'string') {
            try {
                studentsRes = JSON.parse(studentsRes);
                console.log('Parsed students response from string');
            } catch (e) {
                console.error('Failed to parse students response as JSON:', e);
                studentsRes = { success: false, data: [] };
            }
        }
        
        if (typeof metaRes === 'string') {
            try {
                metaRes = JSON.parse(metaRes);
                console.log('Parsed meta response from string');
            } catch (e) {
                console.error('Failed to parse meta response as JSON:', e);
                metaRes = { success: false, data: {} };
            }
        }
        
        // Additional debugging after parsing
        console.log('After parsing - Students Response Type:', typeof studentsRes);
        console.log('After parsing - Meta Response Type:', typeof metaRes);
        if (studentsRes && typeof studentsRes === 'object') {
            console.log('After parsing - Students Response Keys:', Object.keys(studentsRes));
        }
        if (metaRes && typeof metaRes === 'object') {
            console.log('After parsing - Meta Response Keys:', Object.keys(metaRes));
        }
        
        // Ensure students is always an array
        if (studentsRes?.success && Array.isArray(studentsRes.data)) {
            students = studentsRes.data;
            console.log('Using studentsRes.success.data (array):', students.length, 'students');
        } else if (studentsRes?.data && Array.isArray(studentsRes.data)) {
            students = studentsRes.data;
            console.log('Using studentsRes.data (array):', students.length, 'students');
        } else if (studentsRes?.data?.students && Array.isArray(studentsRes.data.students)) {
            students = studentsRes.data.students;
            console.log('Using studentsRes.data.students (array):', students.length, 'students');
        } else if (Array.isArray(studentsRes)) {
            students = studentsRes;
            console.log('Using studentsRes directly (array):', students.length, 'students');
        } else if (typeof studentsRes === 'string') {
            // Handle case where response is still a string after parsing attempt
            try {
                const parsed = JSON.parse(studentsRes);
                if (parsed?.success && Array.isArray(parsed.data)) {
                    students = parsed.data;
                    console.log('Parsed from string - Using parsed.success.data (array):', students.length, 'students');
                } else if (parsed?.data && Array.isArray(parsed.data)) {
                    students = parsed.data;
                    console.log('Parsed from string - Using parsed.data (array):', students.length, 'students');
                } else {
                    students = [];
                    console.warn('Parsed string but data format is still unexpected:', parsed);
                }
            } catch (e) {
                console.error('Failed to parse students response string:', e);
                students = [];
            }
        } else {
            students = [];
            console.warn('Students data is not in expected format:', studentsRes);
            console.warn('Students data type:', typeof studentsRes);
            if (studentsRes && typeof studentsRes === 'object') {
                console.warn('Students data keys:', Object.keys(studentsRes));
            }
        }
        
        // Ensure meta is an object
        if (metaRes?.success && typeof metaRes.data === 'object') {
            meta = metaRes.data;
            console.log('Using metaRes.success.data (object)');
        } else if (metaRes?.data && typeof metaRes.data === 'object') {
            meta = metaRes.data;
            console.log('Using metaRes.data (object)');
        } else if (typeof metaRes === 'object' && !Array.isArray(metaRes)) {
            meta = metaRes;
            console.log('Using metaRes directly (object)');
        } else if (typeof metaRes === 'string') {
            // Handle case where meta response is still a string after parsing attempt
            try {
                const parsed = JSON.parse(metaRes);
                if (parsed?.success && typeof parsed.data === 'object') {
                    meta = parsed.data;
                    console.log('Parsed from string - Using parsed.success.data (object)');
                } else if (parsed?.data && typeof parsed.data === 'object') {
                    meta = parsed.data;
                    console.log('Parsed from string - Using parsed.data (object)');
                } else if (typeof parsed === 'object' && !Array.isArray(parsed)) {
                    meta = parsed;
                    console.log('Parsed from string - Using parsed directly (object)');
                } else {
                    meta = {};
                    console.warn('Parsed string but meta format is still unexpected:', parsed);
                }
            } catch (e) {
                console.error('Failed to parse meta response string:', e);
                meta = {};
            }
        } else {
            meta = {};
            console.warn('Meta data is not in expected format:', metaRes);
            console.warn('Meta data type:', typeof metaRes);
            if (metaRes && typeof metaRes === 'object') {
                console.warn('Meta data keys:', Object.keys(metaRes));
            }
        }
        
        // Update statistics (compute from API by_status for accuracy)
        const stats = statsRes?.data || {};
        const byStatus = Array.isArray(stats.by_status) ? stats.by_status : [];
        const getCountByName = (statusName) => {
            const row = byStatus.find(s => String(s.name || '').toLowerCase() === String(statusName).toLowerCase());
            const num = Number(row?.count);
            return Number.isFinite(num) ? num : 0;
        };
        const totalCount = Number.isFinite(Number(stats.total)) ? Number(stats.total) : students.length;
        const newCount = getCountByName('New');
        const continuingCount = getCountByName('Continuing');
        
        // Calculate active and inactive students
        const activeCount = students.filter(s => s.student_is_active === true || s.student_is_active === 1).length;
        const inactiveCount = students.filter(s => s.student_is_active === false || s.student_is_active === 0).length;
        
        const totalStudentsEl = document.getElementById('statTotalStudents');
        const newStudentsEl = document.getElementById('statNewStudents');
        const continuingStudentsEl = document.getElementById('statContinuingStudents');
        const activeStudentsEl = document.getElementById('statActiveStudents');
        const inactiveStudentsEl = document.getElementById('statInactiveStudents');
        
        if (totalStudentsEl) totalStudentsEl.textContent = totalCount;
        if (newStudentsEl) newStudentsEl.textContent = newCount;
        if (continuingStudentsEl) continuingStudentsEl.textContent = continuingCount;
        if (activeStudentsEl) activeStudentsEl.textContent = activeCount;
        if (inactiveStudentsEl) inactiveStudentsEl.textContent = inactiveCount;
        
        // Update total count badge
        const totalCountEl = document.getElementById('totalCount');
        if (totalCountEl) {
            const total = students.length;
            totalCountEl.textContent = `${total} student${total !== 1 ? 's' : ''}`;
        }
        
        // Fill select options
        fillSelectOptions();
        
        // Apply filters and render
        applyFilters();
        
    } catch (e) {
        console.error('Error loading data:', e);
        // Initialize with empty arrays/objects to prevent further errors
        students = [];
        meta = {};
        
        Swal.fire({
            icon: 'error',
            title: 'Error!',
            text: 'Failed to load students data: ' + (e?.response?.data?.message || e.message || 'Unknown error'),
            confirmButtonText: 'Close',
            customClass: {
                popup: 'swal2-custom-popup',
                confirmButton: 'btn btn-danger px-4 py-2'
            },
            buttonsStyling: false
        });
    }
}

// Change Password Functions
// Change Password removed per requirements

// Bind events
function bindEvents() {
    // Filter events
    document.getElementById('schoolYearFilter')?.addEventListener('change', applyFilters);
    document.getElementById('programFilter')?.addEventListener('change', applyFilters);
    document.getElementById('yearLevelFilter')?.addEventListener('change', applyFilters);
    document.getElementById('modalityFilter')?.addEventListener('change', applyFilters);
    document.getElementById('search')?.addEventListener('input', applyFilters);
    // Pagination event listeners (exactly like employees)
    const pageSizeSel = document.getElementById('studentsPageSizeSelect');
    const prevBtn = document.getElementById('studentsPrevPage');
    const nextBtn = document.getElementById('studentsNextPage');
    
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
        const max = Math.max(1, Math.ceil(filtered.length / pageSize)); 
        if (currentPage < max) { 
            currentPage++; 
            renderTable(); 
        }
    });
    
    // Table header sort clicks
    const header = document.querySelector('table thead tr');
    if (header) {
        const headerToKey = [
            'school_id',        // Student ID
            'full_name',        // Name
            'program_name',      // Program
            'year_level_name',  // Year Level
            'student_is_active', // Active Status
            'modality'          // Modality
        ];
        header.querySelectorAll('th').forEach((th, idx) => {
            if (idx >= headerToKey.length) return; // skip Actions
            th.style.cursor = 'pointer';
            th.addEventListener('click', () => setSort(headerToKey[idx]));
        });
    }
    
    // Button events
    document.getElementById('btnAddStudent')?.addEventListener('click', openAddModal);
    document.getElementById('btnAddStudentEmpty')?.addEventListener('click', openAddModal);
    document.getElementById('refreshBtn')?.addEventListener('click', refreshData);
    document.getElementById('saveStudentBtn')?.addEventListener('click', saveStudent);
    // savePasswordBtn removed

    // Import/Export chooser
    document.getElementById('importExportBtn')?.addEventListener('click', onImportExportClick);

    // CSV input change
    document.getElementById('studentsCsvInput')?.addEventListener('change', onCsvFileSelected);
    
    // Logout
    document.getElementById('logoutBtn')?.addEventListener('click', onLogoutConfirm);
    
    // Sidebar minimize is now handled by SidebarManager
}

// Logout confirmation
function onLogoutConfirm(e) {
    e.preventDefault();
    Swal.fire({
        title: 'Log Out?',
        text: 'You will be signed out of your session. Are you sure you want to continue?',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Yes, Log Out',
        cancelButtonText: 'Cancel',
        customClass: {
            popup: 'swal2-custom-popup',
                    actions: 'd-flex gap-2',
            confirmButton: 'btn btn-success px-4',
            cancelButton: 'btn btn-secondary px-4'
        },
        buttonsStyling: false,
        reverseButtons: true
    }).then(async (r) => {
		if (!r.isConfirmed) return;
		try {
			await axios.post('../../api/auth/logout.php', {}, { withCredentials: true });
		} catch {}
		// Show success toast before redirecting
		try {
			await Swal.fire({
				icon: 'success',
				title: 'Logged out successfully',
				text: 'You have been signed out.',
				timer: 1500,
				toast: true,
				position: 'top-end',
				showConfirmButton: false,
				customClass: { popup: 'swal2-custom-popup' }
			});
		} catch {}
		window.location.href = '../auth/login.html';
    });
}

// Initialize
(async function init() {
    // Enforce session on masterfiles pages
    try { const sc = new SessionChecker(); await sc.init(); } catch {}
    // Initialize session timeout
    const sessionTimeout = new window.SessionTimeoutManager();
    
    // Initialize sidebar manager after DOM is ready
    setTimeout(() => {
        const sidebarManager = new SidebarManager();
        console.log('SidebarManager initialized for students page');
    }, 50);
    
    await initHeaderSidebarProfile();
    bindEvents();
    await loadData();
})();

// removed duplicate refreshData (now unified above)

// Export functions to global scope
window.studentsPage = {
    openAddModal,
    openEditModal,
    openViewModal,
    deleteStudent,
    toggleStudentStatus,
    previousPage,
    nextPage,
    refreshData,
    clearFilters,
    exportData,
    onImportExportClick,
    refreshData,
    editItemFromView
};

// Function to toggle student password visibility
function toggleStudentPasswordVisibility() {
    const passwordField = document.getElementById('password');
    const toggleIcon = document.getElementById('studentPasswordToggleIcon');
    
    if (passwordField.type === 'password') {
        // Temporarily remove readonly to allow type change
        passwordField.readOnly = false;
        passwordField.type = 'text';
        passwordField.readOnly = true;
        toggleIcon.className = 'bi bi-eye-slash';
    } else {
        // Temporarily remove readonly to allow type change
        passwordField.readOnly = false;
        passwordField.type = 'password';
        passwordField.readOnly = true;
        toggleIcon.className = 'bi bi-eye';
    }
}
