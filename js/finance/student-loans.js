import SidebarManager from '../modules/csdl/sidebarManager.js';
import ProfileManager from '../modules/csdl/profileManager.js';

let loans=[]; let filtered=[]; let page=1; let pageSize=25;

function fmtAmt(n){ return '₱'+(parseFloat(n||0).toLocaleString('en-PH',{minimumFractionDigits:2})); }

async function fetchJSON(method, url, data){
  const full = `../../api/${url}`;
  const opt = { method, credentials:'include', headers:{ 'Content-Type':'application/json' } };
  if(data) opt.body = JSON.stringify(data);
  const res = await fetch(full, opt);
  if(!res.ok){
    // Do not auto-redirect on 401; surface error for UI handling
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status; err.data = await res.json().catch(()=>({}));
    throw err;
  }
  return await res.json();
}

function openImportExportDialog(){
  Swal.fire({
    title:'Choose Action',
    html:'<div class="mb-2">Would you like to import approvals from CSV or export current list?</div>'+
         '<div class="d-flex justify-content-center gap-2">\
            <button id="dlgExport" class="btn btn-success">Export</button>\
            <button id="dlgImport" class="btn btn-primary">Import</button>\
            <button id="dlgCancel" class="btn btn-secondary">Cancel</button>\
          </div>',
    showConfirmButton:false,
    didOpen:()=>{
      document.getElementById('dlgExport').addEventListener('click', ()=>{ Swal.close(); openExportFormatDialog(); });
      document.getElementById('dlgImport').addEventListener('click', ()=>{ Swal.close(); document.getElementById('loansImportInput')?.click(); });
      document.getElementById('dlgCancel').addEventListener('click', ()=>{ Swal.close(); });
    }
  });
}

function openExportFormatDialog(){
  Swal.fire({
    title:'Export Approvals',
    html:'<select id="exportFormat" class="form-select">\
            <option value="csv" selected>CSV</option>\
            <option value="excel">Excel (.xls)</option>\
            <option value="pdf">PDF</option>\
            <option value="word">Word (.doc)</option>\
          </select>',
    showCancelButton:true,
    confirmButtonText:'Export',
    buttonsStyling:false,
    customClass:{ confirmButton:'btn btn-success me-2', cancelButton:'btn btn-secondary' }
  }).then(res=>{ if(!res.isConfirmed) return; const fmt=(document.getElementById('exportFormat')||{value:'csv'}).value; exportLoans(fmt); });
}

