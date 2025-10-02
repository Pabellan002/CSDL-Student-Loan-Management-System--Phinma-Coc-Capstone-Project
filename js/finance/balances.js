import SidebarManager from '../modules/csdl/sidebarManager.js';
import ProfileManager from '../modules/csdl/profileManager.js';
// SessionTimeoutManager is available globally from sessionTimeout.js
import { listBalancesApi, balancesMetaApi, balancesStatsApi, createBalanceApi, updateBalanceApi, deleteBalanceApi, exportBalances, importBalancesFromCsv } from '../modules/finance/balancesService.js';

let items=[]; let filtered=[]; let meta={students:[], school_years:[]}; let page=1; let pageSize=25; let sortKey='balance_as_of_date'; let sortAsc=false;
let choicesStudent=null;
let totalCurrent=0; let totalRemaining=0;
let studWithBal1st=0; let studWithBal2nd=0;

function getNumberValue(elId){ const v=parseFloat(document.getElementById(elId)?.value||'0'); return isNaN(v)?0:v; }
function setNumberValue(elId, val){ const el=document.getElementById(elId); if(el){ el.value = (Number(val)||0).toFixed(2); } }
function recalcTotals(){
    const prev = getNumberValue('balance_previous_balance');
    const curr = getNumberValue('balance_current_balance');
    const total = prev + curr; // Total Balance = PB + CB
    const advice = prev + (0.75 * curr); // Advice = 100% PB + 75% CB
    setNumberValue('balance_total_balance', total);
    setNumberValue('balance_advice_to_pay', advice);
}

function compareBy(a,b,k){ const va=(a[k]??'').toString().toLowerCase(); const vb=(b[k]??'').toString().toLowerCase(); if(va<vb)return-1;if(va>vb)return 1;return 0; }
function fmt(n){ return 'PHP ' + new Intl.NumberFormat('en-PH',{minimumFractionDigits:2}).format(n||0); }
function applyFilters(){ const q=(document.getElementById('balSearch')?.value||'').toLowerCase().trim(); const sy=(document.getElementById('balSyFilter')?.value||''); filtered = items.filter(b=>{ const hay=`${b.student_name||''} ${b.school_id||''} ${b.sy_code||''} ${b.semester_name||''}`.toLowerCase(); const matchQ = q===''||hay.includes(q); const matchSy = sy==='all'||sy===''|| String(b.balance_sy_id)===String(sy); return matchQ && matchSy; }); filtered.sort((a,b)=>(sortAsc?1:-1)*compareBy(a,b,sortKey)); page=1; renderTable(); }
function renderTable(){ 
    const tbody=document.querySelector('#balTable tbody'); 
    if(!tbody) return; 
    tbody.innerHTML=''; 
    pageSize=parseInt(document.getElementById('balPageSize').value,10)||25; 
    const start=(page-1)*pageSize; 
    const pageItems=filtered.slice(start,start+pageSize); 
    pageItems.forEach(b=>{ 
        const tr=document.createElement('tr'); 
        tr.classList.add('align-middle'); 
        tr.style.cursor='pointer'; 
        tr.addEventListener('click',()=>openViewModal(b)); 
        tr.innerHTML=`<td>${b.student_name||'-'}</td><td>${b.school_id||'-'}</td><td>${b.sy_code||'-'}</td><td>${b.semester_name||'-'}</td><td>${b.balance_as_of_date||'-'}</td><td>${fmt(b.balance_total_balance)}</td><td>${fmt(b.balance_current_balance)}</td><td>${fmt(b.balance_remaining_balance)}</td><td>${fmt(b.balance_advice_to_pay)}</td><td><div class="dropdown" onclick="event.stopPropagation()"><button class="btn btn-sm btn-outline-secondary dropdown-toggle" data-bs-toggle="dropdown">...</button><ul class="dropdown-menu dropdown-menu-end"><li><a class="dropdown-item" href="#" onclick="event.stopPropagation(); window.financeBalancesPage.openEdit(${b.balance_id})"><i class="bi bi-pencil me-2"></i>Edit</a></li><li><hr class="dropdown-divider"></li><li><a class="dropdown-item text-danger" href="#" onclick="event.stopPropagation(); window.financeBalancesPage.delete(${b.balance_id})"><i class="bi bi-trash me-2"></i>Delete</a></li></ul></div></td>`; 
        tbody.appendChild(tr); 
    }); 
    const info=document.getElementById('balPageInfo'); 
    if(info) info.textContent=`${filtered.length===0?0:(start+1)}-${Math.min(start+pageSize,filtered.length)} of ${filtered.length}`; 
    const totalEl=document.getElementById('totalCount'); if(totalEl){ const total=(filtered.length||items.length||0); totalEl.textContent=`${total} balance${total!==1?'s':''}`; }
}

