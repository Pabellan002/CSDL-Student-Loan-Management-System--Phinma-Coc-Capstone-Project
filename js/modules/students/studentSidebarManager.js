// Student Sidebar Manager
class StudentSidebarManager {
    constructor() {
        this.isSidebarCollapsed = false;
        this.init();
    }

    init() {
        // Wait for DOM to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.initSidebar();
                this.initMobileSidebar();
                this.loadSidebarState();
            });
        } else {
            this.initSidebar();
            this.initMobileSidebar();
            this.loadSidebarState();
        }
    }

    initSidebar() {
        const sidebar = document.getElementById('sidebarMenu');
        const mainContent = document.getElementById('mainContent');
        const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
        
        if (!sidebar || !mainContent) {
            console.error('Student sidebar elements not found');
            return;
        }

        // Sidebar toggle functionality
        if (sidebarToggleBtn) {
            console.log('Sidebar toggle button found, adding event listener');
            sidebarToggleBtn.addEventListener('click', (e) => {
                console.log('Sidebar toggle clicked!', e);
                this.isSidebarCollapsed = !this.isSidebarCollapsed;
                console.log('New collapsed state:', this.isSidebarCollapsed);
                this.updateSidebarState();
                this.saveSidebarState();
            });
        } else {
            console.error('Sidebar toggle button not found!');
        }

        // Mobile sidebar toggle
        const mobileToggleBtn = document.querySelector('.navbar-toggler');
        const mobileOverlay = document.getElementById('mobileSidebarOverlay');
        
        if (mobileToggleBtn) {
            mobileToggleBtn.addEventListener('click', () => {
                sidebar.classList.toggle('show');
                if (mobileOverlay) {
                    mobileOverlay.classList.toggle('show');
                }
            });
        }

        if (mobileOverlay) {
            mobileOverlay.addEventListener('click', () => {
                sidebar.classList.remove('show');
                mobileOverlay.classList.remove('show');
            });
        }
    }

    initMobileSidebar() {
        // Mobile sidebar functionality
        const mobileOverlay = document.getElementById('mobileSidebarOverlay');
        if (mobileOverlay) {
            mobileOverlay.addEventListener('click', () => {
                document.getElementById('sidebarMenu').classList.remove('show');
                mobileOverlay.classList.remove('show');
            });
        }
    }

    updateSidebarState() {
        const sidebar = document.getElementById('sidebarMenu');
        const mainContent = document.getElementById('mainContent');
        const toggleBtn = document.getElementById('sidebarToggleBtn');
        
        if (this.isSidebarCollapsed) {
            sidebar.classList.add('collapsed');
            mainContent.classList.add('expanded');
            if (toggleBtn) {
                const icon = toggleBtn.querySelector('i');
                if (icon) icon.className = 'bi bi-chevron-right';
            }
        } else {
            sidebar.classList.remove('collapsed');
            mainContent.classList.remove('expanded');
            if (toggleBtn) {
                const icon = toggleBtn.querySelector('i');
                if (icon) icon.className = 'bi bi-chevron-left';
            }
        }
    }

    saveSidebarState() {
        localStorage.setItem('studentSidebarCollapsed', this.isSidebarCollapsed);
    }

    loadSidebarState() {
        const saved = localStorage.getItem('studentSidebarCollapsed');
        if (saved !== null) {
            this.isSidebarCollapsed = saved === 'true';
            this.updateSidebarState();
        }
    }
}

export default StudentSidebarManager;