async function exportLoans(format){
  const rows=(filtered.length?filtered:loans);
  if(format==='csv'){
    const header=['Application No','Student ID','Student','Current Step','Status','Requested','Approved','Processed By','Date'];
    const data=rows.map(l=>[
      l.loan_application_no||'',
      l.student_school_id||'',
      `${l.student_first_name||''} ${l.student_last_name||''}`.trim(),
      l.current_step_name||'',
      l.finance_approval_status||l.loan_status_name||'',
      (l.loan_amount_can_pay||l.loan_amount||0),
      (l.finance_approved_amount||0),
      `${(l.finance_processed_by_first||'')} ${(l.finance_processed_by_last||'')}`.trim(),
      (l.finance_approval_date||'')
    ]);
    const csv=[header, ...data].map(r=>r.map(v=>{ const s=String(v??''); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }).join(',')).join('\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='finance_loan_approvals.csv'; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},0);
  } else if(format==='excel'){
    const header=['Application No','Student ID','Student','Current Step','Status','Requested','Approved','Processed By','Date'];
    const data=rows.map(l=>[
      l.loan_application_no||'', l.student_school_id||'', `${l.student_first_name||''} ${l.student_last_name||''}`.trim(), l.current_step_name||'', l.finance_approval_status||l.loan_status_name||'', (l.loan_amount_can_pay||l.loan_amount||0), (l.finance_approved_amount||0), `${(l.finance_processed_by_first||'')} ${(l.finance_processed_by_last||'')}`.trim(), (l.finance_approval_date||'')
    ]);
    const xmlHeader = '<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Approvals"><Table>';
    const xmlFooter = '</Table></Worksheet></Workbook>';
    const body = [header, ...data].map(r=>'<Row>'+r.map(c=>`<Cell><Data ss:Type="String">${String(c).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</Data></Cell>`).join('')+'</Row>').join('');
    const content = xmlHeader + body + xmlFooter; const blob=new Blob([content],{type:'application/vnd.ms-excel'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='finance_loan_approvals.xls'; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},0);
  } else if(format==='pdf'){
    // jsPDF autoTable export
    // eslint-disable-next-line no-undef
    const { jsPDF } = window.jspdf || window.jspPDF || window.jspdf || {};
    const doc = new jsPDF('l','pt');
    const rowsData=(filtered.length?filtered:loans).map(l=>[
      l.loan_application_no||'',
      l.student_school_id||'',
      `${l.student_first_name||''} ${l.student_last_name||''}`.trim(),
      l.current_step_name||'',
      l.finance_approval_status||l.loan_status_name||'',
      (l.loan_amount_can_pay||l.loan_amount||0),
      (l.finance_approved_amount||0),
      `${(l.finance_processed_by_first||'')} ${(l.finance_processed_by_last||'')}`.trim(),
      (l.finance_approval_date||'')
    ]);
    // eslint-disable-next-line no-undef
    doc.autoTable({ head:[['Application No','Student ID','Student','Current Step','Status','Requested','Approved','Processed By','Date']], body: rowsData, styles:{ fontSize:8 } });
    doc.save('finance_loan_approvals.pdf');
  } else if(format==='word'){
    const header=['Application No','Student ID','Student','Current Step','Status','Requested','Approved','Processed By','Date'];
    const rowsData=(filtered.length?filtered:loans).map(l=>[
      l.loan_application_no||'', l.student_school_id||'', `${l.student_first_name||''} ${l.student_last_name||''}`.trim(), l.current_step_name||'', l.finance_approval_status||l.loan_status_name||'', (l.loan_amount_can_pay||l.loan_amount||0), (l.finance_approved_amount||0), `${(l.finance_processed_by_first||'')} ${(l.finance_processed_by_last||'')}`.trim(), (l.finance_approval_date||'')
    ]);
    const tableRows=rowsData.map(r=>'<tr>'+r.map(c=>`<td>${String(c).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</td>`).join('')+'</tr>').join('');
    const html = '<html><head><meta charset="utf-8"></head><body><h2>Finance Loan Approvals</h2><table border="1" cellspacing="0" cellpadding="4">'+
      '<tr>'+header.map(h=>`<th>${h}</th>`).join('')+'</tr>'+tableRows+'</table></body></html>';
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='finance_loan_approvals.doc'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(url); a.remove(); },0);
  }
  
  // Log the export operation
  try {
    const recordCount = rows.length;
    await fetchJSON('POST', 'finance/import-export.php', {
      action: 'export',
      file_type: format,
      record_count: recordCount,
      details: {
        filter_applied: filtered.length > 0,
        total_records: loans.length,
        filtered_records: filtered.length
      }
    });
  } catch (e) {
    console.warn('Failed to log export operation:', e);
  }
}

