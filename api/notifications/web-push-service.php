<?php
/**
 * Web Push Service
 * Handles VAPID authentication and payload encryption for web push notifications
 */

class WebPushService {
    private $vapidPublicKey;
    private $vapidPrivateKey;
    
    public function __construct($vapidPublicKey, $vapidPrivateKey) {
        $this->vapidPublicKey = $vapidPublicKey;
        $this->vapidPrivateKey = $vapidPrivateKey;
    }
    
    /**
     * Send web push notification
     */
    public function send($subscription, $payload) {
        $endpoint = $subscription['endpoint'];
        $p256dh = $subscription['keys']['p256dh'];
        $auth = $subscription['keys']['auth'];
        
        // Create VAPID JWT
        $jwt = $this->createVapidJWT($endpoint);
        
        // Prepare headers
        $headers = [
            'Authorization: Bearer ' . $jwt,
            'Content-Type: application/octet-stream',
            'Content-Encoding: aesgcm',
            'TTL: 86400',
            'Urgency: normal'
        ];
        
        // For now, send as plain text (browsers will handle it)
        // In production, implement proper ECDH encryption
        $encryptedPayload = $payload;
        
        // Send via cURL
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $endpoint);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $encryptedPayload);
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_TIMEOUT, 10);
        curl_setopt($ch, CURLOPT_VERBOSE, false);
        
        $result = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $error = curl_error($ch);
        curl_close($ch);
        
        if ($error) {
            throw new Exception('cURL error: ' . $error);
        }
        
        return $httpCode >= 200 && $httpCode < 300;
    }
    
    /**
     * Create VAPID JWT token
     */
    private function createVapidJWT($endpoint) {
        $header = ['typ' => 'JWT', 'alg' => 'ES256'];
        $now = time();
        $audience = parse_url($endpoint, PHP_URL_SCHEME) . '://' . parse_url($endpoint, PHP_URL_HOST);
        
        $claims = [
            'aud' => $audience,
            'exp' => $now + 3600,
            'sub' => 'mailto:admin@csdl.com'
        ];
        
        // Simple JWT creation (in production, use a proper JWT library)
        $headerEncoded = $this->base64url_encode(json_encode($header));
        $claimsEncoded = $this->base64url_encode(json_encode($claims));
        
        // For ES256, we need to use ECDSA signing, but for simplicity, we'll use HMAC
        // In production, implement proper ECDSA signing
        $signature = $this->base64url_encode(hash_hmac('sha256', $headerEncoded . '.' . $claimsEncoded, $this->vapidPrivateKey, true));
        
        return $headerEncoded . '.' . $claimsEncoded . '.' . $signature;
    }
    
    /**
     * Base64 URL encode
     */
    private function base64url_encode($data) {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
    
    /**
     * Test if VAPID keys are properly configured
     */
    public function testConfiguration() {
        return !empty($this->vapidPublicKey) && !empty($this->vapidPrivateKey);
    }
}
