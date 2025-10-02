// CSDL Dashboard - Main Controller
import SessionChecker from '../auth/sessionChecker.js';
// SessionTimeoutManager is available globally from sessionTimeout.js
import apiService from '../services/apiService.js';
import SidebarManager from '../modules/csdl/sidebarManager.js';
import ProfileManager from '../modules/csdl/profileManager.js';
import DataManager from '../modules/csdl/dataManager.js';
import NotificationManager from '../modules/csdl/notificationManager.js';

class Dashboard {
    constructor() {
        this.sessionChecker = new SessionChecker();
        this.sessionTimeout = new SessionTimeoutManager();
        this.sidebarManager = new SidebarManager();
        this.profileManager = new ProfileManager();
        this.dataManager = new DataManager();
        this.notificationManager = new NotificationManager();
        
        this.init();
    }

    async init() {
        try {
            console.log('Initializing CSDL Dashboard...');
            
            // Check session first
            await this.sessionChecker.checkSession();
            
            // Initialize all components
            await this.initializeComponents();
            
            // Load initial data
            await this.loadInitialData();
            
            console.log('Dashboard initialized successfully');
            
    } catch (error) {
            console.error('Failed to initialize dashboard:', error);
            this.handleInitializationError(error);
        }
    }

    async initializeComponents() {
        // Initialize push notifications (handled by notificationManager now)
        await this.initPushNotifications();
        
        // Load user profile
        await this.loadUserProfile();
        
        // No need to load notifications since we're using Web Push only
    }

    async loadInitialData() {
        try {
            // Load all dashboard data
            const dashboardData = await this.dataManager.loadAllDashboardData();
            
            // Update UI with loaded data
            this.dataManager.updateDashboardStats(dashboardData.stats);
            this.dataManager.updateEnrolledCounts(dashboardData.enrolledCounts);
            this.dataManager.updateApplicationCounts(dashboardData.applicationCounts);
            this.dataManager.updateRecentApplications(dashboardData.recentApplications);
            // Render real-time departments chart
            this.dataManager.updateDepartmentStats(dashboardData.departmentStats);

            // Bind enrolled card to open modal with breakdown
            const enrolledCard = document.getElementById('cardEnrolled');
            if (enrolledCard) {
                enrolledCard.addEventListener('click', () => {
                    const data = this.dataManager.getDashboardData().enrolledCounts || { freshmen: 0, upperclassmen: 0 };
                    const f = document.getElementById('modalFreshmenCount');
                    const u = document.getElementById('modalUpperclassmenCount');
                    if (f) f.textContent = data.freshmen || 0;
                    if (u) u.textContent = data.upperclassmen || 0;
                });
            }
            
            // Initialize month picker and auto render
            const monthlyPicker = document.getElementById('monthlyEndPicker');
            if (monthlyPicker) {
                const now = new Date();
                const ym = now.toISOString().slice(0,7);
                if (!monthlyPicker.value) monthlyPicker.value = ym;
                monthlyPicker.addEventListener('change', async () => {
                    await this.dataManager.renderMonthlyApplicationsChart();
                });
            }
            // Initial render of charts
            await this.dataManager.renderMonthlyApplicationsChart();
            try {
                const deptData = await this.dataManager.loadDepartmentStats();
                this.dataManager.updateDepartmentStats(deptData);
            } catch {}
            try {
                await this.dataManager.renderEmployeeDepartmentChart();
            } catch {}

            console.log('Dashboard data loaded successfully');
            
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
            this.showErrorAlert('Failed to load dashboard data. Please refresh the page.');
        }
    }

    async loadUserProfile() {
        try {
            const userData = await apiService.get('auth/check-session.php');
            if (userData.success && userData.user) {
                this.profileManager.setUserData(userData.user);
                console.log('User profile loaded:', userData.user.full_name);
            }
            
            // Bind logout functionality
            this.profileManager.bindLogout('logoutBtn');
        } catch (error) {
            console.error('Failed to load user profile:', error);
        }
    }

    async initPushNotifications() {
        try {
            // Push notifications are now handled by the notificationManager
            // Just set up the UI controls
            this.setupPushNotificationControls();
            
            console.log('Push notifications initialized');
        } catch (error) {
            console.error('Failed to initialize push notifications:', error);
        }
    }

    setupPushNotificationControls() {
        const enableBtn = document.getElementById('enablePushBtn');
        const disableBtn = document.getElementById('disablePushBtn');
        
        if (enableBtn) {
            enableBtn.addEventListener('click', async () => {
                try {
                    await this.notificationManager.requestPushPermission();
                    this.updatePushNotificationUI(true);
                } catch (error) {
                    console.error('Failed to enable push notifications:', error);
                    this.showErrorAlert('Failed to enable push notifications');
                }
            });
        }
        
        if (disableBtn) {
            disableBtn.addEventListener('click', async () => {
                try {
                    await this.notificationManager.unsubscribeFromPush();
                    this.updatePushNotificationUI(false);
                } catch (error) {
                    console.error('Failed to disable push notifications:', error);
                    this.showErrorAlert('Failed to disable push notifications');
                }
            });
        }
        
        // Update initial UI state
        this.updatePushNotificationUI(this.notificationManager.isPushEnabled());
    }

    updatePushNotificationUI(enabled) {
        const enableBtn = document.getElementById('enablePushBtn');
        const disableBtn = document.getElementById('disablePushBtn');
        
        if (enableBtn && disableBtn) {
            if (enabled) {
                enableBtn.style.display = 'none';
                disableBtn.style.display = 'block';
            } else {
                enableBtn.style.display = 'block';
                disableBtn.style.display = 'none';
            }
        }
    }

    handleInitializationError(error) {
        console.error('Dashboard initialization failed:', error);
        
        if (error.message.includes('Unauthorized') || error.message.includes('Session expired')) {
            // Redirect to login
            window.location.href = '../auth/login.html';
        } else {
            this.showErrorAlert('Failed to initialize dashboard. Please refresh the page.');
        }
    }

    showErrorAlert(message) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: message,
                confirmButtonColor: '#dc3545'
            });
        } else {
            alert(message);
        }
    }

    // Public methods for external access
    getSidebarManager() {
        return this.sidebarManager;
    }

    getProfileManager() {
        return this.profileManager;
    }

    getDataManager() {
        return this.dataManager;
    }

    getNotificationManager() {
        return this.notificationManager;
    }

    async refreshDashboard() {
        try {
            await this.loadInitialData();
            // No need to refresh notifications since we're using Web Push only
            console.log('Dashboard refreshed successfully');
        } catch (error) {
            console.error('Failed to refresh dashboard:', error);
        }
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Create global instance for external access
    window.dashboard = new Dashboard();
    
    // Make notification manager globally accessible for onclick handlers
    window.notificationManager = window.dashboard.getNotificationManager();
});

// Export for module usage
export default Dashboard;
