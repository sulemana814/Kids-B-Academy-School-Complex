/* Pure report calculations. No production data or network access. */
(function(root){
'use strict';
function marks(value,weight){
 if(!value || value.scale!==weight || value.ca==null || value.exam==null || value.ca==='' || value.exam==='') return null;
 const ca=Number(value.ca), exam=Number(value.exam);
 if(!Number.isFinite(ca)||!Number.isFinite(exam)||ca<0||ca>weight||exam<0||exam>100-weight)return null;
 return {ca,exam,total:Math.round((ca+exam)*100)/100};
}
function latest(entries){
 const map=new Map();
 for(const e of entries){
 const key=JSON.stringify([e.pupil_id,e.kind,e.period,e.subject||'']);
 const old=map.get(key);
 if(!old || String(e.created_at)>String(old.created_at))map.set(key,e);
 }
 return [...map.values()];
}
function attendance(entries,pupil,start,end){
 if(!start||!end||start>end)return null;
 const rows=latest(entries.filter(e=>e.kind==='attendance'&&e.pupil_id===pupil&&e.period>=start&&e.period<=end)).filter(e=>['Present','Late','Absent','Excused'].includes(e.value?.status));
 const present=rows.filter(e=>['Present','Late'].includes(e.value.status)).length;
 return {present,recorded:rows.length,percent:rows.length?Math.round(1000*present/rows.length)/10:null};
}
function reports(entries,pupils,subjects,period,weight){
 const records=latest(entries.filter(e=>e.kind==='grade'&&e.period===period));
 const result=pupils.map(p=>{const rows=subjects.map(subject=>({subject,marks:marks(records.find(e=>e.pupil_id===p.id&&e.subject===subject)?.value,weight)}));return {id:p.id,rows,average:rows.length&&rows.every(r=>r.marks)?Math.round(rows.reduce((s,r)=>s+r.marks.total,0)/rows.length*100)/100:null};});
 for(const r of result){for(const row of r.rows){const peers=result.map(p=>p.rows.find(x=>x.subject===row.subject)?.marks?.total).filter(x=>x!=null);row.position=row.marks?1+peers.filter(x=>x>row.marks.total).length:null;row.ranked=peers.length;}const peers=result.map(p=>p.average).filter(x=>x!=null);r.position=r.average==null?null:1+peers.filter(x=>x>r.average).length;r.ranked=peers.length;}
 return result;
}
const api={marks,latest,attendance,reports};if(typeof module!=='undefined')module.exports=api;else root.KidsBReportMath=api;
})(typeof globalThis!=='undefined'?globalThis:this);