async function handleImportChange(e){
  const file=e.target.files?.[0]; if(!file) return;
  try{
    const text=await file.text();
    const rows=text.split(/\r?\n/).filter(r=>r.trim().length>0);
    if(rows.length<=1) throw new Error('CSV has no rows');
    const header=rows[0].split(',').map(h=>h.trim().toLowerCase());
    const idx=(name)=>header.indexOf(name);
    const required=['application_no','approved_amount','status'];
    const missing=required.filter(c=>idx(c)<0);
    if(missing.length){ throw new Error('Missing columns: '+missing.join(', ')); }
    let updated=0, skipped=0;
    for(let i=1;i<rows.length;i++){
      const cols=parseCsvRow(rows[i]); if(!cols) { skipped++; continue; }
      const appNo=(cols[idx('application_no')]||'').trim();
      const amount=parseFloat(cols[idx('approved_amount')]||'0')||0;
      const status=(cols[idx('status')]||'').toLowerCase();
      // Find the loan by application no in current list
      const loan=loans.find(x=>String(x.loan_application_no||'').trim()===appNo);
      if(!loan){ skipped++; continue; }
      const action = status.includes('declin') ? 'decline' : 'approve';
      try{ await fetchJSON('POST','finance/loan-finance.php',{ loan_id: loan.loan_id, action, approved_amount: amount, remarks: 'Imported via CSV' }); updated++; }
      catch{ skipped++; }
    }
    await load();
    
    // Log the import operation
    try {
      await fetchJSON('POST', 'finance/import-export.php', {
        action: 'import',
        file_type: 'csv',
        record_count: updated,
        details: {
          total_rows: rows.length - 1, // Exclude header
          updated_count: updated,
          skipped_count: skipped,
          file_name: file.name
        }
      });
    } catch (e) {
      console.warn('Failed to log import operation:', e);
    }
    
    Swal.fire({toast:true, position:'top-end', icon:'success', title:'Data Refreshed!', text:'Loans data has been successfully updated. Imported: '+updated+', Skipped: '+skipped, showConfirmButton:false, timer:1600});
  } catch(err){
    Swal.fire({icon:'error',title:'Import failed',text: err?.message || 'Invalid CSV'});
  } finally { e.target.value=''; }
}

function parseCsvRow(line){
  const out=[]; let cur=''; let inQuotes=false; for(let i=0;i<line.length;i++){ const ch=line[i]; if(inQuotes){ if(ch==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else { inQuotes=false; } } else { cur+=ch; } } else { if(ch===','){ out.push(cur); cur=''; } else if(ch==='"'){ inQuotes=true; } else { cur+=ch; } } } out.push(cur); return out;
}
function render(){
  const tbody=document.querySelector('#financeLoansTable tbody'); if(!tbody) return;
  tbody.innerHTML='';
  const start=(page-1)*pageSize; const pageItems=(filtered.length?filtered:loans).slice(start,start+pageSize);
  pageItems.forEach(l=>{
    const tr=document.createElement('tr'); tr.classList.add('align-middle'); tr.style.cursor='pointer';
    tr.innerHTML=`
      <td class="fw-semibold text-primary">${l.loan_application_no||'-'}</td>
      <td><div><strong>${l.student_first_name||''} ${l.student_last_name||''}</strong><br><small class="text-muted">${l.student_school_id||''}</small></div></td>
      <td>${l.current_step_name||'-'}</td>
      <td>${l.finance_approval_status || l.loan_status_name || '-'}</td>
      <td class="text-end">${fmtAmt(l.loan_amount_can_pay||l.loan_amount||0)}</td>
      <td class="text-end">${fmtAmt(l.finance_approved_amount||0)}</td>
      <td>${[(l.finance_processed_by_first||''),(l.finance_processed_by_last||'')].filter(Boolean).join(' ')||'-'}</td>
      <td>${(l.finance_approval_date||'').toString().slice(0,10)}</td>
      <td class="text-end">
        <div class="btn-group">
          <button class="btn btn-sm btn-outline-secondary view-btn">View</button>
          <button class="btn btn-sm btn-success approve-btn">Approve</button>
          <button class="btn btn-sm btn-danger decline-btn">Decline</button>
        </div>
      </td>`;
    tr.addEventListener('click',(e)=>{ if(e.target.closest('button')) return; openView(l); });
    tr.querySelector('.view-btn').addEventListener('click',(e)=>{ e.stopPropagation(); openView(l); });
    tr.querySelector('.approve-btn').addEventListener('click',(e)=>{ e.stopPropagation(); approve(l); });
    tr.querySelector('.decline-btn').addEventListener('click',(e)=>{ e.stopPropagation(); decline(l); });
    tbody.appendChild(tr);
  });
  const total=(filtered.length?filtered:loans).length||0;
  const count=document.getElementById('loansCount'); if(count){ count.textContent=`${total} loan${total!==1?'s':''}`; }
  const info=document.getElementById('loansPageInfo'); if(info){ info.textContent=`${total===0?0:(start+1)}-${Math.min(start+pageSize,total)} of ${total}`; }
}

