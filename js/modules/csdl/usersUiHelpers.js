export function escapeHtml(s) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(s ?? '').replace(/[&<>"']/g, ch => map[ch]);
}

export function toggleSidebarMinimize() {
    const sidebar = document.getElementById('sidebarMenu');
    const main = document.getElementById('mainContent');
    if (!sidebar || !main) return;
    const isCollapsed = sidebar.classList.toggle('collapsed');
    main.classList.toggle('sidebar-collapsed', isCollapsed);
    const btn = document.getElementById('sidebarToggleBtn');
    if (btn) {
        // Point right when collapsed (expand), left when expanded (collapse)
        btn.innerHTML = sidebar.classList.contains('collapsed')
            ? '<i class="bi bi-chevron-right"></i>'
            : '<i class="bi bi-chevron-left"></i>';
    }
}