function resetForm(){ ['balance_id','balance_student_id','balance_sy_id','balance_total_balance','balance_remaining_balance','balance_previous_balance','balance_p1_balance','balance_current_balance','balance_advice_to_pay','balance_city_balance','balance_as_of_date'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; }); const chk=document.getElementById('balance_is_city_scholar'); if(chk) chk.checked=false; updateCityBalanceField(); recalcTotals(); }
function updateCityBalanceField(){ const chk=document.getElementById('balance_is_city_scholar'); const cityBalance=document.getElementById('balance_city_balance'); if(chk && cityBalance){ cityBalance.disabled=!chk.checked; if(!chk.checked) cityBalance.value=''; } recalcTotals(); }
function fillMeta(){
    const s=document.getElementById('balance_student_id');
    if(s){
        s.innerHTML = '<option value="">Select student...</option>' + meta.students.map(x=>`<option value="${x.student_id}" data-custom-properties='{"id":"${x.school_id||''}"}'>${x.full_name} (${x.school_id||''})</option>`).join('');
        // Initialize searchable dropdown using Choices.js
        try{
            if(choicesStudent){ choicesStudent.destroy(); choicesStudent=null; }
            // eslint-disable-next-line no-undef
            choicesStudent = new Choices(s, { searchEnabled:true, removeItemButton:false, placeholderValue:'Select student...', shouldSort:false });
        }catch(_){ /* Choices not available or already initialized */ }
    }
    const y=document.getElementById('balance_sy_id');
    if(y) y.innerHTML = '<option value="">Select school year...</option>' + meta.school_years.map(x=>`<option value="${x.sy_id}">${x.sy_code}</option>`).join('');
    const fy=document.getElementById('balSyFilter');
    if(fy) fy.innerHTML = '<option value="all">All SY</option>'+ meta.school_years.map(x=>`<option value="${x.sy_id}">${x.sy_code}</option>`).join('');
}
function openAddModal(){ resetForm(); document.getElementById('balModalTitle').textContent='Add Balance'; const sel=document.getElementById('balance_student_id'); if(sel){ sel.removeAttribute('disabled'); } try{ choicesStudent?.enable?.(); }catch(_){} new bootstrap.Modal(document.getElementById('balModal')).show(); }
function openEditModal(b){
    resetForm();
    document.getElementById('balModalTitle').textContent='Edit Balance';
    ['balance_id','balance_student_id','balance_sy_id','balance_total_balance','balance_remaining_balance','balance_previous_balance','balance_p1_balance','balance_current_balance','balance_advice_to_pay','balance_city_balance','balance_as_of_date'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value = (b[id] ?? ''); });
    const chk=document.getElementById('balance_is_city_scholar'); if(chk) chk.checked = String(b.balance_is_city_scholar)==='1'||b.balance_is_city_scholar===1; updateCityBalanceField();
    const sel=document.getElementById('balance_student_id'); if(sel){
        if(!Array.from(sel.options).some(o=>String(o.value)===String(b.balance_student_id))){
            const opt=document.createElement('option'); opt.value=String(b.balance_student_id);
            opt.textContent=(b.student_name?`${b.student_name}`:'Student')+ (b.school_id?` (${b.school_id})`:'');
            sel.appendChild(opt);
        }
        sel.value=String(b.balance_student_id);
        sel.setAttribute('disabled','disabled');
    }
    try{ if(choicesStudent){ choicesStudent.setChoiceByValue(String(b.balance_student_id)); choicesStudent.disable(); } }catch(_){}
    new bootstrap.Modal(document.getElementById('balModal')).show();
}
function openViewModal(b){
    const set=(id,val)=>{ const el=document.getElementById(id); if(el) el.textContent=val??'-'; };
    set('viewBalStudent', b.student_name||'-');
    set('viewBalSy', b.sy_code||'-');
    set('viewBalSem', b.semester_name||'-');
    set('viewBalAsOf', b.balance_as_of_date||'-');
    set('viewBalTotal', fmt(b.balance_total_balance));
    set('viewBalCurrent', fmt(b.balance_current_balance));
    set('viewBalRemaining', fmt(b.balance_remaining_balance));
    set('viewBalPrevious', fmt(b.balance_previous_balance));
    set('viewBalP1', fmt(b.balance_p1_balance));
    set('viewBalAdvice', fmt(b.balance_advice_to_pay));
    const modalEl=document.getElementById('balViewModal');
    if(!modalEl) return;
    const instance = bootstrap?.Modal?.getOrCreateInstance ? bootstrap.Modal.getOrCreateInstance(modalEl) : new bootstrap.Modal(modalEl);
    modalEl.addEventListener('hidden.bs.modal', ()=>{ modalEl.classList.remove('show'); modalEl.style.removeProperty('display'); document.body.classList.remove('modal-open'); document.querySelectorAll('.modal-backdrop').forEach(e=>e.remove()); }, { once:true });
    instance.show();
}

