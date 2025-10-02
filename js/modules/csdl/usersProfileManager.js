import apiService from '../../services/apiService.js';

export default class UsersProfileManager {
    static async setCurrentUserProfile() {
        try {
            const response = await apiService.get('auth/check-session.php');
            if (!response || !response.success || !response.user) return;

            const user = response.user;
            // Prefer API-provided full_name; fallback to composing parts if available
            let fullName = (user.full_name || '').trim();
            if (!fullName) {
                const first = user.user_first_name || '';
                const middle = user.user_middle_name ? user.user_middle_name + ' ' : '';
                const last = user.user_last_name || '';
                fullName = `${first} ${middle}${last}`.trim() || 'User';
            }
            const roleName = user.role_name || 'CSDL';

            const nameEl = document.getElementById('sidebarProfileName');
            if (nameEl) nameEl.textContent = fullName;

            const roleEl = document.getElementById('sidebarProfileRole');
            if (roleEl) roleEl.textContent = roleName;

            const avatarEl = document.getElementById('sidebarProfileAvatar');
            if (avatarEl) {
                const src = `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=198754&color=fff&size=64`;
                avatarEl.setAttribute('src', src);
                avatarEl.setAttribute('alt', fullName);
            }

            const headerImg = document.getElementById('headerUserAvatarImg');
            if (headerImg) {
                const srcSmall = `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=198754&color=fff&size=32`;
                headerImg.setAttribute('src', srcSmall);
                headerImg.setAttribute('alt', fullName);
            }

            const brandBadge = document.querySelector('.navbar-brand .badge');
            if (brandBadge) brandBadge.textContent = roleName;
        } catch {}
    }

    static bindLogout(buttonId = 'logoutBtn') {
        const logoutBtn = document.getElementById(buttonId);
        if (!logoutBtn) return;
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            UsersProfileManager.confirmLogout();
        });
    }

    static async confirmLogout() {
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

        if (!result.isConfirmed) return;
        try {
            const res = await apiService.post('auth/logout.php');
            // Show success toast then redirect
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
    }
}