async function load(){ const res=await fetchJSON('GET','finance/loan-finance.php'); loans=res?.loans||[]; filtered=[]; computeStats(); render(); }

function computeStats(){
  const today=new Date().toISOString().slice(0,10);
  let pending=0, approvedToday=0, declinedToday=0;
  loans.forEach(l=>{
    const status=(l.finance_approval_status||'').toString().toLowerCase();
    if(!status || status==='pending') pending++;
    if(status==='approved' && (l.finance_approval_date||'').slice(0,10)===today) approvedToday++;
    if(status==='declined' && (l.finance_approval_date||'').slice(0,10)===today) declinedToday++;
  });
  const set=(id,val)=>{ const el=document.getElementById(id); if(el) el.textContent=val; };
  set('loanStatPending', pending);
  set('loanStatApprovedToday', approvedToday);
  set('loanStatDeclinedToday', declinedToday);
}

function openView(l){ const el=document.getElementById('loanViewBody'); if(el){ el.innerHTML=`
  <div class="row g-3">
    <div class="col-md-6">
      <div class="card border-0 shadow-sm h-100"><div class="card-header bg-white py-2"><h6 class="mb-0 text-success">Student</h6></div><div class="card-body">
        <div class="mb-2"><small class="text-muted d-block">Name</small><div>${l.student_first_name||''} ${l.student_last_name||''}</div></div>
        <div class="mb-2"><small class="text-muted d-block">School ID</small><div>${l.student_school_id||''}</div></div>
        <div class="mb-2"><small class="text-muted d-block">Program/Year</small><div>${l.program_name||'N/A'} / ${l.year_level_name||'N/A'}</div></div>
      </div></div>
    </div>
    <div class="col-md-6">
      <div class="card border-0 shadow-sm h-100"><div class="card-header bg-white py-2"><h6 class="mb-0 text-success">Loan</h6></div><div class="card-body">
        <div class="mb-2"><small class="text-muted d-block">Application No</small><div>${l.loan_application_no||''}</div></div>
        <div class="mb-2"><small class="text-muted d-block">Current Step</small><div>${l.current_step_name||''}</div></div>
        <div class="mb-2"><small class="text-muted d-block">Finance Status</small><div>${l.finance_approval_status || l.loan_status_name || ''}</div></div>
        <div class="mb-2"><small class="text-muted d-block">Requested Amount</small><div>${fmtAmt(l.loan_amount_can_pay||l.loan_amount||0)}</div></div>
        <div class="mb-2"><small class="text-muted d-block">Approved Amount</small><div>${fmtAmt(l.finance_approved_amount||0)}</div></div>
        <div class="mb-2"><small class="text-muted d-block">Processed By</small><div>${[(l.finance_processed_by_first||''),(l.finance_processed_by_last||'')].filter(Boolean).join(' ')||'-'}</div></div>
        <div class="mb-2"><small class="text-muted d-block">Approval Date</small><div>${(l.finance_approval_date||'').toString().slice(0,10)||'-'}</div></div>
        <div class="mb-2"><small class="text-muted d-block">Student Balance (Remaining / Total)</small><div>${fmtAmt(l.balance_remaining_balance||0)} / ${fmtAmt(l.balance_total_balance||0)}</div></div>
      </div></div>
    </div>
  </div>`; }
  try{ new bootstrap.Modal(document.getElementById('loanViewModal')).show(); }catch(_){ const m=document.getElementById('loanViewModal'); if(m){ m.classList.add('show'); m.style.display='block'; } }
}

