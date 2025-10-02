import SidebarManager from '../modules/csdl/sidebarManager.js';
import ProfileManager from '../modules/csdl/profileManager.js';
import FinanceSettingsService from '../modules/finance/settingsService.js';
import SessionChecker from '../auth/sessionChecker.js';

(async function init(){
  try { new window.SessionTimeoutManager(); } catch {}
  // Layout
  new SidebarManager();
  const profile = new ProfileManager();
  // Enforce and check session via SessionChecker and then populate profile
  try { const sc = new SessionChecker(); await sc.init?.(); } catch {}
  const service = new FinanceSettingsService();
  try {
    const sess = await service.getCurrentUser();
    if (sess?.success && (sess.user||sess)) { profile.setUserData(sess.user||sess); profile.bindLogout('logoutBtn'); }
  } catch {}

  // Load current employee profile (from session)
  try{
    const sess = await service.getCurrentUser();
    const user=sess?.user||{};
    const setVal=(id,val)=>{ const el=document.getElementById(id); if(el) el.value = val||''; };
    // These inputs may not exist on Finance settings; set only if present
    setVal('pf_full_name', user.full_name);
    setVal('pf_school_id', user.school_id);
    setVal('pf_role', user.department_name || user.role_name);
    setVal('pf_campus', user.campus_name || (user.campus?.campus_name));
    const emailInput=document.getElementById('ct_email'); if(emailInput) emailInput.value = user.email||'';
    const contactInput=document.getElementById('ct_contact'); if(contactInput) contactInput.value = user.contact_number||'';
    // Profile info cards
    const setText=(id,val)=>{ const el=document.getElementById(id); if(el) el.textContent=val??'-'; };
    setText('profileFullName', user.full_name||'-');
    setText('profileSchoolId', `School ID: ${user.school_id||'-'}`);
    setText('profileDepartment', user.department_name || user.role_name || '-');
    setText('profileCampus', user.campus_name||'-');
    setText('profileEmail', user.email||'-');
    setText('profileContact', user.contact_number||'-');
    setText('profileCreated', user.created_at? new Date(user.created_at).toLocaleDateString(): '-');
    setText('currentEmail', user.email||'-');
    setText('currentContact', user.contact_number||'-');
  }catch{}
  // OTP flows
  let contactOtpVerified=false; let pwOtpVerified=false;
  // Generate password captcha like students
  function genPasswordCaptcha(){ const n1=Math.floor(Math.random()*9)+1; const n2=Math.floor(Math.random()*9)+1; const a1=document.getElementById('passwordCaptchaNum1'); const a2=document.getElementById('passwordCaptchaNum2'); if(a1) a1.textContent=n1; if(a2) a2.textContent=n2; const ans=document.getElementById('passwordCaptchaAnswer'); if(ans){ ans.value=''; ans.classList.remove('valid-answer','invalid-answer'); ans.classList.add('neutral-answer'); } return {n1,n2}; }
  let pwCaptcha = genPasswordCaptcha();
  document.getElementById('passwordRefreshCaptcha')?.addEventListener('click', ()=>{ pwCaptcha = genPasswordCaptcha(); });
  // Real-time coloring for password captcha
  document.getElementById('passwordCaptchaAnswer')?.addEventListener('input', (e)=>{
    e.target.value = e.target.value.replace(/\D+/g,'');
    const v=e.target.value.trim(); if(v===''){ e.target.classList.remove('valid-answer','invalid-answer'); e.target.classList.add('neutral-answer'); return; }
    const expected=(parseInt(document.getElementById('passwordCaptchaNum1').textContent,10)+parseInt(document.getElementById('passwordCaptchaNum2').textContent,10));
    if(/^[0-9]+$/.test(v) && parseInt(v,10)===expected){ e.target.classList.remove('neutral-answer','invalid-answer'); e.target.classList.add('valid-answer'); } else { e.target.classList.remove('neutral-answer','valid-answer'); e.target.classList.add('invalid-answer'); }
  });

  // Password visibility toggles
  const bindToggle=(btnId,inputId)=>{ const btn=document.getElementById(btnId); const input=document.getElementById(inputId); if(btn&&input){ btn.addEventListener('click',()=>{ const t=input.getAttribute('type')==='password'?'text':'password'; input.setAttribute('type',t); const i=btn.querySelector('i'); if(i) i.className=t==='password'?'bi bi-eye':'bi bi-eye-slash'; }); }};
  bindToggle('toggleCurrentPassword','currentPassword');
  bindToggle('toggleNewPassword','newPassword');
  bindToggle('toggleConfirmPassword','confirmPassword');
  // Captcha generation for contact form
  function genContactCaptcha(){ const n1=Math.floor(Math.random()*9)+1; const n2=Math.floor(Math.random()*9)+1; const num1El=document.getElementById('contactCaptchaNum1'); const num2El=document.getElementById('contactCaptchaNum2'); if(num1El) num1El.textContent=n1; if(num2El) num2El.textContent=n2; return {n1,n2}; }
  let captcha = genContactCaptcha();
  document.getElementById('contactRefreshCaptcha')?.addEventListener('click', ()=>{ captcha = genContactCaptcha(); });
  // Live answer coloring
  const answerEl = document.getElementById('contactCaptchaAnswer');
  const neutralize = ()=>{ if(answerEl){ answerEl.classList.remove('valid-answer','invalid-answer'); answerEl.classList.add('neutral-answer'); } };
  neutralize();
  answerEl?.addEventListener('input', ()=>{
    if(!answerEl) return;
    // numeric-only
    answerEl.value = answerEl.value.replace(/\D+/g,'');
    const val = answerEl.value.trim();
    if(val===''){ neutralize(); return; }
    const expected = (parseInt(document.getElementById('contactCaptchaNum1').textContent,10)+parseInt(document.getElementById('contactCaptchaNum2').textContent,10));
    if(/^[0-9]+$/.test(val) && parseInt(val,10)===expected){
      answerEl.classList.remove('neutral-answer','invalid-answer');
      answerEl.classList.add('valid-answer');
    } else {
      answerEl.classList.remove('neutral-answer','valid-answer');
      answerEl.classList.add('invalid-answer');
    }
  });

  // Small themed toast helper
  const fireToast = (icon, title, text)=>{
    const Toast = (Swal&&Swal.mixin)? Swal.mixin({
      toast:true,
      position:'top-end',
      showConfirmButton:false,
      timer:2200,
      timerProgressBar:true,
      iconColor: icon==='error' ? '#dc3545' : (icon==='warning' ? '#ffc107' : '#198754')
    }) : null;
    if(Toast) Toast.fire({ icon, title, text }); else alert(`${title}: ${text}`);
  };

  document.getElementById('btnSendContactOtp')?.addEventListener('click', async()=>{
    let btnSend = document.getElementById('btnSendContactOtp');
    let originalBtnText = btnSend ? btnSend.innerHTML : '';
    try{
      // Trigger native required message for captcha if empty
      const captchaEl = document.getElementById('contactCaptchaAnswer');
      if(captchaEl && captchaEl.hasAttribute('required') && !captchaEl.value.trim()){
        captchaEl.reportValidity?.();
        return;
      }
      const email=document.getElementById('ct_email').value.trim();
      const currentContactDisplay=document.getElementById('currentContact')?.textContent?.trim()||'';
      const currentEmailDisplay=document.getElementById('currentEmail')?.textContent?.trim()||'';
      const newContact=document.getElementById('ct_contact').value.trim();
      // Require either email or contact to be changed
      const changedEmail = email && email !== currentEmailDisplay;
      const changedContact = newContact && newContact !== currentContactDisplay;
      if(!(changedEmail || changedContact)) { fireToast('error','Error!','Please change either your email or contact number before sending OTP'); return; }
      const ans=parseInt(document.getElementById('contactCaptchaAnswer').value,10);
      if(isNaN(ans) || ans !== (parseInt(document.getElementById('contactCaptchaNum1').textContent,10)+parseInt(document.getElementById('contactCaptchaNum2').textContent,10))){
        // Subtle inline error style only
        answerEl?.classList.remove('neutral-answer','valid-answer');
        answerEl?.classList.add('invalid-answer');
        return;
      }
      // Align with backend: action=request
      // Use stable identifier from session (email or school_id) to avoid mismatch when changing email
      const sessForOtp = await service.getCurrentUser();
      const userForOtp = sessForOtp?.user||sessForOtp||{};
      const identifierForOtp = (userForOtp.email && userForOtp.email.trim()!=='') ? userForOtp.email : (userForOtp.school_id||'');
      if(btnSend){ btnSend.disabled = true; btnSend.innerHTML = '<i class="bi bi-hourglass-split me-1"></i> Sending OTP...'; }
      const res=await fetch('../../api/auth/forgot-password.php?action=request', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ identifier: identifierForOtp }) });
      if(res.ok){
        // Show OTP modal (student-style)
        const modalEl = document.getElementById('otpModal');
        const otpModal = new bootstrap.Modal(modalEl);
        otpModal.show();

        const otpTitleEl = modalEl.querySelector('.modal-title');
        const otpInput = document.getElementById('otpCode');
        const otpResendBtn = document.getElementById('resendOtpBtn');

        const setOtpColor = (state)=>{
          if(!otpInput) return;
          otpInput.style.borderWidth = state ? '2px' : '';
          if(state==='success'){ otpInput.style.borderColor='#28a745'; otpInput.style.backgroundColor='#f8fff9'; }
          else if(state==='error'){ otpInput.style.borderColor='#dc3545'; otpInput.style.backgroundColor='#fff8f8'; }
          else if(state==='neutral'){ otpInput.style.borderColor='#6c757d'; otpInput.style.backgroundColor='#f8f9fa'; otpInput.style.borderWidth='1px'; }
          else { otpInput.style.borderColor=''; otpInput.style.backgroundColor=''; otpInput.style.borderWidth=''; }
        };

        const resetOtpUI = ()=>{ if(otpInput){ otpInput.value=''; setOtpColor(null); } };
        resetOtpUI();

        // Auto-resend every 60s with countdown in title
        let countdown = 60; let timerId;
        const updateTitle = ()=>{
          if(!otpTitleEl) return;
          const mm = Math.floor(countdown/60); const ss = String(countdown%60).padStart(2,'0');
          otpTitleEl.innerHTML = '<i class="bi bi-shield-check me-2"></i>OTP Verification <small class="text-muted">(Auto-resend in '+mm+':'+ss+')</small>';
        };
        const startTimer = ()=>{
          clearInterval(timerId);
          countdown = 60; updateTitle();
          timerId = setInterval(async ()=>{
            countdown--; updateTitle();
            if(countdown<=0){
              clearInterval(timerId);
              // auto resend
              try{ await fetch('../../api/auth/forgot-password.php?action=request', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ identifier: identifierForOtp }) }); fireToast('info','OTP resent','OTP automatically resent to your email'); resetOtpUI(); }
              catch{}
              startTimer();
            }
          },1000);
        };
        startTimer();

        // numeric-only and auto-verify on 6 digits with color states
        otpInput.oninput = async (e)=>{
          e.target.value = e.target.value.replace(/[^0-9]/g,'').slice(0,6);
          if(e.target.value.length===0){ setOtpColor(null); return; }
          if(e.target.value.length<6){ setOtpColor('neutral'); return; }
          try{
            const tryVerify = async (ident)=>{
              const resv = await fetch('../../api/auth/forgot-password.php?action=verify', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ identifier: ident, otp: e.target.value }) });
              const data = await resv.json().catch(()=>({success:false}));
              return { ok: resv.ok && data?.success, data };
            };
            let result = await tryVerify(identifierForOtp);
            // Fallback: try alternate identifier (school_id vs email) if first fails
            if(!result.ok){
              const altIdent = userForOtp?.school_id && identifierForOtp!==userForOtp.school_id ? userForOtp.school_id : (userForOtp?.email||'');
              if(altIdent){ result = await tryVerify(altIdent); }
            }
            if(!result.ok) throw new Error(result.data?.message||'OTP verification failed');
            setOtpColor('success');
            // Apply change
            const sess = await service.getCurrentUser();
            const user=sess?.user||sess||{}; const employeeId=user.user_id;
            const updateRes = await service.updateEmployeeContact(employeeId, document.getElementById('ct_email').value.trim(), newContact);
            if(!updateRes?.success) throw new Error(updateRes?.message||'Failed to update contact');
            // Update UI
            const cc=document.getElementById('currentContact'); if(cc && changedContact) cc.textContent=newContact;
            const pe=document.getElementById('profileContact'); if(pe && changedContact) pe.textContent=newContact;
            const ce=document.getElementById('currentEmail'); if(ce && changedEmail) ce.textContent=email;
            const pe2=document.getElementById('profileEmail'); if(pe2 && changedEmail) pe2.textContent=email;
            otpModal.hide();
            clearInterval(timerId);
            Swal.fire({ icon:'success', title:'Success!', text:'Contact information updated successfully!', timer:1800, showConfirmButton:false, toast:true, position:'top-end' });
          }catch(err){
            setOtpColor('error');
            fireToast('error','Invalid OTP','Please check and try again.');
          }
        };

        // Resend button
        otpResendBtn.onclick = async ()=>{
          otpResendBtn.disabled = true;
          otpResendBtn.innerHTML = '<i class="bi bi-clock me-1"></i>Resending...';
          try{
            const r = await fetch('../../api/auth/forgot-password.php?action=request', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ identifier: email }) });
            if(r.ok){ fireToast('success','OTP resent','A new OTP has been sent to your email.'); resetOtpUI(); countdown=60; updateTitle(); }
            else { throw new Error('Failed to resend OTP'); }
          }catch(e){ fireToast('error','Error!','Unable to resend OTP'); }
          finally{ otpResendBtn.disabled=false; otpResendBtn.innerHTML = '<i class="bi bi-arrow-clockwise me-1"></i>Resend OTP'; }
        };
      }
      else { throw new Error('Failed to send OTP'); }
    }catch(e){ Swal.fire({icon:'error',title:'Send OTP failed',text:e?.message||'Unable to send OTP'}); }
    finally{ if(btnSend){ btnSend.disabled=false; btnSend.innerHTML = originalBtnText || '<i class="bi bi-send me-1"></i>Send OTP'; } }
  });
  // Remove explicit verify/save for contact

  // Save contact info (employees table)
  document.getElementById('btnSaveContact')?.addEventListener('click', async()=>{
    try{
      if(!contactOtpVerified){ Swal.fire({icon:'warning',title:'Verify OTP',text:'Please verify the OTP before saving.'}); return; }
      const sess = await service.getCurrentUser();
      const user=sess?.user||sess||{}; const employeeId=user.user_id;
      const res = await service.updateEmployeeContact(employeeId, document.getElementById('ct_email').value.trim(), document.getElementById('ct_contact').value.trim());
      if(res?.success){ Swal.fire({icon:'success',title:'Saved',text:'Contact information updated',timer:1200,showConfirmButton:false}); }
      else { throw new Error(res?.message||'Failed to update'); }
    }catch(e){ Swal.fire({icon:'error',title:'Update failed',text:e?.message||'Unable to update'}); }
  });
  // Password change form submit -> send OTP and auto-verify like students
  document.getElementById('passwordForm')?.addEventListener('submit', async (e)=>{
    e.preventDefault();
    try{
      const submitBtn = document.querySelector('#passwordForm button[type="submit"]');
      const originalText = submitBtn ? submitBtn.innerHTML : '';
      const currentPassword=document.getElementById('currentPassword').value;
      const newPassword=document.getElementById('newPassword').value;
      const confirmPassword=document.getElementById('confirmPassword').value;
      const ans=parseInt(document.getElementById('passwordCaptchaAnswer').value,10);
      const expected=(parseInt(document.getElementById('passwordCaptchaNum1').textContent,10)+parseInt(document.getElementById('passwordCaptchaNum2').textContent,10));
      if(isNaN(ans) || ans!==expected){ const a=document.getElementById('passwordCaptchaAnswer'); a?.classList.remove('neutral-answer','valid-answer'); a?.classList.add('invalid-answer'); return; }
      if(!currentPassword||!newPassword||!confirmPassword){ fireToast('error','Required','Please fill in all password fields'); return; }
      if(newPassword!==confirmPassword){ fireToast('error','Mismatch','New password and confirmation do not match'); return; }
      if(submitBtn){ submitBtn.disabled=true; submitBtn.innerHTML='<i class="bi bi-hourglass-split me-2"></i>Sending OTP...'; }
      // Send OTP to session email
      const sess=await service.getCurrentUser(); const u=sess?.user||sess||{}; const identifier=(u.email||u.school_id||'').trim();
      const sendRes=await fetch('../../api/auth/forgot-password.php?action=request', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ identifier }) });
      if(!sendRes.ok){ throw new Error('Failed to send OTP'); }
      // Show OTP modal and auto-verify when 6 digits entered
      const modalEl=document.getElementById('otpModal'); const otpModal=new bootstrap.Modal(modalEl); otpModal.show();
      const otpInput=document.getElementById('otpCode');
      // Countdown and auto-resend
      const otpTitleEl = modalEl.querySelector('.modal-title');
      const otpResendBtn = document.getElementById('resendOtpBtn');
      let countdown=60; let timerId;
      const updateTitle=()=>{ if(!otpTitleEl) return; const mm=Math.floor(countdown/60); const ss=String(countdown%60).padStart(2,'0'); otpTitleEl.innerHTML = '<i class="bi bi-shield-check me-2"></i>OTP Verification <small class="text-muted">(Auto-resend in '+mm+':'+ss+')</small>'; };
      const startTimer=()=>{ clearInterval(timerId); countdown=60; updateTitle(); timerId=setInterval(async()=>{ countdown--; updateTitle(); if(countdown<=0){ clearInterval(timerId); try{ await fetch('../../api/auth/forgot-password.php?action=request', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ identifier }) }); fireToast('info','OTP resent','OTP automatically resent to your email'); if(otpInput){ otpInput.value=''; } }catch{} startTimer(); } },1000); };
      startTimer();
      otpResendBtn.onclick = async ()=>{ otpResendBtn.disabled=true; otpResendBtn.innerHTML='<i class="bi bi-clock me-1"></i>Resending...'; try{ await fetch('../../api/auth/forgot-password.php?action=request', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ identifier }) }); fireToast('success','OTP resent','A new OTP has been sent to your email.'); if(otpInput){ otpInput.value=''; } countdown=60; updateTitle(); }catch{ fireToast('error','Error!','Unable to resend OTP'); } finally{ otpResendBtn.disabled=false; otpResendBtn.innerHTML='<i class="bi bi-arrow-clockwise me-1"></i>Resend OTP'; } };
      const tryVerify=async(code)=>{
        const r=await fetch('../../api/auth/forgot-password.php?action=verify', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ identifier, otp: code }) });
        const d=await r.json().catch(()=>({success:false}));
        if(r.ok && d?.success){
          // change password via employees endpoint
          const sess2=await service.getCurrentUser(); const uu=sess2?.user||sess2||{};
          const changeRes=await service.changeEmployeePassword(uu.user_id, newPassword);
          if(!changeRes?.success) throw new Error(changeRes?.message||'Failed to update password');
          otpModal.hide(); clearInterval(timerId);
          Swal.fire({ icon:'success', title:'Password changed!', text:'Your password has been updated successfully.', timer:1800, showConfirmButton:false, toast:true, position:'top-end' });
        } else { throw new Error(d?.message||'Invalid OTP'); }
      };
      otpInput.oninput = async(ev)=>{ ev.target.value=ev.target.value.replace(/[^0-9]/g,'').slice(0,6); if(ev.target.value.length===6){ try{ await tryVerify(ev.target.value); }catch{ /* show inline red */ } } };
      if(submitBtn){ submitBtn.disabled=false; submitBtn.innerHTML=originalText; }
    }catch(err){ fireToast('error','Error', err?.message||'Unable to start password change'); }
  });

  // Change password (reuses employees change_password)
  document.getElementById('btnChangePassword')?.addEventListener('click', async()=>{
    const pw=document.getElementById('pw_new').value; const pw2=document.getElementById('pw_confirm').value;
    if(!pw||!pw2){ Swal.fire({icon:'error',title:'Required',text:'Please enter new and confirm password'}); return; }
    if(pw!==pw2){ Swal.fire({icon:'error',title:'Mismatch',text:'Passwords do not match'}); return; }
    if(pw.length<6){ Swal.fire({icon:'error',title:'Weak password',text:'Password must be at least 6 characters'}); return; }
    if(!pwOtpVerified){ Swal.fire({icon:'warning',title:'Verify OTP',text:'Please verify the OTP before changing password.'}); return; }
    try{
      const sess = await service.getCurrentUser();
      const user=sess?.user||sess||{}; const employeeId=user.user_id;
      const res = await service.changeEmployeePassword(employeeId, pw);
      if(res?.success){ Swal.fire({icon:'success',title:'Password updated',timer:1200,showConfirmButton:false}); document.getElementById('pw_new').value=''; document.getElementById('pw_confirm').value=''; }
      else { throw new Error(res?.message||'Failed to change password'); }
    }catch(e){ Swal.fire({icon:'error',title:'Update failed',text:e?.message||'Unable to update'}); }
  });
})();


