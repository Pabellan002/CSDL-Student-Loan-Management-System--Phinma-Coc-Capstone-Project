// Sidebar Manager for CSDL Dashboard
class SidebarManager {
    constructor() {
        this.isSidebarCollapsed = false;
        this.isMasterfilesCollapsed = false;
        // Retry control for dropdown handler initialization
        this.dropdownInitAttempts = 0;
        this.dropdownInitMax = 8; // cap retries to avoid console spam
        this._dropdownRetryTimer = null;
        this.init();
    }

    init() {
        this.initSidebar();
        this.initMobileSidebar();
        this.loadSidebarState();
    }

    initSidebar() {
        const sidebar = document.getElementById('sidebarMenu');
        const mainContent = document.getElementById('mainContent');
        const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
        
        if (!sidebar || !mainContent) {
            console.error('Sidebar elements not found');
            return;
        }

        // Sidebar toggle functionality
        if (sidebarToggleBtn) {
            console.log('Toggle button found, adding event listener');
            sidebarToggleBtn.addEventListener('click', () => {
                console.log('Toggle button clicked, current state:', this.isSidebarCollapsed);
                this.isSidebarCollapsed = !this.isSidebarCollapsed;
                this.updateSidebarState();
                this.saveSidebarState();
                // Force global resize so charts/layouts can recalc
                setTimeout(()=> window.dispatchEvent(new Event('resize')), 50);
            });
        } else {
            console.error('Toggle button not found with ID: sidebarToggleBtn');
        }

        // Handle Masterfiles dropdown collapse events
        this.initDropdownHandlers();
    }

    initDropdownHandlers() {
        const masterfilesMenu = document.getElementById('masterfilesMenu');
        const masterfilesToggle = document.querySelector('[data-bs-toggle="collapse"][href="#masterfilesMenu"]');
        
        console.log('Initializing dropdown handlers:', { masterfilesMenu, masterfilesToggle });
        
        if (masterfilesMenu && masterfilesToggle) {
            console.log('Dropdown elements found, attaching event listeners');
            // Reset attempts when elements are found
            this.dropdownInitAttempts = 0;
            if (this._dropdownRetryTimer) { clearTimeout(this._dropdownRetryTimer); this._dropdownRetryTimer = null; }
            
            // Listen for Bootstrap collapse events
            masterfilesMenu.addEventListener('show.bs.collapse', () => {
                console.log('Masterfiles dropdown expanding');
                this.handleDropdownExpand();
            });

            masterfilesMenu.addEventListener('hide.bs.collapse', () => {
                console.log('Masterfiles dropdown collapsing');
                this.handleDropdownCollapse();
            });

            masterfilesMenu.addEventListener('shown.bs.collapse', () => {
                console.log('Masterfiles dropdown expanded');
                this.handleDropdownExpanded();
            });

            masterfilesMenu.addEventListener('hidden.bs.collapse', () => {
                console.log('Masterfiles dropdown collapsed');
                this.handleDropdownCollapsed();
            });
        } else {
            // Only retry if DOM actually contains masterfiles area markers
            const shouldHaveDropdown = !!document.getElementById('masterfilesMenu') || !!document.querySelector('[data-bs-toggle="collapse"][href="#masterfilesMenu"]');

            if (!shouldHaveDropdown) {
                // Not a page with masterfiles dropdown; stop retrying silently
                if (this._dropdownRetryTimer) { clearTimeout(this._dropdownRetryTimer); this._dropdownRetryTimer = null; }
                this.dropdownInitAttempts = 0;
                return;
            }

            // Cap retries and use gentle logging
            if (this.dropdownInitAttempts < this.dropdownInitMax) {
                this.dropdownInitAttempts += 1;
                if (this.dropdownInitAttempts === 1) {
                    console.debug('Masterfiles dropdown not yet available, retrying...');
                }
                const delay = Math.min(100 * this.dropdownInitAttempts, 800); // simple backoff
                if (this._dropdownRetryTimer) { clearTimeout(this._dropdownRetryTimer); }
                this._dropdownRetryTimer = setTimeout(() => {
                    this.initDropdownHandlers();
                }, delay);
            } else {
                console.debug('Stopped retrying masterfiles dropdown initialization after max attempts');
            }
        }
    }

