// Ensure API base is set when loading directly
if (!sessionStorage.getItem('baseAPIUrl')) {
    sessionStorage.setItem('baseAPIUrl', '../../api');
}
import apiService from '../services/apiService.js';

// CAPTCHA variables
let captchaAnswer = 0;

// Auto-resend timer variables
let autoResendTimer = null;
let autoResendCountdown = null;
let resendCountdown = null;
let resendTimer = null;

// Auto-resend timer functions
function startAutoResendTimer() {
    // Clear any existing timer
    if (autoResendTimer) {
        clearInterval(autoResendTimer);
    }
    
    autoResendCountdown = 60; // 1 minute = 60 seconds
    
    autoResendTimer = setInterval(() => {
        autoResendCountdown--;
        
        // Update step title with countdown
        const stepTitle = document.querySelector('#stepVerify h4');
        if (stepTitle) {
            const minutes = Math.floor(autoResendCountdown / 60);
            const seconds = autoResendCountdown % 60;
            stepTitle.innerHTML = `
                <i class="bi bi-shield-check me-2"></i>
                Verify OTP 
                <small class="text-muted">(Auto-resend in ${minutes}:${seconds.toString().padStart(2, '0')})</small>
            `;
        }
        
        if (autoResendCountdown <= 0) {
            // Auto-resend OTP
            autoResendOtp();
            clearInterval(autoResendTimer);
            autoResendTimer = null;
        }
    }, 1000);
}

async function autoResendOtp() {
    try {
        const identifier = (identifierEl.value || '').trim();
        if (!identifier) {
            return;
        }

        console.log('Auto-resending OTP...');
        
        await axios({
            url: `${sessionStorage.getItem('baseAPIUrl')}/auth/forgot-password.php?action=request`,
            method: 'POST',
            data: { identifier },
            timeout: 60000, // 60 seconds timeout
            headers: { 'Content-Type': 'application/json' }
        });

        showToast('OTP automatically resent to your email', 'info');
        startAutoResendTimer(); // Restart the timer
        
    } catch (e) {
        console.error('Auto-resend OTP error:', e);
    }
}

function startResendCountdown() {
    const resendBtn = document.getElementById('btnResendOtp');
    if (!resendBtn) return;

    resendCountdown = 60; // 1 minute countdown
    
    resendTimer = setInterval(() => {
        resendCountdown--;
        
        if (resendCountdown > 0) {
            resendBtn.disabled = true;
            resendBtn.innerHTML = `<i class="bi bi-clock me-1"></i>Resend OTP (${resendCountdown}s)`;
        } else {
            resendBtn.disabled = false;
            resendBtn.innerHTML = '<i class="bi bi-arrow-clockwise me-1"></i>Resend OTP';
            clearInterval(resendTimer);
            resendTimer = null;
        }
    }, 1000);
}

function resetStepTitle() {
    const stepTitle = document.querySelector('#stepVerify h4');
    if (stepTitle) {
        stepTitle.innerHTML = '<i class="bi bi-shield-check me-2"></i>Verify OTP';
    }
}

