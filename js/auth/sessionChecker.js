import apiService from '../services/apiService.js';

class SessionChecker {
    constructor() {
        this.isAuthenticated = false;
        this.userData = null;
        this.checkInterval = null;
        this.isChecking = false;
        this.redirected = false; // Prevent multiple redirects
        this.debug = true; // Enable debugging
        
        // Make SessionChecker globally accessible
        window.sessionChecker = this;
    }

    async init() {
        try {
            if (this.debug) console.log('SessionChecker: Initializing...');
            
            this.addLoadingOverlay();
            const isAuthenticated = await this.checkSession();
            
            if (this.debug) console.log('SessionChecker: Initial check result:', isAuthenticated);
            
            if (!isAuthenticated) {
                if (this.debug) console.log('SessionChecker: Not authenticated, redirecting to login');
                this.redirectToLogin();
                return;
            }
            
            if (this.debug) console.log('SessionChecker: Authenticated, removing overlay');
            this.removeLoadingOverlay();
            
            // Set up periodic checks
            this.checkInterval = setInterval(() => {
                console.log('SessionChecker: Periodic session check at', new Date().toLocaleTimeString());
                this.checkSession();
            }, 120000); // Check every 2 minutes
            
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden) this.checkSession();
            });
            
        } catch (error) {
            console.error('SessionChecker: Init error:', error);
            this.redirectToLogin();
        }
    }

    async checkSession() {
        if (this.isChecking) {
            if (this.debug) console.log('SessionChecker: Already checking, returning current state:', this.isAuthenticated);
            return this.isAuthenticated;
        }
        
        this.isChecking = true;
        
        try {
            if (this.debug) console.log('SessionChecker: Checking session via apiService at: auth/check-session.php');
            
            const data = await apiService.get('auth/check-session.php');
            
            if (this.debug) console.log('SessionChecker: Response data:', data);
            
            if (data.success && data.authenticated) {
                if (this.debug) console.log('SessionChecker: Authentication successful for user:', data.user);
                this.isAuthenticated = true;
                this.userData = data.user;
                this.updateUI(data.user);
                // Enforce role-route protection
                this.enforceRoleRoute();
                return true;
            } else {
                if (this.debug) console.log('SessionChecker: Not authenticated, data:', data);
                this.isAuthenticated = false;
                this.userData = null;
                this.redirectToLogin();
                return false;
            }
        } catch (error) {
            if (this.debug) console.error('SessionChecker: Session check failed:', error);
            this.isAuthenticated = false;
            this.userData = null;
            this.redirectToLogin();
            return false;
        } finally {
            this.isChecking = false;
        }
    }

    enforceRoleRoute() {
        if (!this.userData) {
            if (this.debug) console.log('SessionChecker: No user data, skipping role route enforcement');
            return;
        }
        
        const role = (this.userData.role_name || '').toLowerCase();
        const path = window.location.pathname;
        
        if (this.debug) console.log('SessionChecker: Enforcing role route for role:', role, 'path:', path, 'userData:', this.userData);
        
        // If student, only allow /views/student/* pages (note: singular 'student', not 'students')
        if (role === 'student') {
            if (!/\/views\/student\//.test(path)) {
                if (this.debug) console.log('SessionChecker: Redirecting student to student dashboard');
                window.location.replace('../student/dashboard.html');
            }
            return;
        }
        // If staff (admin/finance/assessment/coo) block student area
        if (/\/views\/student\//.test(path)) {
            if (this.debug) console.log('SessionChecker: Redirecting staff to CSDL dashboard');
            window.location.replace('../csdl/dashboard.html');
        }
    }

    updateUI(user) {
        if (this.debug) console.log('SessionChecker: Updating UI for user:', user);
        
        const headerAvatar = document.getElementById('headerUserAvatarImg') || document.getElementById('headerUserAvatar');
        const headerName = document.getElementById('headerUserName');
        if (headerAvatar && user.full_name) {
            const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.full_name)}&background=198754&color=fff&size=32`;
            headerAvatar.src = avatarUrl;
            headerAvatar.alt = user.full_name;
        }
        if (headerName && user.full_name) headerName.textContent = user.full_name;
        const sidebarAvatar = document.getElementById('sidebarProfileAvatar');
        if (sidebarAvatar && user.full_name) {
            const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.full_name)}&background=198754&color=fff&size=64`;
            sidebarAvatar.src = avatarUrl;
            sidebarAvatar.alt = user.full_name;
        }
        const sidebarName = document.getElementById('sidebarProfileName');
        if (sidebarName && user.full_name) sidebarName.textContent = user.full_name;
        const sidebarRole = document.getElementById('sidebarProfileRole');
        if (sidebarRole && user.role_name) sidebarRole.textContent = user.role_name;
    }

    redirectToLogin() {
        if (this.redirected) {
            if (this.debug) console.log('SessionChecker: Already redirected, skipping');
            return;
        }
        
        if (this.debug) console.log('SessionChecker: Redirecting to login');
        
        this.redirected = true;
        localStorage.removeItem('user_session');
        sessionStorage.clear();
        
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: 'Access Denied',
                text: 'Please log in to access this page',
                icon: 'warning',
                timer: 1200,
                showConfirmButton: false,
                allowOutsideClick: false,
                allowEscapeKey: false
            }).then(() => window.location.replace('../auth/login.html'));
        } else {
            window.location.replace('../auth/login.html');
        }
    }

    addLoadingOverlay() {
        if (document.getElementById('sessionCheckOverlay')) return;
        
        const overlay = document.createElement('div');
        overlay.id = 'sessionCheckOverlay';
        overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(255,255,255,0.95);display:flex;justify-content:center;align-items:center;z-index:9999;';
        overlay.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div><p class="mt-2 text-muted">Checking authentication...</p></div>';
        document.body.appendChild(overlay);
    }

    removeLoadingOverlay() {
        const overlay = document.getElementById('sessionCheckOverlay');
        if (overlay) overlay.remove();
    }

    destroy() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }
    }
}

// Export for ES6 modules
export default SessionChecker;

// Also make it available globally for non-module scripts
window.SessionChecker = SessionChecker;
