// Student Notification Manager
import apiService from '../../services/apiService.js';

class StudentNotificationManager {
    constructor() {
        this.notifications = [];
        this.unreadCount = 0;
        this.init();
    }

    init() {
        // Wait for DOM to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.loadNotifications();
                this.setupEventListeners();
            });
        } else {
            this.loadNotifications();
            this.setupEventListeners();
        }
    }

    async loadNotifications() {
        try {
            // Notifications API is deprecated (410 Gone) - using Web Push instead
            console.log('Notifications API is deprecated, using Web Push instead');
            this.showEmptyNotifications();
        } catch (error) {
            console.error('Failed to load student notifications:', error);
            this.showEmptyNotifications();
        }
    }

    updateNotificationUI() {
        const notificationCount = document.getElementById('notificationCount');
        const notificationsList = document.getElementById('notificationsList');
        const markAllReadBtn = document.getElementById('markAllReadBtn');

        // Update notification count
        if (notificationCount) {
            if (this.unreadCount > 0) {
                notificationCount.textContent = this.unreadCount;
                notificationCount.style.display = 'inline';
            } else {
                notificationCount.style.display = 'none';
            }
        }

        // Update notifications list
        if (notificationsList) {
            if (this.notifications.length === 0) {
                notificationsList.innerHTML = '<li><span class="dropdown-item text-muted">Using Web Push notifications</span></li>';
            } else {
                notificationsList.innerHTML = this.notifications.map(notification => `
                    <li>
                        <a class="dropdown-item ${notification.is_read ? '' : 'fw-bold'}" href="#" data-id="${notification.id}">
                            <div class="d-flex flex-column">
                                <div class="fw-semibold">${notification.title || 'Notification'}</div>
                                <small class="text-muted">${notification.message || ''}</small>
                                <small class="text-muted">${this.formatDate(notification.created_at)}</small>
                            </div>
                        </a>
                    </li>
                `).join('');
            }
        }

        // Update mark all read button
        if (markAllReadBtn) {
            markAllReadBtn.style.display = this.unreadCount > 0 ? 'block' : 'none';
        }
    }

    showEmptyNotifications() {
        const notificationsList = document.getElementById('notificationsList');
        if (notificationsList) {
            notificationsList.innerHTML = '<li><span class="dropdown-item text-muted">Using Web Push notifications</span></li>';
        }
    }

    setupEventListeners() {
        // Mark all as read
        const markAllReadBtn = document.getElementById('markAllReadBtn');
        if (markAllReadBtn) {
            markAllReadBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                await this.markAllAsRead();
            });
        }

        // Individual notification click
        const notificationsList = document.getElementById('notificationsList');
        if (notificationsList) {
            notificationsList.addEventListener('click', async (e) => {
                const notificationItem = e.target.closest('[data-id]');
                if (notificationItem) {
                    e.preventDefault();
                    const notificationId = notificationItem.getAttribute('data-id');
                    await this.markAsRead(notificationId);
                }
            });
        }
    }

    async markAllAsRead() {
        try {
            // Notifications API is deprecated - using Web Push instead
            console.log('Mark all read not available - using Web Push instead');
            this.unreadCount = 0;
            this.updateNotificationUI();
        } catch (error) {
            console.error('Failed to mark all notifications as read:', error);
        }
    }

    async markAsRead(notificationId) {
        try {
            // Notifications API is deprecated - using Web Push instead
            console.log('Mark as read not available - using Web Push instead');
            // Update local state if we have the notification
            const notification = this.notifications.find(n => n.id == notificationId);
            if (notification) {
                notification.is_read = true;
            }
            this.unreadCount = Math.max(0, this.unreadCount - 1);
            this.updateNotificationUI();
        } catch (error) {
            console.error('Failed to mark notification as read:', error);
        }
    }

    formatDate(dateString) {
        if (!dateString) return '';
        
        const date = new Date(dateString);
        const now = new Date();
        const diffInHours = (now - date) / (1000 * 60 * 60);

        if (diffInHours < 1) {
            return 'Just now';
        } else if (diffInHours < 24) {
            return `${Math.floor(diffInHours)}h ago`;
        } else if (diffInHours < 48) {
            return 'Yesterday';
        } else {
            return date.toLocaleDateString();
        }
    }
}

export default StudentNotificationManager;