function clearAllTimers() {
    if (autoResendTimer) {
        clearInterval(autoResendTimer);
        autoResendTimer = null;
    }
    if (resendTimer) {
        clearInterval(resendTimer);
        resendTimer = null;
    }
    resetStepTitle();
}
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast align-items-center text-white bg-${type === 'success' ? 'success' : type === 'error' ? 'danger' : 'info'} border-0`;
    toast.setAttribute('role', 'alert');
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">${message}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    
    // Add to toast container or create one
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toast-container';
        toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
        toastContainer.style.zIndex = '9999';
        document.body.appendChild(toastContainer);
    }
    
    toastContainer.appendChild(toast);
    const bsToast = new bootstrap.Toast(toast, { delay: 3000 });
    bsToast.show();
    
    // Remove toast element after it's hidden
    toast.addEventListener('hidden.bs.toast', () => {
        toast.remove();
    });
}

// Password validation function
function validatePassword(password) {
    const errors = [];
    
    if (password.length < 8) {
        errors.push('At least 8 characters');
    }
    
    if (!/[A-Z]/.test(password)) {
        errors.push('At least one uppercase letter');
    }
    
    if (!/[a-z]/.test(password)) {
        errors.push('At least one lowercase letter');
    }
    
    if (!/\d/.test(password)) {
        errors.push('At least one number');
    }
    
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
        errors.push('At least one special character');
    }
    
    return {
        isValid: errors.length === 0,
        errors: errors
    };
}

const identifierEl = document.getElementById('fpIdentifier');
const stepRequest = document.getElementById('stepRequest');
const stepVerify = document.getElementById('stepVerify');
const stepReset = document.getElementById('stepReset');
const otpEl = document.getElementById('fpOtp');
const newEl = document.getElementById('fpNew');
const confirmEl = document.getElementById('fpConfirm');
const toggleNewBtn = document.getElementById('fpToggleNew');
const toggleConfirmBtn = document.getElementById('fpToggleConfirm');
const validationBox = document.getElementById('fpValidation');
const validationMsg = document.getElementById('fpValidationMsg');

function showStep(step){
    stepRequest.classList.add('d-none');
    stepVerify.classList.add('d-none');
    stepReset.classList.add('d-none');
    
    // Clear timers when changing steps
    clearAllTimers();
    
    if(step==='request') {
        stepRequest.classList.remove('d-none');
    }
    if(step==='verify') {
        stepVerify.classList.remove('d-none');
        // Start auto-resend timer when showing verify step
        startAutoResendTimer();
    }
    if(step==='reset') {
        stepReset.classList.remove('d-none');
    }
}

function bindOtpInputs(){
    const container = document.querySelector('.otp-inputs');
    if(!container) return;
    const cells = Array.from(container.querySelectorAll('input'));
    const setOtpState = (state)=>{
        cells.forEach(c=>{
            c.classList.remove('otp-valid','otp-invalid');
            if(state==='valid') c.classList.add('otp-valid');
            else if(state==='invalid') c.classList.add('otp-invalid');
        });
    };
    const rebuild = ()=>{ 
        otpEl.value = cells.map(i=> (i.value||'').replace(/\D/g,'')).join('').slice(0,6);
        if(otpEl.value.length === 0){ setOtpState('default'); }
    };
    const tryAutoVerify = async ()=>{
        const identifier = (identifierEl.value||'').trim();
        const code = otpEl.value;
        if(code.length!==6 || !identifier) return;
        try{
            await axios({
                url: `${sessionStorage.getItem('baseAPIUrl')}/auth/forgot-password.php?action=verify`,
                method: 'POST',
                data: { identifier, otp: code },
                timeout: 15000,
                headers: { 'Content-Type': 'application/json' }
            });
            setOtpState('valid');
            // proceed automatically to reset step
                showToast('OTP Verified Successfully!', 'success');
            showStep('reset');
        }catch(e){
            setOtpState('invalid');
        }
    };
    cells.forEach((cell, idx)=>{
        cell.addEventListener('input', (e)=>{
            cell.value = cell.value.replace(/\D/g,'').slice(0,1);
            if(cell.value && idx < cells.length-1){ cells[idx+1].focus(); }
            rebuild();
            if(otpEl.value.length===6){ tryAutoVerify(); }
        });
        cell.addEventListener('keydown', (e)=>{
            if(e.key==='Backspace' && !cell.value && idx>0){ cells[idx-1].focus(); }
            if(e.key==='ArrowLeft' && idx>0){ e.preventDefault(); cells[idx-1].focus(); }
            if(e.key==='ArrowRight' && idx<cells.length-1){ e.preventDefault(); cells[idx+1].focus(); }
        });
        cell.addEventListener('paste', (e)=>{
            const data = (e.clipboardData?.getData('text')||'').replace(/\D/g,'').slice(0,6).split('');
            if(!data.length) return;
            e.preventDefault();
            cells.forEach((c,i)=>{ c.value = data[i] || ''; });
            (cells[Math.min(data.length, cells.length)-1]||cells[0]).focus();
            rebuild();
            if(otpEl.value.length===6){ tryAutoVerify(); }
        });
    });
}

bindOtpInputs();

function validatePasswords(){
    const np = (newEl.value||'').trim();
    const cp = (confirmEl.value||'').trim();

    // Basic rules: at least 6 chars and match
    if(np.length === 0 && cp.length === 0){
        validationBox.classList.add('d-none');
        document.getElementById('btnResetPwd').disabled = true;
        return false;
    }
    if(np.length < 6){
        validationMsg.textContent = 'Password must be at least 6 characters.';
        validationBox.classList.remove('d-none');
        document.getElementById('btnResetPwd').disabled = true;
        return false;
    }
    if(cp && np !== cp){
        validationMsg.textContent = 'Passwords do not match.';
        validationBox.classList.remove('d-none');
        document.getElementById('btnResetPwd').disabled = true;
        return false;
    }
    validationBox.classList.add('d-none');
    document.getElementById('btnResetPwd').disabled = false;
    return true;
}

function bindToggles(){
    if(toggleNewBtn){
        toggleNewBtn.addEventListener('click', ()=>{
            const t = newEl.getAttribute('type') === 'password' ? 'text' : 'password';
            newEl.setAttribute('type', t);
            const icon = toggleNewBtn.querySelector('i');
            if(icon) icon.className = t==='password' ? 'bi bi-eye' : 'bi bi-eye-slash';
        });
    }
    if(toggleConfirmBtn){
        toggleConfirmBtn.addEventListener('click', ()=>{
            const t = confirmEl.getAttribute('type') === 'password' ? 'text' : 'password';
            confirmEl.setAttribute('type', t);
            const icon = toggleConfirmBtn.querySelector('i');
            if(icon) icon.className = t==='password' ? 'bi bi-eye' : 'bi bi-eye-slash';
        });
    }
}

bindToggles();
newEl?.addEventListener('input', validatePasswords);
confirmEl?.addEventListener('input', validatePasswords);

// CAPTCHA functions
function setupCaptcha() {
    const refreshCaptchaBtn = document.getElementById('refreshCaptcha');
    if (!refreshCaptchaBtn) return;
    
    generateCaptcha();
    refreshCaptchaBtn.addEventListener('click', generateCaptcha);
}

function generateCaptcha() {
    // Use simpler numbers (1-5) to make it easier
    const num1 = Math.floor(Math.random() * 5) + 1;
    const num2 = Math.floor(Math.random() * 5) + 1;
    captchaAnswer = num1 + num2;
    
    // Update the display
    const captchaNum1 = document.getElementById('captchaNum1');
    const captchaNum2 = document.getElementById('captchaNum2');
    const captchaInput = document.getElementById('captchaInput');
    
    if (captchaNum1) captchaNum1.textContent = num1;
    if (captchaNum2) captchaNum2.textContent = num2;
    if (captchaInput) {
        captchaInput.value = '';
        captchaInput.style.borderColor = ''; // Reset border color
    }
    
    // Focus the input field for better UX
    setTimeout(() => {
        if (captchaInput) captchaInput.focus();
    }, 100);
}

function validateCaptcha() {
    const captchaInput = document.getElementById('captchaInput');
    
    if (!captchaInput) return false;
    
    // Reset border and clear any previous error messages
    captchaInput.style.borderColor = '';
    
    // If empty, just return false without showing error
    if (captchaInput.value.trim() === '') {
        return false;
    }
    
    const userAnswer = parseInt(captchaInput.value.trim());
    
    // Validate if it's a number
    if (isNaN(userAnswer)) {
        captchaInput.style.borderColor = '#dc3545'; // Red for invalid
        return false;
    }
    
    // Check if answer is correct (exact match required)
    if (userAnswer === captchaAnswer) {
        captchaInput.style.borderColor = '#198754'; // Green for correct
        return true;
    } else {
        captchaInput.style.borderColor = '#dc3545'; // Red for wrong
        return false;
    }
}

// Initialize CAPTCHA
setupCaptcha();

// Add CAPTCHA validation to input
const captchaInput = document.getElementById('captchaInput');
if (captchaInput) {
    // Only allow numbers in CAPTCHA input
    captchaInput.addEventListener('input', function(e) {
        // Remove any non-digit characters
        this.value = this.value.replace(/[^0-9]/g, '');
        
        // Validate CAPTCHA in real-time
        validateCaptcha();
    });
}

document.getElementById('btnRequestOtp').addEventListener('click', async ()=>{
    const identifier = (identifierEl.value||'').trim();
    if(!identifier){ 
        Swal.fire({
            icon: 'warning',
            title: 'Enter your email or school ID',
            confirmButtonColor: '#03600f',
            confirmButtonText: 'OK',
            allowOutsideClick: false,
            customClass: {
                popup: 'swal2-custom-popup',
                confirmButton: 'btn btn-primary px-4'
            },
            buttonsStyling: false
        }); 
        return; 
    }
    
    // Validate CAPTCHA before proceeding
    if (!validateCaptcha()) {
        const captchaInput = document.getElementById('captchaInput');
        if (captchaInput.value.trim() !== '') {
            Swal.fire({
                title: 'Incorrect Answer', 
                text: 'Please try again.',
                icon: 'error',
                confirmButtonColor: '#03600f',
                confirmButtonText: 'OK',
                allowOutsideClick: false,
                customClass: {
                    popup: 'swal2-custom-popup',
                    confirmButton: 'btn btn-primary px-4'
                },
                buttonsStyling: false
            });
            generateCaptcha();
        } else {
            Swal.fire({
                title: 'Security Check', 
                text: 'Please complete the simple math problem to continue.',
                icon: 'info',
                confirmButtonColor: '#03600f',
                confirmButtonText: 'OK',
                allowOutsideClick: false,
                customClass: {
                    popup: 'swal2-custom-popup',
                    confirmButton: 'btn btn-primary px-4'
                },
                buttonsStyling: false
            });
        }
        return;
    }
    
    try{
        const btn = document.getElementById('btnRequestOtp');
        if(btn){ btn.disabled=true; btn.innerHTML='<i class="bi bi-hourglass-split me-1"></i>Sending...'; }
        await axios({
            url: `${sessionStorage.getItem('baseAPIUrl')}/auth/forgot-password.php?action=request`,
            method: 'POST',
            data: { identifier },
            timeout: 30000,
            headers: { 'Content-Type': 'application/json' }
        });
        showToast('OTP sent! Please check your email for the 6-digit OTP.', 'success');
        showStep('verify');
        startResendCountdown(); // Start manual resend countdown
    }catch(e){
        showToast(e?.response?.data?.message || e.message || 'Unable to send OTP', 'error');
        // Generate new captcha for security
        generateCaptcha();
    } finally { const btn = document.getElementById('btnRequestOtp'); if(btn){ btn.disabled=false; btn.innerHTML='Send OTP'; } }
});

// Removed manual verify: auto-verification is handled in bindOtpInputs()

document.getElementById('btnResendOtp').addEventListener('click', async ()=>{
    const identifier = (identifierEl.value||'').trim();
    if(!identifier){ 
        Swal.fire({
            icon: 'warning',
            title: 'Enter your email or school ID',
            confirmButtonColor: '#03600f',
            confirmButtonText: 'OK',
            allowOutsideClick: false,
            customClass: {
                popup: 'swal2-custom-popup',
                confirmButton: 'btn btn-primary px-4'
            },
            buttonsStyling: false
        }); 
        return; 
    }
    
    // Check if countdown is active
    if (resendCountdown > 0) {
        showToast(`Please wait ${resendCountdown} seconds before resending`, 'warning');
        return;
    }
    
    try{
        const btn = document.getElementById('btnResendOtp');
        if(btn){ btn.disabled=true; btn.innerHTML='Resending...'; }
        await axios({
            url: `${sessionStorage.getItem('baseAPIUrl')}/auth/forgot-password.php?action=request`,
            method: 'POST',
            data: { identifier },
            timeout: 60000, // 60 seconds timeout
            headers: { 'Content-Type': 'application/json' }
        });
        showToast('OTP resent successfully!', 'success');
        startResendCountdown(); // Start manual resend countdown
        startAutoResendTimer(); // Restart auto-resend timer
    }catch(e){
        showToast(e?.response?.data?.message || e.message || 'Unable to send OTP', 'error');
    } finally { 
        const btn = document.getElementById('btnResendOtp'); 
        if(btn){ 
            btn.disabled=false; 
            btn.innerHTML='<i class="bi bi-arrow-clockwise me-1"></i>Resend OTP'; 
        } 
    }
});

document.getElementById('btnResetPwd').addEventListener('click', async ()=>{
    const identifier = (identifierEl.value||'').trim();
    const otp = (otpEl.value||'').trim();
    const np = newEl.value||'';
    const cp = confirmEl.value||'';
    
    // Validate password strength
    const passwordValidation = validatePassword(np);
    if (!passwordValidation.isValid) {
        showToast('Password requirements: ' + passwordValidation.errors.join(', '), 'error');
        return;
    }
    
    if(np !== cp){ 
        showToast('Passwords do not match', 'error'); 
        return; 
    }
    
    try{
        await apiService.post('auth/forgot-password.php?action=reset', { identifier, otp, new_password: np });
        showToast('Password reset successfully! You can now log in with your new password.', 'success');
        setTimeout(() => {
            window.location.href = '../../views/auth/login.html';
        }, 2000);
    }catch(e){
        showToast(e?.response?.data?.message || e.message || 'Unable to reset password', 'error');
    }
});


