// Profile Manager for CSDL Dashboard
import apiService from '../../services/apiService.js';

class ProfileManager {
    constructor() {
        this.currentUser = null;
        this.init();
    }

    init() {
        // Wait for DOM to be ready and SweetAlert2 to be loaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                setTimeout(() => this.initLogout(), 100);
            });
        } else {
            setTimeout(() => this.initLogout(), 100);
        }
    }

    setUserData(userData) {
        this.currentUser = userData;
        this.updateProfileUI();
    }

    updateProfileUI() {
        if (!this.currentUser) return;
            
        const fullName = this.currentUser.full_name || this.currentUser.user_full_name || 'User';
        const roleName = this.currentUser.role_name || 'Staff';
        const initials = this.getInitials(fullName);
            
        // Update header profile
        const headerAvatar = document.getElementById('headerUserAvatarImg');
        const headerName = document.getElementById('headerUserName');
        
        if (headerAvatar) {
            headerAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=198754&color=fff&size=32`;
            headerAvatar.alt = fullName;
        }
        
        if (headerName) {
            headerName.textContent = fullName;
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
            sidebarRole.textContent = roleName;
        }
    }

    getInitials(fullName) {
        if (!fullName || fullName === 'User') {
            return 'U';
        }
        
        const names = fullName.trim().split(' ');
        if (names.length === 1) {
            return names[0].charAt(0).toUpperCase();
        } else if (names.length === 2) {
            return (names[0].charAt(0) + names[1].charAt(0)).toUpperCase();
        } else {
            return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase();
        }
    }

    initLogout() {
        const logoutBtn = document.getElementById('logoutBtn');
        
        if (logoutBtn) {
            // Remove any existing listeners to avoid duplicates
            logoutBtn.replaceWith(logoutBtn.cloneNode(true));
            const newLogoutBtn = document.getElementById('logoutBtn');
            
            newLogoutBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                await this.handleLogout();
            });
            
            console.log('Logout button initialized');
        } else {
            console.warn('Logout button not found');
        }
    }

    // For pages that want to explicitly bind a specific button id
    bindLogout(buttonId){
        const btn = typeof buttonId === 'string' ? document.getElementById(buttonId) : buttonId;
        if (!btn) return;
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            await this.handleLogout();
        });
    }

    async handleLogout() {
        console.log('handleLogout called');
        try {
            // Ensure Swal is available with retry
            let swalAvailable = typeof Swal !== 'undefined';
            console.log('Initial Swal check:', swalAvailable);
            
            if (!swalAvailable) {
                console.warn('SweetAlert2 not immediately available, waiting...');
                // Wait a bit for SweetAlert2 to load
                await new Promise(resolve => setTimeout(resolve, 200));
                swalAvailable = typeof Swal !== 'undefined';
                console.log('After retry Swal check:', swalAvailable);
            }
            
            if (!swalAvailable) {
                console.error('SweetAlert2 not loaded after retry');
                // Fallback to confirm dialog
                if (!confirm('Are you sure you want to log out?')) {
                    return;
                }
            }
            
            const result = await Swal.fire({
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
            });

            if (result.isConfirmed) {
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
                localStorage.removeItem('sidebarCollapsed');

                // Show success and redirect
                console.log('Showing logout success toast');
                if (swalAvailable) {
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
                } else {
                    // Fallback to alert
                    alert('Logged out successfully');
                    console.log('Fallback alert shown');
                }

                // Redirect to login (relative to views/* directories)
                window.location.href = '../auth/login.html';

            }
        } catch (error) {
            console.error('Logout error:', error);
            
            // Even if API fails, clear local data and redirect
            sessionStorage.clear();
            localStorage.removeItem('sidebarCollapsed');
            
            if (typeof Swal !== 'undefined') {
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
            } else {
                alert('Logged out successfully');
                window.location.href = '../auth/login.html';
            }
        }
    }

    // Public methods
    getUserData() {
        return this.currentUser;
    }

    updateUserData(newData) {
        this.currentUser = { ...this.currentUser, ...newData };
        this.updateProfileUI();
    }
}

export default ProfileManager;
