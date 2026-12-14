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
 const assigned=setup.classSubjects?.[cls]||[];if(assigned.length)subs=[...new Set([...assigned,...subs])];else if(!subs.length)subs=order;
 const avg=id=>{let a=subs.map(s=>mark(id,s));return a.length&&a.every(x=>x!==null)?a.reduce((x,y)=>x+y,0)/a.length:null;};
 const pos=(v,all)=>!roster||v===null?'—':ord(1+all.filter(x=>x!==null&&x>v).length)+'/'+roster.length;
 const mine=avg(p.id);
 const box=(t,v)=>`<div><small>${t}</small><b>${v}</b></div>`,now=new Date();
 const contact=[setup.phone||'0552324766',setup.email].filter(Boolean).map(esc).join(' · ');
 return `<article class="terminal-sheet"><img class="terminal-watermark" src="${logo}" alt="">
 <header class="kb-head"><img class="kb-logo" src="${logo}" alt="School logo"><div><h2>Kids-B Academy School Complex</h2><div>${esc(setup.address||'Post Office Box 1423, Tamale')}</div><div>${contact}</div></div>${p.photo?`<img class="kb-photo" src="${esc(p.photo)}" alt="Pupil photo">`:'<div class="kb-photo"></div>'}</header>
 <h3>TERMINAL REPORT</h3><p class="terminal-center">${esc(year)} · ${esc(term)}</p>
 <div class="kb-meta"><span>Name: ${esc(p.name)}</span><span>Index No: ${esc(p.admission||p.id)}</span><span>Class: ${esc(classLabel(cls))}</span><span>Class size: ${roster?roster.length:'—'}</span></div>
 <div class="scroll kb-table">${table(['Subject','Class mark (30)','Exam mark (70)','Total','Remark','Position'],subs.map(x=>{let v=marks.get(p.id+'|'+x),t=mark(p.id,x),ok=v?.scale===30;return row(esc(x),ok?esc(v.ca??'—'):'—',ok?esc(v.exam??'—'):'—',t??'—',band(t)[1],pos(t,(roster||[]).map(y=>mark(y.id,x))));}))}</div>
 <div class="kb-boxes">${box('AVERAGE',mine===null?'—':mine.toFixed(1))}${box('POSITION',pos(mine,(roster||[]).map(x=>avg(x.id))))}${box('ATTENDANCE',esc(m.attendance||'—'))}${box('CONDUCT',esc(m.conduct||'—'))}</div>
 <b>TEACHER'S REMARK</b><div class="kb-line">${esc(m.teacher||'')}</div><b>HEADTEACHER'S REMARK</b><div class="kb-line">${esc(m.head||'')}</div>
 <p><b>PROMOTION STATUS:</b> ${esc(m.promotion||'—')} &nbsp; <b>REOPENING:</b> ${esc(setup.reopening||'—')}</p>
 <div class="kb-sign"><span>Class Teacher's Signature</span><span>Headteacher's Signature</span></div>
 <div class="kb-copy">${now.toLocaleDateString('en-GB')} | ${now.toTimeString().slice(0,5)}<br>© ${now.getFullYear()} Property of Kids-B Academy School Complex</div></article>`;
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