async function approve(l){
  const { value: formValues, isConfirmed } = await Swal.fire({
    title:'Approve Loan',
    html:'<input id="aprAmount" type="number" class="form-control mb-2" placeholder="Approved Amount">'+
         '<textarea id="aprRemarks" class="form-control" placeholder="Remarks"></textarea>',
    focusConfirm:false,
    showCancelButton:true,
    confirmButtonText:'Approve',
    buttonsStyling:false,
    customClass:{ confirmButton:'btn btn-success me-2', cancelButton:'btn btn-secondary' },
    preConfirm:()=>({ amount: parseFloat(document.getElementById('aprAmount').value||'0'), remarks: document.getElementById('aprRemarks').value.trim() })
  });
  if(!isConfirmed) return;
  await fetchJSON('POST','finance/loan-finance.php', { loan_id:l.loan_id, action:'approve', approved_amount: formValues.amount, remarks: formValues.remarks });
  Swal.fire({toast:true,position:'top-end',icon:'success',title:'Loan approved.',showConfirmButton:false,timer:1200});
  await load();
}

async function decline(l){
  const { value: remarks, isConfirmed } = await Swal.fire({
    title:'Decline Loan',
    input:'textarea',
    inputPlaceholder:'Remarks',
    showCancelButton:true,
    confirmButtonText:'Decline',
    buttonsStyling:false,
    customClass:{ confirmButton:'btn btn-danger me-2', cancelButton:'btn btn-secondary' }
  });
  if(!isConfirmed) return;
  await fetchJSON('POST','finance/loan-finance.php', { loan_id:l.loan_id, action:'decline', approved_amount: 0, remarks });
  Swal.fire({toast:true,position:'top-end',icon:'success',title:'Loan declined.',showConfirmButton:false,timer:1200});
  await load();
}

(async function init(){
  // Initialize session timeout manager
  try { new SessionTimeoutManager(); } catch {}
  new SidebarManager();
  const profile = new ProfileManager();
  // Ensure session via shared SessionChecker
  try {
    const mod = await import('../auth/sessionChecker.js');
    const SessionChecker = mod.default || mod.SessionChecker || mod;
    if (SessionChecker) {
      const checker = new SessionChecker();
      if (checker.init) await checker.init();
      if (checker.ensureAuthenticated) await checker.ensureAuthenticated();
    }
  } catch(_) {}
  try{ const sess=await fetchJSON('GET','auth/check-session.php'); if(sess?.success && (sess.user||sess)){ profile.setUserData(sess.user||sess); profile.bindLogout('logoutBtn'); } }catch(e){ console.warn('Session check failed (non-fatal in Finance Student Loans):', e?.status||e); }
  document.getElementById('refreshLoansBtn')?.addEventListener('click', async()=>{ const btn=document.getElementById('refreshLoansBtn'); const orig=btn.innerHTML; btn.disabled=true; btn.innerHTML='<i class="bi bi-arrow-clockwise me-1"></i>Refreshing...'; await load(); btn.disabled=false; btn.innerHTML=orig; });
  document.getElementById('btnLoansImportExport')?.addEventListener('click', openImportExportDialog);
  document.getElementById('loansImportInput')?.addEventListener('change', handleImportChange);
  document.getElementById('loansPageSize')?.addEventListener('change', ()=>{ pageSize=parseInt(document.getElementById('loansPageSize').value,10)||25; page=1; render(); });
  document.getElementById('loansPrev')?.addEventListener('click', ()=>{ const total=(filtered.length?filtered:loans).length||0; if(page>1){ page--; render(); } });
  document.getElementById('loansNext')?.addEventListener('click', ()=>{ const total=(filtered.length?filtered:loans).length||0; const max=Math.ceil(total/pageSize)||1; if(page<max){ page++; render(); } });
  await load();
})();