async function saveBalance(){ const id=parseInt(document.getElementById('balance_id').value||'0',10); const payload={ balance_id:id, balance_student_id:parseInt(document.getElementById('balance_student_id').value,10), balance_sy_id:parseInt(document.getElementById('balance_sy_id').value,10), balance_total_balance:parseFloat(document.getElementById('balance_total_balance').value||'0'), balance_remaining_balance:parseFloat(document.getElementById('balance_remaining_balance').value||'0'), balance_previous_balance:parseFloat(document.getElementById('balance_previous_balance').value||'0'), balance_p1_balance:parseFloat(document.getElementById('balance_p1_balance').value||'0'), balance_current_balance:parseFloat(document.getElementById('balance_current_balance').value||'0'), balance_advice_to_pay:parseFloat(document.getElementById('balance_advice_to_pay').value||'0'), balance_is_city_scholar: document.getElementById('balance_is_city_scholar').checked?1:0, balance_city_balance:parseFloat(document.getElementById('balance_city_balance').value||'0'), balance_as_of_date:document.getElementById('balance_as_of_date').value }; try{ if(!payload.balance_student_id||!payload.balance_sy_id||!payload.balance_as_of_date) throw new Error('Please complete required fields'); if(id>0) await updateBalanceApi(payload); else await createBalanceApi(payload); bootstrap.Modal.getInstance(document.getElementById('balModal'))?.hide(); await loadData(); Swal.fire({ icon: 'success', title: 'Success!', text: id > 0 ? 'Balance updated successfully' : 'Balance created successfully', showConfirmButton:false, timer:2000, timerProgressBar:true }); } catch(e){ Swal.fire({ icon: 'error', title: 'Error!', text: (e?.response?.data?.message || e.message || 'Unknown error') }); } }

async function deleteBalance(id){
    const ok=await Swal.fire({
        icon:'warning',
        title:'Delete Balance?',
        html:'This action cannot be undone. Are you sure you want to delete this balance record?',
        showCancelButton:true,
        confirmButtonText:'Delete',
        cancelButtonText:'Cancel',
        buttonsStyling:false,
        customClass:{ confirmButton:'btn btn-danger me-2', cancelButton:'btn btn-secondary' }
    });
    if(!ok.isConfirmed) return;
    try{ await deleteBalanceApi(id); await loadData(); Swal.fire({toast:true,position:'top-end',icon:'success',title:'Balance deleted.',showConfirmButton:false,timer:1200}); }
    catch(e){ Swal.fire({ icon:'error', title:'Delete Failed', text:(e?.response?.data?.message||e.message||'Unknown error') }); }
}

async function loadData(){ const [metaRes, listRes, statsRes]=await Promise.all([balancesMetaApi(), listBalancesApi(), balancesStatsApi()]); meta=metaRes?.data||{students:[],school_years:[]}; fillMeta(); items=listRes?.data||[]; // compute totals
    totalCurrent = items.reduce((sum,b)=>(sum+(parseFloat(b.balance_current_balance||0)||0)),0);
    totalRemaining = items.reduce((sum,b)=>(sum+(parseFloat(b.balance_remaining_balance||0)||0)),0);
    // Count students with a non-zero remaining (or total) per semester
    const hasBal1st = new Set();
    const hasBal2nd = new Set();
    items.forEach(b=>{
        const remaining = parseFloat(b.balance_remaining_balance||0)||0;
        const total = parseFloat(b.balance_total_balance||0)||0;
        const hasBal = (remaining>0) || (total>0);
        if(!hasBal) return;
        const sid = String(b.balance_student_id||b.student_id||'');
        const sem = (b.semester_name||'').toUpperCase();
        if(sem.includes('1')) hasBal1st.add(sid);
        if(sem.includes('2')) hasBal2nd.add(sid);
    });
    studWithBal1st = hasBal1st.size;
    studWithBal2nd = hasBal2nd.size;
    applyFilters();
    try{ document.getElementById('balTotal').textContent = statsRes?.data?.total ?? (items.length||0); } catch{}
    try{ document.getElementById('balStudWithBal1st').textContent = studWithBal1st; } catch{}
    try{ document.getElementById('balStudWithBal2nd').textContent = studWithBal2nd; } catch{}
}