    handleDropdownExpand() {
        // When dropdown is expanding, ensure sidebar is in proper state
        const sidebar = document.getElementById('sidebarMenu');
        if (sidebar && !sidebar.classList.contains('collapsed')) {
            // Sidebar is expanded, no action needed
            return;
        }
    }

    handleDropdownCollapse() {
        // When dropdown is collapsing, prepare for state reset
        const sidebar = document.getElementById('sidebarMenu');
        if (sidebar && !sidebar.classList.contains('collapsed')) {
            // Sidebar is expanded, no action needed
            return;
        }
    }

    handleDropdownExpanded() {
        console.log('Handling dropdown expanded...');
        
        // When dropdown is fully expanded, ensure proper layout
        this.ensureSidebarLayout();
        
        // Reset collapsed state
        this.isMasterfilesCollapsed = false;
        
        // Remove any collapsed state classes
        const sidebar = document.getElementById('sidebarMenu');
        if (sidebar) {
            sidebar.classList.remove('masterfiles-collapsed');
            console.log('Removed masterfiles-collapsed class on expand');
        }
    }

    handleDropdownCollapsed() {
        console.log('Handling dropdown collapsed...');
        
        // When dropdown is fully collapsed, reset sidebar layout
        this.resetSidebarLayout();
        
        // Add a persistent class to indicate dropdown is collapsed
        const sidebar = document.getElementById('sidebarMenu');
        if (sidebar) {
            sidebar.classList.add('masterfiles-collapsed');
            console.log('Added masterfiles-collapsed class');
            
            // Set a flag to track collapsed state
            this.isMasterfilesCollapsed = true;
        }
        
        // Apply persistent styles that won't be overridden
        this.applyPersistentStyles();
        
        // Additional fallback: force layout reset after a longer delay
        setTimeout(() => {
            this.resetSidebarLayout();
            this.applyPersistentStyles();
            console.log('Fallback layout reset applied');
        }, 500);
    }
    
    applyPersistentStyles() {
        const sidebar = document.getElementById('sidebarMenu');
        const sidebarScroll = document.querySelector('.sidebar-scroll');
        const sidebarProfile = document.querySelector('.sidebar-profile-container');
        const sidebarProfileParent = document.querySelector('.border-top');
        
        if (sidebar && sidebarScroll) {
            // Apply persistent styles that override any conflicting CSS
            sidebarScroll.style.setProperty('overflow-y', 'auto', 'important');
            sidebarScroll.style.setProperty('height', '100%', 'important');
            sidebarScroll.style.setProperty('max-height', 'none', 'important');
            
            if (sidebarProfile) {
                sidebarProfile.style.setProperty('transform', 'none', 'important');
                sidebarProfile.style.setProperty('position', 'relative', 'important');
                sidebarProfile.style.setProperty('margin-top', 'auto', 'important');
                sidebarProfile.style.setProperty('margin-bottom', '0', 'important');
            }
            
            if (sidebarProfileParent) {
                sidebarProfileParent.style.setProperty('margin-top', 'auto', 'important');
                sidebarProfileParent.style.setProperty('margin-bottom', '0', 'important');
            }
            
            sidebar.style.setProperty('display', 'flex', 'important');
            sidebar.style.setProperty('flex-direction', 'column', 'important');
            
            console.log('Applied persistent styles');
        }
    }

    ensureSidebarLayout() {
        const sidebar = document.getElementById('sidebarMenu');
        const sidebarScroll = document.querySelector('.sidebar-scroll');
        
        if (sidebar && sidebarScroll) {
            // Ensure proper scrolling behavior
            sidebarScroll.style.overflowY = 'auto';
            sidebarScroll.style.height = '100%';
        }
    }

