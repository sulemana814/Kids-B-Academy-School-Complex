/* Kids-B updates. Load last. Never deletes or rewrites saved records. */
(()=>{
const num=v=>v===''||v==null?null:Number(v);
const ord=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th');
const BANDS=[[80,1,'Highest'],[70,2,'Higher'],[65,3,'High'],[60,4,'High average'],[55,5,'Average'],[50,6,'Low average'],[45,7,'Low'],[40,8,'Lower'],[0,9,'Fail']];
const band=t=>t===null?['—','—']:BANDS.find(b=>t>=b[0]).slice(1);
const opts=(list,sel)=>list.map(x=>`<option value="${esc(x)}" ${x===sel?'selected':''}>${esc(x)}</option>`).join('');
const TERMS=['First Term','Second Term','Third Term'];

/* Read all rows, not only the first 1,000 */
async function allRows(build){let out=[];for(;;){let r=await build().range(out.length,out.length+999);if(r.error)return r;if(!r.data.length)return{data:out};out.push(...r.data);}}
const entriesQuery=()=>client.from('kidsb_learning_entries').select('*').order('created_at',{ascending:false}).order('id',{ascending:false});
portalRefresh=async function(){let r=await allRows(entriesQuery);if(r.error)return syncStatus('Learning records unavailable');portalEntries=r.data;syncStatus('Online');};
function latest(rows){let m=new Map();for(let x of rows){let k=x.pupil_id+'|'+x.subject;if(!m.has(k))m.set(k,x.value);}return m;}

/* Report card */
function card({p,roster,cls,year,term,marks,order,m,setup}){
 const mark=(id,s)=>reportMark(marks.get(id+'|'+s));
 const ids=(roster||[p]).map(x=>x.id);
 let subs=[...new Set([...order,...[...marks.keys()].map(k=>k.slice(k.indexOf('|')+1))])].filter(s=>ids.some(id=>mark(id,s)!==null));
 if(!subs.length)subs=order;
 const avg=id=>{let a=subs.map(s=>mark(id,s));return a.length&&a.every(x=>x!==null)?a.reduce((x,y)=>x+y,0)/a.length:null;};
 const pos=(v,all)=>!roster||v===null?'—':ord(1+all.filter(x=>x!==null&&x>v).length)+'/'+roster.length;
 const mine=avg(p.id);
 return `<article class="terminal-sheet"><img class="terminal-watermark" src="${logo}" alt="">
 <header class="terminal-head"><img src="${logo}" alt="School logo"><div><h2>Kids-B Academy School Complex</h2><div>${esc(setup.address||'Tamale')}</div><div>${esc(setup.phone||'')}</div></div>${p.photo?`<img class="kb-photo" src="${esc(p.photo)}" alt="Pupil photo">`:'<div></div>'}</header>
 <h3>TERMINAL REPORT</h3><p class="terminal-center">${esc(year)} · ${esc(term)}</p>
 <div class="kb-meta"><span>Name: ${esc(p.name)}</span><span>Index No: ${esc(p.admission||p.id)}</span><span>Class: ${esc(classLabel(cls))}</span><span>Class size: ${roster?roster.length:'—'}</span></div>
 <div class="scroll">${table(['Subject','Class mark (30)','Exam mark (70)','Total','Grade','Remark','Position'],subs.map(s=>{let v=marks.get(p.id+'|'+s),t=mark(p.id,s),[g,r]=band(t),ok=v?.scale===30;return row(esc(s),ok?esc(v.ca??'—'):'—',ok?esc(v.exam??'—'):'—',t??'—',g,r,pos(t,(roster||[]).map(x=>mark(x.id,s))));}))}</div>
 <div class="kb-meta"><span>Average: ${mine===null?'—':mine.toFixed(2)+'%'}</span><span>Position: ${pos(mine,(roster||[]).map(x=>avg(x.id)))}</span><span>Attendance: ${esc(m.attendance||'—')}</span><span>Conduct: ${esc(m.conduct||'—')}</span></div>
 <p>Class teacher's remarks: ${esc(m.teacher||'—')}</p><p>Headteacher's remarks: ${esc(m.head||'—')}</p><p>Promotion: ${esc(m.promotion||'—')}</p><p>Reopening date: ${esc(setup.reopening||'—')}</p>
 <div class="kb-meta"><span>Class teacher: ______________</span><span>Headteacher: ______________</span></div></article>`;
}
function picker(q,classList,years,terms,roster,fn){
 const sel=(label,key,html)=>`<label>${label}</label><select onchange="${fn}('${key}',this.value)">${html}</select>`;
 return `<div class="card report-controls"><h2>Select class and student</h2>${sel('Class','className',opts(classList,q.className))}${sel('Academic year','year',opts(years,q.year))}${sel('Term','term',opts(terms,q.term))}${sel('Student','pupilId','<option value="">— Select —</option>'+roster.map(p=>`<option value="${esc(p.id)}" ${p.id===q.pupilId?'selected':''}>${esc(p.name)}</option>`).join(''))}<p><button onclick="print()">Print / Save PDF</button></p></div><div id="terminalPreview" class="terminal-center">Choose a class, term and student to view the report.</div>`;
}

/* Administrator */
window.kbAdmin=(k,v)=>{reportSelection[k]=v;if(k!=='pupilId')reportSelection.pupilId='';terminalReports();};
terminalReports=async function(){
 let token=++reportRequest,s=academicConfig(),q=reportSelection;
 if(!s.years.includes(q.year))q.year=db.year;if(!s.terms.includes(q.term))q.term=db.term;if(!s.classes.includes(q.className))q.className=s.classes[0];
 let roster=q.year!==db.year?db.history.filter(x=>x.year===q.year&&x.class===q.className).map(x=>db.pupils.find(p=>p.id===x.pupil)).filter(Boolean):db.pupils.filter(p=>p.class===q.className&&active(p));
 $('view').innerHTML=picker(q,s.classes,s.years,s.terms,roster,'kbAdmin');
 let p=roster.find(x=>x.id===q.pupilId);if(!p)return;
 let r=await allRows(()=>entriesQuery().eq('kind','grade').eq('period',q.year+' | '+q.term));
 if(token!==reportRequest||page!=='Report cards')return;
 if(r.error){$('terminalPreview').textContent='Unable to load scores: '+r.error.message;return;}
 let marks=latest(r.data);
 /* Older administrator-entered scores fill gaps (read only) */
 for(let g of db.grades){let k=g.pupil+'|'+g.subject;if(g.year===q.year&&g.term===q.term&&!marks.has(k))marks.set(k,{ca:Number(g.ca),exam:Number(g.exam),scale:30});}
 let key=JSON.stringify([p.id,q.year,q.term]),m=db.reportRemarks?.[key]||{};
 $('terminalPreview').innerHTML=card({p,roster,cls:q.className,year:q.year,term:q.term,marks,order:s.subjects,m,setup:s})+`<form class="card report-controls" onsubmit="saveTerminalRemarks(event)"><h3>Report remarks</h3>${['attendance','conduct','teacher','head','promotion'].map(k=>`<label>${k}</label><input name="${k}" value="${esc(m[k]||'')}">`).join('')}<button>Save remarks</button></form>`;
};

/* Teacher and parent report cards */
const pv={className:'',year:'2026/2027',term:'First Term',pupilId:''};
window.kbPortal=(k,v)=>{pv[k]=v;if(k!=='pupilId')pv.pupilId='';portalDraw();};
function portalReport(){
 if(!portalClasses.includes(pv.className))pv.className=portalClasses[0];
 let roster=portalPupils.filter(p=>p.class===pv.className),years=[...new Set([pv.year,...portalEntries.filter(x=>x.kind==='grade').map(x=>x.period.split(' | ')[0])])];
 $('view').innerHTML=picker(pv,portalClasses,years,TERMS,roster,'kbPortal');
 let p=roster.find(x=>x.id===pv.pupilId);if(!p)return;
 let marks=latest(portalEntries.filter(x=>x.kind==='grade'&&x.period===pv.year+' | '+pv.term));
 $('terminalPreview').innerHTML=card({p,roster:user.role==='Teacher'?roster:null,cls:pv.className,year:pv.year,term:pv.term,marks,order:schoolSubjects,m:{},setup:{}});
}

/* Gradebook: Ex/10 + Test/20 + HW/10 = 40, scaled to 30; Exam/100 scaled to 70 */
const PARTS=[['ex',10],['test',20],['hw',10],['raw',100]];
const period=()=>selectedYear+' | '+selectedTerm;
const oldValue=id=>portalEntries.find(x=>x.pupil_id===id&&x.kind==='grade'&&x.period===period()&&x.subject===selectedSubject)?.value;
function calc(input,old){
 let filled=input.slice(0,3).filter(x=>x!==null).length,round=n=>Math.round(n*10)/10;
 return{partial:filled>0&&filled<3,ca:filled===3?round((input[0]+input[1]+input[2])*.75):old?.ca??null,exam:input[3]!==null?round(input[3]*.7):old?.exam??null};
}
const inputs=tr=>[...tr.querySelectorAll('input')].map(i=>num(i.value));
window.kbLive=el=>{let tr=el.closest('tr'),c=calc(inputs(tr),oldValue(tr.querySelector('[data-id]').dataset.id)),o=tr.querySelectorAll('output');o[0].value=c.ca??'—';o[1].value=c.exam??'—';o[2].value=c.ca===null||c.exam===null?'—':Math.round((c.ca+c.exam)*10)/10;};
function gradebook(){
 if(!portalClasses.includes(selectedClass))selectedClass=portalClasses[0];
 const subjects=[...new Set([...schoolSubjects,...portalEntries.filter(x=>x.kind==='grade'&&x.subject).map(x=>x.subject)])];
 const sel=(label,code,list,v)=>`<label>${label}</label><select onchange="${code}">${opts(list,v)}</select>`;
 $('view').innerHTML=`<div class="card"><h2>Class gradebook</h2>${sel('Class',"kbSet('c',this.value)",portalClasses,selectedClass)}<label>Academic year</label><input value="${esc(selectedYear)}" onchange="kbSet('y',this.value)">${sel('Term',"kbSet('t',this.value)",TERMS,selectedTerm)}${sel('Subject',"kbSet('s',this.value)",subjects,selectedSubject)}
 <form id="kbMarks" style="display:block" onsubmit="kbSave(event)">${table(['Pupil','Ex /10','Test /20','HW /10','Exam /100','CA /30','Exam /70','Total'],portalPupils.filter(p=>p.class===selectedClass).map(p=>{let v=oldValue(p.id)||{},ok=v.scale===30;return row(`<span data-id="${esc(p.id)}">${esc(p.name)}</span>`,...PARTS.map(([k,max])=>`<input style="min-width:70px" type="number" min="0" max="${max}" step="0.01" value="${esc(v[k]??'')}" ${v.scale&&!ok?'disabled':''} oninput="kbLive(this)">`),`<output>${ok?esc(v.ca??'—'):'—'}</output>`,`<output>${ok?esc(v.exam??'—'):'—'}</output>`,`<output>${ok&&reportMark(v)!==null?reportMark(v):'—'}</output>`);}))}<p>Earlier CA and exam marks stay as they are until you enter new ones.</p><button>Save scores</button></form></div>`;
}
window.kbSet=(k,v)=>{if(k==='c')selectedClass=v;if(k==='y')selectedYear=v.trim();if(k==='t')selectedTerm=v;if(k==='s')selectedSubject=v;portalDraw();};
window.kbSave=async e=>{
 e.preventDefault();let rows=[];
 for(let tr of e.target.querySelectorAll('tbody tr')){
  let id=tr.querySelector('[data-id]')?.dataset.id;if(!id)continue;
  let input=inputs(tr),old=oldValue(id);if(input.every(x=>x===null)||(old&&old.scale!==30))continue;
  let c=calc(input,old);if(c.partial)return alert('Enter all of Ex, Test and HW for each pupil you mark.');
  let value={ca:c.ca,exam:c.exam,scale:30};PARTS.forEach(([k],i)=>{let x=input[i]??old?.[k];if(x!=null)value[k]=x;});
  if(old&&['ca','exam','ex','test','hw','raw'].every(k=>old[k]===value[k]))continue;
  rows.push({id:crypto.randomUUID(),pupil_id:id,kind:'grade',period:period(),subject:selectedSubject,value});
 }
 if(!rows.length)return alert('No changes to save.');
 let r=await client.from('kidsb_learning_entries').insert(rows);if(r.error)return alert('Not saved: '+r.error.message);
 await portalRefresh();portalDraw();alert('Scores saved.');
};
const baseDraw=portalDraw;
portalDraw=function(){baseDraw();if(portalPage==='Report Cards')portalReport();else if(portalPage==='Gradebook'&&user.role==='Teacher')gradebook();};

/* Restore the single "Add staff" form */
const baseStaff=staffUnified;
staffUnified=async function(){await baseStaff();if(page==='Staff'&&user?.role==='Admin')$('view').insertAdjacentHTML('afterbegin',`<div class="card"><h3>Add staff</h3><form onsubmit="add(event,'staff')">${field('Full name','name')}${field('Role / subject','role')}${field('Phone','phone','tel')}<button>Add staff</button></form></div>`);};

/* Keep the current term selected; show added classes in pupil forms */
const baseRender=render;
render=function(){
 (db.academicSetup?.classes||[]).forEach(c=>{if(!classes.includes(c))classes.push(c);});
 baseRender();
 let t=page==='Settings'&&document.querySelector('#view select[name="term"]');
 if(t){if(![...t.options].some(o=>o.value===db.term))t.add(new Option(db.term,db.term));t.value=db.term;}
};

const css=document.createElement('style');
css.textContent='details.report-controls{display:none}.terminal-sheet th{background:#263452;color:#fff}.terminal-head{grid-template-columns:65px 1fr 80px}.terminal-head .kb-photo{width:80px;height:100px;object-fit:cover}.kb-meta{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0;font-weight:700}.terminal-sheet .scroll table{min-width:520px}@media print{.terminal-sheet .scroll table{min-width:0}}';
document.head.append(css);
})();
