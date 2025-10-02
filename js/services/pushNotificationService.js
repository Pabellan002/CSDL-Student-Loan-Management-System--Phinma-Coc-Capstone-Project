// Push Notification Service for CSDL Student Loan System
import apiService from './apiService.js';

class PushNotificationService {
    constructor() {
        this.isSupported = 'serviceWorker' in navigator && 'PushManager' in window;
        this.registration = null;
        this.subscription = null;
        this.vapidPublicKey =  "BCOhZcGNyUhdUOnnqgllc9rRU-m24NoGjEacLCAF5kAjyyrEcEnOlGNukBZzZBCbjLymwJA9qrmFk7j74mHp-YY";
    }

    async init() {
        if (!this.isSupported) {
            console.warn('Push notifications not supported');
            return false;
        }

        try {
            // Register service worker
            this.registration = await navigator.serviceWorker.register('/csdl_student_loan/sw.js');
            console.log('Service Worker registered:', this.registration);

            // Check if already subscribed
            this.subscription = await this.registration.pushManager.getSubscription();
            
            if (this.subscription) {
                console.log('Already subscribed to push notifications');
                return true;
            }

            // Request permission and subscribe
            return await this.requestPermissionAndSubscribe();
        } catch (error) {
            console.error('Failed to initialize push notifications:', error);
            return false;
        }
    }

    async requestPermissionAndSubscribe() {
        try {
            const permission = await Notification.requestPermission();
            
            if (permission !== 'granted') {
                console.log('Notification permission denied');
                return false;
            }

            // Subscribe to push notifications
            // Get latest public key from server (in case rotated)
            let publicKey = this.vapidPublicKey;
            try {
                const resp = await apiService.get('notifications/public-key.php');
                if (resp && resp.publicKey) {
                    publicKey = resp.publicKey;
                }
            } catch (_) {}

            this.subscription = await this.registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: this.urlBase64ToUint8Array(publicKey)
            });

            // Send subscription to server
            await this.sendSubscriptionToServer(this.subscription);
            
            console.log('Successfully subscribed to push notifications');
            return true;
        } catch (error) {
            console.error('Failed to subscribe to push notifications:', error);
            return false;
        }
    }

    async sendSubscriptionToServer(subscription) {
        try {
            const data = await apiService.post('notifications/subscribe.php', {
                subscription: subscription.toJSON(),
                userId: this.getCurrentUserId()
            });

            if (data.success) {
                console.log('Subscription sent to server successfully');
            } else {
                throw new Error('Failed to send subscription to server');
            }
        } catch (error) {
            console.error('Error sending subscription to server:', error);
        }
    }

    async unsubscribe() {
        if (this.subscription) {
            try {
                await this.subscription.unsubscribe();
                this.subscription = null;
                
                // Notify server about unsubscription
                await this.notifyServerUnsubscription();
                
                console.log('Unsubscribed from push notifications');
                return true;
            } catch (error) {
                console.error('Failed to unsubscribe:', error);
                return false;
            }
        }
        return false;
    }

    async notifyServerUnsubscription() {
        try {
            await apiService.post('notifications/unsubscribe.php', {
                userId: this.getCurrentUserId()
            });
        } catch (error) {
            console.error('Error notifying server about unsubscription:', error);
        }
    }

    getCurrentUserId() {
        // Get user ID from session or localStorage
        return localStorage.getItem('user_id') || sessionStorage.getItem('user_id') || null;
    }

    urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
            .replace(/-/g, '+')
            .replace(/_/g, '/');

        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);

        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }

    // Check if notifications are enabled
    isEnabled() {
        return this.isSupported && this.subscription !== null;
    }

    // Get subscription status
    getStatus() {
        if (!this.isSupported) return 'not-supported';
        if (!this.subscription) return 'not-subscribed';
        return 'subscribed';
    }
}

export default PushNotificationService;