    resetSidebarLayout() {
        console.log('Resetting sidebar layout...');
        
        const sidebar = document.getElementById('sidebarMenu');
        const sidebarScroll = document.querySelector('.sidebar-scroll');
        const sidebarProfile = document.querySelector('.sidebar-profile-container');
        const sidebarProfileParent = document.querySelector('.border-top');
        
        console.log('Sidebar elements:', { sidebar, sidebarScroll, sidebarProfile, sidebarProfileParent });
        
        if (sidebar && sidebarScroll) {
            // Reset scroll position to top
            sidebarScroll.scrollTop = 0;
            console.log('Reset scroll position to top');
            
            // Ensure proper scrolling behavior with important flags
            sidebarScroll.style.setProperty('overflow-y', 'auto', 'important');
            sidebarScroll.style.setProperty('height', '100%', 'important');
            sidebarScroll.style.setProperty('max-height', 'none', 'important');
            console.log('Reset scroll behavior');
            
            // Reset profile position and parent with important flags
            if (sidebarProfile) {
                sidebarProfile.style.setProperty('transform', 'none', 'important');
                sidebarProfile.style.setProperty('position', 'relative', 'important');
                sidebarProfile.style.setProperty('margin-top', 'auto', 'important');
                sidebarProfile.style.setProperty('margin-bottom', '0', 'important');
                console.log('Reset profile position');
            }
            
            if (sidebarProfileParent) {
                sidebarProfileParent.style.setProperty('margin-top', 'auto', 'important');
                sidebarProfileParent.style.setProperty('margin-bottom', '0', 'important');
                console.log('Reset profile parent position');
            }
            
            // Reset sidebar flex layout with important flags
            sidebar.style.setProperty('display', 'flex', 'important');
            sidebar.style.setProperty('flex-direction', 'column', 'important');
            console.log('Reset sidebar flex layout');
        } else {
            console.warn('Sidebar elements not found for reset');
        }
        
        // Force a reflow to ensure proper layout
        if (sidebar) {
            sidebar.offsetHeight;
            console.log('Forced reflow');
        }
    }

