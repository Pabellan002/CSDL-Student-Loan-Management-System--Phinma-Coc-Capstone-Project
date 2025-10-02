import apiService from '../../services/apiService.js';

export async function listBalancesApi(){ return await apiService.get('finance/balances.php?action=list'); }
export async function balancesMetaApi(){ return await apiService.get('finance/balances.php?action=meta'); }
export async function balancesStatsApi(){ return await apiService.get('finance/balances.php?action=stats'); }
export async function createBalanceApi(payload){ return await apiService.post('finance/balances.php?action=create', payload); }
export async function updateBalanceApi(payload){ return await apiService.post('finance/balances.php?action=update', payload); }
export async function deleteBalanceApi(balance_id){ return await apiService.post('finance/balances.php?action=delete', { balance_id }); }


// -------- Import/Export helpers --------
function toCsvRow(values){ return values.map(v=>{ if(v==null) return ''; const s=String(v); if(/[",\n]/.test(s)) return '"'+s.replace(/"/g,'""')+'"'; return s; }).join(','); }
function parseCsvRow(line){
  const out=[]; let cur=''; let inQuotes=false; for(let i=0;i<line.length;i++){ const ch=line[i]; if(inQuotes){ if(ch==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else { inQuotes=false; } } else { cur+=ch; } } else { if(ch===','){ out.push(cur); cur=''; } else if(ch==='"'){ inQuotes=true; } else { cur+=ch; } } } out.push(cur); return out;
}

export function exportBalances(items, format){
  const download=(blob,name)=>{ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); };
  if(format==='csv'){
    const header=['student_school_id','student_name','sy_code','semester','as_of_date','total','current','remaining','previous','p1','advice_to_pay','is_city_scholar','city_balance'];
    const lines=[header.join(',')];
    items.forEach(b=>{ lines.push(toCsvRow([ b.school_id||'', b.student_name||'', b.sy_code||'', b.semester_name||'', b.balance_as_of_date||'', b.balance_total_balance||0, b.balance_current_balance||0, b.balance_remaining_balance||0, b.balance_previous_balance||0, b.balance_p1_balance||0, b.balance_advice_to_pay||0, b.balance_is_city_scholar||0, b.balance_city_balance||0 ])); });
    return download(new Blob([lines.join('\n')],{type:'text/csv;charset=utf-8;'}),'balances_export.csv');
  }
  if(format==='excel'){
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
    return download(new Blob([content], { type: 'application/vnd.ms-excel' }), 'balances_export.xls');
  }
  if(format==='pdf'){
    const { jsPDF } = window.jspdf || {};
    if (!jsPDF) {
      alert('PDF library not loaded. Please try again.');
      return;
    }
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFontSize(14);
    doc.text('Balances Export', 40, 40);
    const head = [['School ID','Name','SY','Semester','As of','Total','Current','Remaining']];
    const body = items.map(b=>[
      b.school_id||'', b.student_name||'', b.sy_code||'', b.semester_name||'', b.balance_as_of_date||'',
      String(b.balance_total_balance||0), String(b.balance_current_balance||0), String(b.balance_remaining_balance||0)
    ]);
    if (doc.autoTable) {
      doc.autoTable({ startY: 60, head, body, styles:{ fontSize: 9 }, headStyles:{ fillColor:[25,135,84] } });
      doc.save('balances_export.pdf');
    } else {
      // Fallback CSV if autotable not present
      const header=['School ID','Name','SY','Semester','As of','Total','Current','Remaining'];
      const rows=[header.join(',')].concat(body.map(r=>r.join(','))).join('\n');
      download(new Blob([rows],{type:'text/csv'}),'balances_export.csv');
    }
    return;
  }
  if(format==='word'){
    const html = '<html><head><meta charset="utf-8"><style>table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:6px;text-align:left}th{background:#f2f2f2}</style></head><body><h2>Balances Export</h2><table>'+
      '<tr><th>Student School ID</th><th>Student Name</th><th>SY Code</th><th>Semester</th><th>As of</th><th>Total</th><th>Current</th><th>Remaining</th><th>Previous</th><th>P1</th><th>Advice to Pay</th><th>City Scholar</th><th>City Balance</th></tr>'+
      items.map(b=>`<tr><td>${b.school_id||''}</td><td>${b.student_name||''}</td><td>${b.sy_code||''}</td><td>${b.semester_name||''}</td><td>${b.balance_as_of_date||''}</td><td>${b.balance_total_balance||0}</td><td>${b.balance_current_balance||0}</td><td>${b.balance_remaining_balance||0}</td><td>${b.balance_previous_balance||0}</td><td>${b.balance_p1_balance||0}</td><td>${b.balance_advice_to_pay||0}</td><td>${b.balance_is_city_scholar||0}</td><td>${b.balance_city_balance||0}</td></tr>`).join('')+
      '</table></body></html>';
    return download(new Blob(['\ufeff', html], { type: 'application/msword' }), 'balances_export.doc');
  }
}

export async function importBalancesFromCsv(text, meta){
  const rows=text.split(/\r?\n/).filter(r=>r.trim().length>0); if(rows.length<=1) throw new Error('CSV has no rows');
  const header=rows[0].split(',').map(h=>h.trim().toLowerCase()); const idx=(name)=>header.indexOf(name);
  const idxSchoolId=idx('student_school_id'); const idxSyCode=idx('sy_code'); if(idxSchoolId<0||idxSyCode<0){ throw new Error('Required columns: student_school_id, sy_code'); }
  const schoolIdToStudentId = new Map((meta.students||[]).map(s=>[String(s.school_id||'').trim(), s.student_id]));
  const syCodeToSyId = new Map((meta.school_years||[]).map(y=>[String(y.sy_code||'').trim(), y.sy_id]));
  let created=0, skipped=0;
  for(let i=1;i<rows.length;i++){
    const cols=parseCsvRow(rows[i]); if(!cols){ skipped++; continue; }
    const schoolId=(cols[idxSchoolId]||'').trim(); const syCode=(cols[idxSyCode]||'').trim();
    const studentId=schoolIdToStudentId.get(schoolId); const syId=syCodeToSyId.get(syCode);
    if(!studentId || !syId){ skipped++; continue; }
    const get=(n)=>{ const j=idx(n); return j>=0?cols[j]:''; };
    const payload={
      balance_student_id: studentId,
      balance_sy_id: syId,
      balance_as_of_date: (get('as_of_date')||'').trim() || new Date().toISOString().slice(0,10),
      balance_total_balance: parseFloat(get('total')||'0')||0,
      balance_current_balance: parseFloat(get('current')||'0')||0,
      balance_remaining_balance: parseFloat(get('remaining')||'0')||0,
      balance_previous_balance: parseFloat(get('previous')||'0')||0,
      balance_p1_balance: parseFloat(get('p1')||'0')||0,
      balance_advice_to_pay: parseFloat(get('advice_to_pay')||'0')||0,
      balance_is_city_scholar: (String(get('is_city_scholar')||'0').trim()==='1')?1:0,
      balance_city_balance: parseFloat(get('city_balance')||'0')||0,
    };
    try{ await createBalanceApi(payload); created++; }catch{ skipped++; }
  }
  return { created, skipped };
}


