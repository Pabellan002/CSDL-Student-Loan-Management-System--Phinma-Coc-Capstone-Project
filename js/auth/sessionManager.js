class SessionManager {
    constructor() {
        this.timeoutDuration = 5 * 60 * 1000; // 5 minutes
        this.warningDuration = 60 * 1000; // 1 minute warning
        this.timeoutId = null;
        this.warningId = null;
        this.lastActivity = Date.now();
        this.isActive = true;
        this.isWarningShown = false;
        
        this.init();
    }

    init() {
        console.log('SessionManager: Initializing 5-minute timeout');
        console.log('SessionManager: Timeout duration:', this.timeoutDuration / 1000, 'seconds');
        console.log('SessionManager: Warning duration:', this.warningDuration / 1000, 'seconds');
        this.trackActivity();
        this.startTimeout();
        
        // Remove the visibility change listener that was causing constant resets
        // The timeout should continue regardless of page visibility
        console.log('SessionManager: Timeout will continue regardless of page visibility');
    }

    trackActivity() {
        // Only track essential user interaction events
        const events = ['click', 'keypress', 'scroll'];
        
        events.forEach(event => {
            document.addEventListener(event, () => {
                this.handleActivity();
            }, true);
        });
        
        console.log('SessionManager: Tracking user activity events:', events);
    }

    handleActivity() {
        if (!this.isActive) return;
        
        this.lastActivity = Date.now();
        this.resetTimeout();
        console.log('SessionManager: Resetting timeout - user activity detected at', new Date().toLocaleTimeString());
    }

    resetTimeout() {
        this.clearTimeouts();
        this.startTimeout();
    }

    startTimeout() {
        if (!this.isActive) return;
        
        const warningTime = this.timeoutDuration - this.warningDuration;
        console.log('SessionManager: Starting timeout - warning will show in', warningTime / 1000, 'seconds');
        
        this.timeoutId = setTimeout(() => {
            console.log('SessionManager: Timeout reached, showing warning');
            this.showWarning();
        }, warningTime);
    }

    clearTimeouts() {
        if (this.timeoutId) {
            clearTimeout(this.timeoutId);
            this.timeoutId = null;
        }
        if (this.warningId) {
            clearTimeout(this.warningId);
            this.warningId = null;
        }
    }

    showWarning() {
        if (this.isWarningShown) return;
        
        this.isWarningShown = true;
        
        const modalHtml = '<div class="modal fade" id="sessionTimeoutModal" tabindex="-1" aria-labelledby="sessionTimeoutModalLabel" aria-hidden="true" data-bs-backdrop="static" data-bs-keyboard="false">' +
            '<div class="modal-dialog modal-dialog-centered">' +
                '<div class="modal-content">' +
                    '<div class="modal-header bg-success text-white">' +
                        '<h5 class="modal-title" id="sessionTimeoutModalLabel">' +
                            '<i class="bi bi-shield-check me-2"></i>Session Timeout Warning' +
                        '</h5>' +
                    '</div>' +
                    '<div class="modal-body text-center">' +
                        '<div class="mb-3">' +
                            '<i class="bi bi-clock-history text-success" style="font-size: 3rem;"></i>' +
                        '</div>' +
                        '<h6 class="mb-3">Your session will expire in <span id="countdownTimer" class="text-success fw-bold">60</span> seconds</h6>' +
                        '<p class="text-muted mb-0">Click "Stay Logged In" to continue your session, or you will be automatically logged out.</p>' +
                    '</div>' +
                    '<div class="modal-footer justify-content-center">' +
                        '<button type="button" class="btn btn-success me-2" id="stayLoggedInBtn">' +
                            '<i class="bi bi-check-circle me-1"></i>Stay Logged In' +
                        '</button>' +
                        '<button type="button" class="btn btn-outline-secondary" id="logoutNowBtn">' +
                            '<i class="bi bi-box-arrow-right me-1"></i>Logout Now' +
                        '</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +
        '</div>';
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        const modal = new bootstrap.Modal(document.getElementById('sessionTimeoutModal'));
        modal.show();
        
        this.startCountdown();
        this.bindModalEvents();
    }

    startCountdown() {
        let timeLeft = 60;
        const timerElement = document.getElementById('countdownTimer');
        
        const countdown = setInterval(() => {
            timeLeft--;
            if (timerElement) {
                timerElement.textContent = timeLeft;
            }
            
            if (timeLeft <= 0) {
                clearInterval(countdown);
                this.logout();
            }
        }, 1000);
    }

    bindModalEvents() {
        document.getElementById('stayLoggedInBtn')?.addEventListener('click', () => {
            this.stayLoggedIn();
        });
        
        document.getElementById('logoutNowBtn')?.addEventListener('click', () => {
            this.logout();
        });
    }

    stayLoggedIn() {
        this.isWarningShown = false;
        this.lastActivity = Date.now();
        this.clearTimeouts();
        this.startTimeout();
        
        const modal = bootstrap.Modal.getInstance(document.getElementById('sessionTimeoutModal'));
        if (modal) {
            modal.hide();
        }
        
        // Immediately clean up modal-related classes and elements
        this.cleanupModalElements();
        
        setTimeout(() => {
            const modalElement = document.getElementById('sessionTimeoutModal');
            if (modalElement) {
                modalElement.remove();
            }
            // Double-check cleanup after modal animation
            this.cleanupModalElements();
        }, 300);
        
        // Dispatch event for pages that need to reload data after session restoration
        window.dispatchEvent(new CustomEvent('sessionRestored', {
            detail: { timestamp: Date.now() }
        }));
        
        this.showToast('Session extended successfully', 'success');
        console.log('Session extended - new timeout started, sessionRestored event dispatched');
    }

    logout() {
        this.isActive = false;
        this.clearTimeouts();

        this.showToast('Session expired. Redirecting to login...', 'warning');

        setTimeout(() => {
            const currentPath = window.location.pathname;
            let loginUrl = '../auth/login.html';
            
            if (currentPath.includes('/csdl/') || currentPath.includes('/coo/') || currentPath.includes('/finance/')) {
                loginUrl = '../auth/login.html';
            } else if (currentPath.includes('/student/')) {
                loginUrl = '../auth/login.html';
            }
            
            window.location.href = loginUrl;
        }, 2000);
    }

    showToast(message, type) {
        // Use SweetAlert2 to match admin design
        if (typeof Swal !== 'undefined') {
            const map = { 
                success: 'success', 
                warning: 'warning', 
                error: 'error', 
                info: 'info' 
            };
            const icon = map[type] || 'info';
            
            Swal.fire({
                toast: true,
                icon,
                title: message,
                position: 'top-end',
                showConfirmButton: false,
                timer: 3000,
                timerProgressBar: true,
                customClass: { popup: 'swal2-custom-popup' }
            });
        } else {
            // Fallback to Bootstrap toast if SweetAlert2 is not available
            let bgClass, iconClass, title;
            
            if (type === 'success') {
                bgClass = 'bg-success';
                iconClass = 'check-circle-fill';
                title = 'Success!';
            } else if (type === 'warning') {
                bgClass = 'bg-warning';
                iconClass = 'exclamation-triangle-fill';
                title = 'Warning!';
            } else {
                bgClass = 'bg-info';
                iconClass = 'info-circle-fill';
                title = 'Info';
            }
            
            const toastDiv = document.createElement('div');
            toastDiv.className = 'toast align-items-center text-white border-0 shadow-sm ' + bgClass;
            toastDiv.setAttribute('role', 'alert');
            toastDiv.setAttribute('aria-live', 'assertive');
            toastDiv.setAttribute('aria-atomic', 'true');
            toastDiv.style.borderRadius = '12px';
            toastDiv.style.minWidth = '300px';
            
            toastDiv.innerHTML = 
                '<div class="d-flex align-items-center">' +
                    '<div class="toast-body d-flex align-items-center">' +
                        '<div class="me-3">' +
                            '<i class="bi bi-' + iconClass + '" style="font-size: 1.2rem;"></i>' +
                        '</div>' +
                        '<div>' +
                            '<div class="fw-semibold">' + title + '</div>' +
                            '<div class="small">' + message + '</div>' +
                        '</div>' +
                    '</div>' +
                    '<button type="button" class="btn-close btn-close-white me-3" data-bs-dismiss="toast" aria-label="Close"></button>' +
                '</div>';

            if (!document.getElementById('toastContainer')) {
                const container = document.createElement('div');
                container.id = 'toastContainer';
                container.className = 'toast-container position-fixed top-0 end-0 p-3';
                container.style.zIndex = '9999';
                document.body.appendChild(container);
            }

            const container = document.getElementById('toastContainer');
            container.appendChild(toastDiv);

            const toast = new bootstrap.Toast(toastDiv, { delay: 4000 });
            toast.show();
        }
    }

    cleanupModalElements() {
        // Remove modal-open class from body
        document.body.classList.remove('modal-open');
        
        // Remove any remaining modal backdrops
        const backdrops = document.querySelectorAll('.modal-backdrop');
        backdrops.forEach(backdrop => {
            backdrop.remove();
        });
        
        // Reset body styles that might have been modified by Bootstrap modal
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
        
        // Remove any modal-related attributes
        document.body.removeAttribute('data-bs-overflow');
        document.body.removeAttribute('data-bs-padding-right');
        
        console.log('Modal cleanup completed - removed backdrops and reset body styles');
    }

    extendSession() {
        this.stayLoggedIn();
    }

    getRemainingTime() {
        const timeSinceActivity = Date.now() - this.lastActivity;
        return Math.max(0, this.timeoutDuration - timeSinceActivity);
    }

    isSessionActive() {
        return this.isActive;
    }

    // Removed pauseTimeout and resumeTimeout methods
    // Timeout now continues regardless of page visibility
}

// Make SessionManager available globally
window.SessionTimeoutManager = SessionManager;

// Also export for ES6 modules
export default SessionManager;