    initMobileSidebar() {
        // Mobile sidebar toggle - look for various possible mobile toggle buttons
        const mobileToggleBtn = document.querySelector('.navbar-toggler') || 
                               document.querySelector('[data-bs-toggle="collapse"][data-bs-target="#sidebarMenu"]') ||
                               document.querySelector('button[data-bs-target="#sidebarMenu"]');
        
        if (mobileToggleBtn) {
            console.log('Mobile toggle button found, attaching event listener');
            mobileToggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('Mobile toggle button clicked');
                this.toggleMobileSidebar();
            });
        } else {
            console.warn('Mobile toggle button not found');
        }
        
        // Close mobile sidebar when clicking outside
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 991.98) {
                const sidebar = document.getElementById('sidebarMenu');
                const mobileToggle = document.querySelector('.navbar-toggler') || 
                                    document.querySelector('[data-bs-toggle="collapse"][data-bs-target="#sidebarMenu"]') ||
                                    document.querySelector('button[data-bs-target="#sidebarMenu"]');
                const overlay = document.getElementById('mobileSidebarOverlay');
                
                if (!sidebar.contains(e.target) && mobileToggle && !mobileToggle.contains(e.target)) {
                    this.closeMobileSidebar();
                }
            }
        });
        
        // Close mobile sidebar on window resize
        window.addEventListener('resize', () => {
            if (window.innerWidth > 991.98) {
                this.closeMobileSidebar();
            }
        });
        
        // Close mobile sidebar when clicking overlay
        const overlay = document.getElementById('mobileSidebarOverlay');
        if (overlay) {
            overlay.addEventListener('click', () => {
                this.closeMobileSidebar();
            });
            
            // Prevent overlay from interfering with sidebar clicks
            overlay.addEventListener('touchstart', (e) => {
                e.stopPropagation();
            });
        }
        
        // Handle touch events for better mobile experience
        this.initTouchHandlers();
    }
    
    initTouchHandlers() {
        const sidebar = document.getElementById('sidebarMenu');
        if (sidebar) {
            let startX = 0;
            let currentX = 0;
            let isDragging = false;
            
            // Touch start
            sidebar.addEventListener('touchstart', (e) => {
                if (window.innerWidth <= 991.98) {
                    startX = e.touches[0].clientX;
                    isDragging = true;
                }
            }, { passive: true });
            
            // Touch move
            sidebar.addEventListener('touchmove', (e) => {
                if (isDragging && window.innerWidth <= 991.98) {
                    currentX = e.touches[0].clientX;
                    const diffX = startX - currentX;
                    
                    // If swiping left (closing sidebar)
                    if (diffX > 50) {
                        this.closeMobileSidebar();
                        isDragging = false;
                    }
                }
            }, { passive: true });
            
            // Touch end
            sidebar.addEventListener('touchend', () => {
                isDragging = false;
            }, { passive: true });
        }
    }

    toggleMobileSidebar() {
        const sidebar = document.getElementById('sidebarMenu');
        
        if (sidebar) {
            const isVisible = sidebar.classList.contains('show');
            if (isVisible) {
                this.closeMobileSidebar();
            } else {
                this.openMobileSidebar();
            }
            console.log('Mobile sidebar toggled:', !isVisible ? 'show' : 'hide');
        } else {
            console.error('Mobile sidebar element not found');
        }
    }
    
    openMobileSidebar() {
        const sidebar = document.getElementById('sidebarMenu');
        const overlay = document.getElementById('mobileSidebarOverlay');
        
        if (sidebar) {
            console.log('Opening mobile sidebar');
            sidebar.classList.add('show');
            if (overlay) {
                overlay.classList.add('show');
            }
            document.body.classList.add('sidebar-open');
            document.body.style.overflow = 'hidden'; // Prevent background scrolling
            // Force a reflow to ensure proper rendering
            sidebar.offsetHeight;
            // Notify listeners to adjust layout
            setTimeout(()=> window.dispatchEvent(new Event('resize')), 50);
        } else {
            console.error('Cannot open mobile sidebar - sidebar element not found');
        }
    }
    
    closeMobileSidebar() {
        const sidebar = document.getElementById('sidebarMenu');
        const overlay = document.getElementById('mobileSidebarOverlay');
        
        if (sidebar) {
            console.log('Closing mobile sidebar');
            sidebar.classList.remove('show');
            if (overlay) {
                overlay.classList.remove('show');
            }
            document.body.classList.remove('sidebar-open');
            document.body.style.overflow = ''; // Restore scrolling
            // Notify listeners to adjust layout
            setTimeout(()=> window.dispatchEvent(new Event('resize')), 50);
        } else {
            console.error('Cannot close mobile sidebar - sidebar element not found');
        }
    }

    updateSidebarState() {
        const sidebar = document.getElementById('sidebarMenu');
        const mainContent = document.getElementById('mainContent');
        const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
        
        console.log('Updating sidebar state:', this.isSidebarCollapsed);
        
        if (this.isSidebarCollapsed) {
            sidebar.classList.add('collapsed');
            // Use both for cross-page consistency
            mainContent.classList.add('sidebar-collapsed');
            mainContent.classList.add('expanded');
            // Update arrow icon to point right when collapsed (to expand)
            if (sidebarToggleBtn) sidebarToggleBtn.innerHTML = '<i class="bi bi-chevron-right"></i>';
            console.log('Sidebar collapsed, classes added');
        } else {
            sidebar.classList.remove('collapsed');
            mainContent.classList.remove('sidebar-collapsed');
            mainContent.classList.remove('expanded');
            // Update arrow icon to point left when expanded (to collapse)
            if (sidebarToggleBtn) sidebarToggleBtn.innerHTML = '<i class="bi bi-chevron-left"></i>';
            console.log('Sidebar expanded, classes removed');
        }
        // Trigger a resize for responsive recalculation
        setTimeout(()=> window.dispatchEvent(new Event('resize')), 50);
    }

    loadSidebarState() {
        this.isSidebarCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
        this.updateSidebarState();
        
        // Ensure proper state after a short delay to allow DOM to settle
        setTimeout(() => {
            this.ensureProperState();
        }, 100);
    }

    saveSidebarState() {
        localStorage.setItem('sidebarCollapsed', this.isSidebarCollapsed);
    }

    // Public methods for external access
    getSidebarState() {
        return this.isSidebarCollapsed;
    }

    setSidebarState(collapsed) {
        this.isSidebarCollapsed = collapsed;
        this.updateSidebarState();
        this.saveSidebarState();
    }

    // Method to force sidebar layout reset (can be called from other scripts)
    forceLayoutReset() {
        this.resetSidebarLayout();
    }

    // Method to ensure proper sidebar state after page load
    ensureProperState() {
        const sidebar = document.getElementById('sidebarMenu');
        const masterfilesMenu = document.getElementById('masterfilesMenu');
        
        if (sidebar && masterfilesMenu) {
            // If masterfiles menu is not shown (collapsed), reset layout
            if (!masterfilesMenu.classList.contains('show')) {
                this.resetSidebarLayout();
            }
        }
    }
}
export default SidebarManager;