function bind(){ document.getElementById('balSearch')?.addEventListener('input', applyFilters); document.getElementById('balSyFilter')?.addEventListener('change', applyFilters); document.getElementById('balRefreshBtn')?.addEventListener('click', refreshData); document.getElementById('balPageSize')?.addEventListener('change',()=>{page=1;renderTable();}); document.getElementById('balPrev')?.addEventListener('click',()=>{ if(page>1){ page--; renderTable(); } }); document.getElementById('balNext')?.addEventListener('click',()=>{ const max=Math.ceil(filtered.length/pageSize)||1; if(page<max){ page++; renderTable(); } }); document.getElementById('btnAddBal')?.addEventListener('click', openAddModal); document.getElementById('saveBalBtn')?.addEventListener('click', saveBalance); const header=document.querySelector('#balTable thead tr'); if(header){ header.querySelectorAll('th.sortable')?.forEach(th=>{ th.style.cursor='pointer'; const key=th.getAttribute('data-sort'); th.addEventListener('click',()=>{ if(sortKey===key){ sortAsc=!sortAsc; } else { sortKey=key; sortAsc=true; } applyFilters(); }); }); } document.querySelector('#balTable tbody')?.addEventListener('click', (e)=>{ const link=e.target.closest('a[data-action]'); if(link){ e.preventDefault(); const id=parseInt(link.getAttribute('data-id'),10); const act=link.getAttribute('data-action'); const rec=items.find(x=>x.balance_id===id); if(act==='edit') openEditModal(rec); else if(act==='delete') deleteBalance(id); return; } const row=e.target.closest('tr'); if(!row) return; const pageSizeVal=parseInt(document.getElementById('balPageSize').value,10)||25; const start=(page-1)*pageSizeVal; const rowIndex=[...row.parentNode.children].indexOf(row); const rec=filtered[start+rowIndex]; if(rec) openViewModal(rec); }); document.getElementById('btnImportExport')?.addEventListener('click', openImportExportDialog); document.getElementById('balImportInput')?.addEventListener('change', handleImportChange); 
    // Auto-recalc on value change
    ['balance_previous_balance','balance_current_balance','balance_city_balance'].forEach(id=>{ document.getElementById(id)?.addEventListener('input', recalcTotals); });
    document.getElementById('balance_is_city_scholar')?.addEventListener('change', updateCityBalanceField);
}

(async function init(){
    // Initialize session timeout
    const sessionTimeout = new SessionTimeoutManager();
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
    
    new SidebarManager();
    const profile = new ProfileManager();
    try{
        const sess = await (await import('../services/apiService.js')).default.get('auth/check-session.php');
        if(sess?.success && (sess.user||sess)){ profile.setUserData(sess.user||sess); profile.bindLogout('logoutBtn'); }
    }catch{}
    bind();
    await loadData();
    window.financeBalancesPage={ openEdit:(id)=>{ const b=items.find(x=>x.balance_id==id); if(b) openEditModal(b); }, delete:(id)=>{ deleteBalance(id); } };
})();