/* Academic setup with tabs */
let kbTab=0;
const cfg=()=>(db.academicSetup=db.academicSetup||academicConfig());
const store=()=>{save();render();};
function setupHtml(){
 const s=academicConfig(),btn=(t,c)=>`<button type="button" class="secondary" onclick="${c}">${t}</button>`;
 const adder=(key,label)=>`<form onsubmit="kbAddItem(event,'${key}')"><input name="v" required placeholder="New ${label}"><button>+ Add</button></form>`;
 const list=(title,key,head,cells)=>`<h3>${title}</h3>${adder(key,title.toLowerCase())}<div class="scroll">${table(head,s[key].map((x,i)=>row(...cells(x,i))))}</div>`;
 const del=(k,i)=>btn('Delete',`kbDelItem('${k}',${i})`);
 let body;
 if(kbTab===0)body=list('Academic years','years',['Year','Status',''],(x,i)=>[esc(x),x===db.year?'<b>Active</b>':btn('Set active',`kbActive('years',${i})`),del('years',i)])
  +list('Terms','terms',['Term','Dates','Status',''],(x,i)=>{let d=s.termDates?.[db.year+'|'+x]||{};return[esc(x),`<input type="date" value="${esc(d.start||'')}" onchange="kbDate(${i},'start',this.value)"> <input type="date" value="${esc(d.end||'')}" onchange="kbDate(${i},'end',this.value)">`,x===db.term?'<b>Active</b>':btn('Set active',`kbActive('terms',${i})`),del('terms',i)];})
  +`<h3>School details for reports</h3><form onsubmit="kbDetails(event)">${field('Address','address','text',s.address||'Post Office Box 1423, Tamale')}${field('Phone','phone','tel',s.phone||'0552324766')}${field('Email','email','email',s.email||'')}${field('Reopening date','reopening','date',s.reopening||'')}<button>Save details</button></form>`;
 if(kbTab===1)body=list('Classes','classes',['Class','Pupils',''],(x,i)=>[esc(x),db.pupils.filter(p=>p.class===x&&active(p)).length,del('classes',i)]);
 if(kbTab===2)body=list('Subjects','subjects',['Subject',''],(x,i)=>[esc(x),del('subjects',i)]);
 if(kbTab===3)body=`<h3>Subjects for each class</h3><p>Used on report cards. A class with nothing ticked shows subjects that have marks.</p>`+s.classes.map((c,i)=>`<details><summary>${esc(c)} (${(s.classSubjects?.[c]||[]).length} assigned)</summary><form onsubmit="kbAssign(event,${i})">${s.subjects.map(x=>`<label><input type="checkbox" name="s" value="${esc(x)}" style="width:auto" ${s.classSubjects?.[c]?.includes(x)?'checked':''}> ${esc(x)}</label>`).join('')}<button>Save ${esc(c)}</button></form></details>`).join('');
 return `<div class="kb-tabs">${['Academic years & terms','Classes','Subjects','Subject assignments'].map((t,i)=>`<button type="button" class="${i===kbTab?'':'secondary'}" onclick="kbTabGo(${i})">${t}</button>`).join('')}</div>${body}`;
}
academicSetupView=function(){$('view').insertAdjacentHTML('afterbegin',`<div class="card" id="kbSetup">${setupHtml()}</div>`);};
window.kbTabGo=i=>{kbTab=i;$('kbSetup').innerHTML=setupHtml();};
window.kbAddItem=(e,k)=>{e.preventDefault();let v=new FormData(e.target).get('v').trim(),s=cfg();if(!v||s[k].includes(v))return alert('Enter a new name.');s[k].push(v);store();};
window.kbDelItem=(k,i)=>{let s=cfg(),v=s[k][i];
 if(s[k].length<2||(k==='years'&&(v===db.year||db.history.some(x=>x.year===v)))||(k==='terms'&&v===db.term)||(k==='classes'&&db.pupils.some(p=>p.class===v)))return alert('This is in use and cannot be deleted.');
 if(!confirm('Remove '+v+' from the list? Saved marks are not deleted.'))return;s[k].splice(i,1);store();};
window.kbActive=(k,i)=>{let v=cfg()[k][i];if(!confirm('Make '+v+' active?'))return;db[k==='years'?'year':'term']=v;store();};
window.kbDate=(i,f,v)=>{let s=cfg(),key=db.year+'|'+s.terms[i];s.termDates=s.termDates||{};s.termDates[key]={...s.termDates[key],[f]:v};save();};
window.kbDetails=e=>{e.preventDefault();Object.assign(cfg(),Object.fromEntries(new FormData(e.target)));store();};
window.kbAssign=(e,i)=>{e.preventDefault();let s=cfg();s.classSubjects=s.classSubjects||{};s.classSubjects[s.classes[i]]=new FormData(e.target).getAll('s');store();};

/* Footer credit */
credit=function(){const f=document.querySelector('footer');if(!f||f.querySelector('.arthur-credit'))return;f.querySelectorAll('.developer-credit').forEach(e=>e.remove());const d=document.createElement('div');d.className='developer-credit arthur-credit';d.style.cssText='text-align:center;padding:10px;font-size:1.1rem';d.setAttribute('aria-label','Arthur Design, 0246292622');d.textContent='𝒜𝓇𝓉𝒽𝓊𝓇 𝒟ℯ𝓈𝒾ℊ𝓃 © 0246292622';f.append(d);};
credit();

const css=document.createElement('style');
css.textContent=`details.report-controls{display:none}
.kb-tabs{display:flex;flex-wrap:wrap;gap:6px}
.terminal-sheet{display:flex;flex-direction:column}
.terminal-sheet th{background:#1b2a4e;color:#fff}
.kb-head{display:grid;grid-template-columns:80px 1fr 85px;gap:12px;align-items:center;border-bottom:4px solid #1b2a4e;padding-bottom:12px}
.kb-head h2{margin:0;font:700 22px Georgia,serif}
.kb-logo{width:80px;height:80px;object-fit:contain}
.kb-photo{width:85px;height:105px;object-fit:cover}
.kb-meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0;font-weight:700}
.kb-table{flex:1}.kb-table table{height:100%;min-width:520px}
.kb-boxes{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0;text-align:center}
.kb-boxes div{border:1px solid #b9c2cf;border-radius:8px;padding:8px}.kb-boxes b{display:block;font-size:1.3em}
.kb-line{border:1px solid #b9c2cf;border-radius:6px;min-height:42px;padding:8px;margin:4px 0 10px}
.kb-sign{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:40px;text-align:center}.kb-sign span{border-top:1px solid #17243b;padding-top:5px}
.kb-copy{text-align:right;margin-top:14px;font-weight:700;font-size:.9em}
@media print{@page{size:A4;margin:0}
footer{display:none!important}
body:has(.terminal-sheet) .terminal-sheet{box-sizing:border-box;min-height:295mm;padding:12mm;font-size:12px}
.kb-table table{min-width:0}}`;
document.head.append(css);
})();
