// Notification Manager for CSDL Dashboard - Web Push Only
import PushNotificationService from '../../services/pushNotificationService.js';

class NotificationManager {
    constructor() {
        this.pushService = new PushNotificationService();
        this.init();
    }

    async init() {
        // Initialize push notifications only
        try {
            await this.pushService.init();
            console.log('Push notifications initialized');
        } catch (error) {
            console.warn('Push notifications not available:', error);
        }
        
        // Hide notification badge and show no notifications message
        this.hideNotificationBadge();
        this.showNoNotificationsMessage();
    }

    // Hide notification badge since we don't have a list
    hideNotificationBadge() {
        const candidates = [
            document.getElementById('notificationBadge'),
            document.getElementById('notificationCount')
        ].filter(Boolean);
        candidates.forEach(badge => {
            badge.style.display = 'none';
        });
    }

    // Show "No notifications" message in dropdown
    showNoNotificationsMessage() {
        const notificationList = document.getElementById('notificationList');
        if (notificationList) {
            notificationList.innerHTML = '<li class="dropdown-item text-center text-muted">No notifications</li>';
        }
    }

    // Push notification methods
    async requestPushPermission() {
        try {
            return await this.pushService.requestPermissionAndSubscribe();
        } catch (error) {
            console.error('Error requesting push permission:', error);
            return false;
        }
    }

    async unsubscribeFromPush() {
        try {
            return await this.pushService.unsubscribe();
        } catch (error) {
            console.error('Error unsubscribing from push:', error);
            return false;
        }
    }

    isPushEnabled() {
        return this.pushService.isEnabled();
    }

    getPushStatus() {
        return this.pushService.getStatus();
    }
}

export default NotificationManager;
