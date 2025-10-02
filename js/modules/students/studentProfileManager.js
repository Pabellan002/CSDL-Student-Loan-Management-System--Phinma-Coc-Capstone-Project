// Student Profile Manager
import apiService from '../../services/apiService.js';

class StudentProfileManager {
    constructor() {
        this.currentStudent = null;
        this.init();
    }

    init() {
        // Wait for DOM to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                setTimeout(() => this.initLogout(), 100);
            });
        } else {
            setTimeout(() => this.initLogout(), 100);
        }
    }

    setStudentData(studentData) {
        this.currentStudent = studentData;
        this.updateProfileUI();
    }

    updateProfileUI() {
        if (!this.currentStudent) return;
            
        const fullName = this.currentStudent.full_name || 
                        `${this.currentStudent.student_first_name || ''} ${this.currentStudent.student_last_name || ''}`.trim() || 
                        'Student';
        const initials = this.getInitials(fullName);
            
        // Update header profile
        const headerAvatar = document.getElementById('headerUserAvatarImg');
        if (headerAvatar) {
            headerAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=32`;
            headerAvatar.alt = fullName;
        }
        
        // Update sidebar profile
        const sidebarAvatar = document.getElementById('sidebarProfileAvatar');
        const sidebarName = document.getElementById('sidebarProfileName');
        const sidebarRole = document.getElementById('sidebarProfileRole');
        
        if (sidebarAvatar) {
            sidebarAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=64`;
            sidebarAvatar.alt = fullName;
        }
        
        if (sidebarName) {
            sidebarName.textContent = fullName;
        }
        
        if (sidebarRole) {
            sidebarRole.textContent = 'Student';
        }
    }

    getInitials(name) {
        return name.split(' ')
            .map(word => word.charAt(0))
            .join('')
            .toUpperCase()
            .substring(0, 2);
    }

    initLogout() {
        const logoutBtn = document.getElementById('logoutBtn');
        
        if (logoutBtn) {
            // Remove any existing event listeners
            logoutBtn.replaceWith(logoutBtn.cloneNode(true));
            const newLogoutBtn = document.getElementById('logoutBtn');
            
            newLogoutBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                await this.handleLogout();
            });
            
            console.log('Student logout button initialized');
        } else {
            console.warn('Student logout button not found');
        }
    }

    async handleLogout() {
        try {
            console.log('Student logout initiated');
            
            // Show confirmation dialog
            const result = await Swal.fire({
                title: 'Log Out?',
                text: 'You will be signed out of your session. Are you sure you want to continue?',
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#198754',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Yes, Log Out',
                cancelButtonText: 'Cancel',
                reverseButtons: true
            });

            if (!result.isConfirmed) {
                return; // User cancelled logout
            }

            // Show loading
            Swal.fire({
                title: 'Logging out...',
                text: 'Please wait',
                allowOutsideClick: false,
                didOpen: () => {
                    Swal.showLoading();
                }
            });
            
            // Call logout API
            try {
                await apiService.post('auth/logout.php');
            } catch (error) {
                console.warn('Logout API call failed, but continuing with logout:', error);
                // Continue with logout even if API fails
            }

            // Clear session storage
            sessionStorage.clear();
            localStorage.clear();

            // Show success and redirect
            console.log('Showing logout success toast');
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
                console.log('Logout success toast shown');
            } catch (swalError) {
                console.error('SweetAlert2 error:', swalError);
                alert('Logged out successfully');
            }

            // Redirect to login
            window.location.href = '../auth/login.html';
            
        } catch (error) {
            console.error('Student logout error:', error);
            
            // Even if API fails, clear local data and redirect
            sessionStorage.clear();
            localStorage.clear();
            
            try {
                Swal.fire({
                    icon: 'success',
                    title: 'Logged out successfully',
                    text: 'You have been signed out.',
                    timer: 1500,
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    customClass: { popup: 'swal2-custom-popup' }
                }).then(() => {
                    window.location.href = '../auth/login.html';
                });
            } catch (swalError) {
                console.error('SweetAlert2 error in catch block:', swalError);
                alert('Logged out successfully');
                window.location.href = '../auth/login.html';
            }
        }
    }
}

export default StudentProfileManager;