async function refreshData(){ const btn=document.getElementById('balRefreshBtn'); const orig=btn?btn.innerHTML:''; if(btn){ btn.disabled=true; btn.innerHTML='<i class="bi bi-arrow-clockwise me-1"></i>Refreshing...'; } try{ await loadData(); Swal.fire({toast:true, position:'top-end', icon:'success', title:'Data Refreshed!', text:'Balance data has been updated successfully.', showConfirmButton:false, timer:1400}); } catch(e){ Swal.fire({toast:true, position:'top-end', icon:'error', title:'Refresh Failed', text:'Unable to refresh balances.', showConfirmButton:false, timer:1800}); } finally { if(btn){ btn.disabled=false; btn.innerHTML=orig; } } }
function openImportExportDialog(){
    Swal.fire({
        title: 'Choose Action',
        html: '<div class="mb-3">Would you like to import balances from CSV or export current list?</div>'+
              '<div class="d-flex justify-content-center gap-2">\
                <button id="dlgExport" class="btn btn-success">Export</button>\
                <button id="dlgImport" class="btn btn-primary">Import</button>\
                <button id="dlgCancel" class="btn btn-secondary">Cancel</button>\
              </div>',
        showConfirmButton:false,
        didOpen: ()=>{
            document.getElementById('dlgExport').addEventListener('click', ()=>{ Swal.close(); openExportFormatDialog(); });
            document.getElementById('dlgImport').addEventListener('click', ()=>{ Swal.close(); document.getElementById('balImportInput')?.click(); });
            document.getElementById('dlgCancel').addEventListener('click', ()=>{ Swal.close(); });
        }
    });
}

function openExportFormatDialog(){
    Swal.fire({
        title: 'Export Balances',
        html: '<select id="exportFormat" class="form-select">\
                 <option value="csv" selected>CSV</option>\
                 <option value="excel">Excel (.xlsx)</option>\
                 <option value="pdf">PDF</option>\
                 <option value="word">Word (.docx)</option>\
               </select>',
        showCancelButton:true,
        confirmButtonText:'Export',
        customClass:{ confirmButton:'btn btn-success me-2', cancelButton:'btn btn-secondary' },
        buttonsStyling:false
    }).then(res=>{
        if(!res.isConfirmed) return;
        const format=(document.getElementById('exportFormat')||{value:'csv'}).value;
        exportBalances(items, format);
    });
}

