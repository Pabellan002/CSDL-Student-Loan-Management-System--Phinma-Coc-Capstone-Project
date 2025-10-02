import apiService from './apiService.js';

class PushService {
    constructor() {
        this.registration = null;
        this.subscription = null;
        this.publicKey = null;
    }

    urlBase64ToUint8Array(base64String) {

        if (!base64String || typeof base64String !== 'string') {
            throw new Error('VAPID public key is missing');
        }
        const cleaned = base64String.trim().replace(/\s+/g, '');
        const padding = '='.repeat((4 - cleaned.length % 4) % 4);
        const base64 = (cleaned + padding).replace(/-/g, '+').replace(/_/g, '/');
        let rawData;
        try {
            rawData = atob(base64);
        } catch (err) {
            console.error('Invalid VAPID public key base64:', cleaned);
            throw new Error('Invalid VAPID public key format');
        }
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
        return outputArray;
    }

    async init() {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
            console.warn('Push not supported');
            return false;
        }
        // Register SW
        this.registration = await navigator.serviceWorker.register('../../sw.js');
        // Get VAPID key
        const resp = await apiService.get('notifications/push-subscriptions.php?action=publicKey');
        this.publicKey = (resp?.publicKey || '').trim();
        if (!this.publicKey || this.publicKey.length < 50) {
            console.warn('VAPID public key not configured or too short');
            return false;
        }
        return true;
    }

    async subscribe() {
        if (!this.registration) await this.init();
        if (!this.publicKey) {
            console.warn('Missing VAPID public key');
            return false;
        }
        const appServerKey = this.urlBase64ToUint8Array(this.publicKey);
        this.subscription = await this.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appServerKey });
        await apiService.post('notifications/push-subscriptions.php', { action: 'subscribe', subscription: this.subscription });
        return true;
    }
}

export default new PushService();