function toCsvRow(values){ return values.map(v=>{ if(v==null) return ''; const s=String(v); if(/[",\n]/.test(s)) return '"'+s.replace(/"/g,'""')+'"'; return s; }).join(','); }
function download(filename, text){ const blob=new Blob([text],{type:'text/csv;charset=utf-8;'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(url); a.remove(); },0); }
function exportCsv(){ const header=['student_school_id','student_name','sy_code','semester','as_of_date','total','current','remaining','previous','p1','advice_to_pay','is_city_scholar','city_balance']; const lines=[header.join(',')]; items.forEach(b=>{ lines.push(toCsvRow([ b.school_id||'', b.student_name||'', b.sy_code||'', b.semester_name||'', b.balance_as_of_date||'', b.balance_total_balance||0, b.balance_current_balance||0, b.balance_remaining_balance||0, b.balance_previous_balance||0, b.balance_p1_balance||0, b.balance_advice_to_pay||0, b.balance_is_city_scholar||0, b.balance_city_balance||0 ])); }); download('balances_export.csv', lines.join('\n')); }

function exportExcel(){
    // Simple XLSX XML content (basic fallback without external libs)
    const rows = [ ['Student School ID','Student Name','SY Code','Semester','As of','Total','Current','Remaining','Previous','P1','Advice to Pay','City Scholar','City Balance'],
        ...items.map(b=>[
            b.school_id||'', b.student_name||'', b.sy_code||'', b.semester_name||'', b.balance_as_of_date||'',
            b.balance_total_balance||0, b.balance_current_balance||0, b.balance_remaining_balance||0, b.balance_previous_balance||0, b.balance_p1_balance||0, b.balance_advice_to_pay||0, b.balance_is_city_scholar||0, b.balance_city_balance||0
        ])
    ];
    const xmlHeader = '<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Balances"><Table>';
    const xmlFooter = '</Table></Worksheet></Workbook>';
    const body = rows.map(r=>'<Row>'+r.map(c=>`<Cell><Data ss:Type="String">${String(c).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</Data></Cell>`).join('')+'</Row>').join('');
    const content = xmlHeader + body + xmlFooter;
    const blob = new Blob([content], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balances_export.xls'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(url); a.remove(); },0);
}

function exportPdf(){
    // Minimal PDF via data URL text (fallback). For production, consider jsPDF.
    const text = 'Balances Export\n\n' + items.map(b=>`${b.student_name||''} (${b.school_id||''}) - ${b.sy_code||''} - ${fmt(b.balance_total_balance)}`).join('\n');
    const blob = new Blob([text], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balances_export.pdf'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(url); a.remove(); },0);
}

function exportWord(){
    const html = '<html><head><meta charset="utf-8"></head><body><h2>Balances Export</h2><table border="1" cellspacing="0" cellpadding="4">'+
        '<tr><th>Student School ID</th><th>Student Name</th><th>SY Code</th><th>Semester</th><th>As of</th><th>Total</th><th>Current</th><th>Remaining</th><th>Previous</th><th>P1</th><th>Advice to Pay</th><th>City Scholar</th><th>City Balance</th></tr>'+
        items.map(b=>`<tr><td>${b.school_id||''}</td><td>${b.student_name||''}</td><td>${b.sy_code||''}</td><td>${b.semester_name||''}</td><td>${b.balance_as_of_date||''}</td><td>${b.balance_total_balance||0}</td><td>${b.balance_current_balance||0}</td><td>${b.balance_remaining_balance||0}</td><td>${b.balance_previous_balance||0}</td><td>${b.balance_p1_balance||0}</td><td>${b.balance_advice_to_pay||0}</td><td>${b.balance_is_city_scholar||0}</td><td>${b.balance_city_balance||0}</td></tr>`).join('')+
        '</table></body></html>';
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balances_export.doc'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(url); a.remove(); },0);
}

async function handleImportChange(e){ const file=e.target.files?.[0]; if(!file) return; try{ const text=await file.text(); const rows=text.split(/\r?\n/).filter(r=>r.trim().length>0); if(rows.length<=1) throw new Error('CSV has no rows'); const header=rows[0].split(',').map(h=>h.trim().toLowerCase()); const idx=(name)=>header.indexOf(name);
        const idxSchoolId=idx('student_school_id'); const idxSyCode=idx('sy_code');
        const requiredPresent = idxSchoolId>=0 && idxSyCode>=0;
        if(!requiredPresent){ Swal.fire({icon:'error',title:'Invalid CSV',text:'Required columns: student_school_id, sy_code'}); return; }
        const schoolIdToStudentId = new Map(meta.students.map(s=>[String(s.school_id||'').trim(), s.student_id]));
        const syCodeToSyId = new Map(meta.school_years.map(y=>[String(y.sy_code||'').trim(), y.sy_id]));
        let created=0, skipped=0;
        for(let i=1;i<rows.length;i++){
            const cols=parseCsvRow(rows[i]); if(!cols) { skipped++; continue; }
            const schoolId = (cols[idxSchoolId]||'').trim(); const syCode=(cols[idxSyCode]||'').trim();
            const studentId = schoolIdToStudentId.get(schoolId); const syId = syCodeToSyId.get(syCode);
            if(!studentId || !syId){ skipped++; continue; }
            const payload={
                balance_student_id: studentId,
                balance_sy_id: syId,
                balance_as_of_date: (cols[idx('as_of_date')]||'').trim() || new Date().toISOString().slice(0,10),
                balance_total_balance: parseFloat(cols[idx('total')]||'0')||0,
                balance_current_balance: parseFloat(cols[idx('current')]||'0')||0,
                balance_remaining_balance: parseFloat(cols[idx('remaining')]||'0')||0,
                balance_previous_balance: parseFloat(cols[idx('previous')]||'0')||0,
                balance_p1_balance: parseFloat(cols[idx('p1')]||'0')||0,
                balance_advice_to_pay: parseFloat(cols[idx('advice_to_pay')]||'0')||0,
                balance_is_city_scholar: (String(cols[idx('is_city_scholar')]||'0').trim()==='1')?1:0,
                balance_city_balance: parseFloat(cols[idx('city_balance')]||'0')||0,
            };
            try{ await createBalanceApi(payload); created++; } catch{ skipped++; }
        }
        await loadData();
        Swal.fire({icon:'success',title:'Import finished',text:`Created: ${created}, Skipped: ${skipped}`});
    } catch(err){ Swal.fire({icon:'error',title:'Import failed',text: err?.message || 'Invalid CSV'}); }
    finally{ e.target.value=''; }
}

function parseCsvRow(line){
    const out=[]; let cur=''; let inQuotes=false; for(let i=0;i<line.length;i++){ const ch=line[i]; if(inQuotes){ if(ch==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else { inQuotes=false; } } else { cur+=ch; } } else { if(ch===','){ out.push(cur); cur=''; } else if(ch==='"'){ inQuotes=true; } else { cur+=ch; } } } out.push(cur); return out;
}

