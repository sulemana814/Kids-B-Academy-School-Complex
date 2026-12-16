/* Kids-B updates. Load last. Never deletes or rewrites saved records. */
(()=>{
const num=v=>v===''||v==null?null:Number(v);
const ord=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th');
const BANDS=[[80,1,'Highest'],[70,2,'Higher'],[65,3,'High'],[60,4,'High average'],[55,5,'Average'],[50,6,'Low average'],[45,7,'Low'],[40,8,'Lower'],[0,9,'Fail']];
const band=t=>t===null?['—','—']:BANDS.find(b=>t>=b[0]).slice(1);
const opts=(list,sel)=>list.map(x=>`<option value="${esc(x)}" ${x===sel?'selected':''}>${esc(x)}</option>`).join('');
const earlySubjects=['Numeracy','Literacy','Sounding','Colouring'];
const subjectsFor=(cls,setup={})=>/^cr[eè]che$/i.test(cls)?earlySubjects:/^(Nursery|KG)\b/i.test(cls)?[...earlySubjects,'OWOP']:(setup.classSubjects?.[cls]?.length?setup.classSubjects[cls]:schoolSubjects);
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
 const subs=subjectsFor(cls,setup);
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
const PARTS=[['ca',30],['exam',70]];
const period=()=>selectedYear+' | '+selectedTerm;
const oldValue=id=>portalEntries.find(x=>x.pupil_id===id&&x.kind==='grade'&&x.period===period()&&x.subject===selectedSubject)?.value;
function calc(input,old){return {partial:false,ca:input[0],exam:input[1]};}
const inputs=tr=>[...tr.querySelectorAll('input')].map(i=>num(i.value));
window.kbLive=el=>{let tr=el.closest('tr'),c=calc(inputs(tr),oldValue(tr.querySelector('[data-id]').dataset.id)),o=tr.querySelectorAll('output');o[0].value=c.ca??'—';o[1].value=c.exam??'—';o[2].value=c.ca===null||c.exam===null?'—':Math.round((c.ca+c.exam)*10)/10;};
function gradebook(){
 if(!portalClasses.includes(selectedClass))selectedClass=portalClasses[0];
 const subjects=subjectsFor(selectedClass);if(!subjects.includes(selectedSubject))selectedSubject=subjects[0];
 const sel=(label,code,list,v)=>`<label>${label}</label><select onchange="${code}">${opts(list,v)}</select>`;
 $('view').innerHTML=`<div class="card"><h2>Class gradebook</h2>${sel('Class',"kbSet('c',this.value)",portalClasses,selectedClass)}<label>Academic year</label><input value="${esc(selectedYear)}" onchange="kbSet('y',this.value)">${sel('Term',"kbSet('t',this.value)",TERMS,selectedTerm)}${sel('Subject',"kbSet('s',this.value)",subjects,selectedSubject)}
 <form class="kb-sticky" id="kbMarks" style="display:block" onsubmit="kbSave(event)">${table(['Pupil','Class score /30','Exam score /70','CA /30','Exam /70','Total'],portalPupils.filter(p=>p.class===selectedClass).map(p=>{let v=oldValue(p.id)||{},ok=v.scale===30;return row(`<span data-id="${esc(p.id)}">${esc(p.name)}</span><br><button type="button" class="secondary" onclick="kbClear('${esc(p.id)}')">Clear</button>`,...PARTS.map(([k,max])=>`<input style="min-width:70px" type="number" min="0" max="${max}" step="0.01" value="${esc(v[k]??'')}" ${v.scale&&!ok?'disabled':''} oninput="kbLive(this)">`),`<output>${ok?esc(v.ca??'—'):'—'}</output>`,`<output>${ok?esc(v.exam??'—'):'—'}</output>`,`<output>${ok&&reportMark(v)!==null?reportMark(v):'—'}</output>`);}))}<p>Enter class score out of 30 and examination score out of 70. Blank means not entered.</p><button>Save scores</button> <button type="button" class="secondary" onclick="kbClearAll()">Clear all marks</button></form></div>`;
}
window.kbSet=(k,v)=>{if(k==='c')selectedClass=v;if(k==='y')selectedYear=v.trim();if(k==='t')selectedTerm=v;if(k==='s')selectedSubject=v;portalDraw();};
window.kbSave=async e=>{
 e.preventDefault();let rows=[];
 for(let tr of e.target.querySelectorAll('tbody tr')){
  let id=tr.querySelector('[data-id]')?.dataset.id;if(!id)continue;
  let input=inputs(tr),old=oldValue(id);if((input.every(x=>x===null)&&!old)||(old&&old.scale!==30))continue;
  let c=calc(input,old);if(c.partial)return alert('Enter all of Ex, Test and HW for each pupil you mark.');
  let value={ca:c.ca,exam:c.exam,scale:30};
  if(old&&['ca','exam'].every(k=>old[k]===value[k]))continue;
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
  +`<h3>Terms</h3>${adder('terms','term')}${s.terms.map((x,i)=>{const d=s.termDates?.[db.year+'|'+x]||{};return`<div class="kb-term"><b>${esc(x)}</b> ${x===db.term?'<b>— Active</b>':btn('Set active',`kbActive('terms',${i})`)} ${del('terms',i)}<label>Starts</label><input type="date" value="${esc(d.start||'')}" onchange="kbDate(${i},'start',this.value)"><label>Ends</label><input type="date" value="${esc(d.end||'')}" onchange="kbDate(${i},'end',this.value)"></div>`;}).join('')}`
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

/* Fee billing, balances and voided-record history */
let kbFeeClass='All classes';
const cents=a=>a.reduce((n,x)=>n+Math.round(Number(x.amount||0)*100),0);
const feeAccount=id=>{const bills=(db.charges||[]).filter(x=>x.pupil===id),paid=db.fees.filter(x=>x.pupil===id),b=cents(bills),p=cents(paid);return{bills,paid,billed:b/100,total:p/100,balance:(b-p)/100};};
const balanceText=n=>n<0?money(-n)+' credit':money(n);
const inClass=c=>db.pupils.filter(p=>c==='All classes'||p.class===c);
function feeHtml(){
 const list=inClass(kbFeeClass).map(p=>({p,a:feeAccount(p.id)})).filter(x=>active(x.p)||x.a.balance),all=['All classes',...classes];
 const pick=all.map(c=>`<option ${c===kbFeeClass?'selected':''}>${esc(c)}</option>`).join('');
 const owing=list.filter(x=>x.a.balance>0);
 return `<div class="card kb-noprint"><h2>Bill a class — ${esc(db.year)}, ${esc(db.term)}</h2><form onsubmit="kbBill(event)">${select('Class','class',all)}${select('Fee type','type',['Tuition','Admission','Examination','Books','Uniform','ICT','Transport','Other'])}${field('Amount per pupil (GH₵)','amount','number')}<button>Bill pupils</button></form>
 <details><summary>Add arrears, extra charge or discount for one pupil</summary><form onsubmit="kbAdjust(event)">${select('Pupil','pupil',db.pupils.map(p=>[p.id,p.name+' — '+p.class]))}${select('Entry','type',['Arrears brought forward','Extra charge','Discount'])}${field('Amount (GH₵)','amount','number')}<button>Add</button></form></details></div>
 <div class="card"><h2>Fee balances</h2><label class="kb-noprint">Class</label><select class="kb-noprint" onchange="kbFeeFilter(this.value)">${pick}</select><p><b>${owing.length} pupils owe ${money(cents(owing.map(x=>({amount:x.a.balance})))/100)}</b></p><div class="scroll">${table(['Pupil','Class','Billed','Paid','Balance',''],list.sort((x,y)=>y.a.balance-x.a.balance).map(({p,a})=>row(esc(p.name),esc(p.class),money(a.billed),money(a.total),balanceText(a.balance),`<button class="secondary kb-noprint" onclick="kbStatement('${p.id}')">Statement</button>`)))}</div><button class="kb-noprint" onclick="print()">Print balances</button></div>
 <details class="card kb-noprint"><summary>Changed and voided records (${(db.voided||[]).length})</summary><div class="scroll">${table(['Voided on','Record','Amount','Reason','By'],(db.voided||[]).map(v=>row(esc(v.at.slice(0,10)),esc(v.kind!=='expenses'?(v.kind==='fees'?'Payment — ':'Bill — ')+pupil(v.record.pupil):'Expense — '+(v.record.description||v.record.category||'')),money(v.record.amount),esc(v.reason),esc(v.by))))}</div></details>`;
}
window.kbFeeFilter=c=>{kbFeeClass=c;render();};
function charge(p,type,amount){(db.charges=db.charges||[]).push({id:uid(),pupil:p.id,year:db.year,term:db.term,type,amount,date:today()});}
window.kbBill=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),amount=Number(f.amount);if(!(amount>0))return alert('Enter an amount above zero.');
 const due=inClass(f.class).filter(p=>active(p)&&!(db.charges||[]).some(x=>x.pupil===p.id&&x.year===db.year&&x.term===db.term&&x.type===f.type));
 if(!due.length)return alert('No pupils left to bill for this fee this term.');
 if(!confirm(`Bill ${due.length} pupils ${money(amount)} each for ${f.type}?`))return;due.forEach(p=>charge(p,f.type,amount));save();render();};
window.kbAdjust=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),n=Number(f.amount),p=db.pupils.find(x=>x.id===f.pupil);if(!p||!(n>0))return alert('Choose a pupil and an amount above zero.');charge(p,f.type,f.type==='Discount'?-n:n);save();render();};
function voidRecord(kind,id){
 const list=kind==='charges'?db.charges:db[kind],record=list.find(x=>x.id===id);if(!record)return;
 const reason=(prompt('Reason for voiding this record:')||'').trim();if(!reason)return;
 (db.voided=db.voided||[]).push({kind,record,reason,by:user.login||user.name,at:new Date().toISOString()});
 db[kind]=list.filter(x=>x.id!==id);save();render();
}
const baseRemove=remove;
remove=function(k,id){if(!['fees','expenses'].includes(k))return baseRemove(k,id);if(user?.role!=='Admin')return alert('Only an administrator can void records.');voidRecord(k,id);};
window.kbVoidCharge=id=>voidRecord('charges',id);
window.kbStatement=id=>{const p=db.pupils.find(x=>x.id===id),a=feeAccount(id);
 $('view').innerHTML=`<div class="card"><h2>Kids-B Academy School Complex</h2><p>Post Office Box 1423, Tamale · 0552324766</p><h3>Fee statement: ${esc(p.name)} (${esc(p.class)})</h3><div class="scroll">${table(['Date','Details','Charge','Paid',''],[...a.bills.map(x=>row(esc(x.date),esc(`${x.type} — ${x.year}, ${x.term}`),money(x.amount),'',`<button class="secondary kb-noprint" onclick="kbVoidCharge('${x.id}')">Void</button>`)),...a.paid.map(x=>row(esc(x.date),esc('Payment — '+x.type),'',money(x.amount),''))])}</div><h3>Balance: ${balanceText(a.balance)}</h3><button class="kb-noprint" onclick="print()">Print</button> <button class="secondary kb-noprint" onclick="render()">Back</button></div>`;};
const baseReceipt=receipt;
receipt=function(id){baseReceipt(id);const x=db.fees.find(p=>p.id===id);if(x)$('view').firstElementChild?.insertAdjacentHTML('beforeend',`<p><b>Balance after all payments to date: ${balanceText(feeAccount(x.pupil).balance)}</b></p>`);};
const feeRenderBase=render;
render=function(){feeRenderBase();if(user?.role==='Admin'&&page==='School fees')$('view').insertAdjacentHTML('afterbegin',feeHtml());};
const feeCss=document.createElement('style');feeCss.textContent='@media print{.kb-noprint{display:none!important}}';document.head.append(feeCss);

/* Menu names */
const LABELS={'Academics':'Academic Setup','Reports':'Financial Report','Report cards':'Report Card'};
const labelRenderBase=render;
render=function(){labelRenderBase();document.querySelectorAll('button[onclick^="go("]').forEach(b=>{for(const k in LABELS)if(b.getAttribute('onclick')===`go('${k}')`)b.textContent=b.textContent.replace(k,LABELS[k]);});if(LABELS[page])$('heading').textContent=LABELS[page];};

/* Clear marks: adds a blank entry, so earlier entries stay in the database history */
async function clearMarks(ids){
 const rows=ids.filter(id=>{const v=oldValue(id);return v&&(v.ca!=null||v.exam!=null);}).map(id=>({id:crypto.randomUUID(),pupil_id:id,kind:'grade',period:period(),subject:selectedSubject,value:{ca:null,exam:null,scale:30}}));
 if(!rows.length)return alert('No saved marks to clear.');
 if(!confirm(`Clear ${selectedSubject} marks for ${rows.length} pupil(s), ${period()}?`))return;
 const r=await client.from('kidsb_learning_entries').insert(rows);if(r.error)return alert('Not cleared: '+r.error.message);
 await portalRefresh();portalDraw();
}
window.kbClear=id=>clearMarks([id]);
window.kbClearAll=()=>clearMarks(portalPupils.filter(p=>p.class===selectedClass).map(p=>p.id));

/* Broadsheet: one row per pupil, latest totals only */
function broadsheet(){
 if(!portalClasses.includes(selectedClass))selectedClass=portalClasses[0];
 const roster=portalPupils.filter(p=>p.class===selectedClass),marks=latest(portalEntries.filter(x=>x.kind==='grade'&&x.period===period()));
 const total=(p,s)=>reportMark(marks.get(p.id+'|'+s));
 const subs=subjectsFor(selectedClass);
 const sel=(label,k,list,v)=>`<label>${label}</label><select onchange="kbSet('${k}',this.value)">${opts(list,v)}</select>`;
 $('view').innerHTML=`<div class="card"><h2>Broadsheet — ${esc(selectedYear)}</h2>${sel('Class','c',portalClasses,selectedClass)}${sel('Term','t',TERMS,selectedTerm)}<div class="scroll kb-sticky">${table(['Pupil',...subs.map(esc)],roster.map(p=>row(esc(p.name),...subs.map(s=>total(p,s)??'—'))))}</div><button onclick="print()">Print / PDF</button></div>`;
}
const sheetDraw=portalDraw;
portalDraw=function(){sheetDraw();if(user.role==='Teacher'&&portalPage==='Broadsheet')broadsheet();};

/* Administrator view of teachers' registers */
let regDate=today(),regClass='';
window.kbRegister=async(k,v)=>{
 if(k==='d')regDate=v;if(k==='c')regClass=v;
 const box=$('kbReg');if(!box)return;if(!classes.includes(regClass))regClass=classes[0];
 const r=await allRows(()=>entriesQuery().eq('kind','attendance').eq('period',regDate));
 if(r.error){box.textContent='Unable to load register: '+r.error.message;return;}
 const seen=new Map();for(const x of r.data)if(!seen.has(x.pupil_id))seen.set(x.pupil_id,x.value.status);
 const roster=db.pupils.filter(p=>p.class===regClass&&active(p)),n=s=>roster.filter(p=>seen.get(p.id)===s).length;
 box.innerHTML=`<label>Class</label><select onchange="kbRegister('c',this.value)">${opts(classes,regClass)}</select><label>Date</label><input type="date" value="${esc(regDate)}" onchange="kbRegister('d',this.value)"><p><b>Present ${n('Present')} · Absent ${n('Absent')} · Late ${n('Late')} · Excused ${n('Excused')}</b></p><div class="scroll">${table(['Pupil','Status'],roster.map(p=>row(esc(p.name),esc(seen.get(p.id)||'Not marked'))))}</div><button onclick="print()">Print / PDF</button>`;
};
const regRender=render;
render=function(){regRender();if(user?.role==='Admin'&&page==='Attendance'){$('view').insertAdjacentHTML('afterbegin','<div class="card"><h2>Teachers’ class register</h2><div id="kbReg">Loading…</div></div>');kbRegister();}};

/* Letterhead on everything printed or saved as PDF */
function letterhead(cls){const s=db.academicSetup||{};
 return `<div class="kb-letter ${cls}"><img src="${logo}" alt="School logo"><div><b>Kids-B Academy School Complex</b><br>${esc(s.address||'Post Office Box 1423, Tamale')}<br>${[s.phone||'0552324766',s.email].filter(Boolean).map(esc).join(' · ')}</div></div>`;}
function addLetter(){const v=$('view');if(v&&!v.querySelector('.terminal-sheet,.kb-letter'))v.insertAdjacentHTML('afterbegin',letterhead('kb-temp'));}
addEventListener('beforeprint',addLetter);
addEventListener('afterprint',()=>document.querySelectorAll('.kb-temp').forEach(x=>x.remove()));
function headDocument(){const card=$('view').querySelector('.card');if(!card)return;card.querySelectorAll('.receipt-logo,h2').forEach(x=>x.remove());const p=card.querySelector('p');if(p?.textContent.includes('Post Office'))p.remove();card.insertAdjacentHTML('afterbegin',letterhead('kb-show'));}
const headReceipt=receipt;receipt=function(id){headReceipt(id);headDocument();};
const headStatement=window.kbStatement;window.kbStatement=id=>{headStatement(id);headDocument();};

/* Staff list: edit and delete, without the account column */
const listStaff=staffUnified;
staffUnified=async function(){
 await listStaff();if(page!=='Staff'||user?.role!=='Admin')return;
 const t=[...$('view').querySelectorAll('table')].find(x=>x.textContent.includes('Account'));if(!t)return;
 t.querySelectorAll('tr').forEach(tr=>{if(tr.cells.length===6)tr.deleteCell(5);});
 [...t.tBodies[0].rows].forEach((tr,i)=>{const p=db.staff[i];if(p&&tr.cells.length>1)tr.cells[1].insertAdjacentHTML('beforeend',`<br><button class="secondary" onclick="kbStaffEdit('${esc(p.id)}')">Edit</button> <button class="secondary" onclick="kbStaffDelete('${esc(p.id)}')">Delete</button>`);});
};
window.kbStaffEdit=id=>{const p=db.staff.find(x=>x.id===id);if(!p)return;
$('view').innerHTML=`<div class="card"><h2>Edit staff</h2><form id="kbStaffForm">${field('Full name','name','text',p.name)}${field('Role / subject','role','text',p.role||'')}${field('Phone','phone','tel',p.phone||'')}<button>Save changes</button><button type="button" onclick="render()">Cancel</button></form></div>`;
$('kbStaffForm').onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));if(!f.name.trim())return;Object.assign(p,f);save();render();};};
window.kbStaffDelete=id=>{const p=db.staff.find(x=>x.id===id);if(!p||!confirm('Delete '+p.name+' from the staff list?\n\nThis does not remove their login. Delete that in Supabase Authentication.'))return;db.staff=db.staff.filter(x=>x.id!==id);save();render();};

/* Monthly fees, feeding paid in advance, inventory delete */
const feeRate=()=>Number(db.monthlyFee)||70,mealRate=id=>{const p=db.pupils.find(x=>x.id===id);return p?.siblingDiscount===true?4:(Number(db.rate)||5);};
const addMonth=(m,n)=>{const [y,x]=m.split('-').map(Number);return new Date(Date.UTC(y,x-1+n,1)).toISOString().slice(0,7);};
const monthName=m=>new Date(m+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
function schoolDays(start,count,taken){const out=[],d=new Date(start+'T00:00:00Z');while(out.length<count){const s=d.toISOString().slice(0,10);if(d.getUTCDay()%6&&!taken.has(s))out.push(s);d.setUTCDate(d.getUTCDate()+1);}return out;}
const pupilOptions=()=>db.pupils.filter(active).map(p=>[p.id,p.name+' — '+p.class]);
const methods=()=>select('Payment method','method',['Cash','Mobile Money','Bank']);

const monthCard=()=>`<div class="card kb-noprint"><h2>Monthly school fees</h2><p>${money(feeRate())} per month</p><form onsubmit="kbPayMonths(event)" oninput="this.querySelector('output').value=(this.months.value*${feeRate()}).toFixed(2)">${select('Pupil','pupil',pupilOptions())}${field('First month','from','month',today().slice(0,7))}${field('Number of months','months','number',1)}${methods()}${field('Payment date','date','date',today())}<p><b>Total: GH₵ <output>${feeRate().toFixed(2)}</output></b></p><button>Record payment and receipt</button></form>
<details><summary>Bill a month, or change the monthly fee</summary><form onsubmit="kbBillMonth(event)">${field('Month to bill','month','month',today().slice(0,7))}<button>Bill all pupils</button></form><form onsubmit="kbRate(event)">${field('Monthly fee (GH₵)','rate','number',feeRate())}<button>Save fee</button></form></details></div>`;
window.kbPayMonths=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),n=Number(f.months);
 if(!f.pupil||!f.from||!Number.isInteger(n)||n<1||n>12)return alert('Choose a pupil, first month and 1 to 12 months.');
 const months=Array.from({length:n},(_,i)=>addMonth(f.from,i)),done=months.filter(m=>db.fees.some(x=>x.pupil===f.pupil&&x.months?.includes(m)));
 if(done.length)return alert('Already paid: '+done.map(monthName).join(', '));
 const x={id:uid(),pupil:f.pupil,type:'Monthly fee',months,amount:n*feeRate(),method:f.method,date:f.date||today(),year:db.year,term:db.term};
 db.fees.push(x);save();receipt(x.id);};
window.kbBillMonth=e=>{e.preventDefault();const m=new FormData(e.target).get('month');if(!m)return alert('Choose a month.');const type='Monthly fee — '+monthName(m);
 const due=db.pupils.filter(p=>active(p)&&!(db.charges||[]).some(c=>c.pupil===p.id&&c.type===type));
 if(!due.length)return alert('Everyone is already billed for that month.');
 if(!confirm(`Bill ${due.length} pupils ${money(feeRate())} for ${monthName(m)}?`))return;due.forEach(p=>charge(p,type,feeRate()));save();render();};
window.kbRate=e=>{e.preventDefault();const n=Number(new FormData(e.target).get('rate'));if(!(n>0))return alert('Enter an amount above zero.');db.monthlyFee=n;save();render();};
const monthReceipt=receipt;receipt=function(id){monthReceipt(id);const x=db.fees.find(p=>p.id===id);if(x?.months)$('view').firstElementChild?.querySelector('.actions')?.insertAdjacentHTML('beforebegin',`<p><b>Months paid:</b> ${x.months.map(monthName).join(', ')}</p>`);};

window.kbMealRate=mealRate;
window.kbSibling=e=>{e.preventDefault();const f=new FormData(e.target),p=db.pupils.find(x=>x.id===f.get('pupil'));if(!p)return;p.siblingDiscount=f.get('discount')==='yes';save();render();};
const siblingCard=()=>`<div class="card"><h3>Sibling feeding discount</h3><form onsubmit="kbSibling(event)">${select('Pupil','pupil',pupilOptions())}${select('Sibling discount','discount',[['yes','GH₵4 per day'],['no','Standard rate']])}<button>Save rate</button></form><p>Apply to each eligible sibling. Existing payments are unchanged.</p></div>`;
feed=function(id,status){const old=db.feeding.find(x=>x.pupil===id&&x.date===feedDate);if(old?.batch&&status!=='Paid')return alert('This is an advance payment. Correct it through the payment record.');db.feeding=db.feeding.filter(x=>!(x.pupil===id&&x.date===feedDate));if(status!=='Not recorded')db.feeding.push({...old,...stamp({pupil:id}),id:old?.id||uid(),pupil:id,date:feedDate,status,amount:status==='Absent'?0:old&&old.status!=='Absent'?old.amount:mealRate(id)});save();render();};
function mealCard(){const batches=[...new Set(db.feeding.filter(x=>x.batch&&x.status==='Paid').map(x=>x.batch))].slice(-10).reverse();
 return `<div class="card kb-noprint"><h2>Pay feeding in advance</h2><p>${money(mealRate())} per school day · 1 week = 5 days</p><form onsubmit="kbPayMeals(event)" oninput="this.querySelector('output').value=(this.count.value*this.unit.value*kbMealRate(this.pupil.value)).toFixed(2)">${select('Pupil','pupil',pupilOptions())}${field('Starting date','from','date',today())}${field('How many','count','number',1)}<div><label>Days or weeks</label><select name="unit"><option value="1">Days</option><option value="5">Weeks</option></select></div>${methods()}<p><b>Total: GH₵ <output>${mealRate().toFixed(2)}</output></b></p><button>Record payment and receipt</button></form>
 <details><summary>Recent advance payments</summary>${table(['Pupil','Receipt'],batches.map(b=>row(esc(pupil(db.feeding.find(x=>x.batch===b).pupil)),`<button class="secondary" onclick="kbMealReceipt('${b}')">Open</button>`)))}</details></div>`;}
window.kbPayMeals=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),n=Number(f.count)*Number(f.unit),p=db.pupils.find(x=>x.id===f.pupil);
 if(!p||!f.from||!Number.isInteger(n)||n<1||n>100)return alert('Choose a pupil, a date and up to 100 school days.');
 const taken=new Set(db.feeding.filter(x=>x.pupil===p.id&&x.status!=='Unpaid').map(x=>x.date)),dates=schoolDays(f.from,n,taken);
 if(!confirm(`Record ${n} day(s), ${dates[0]} to ${dates[n-1]}, total ${money(n*mealRate(p.id))}?`))return;
 const batch=uid();db.feeding=db.feeding.filter(x=>!(x.pupil===p.id&&dates.includes(x.date)));
 dates.forEach(date=>db.feeding.push({id:uid(),batch,pupil:p.id,date,status:'Paid',amount:mealRate(p.id),method:f.method,paidOn:today(),class:p.class,year:db.year,term:db.term,by:user.login||user.name}));
 save();kbMealReceipt(batch);};
window.kbMealReceipt=b=>{const r=db.feeding.filter(x=>x.batch===b&&x.status==='Paid').sort((x,y)=>x.date.localeCompare(y.date));if(!r.length)return alert('No paid days left on this receipt.');
 $('view').innerHTML=`<div class="card">${letterhead('kb-show')}<h3>Feeding fee receipt</h3><p>Reference: ${esc(b)}</p><p>Pupil: ${esc(pupil(r[0].pupil))}</p><p>Paid on: ${esc(r[0].paidOn)} · ${esc(r[0].method)}</p><p>${r.length} school day(s): ${r.map(x=>esc(x.date)).join(', ')}</p><h2>${money(sum(r))}</h2><button class="kb-noprint" onclick="print()">Print / Save PDF</button> <button class="secondary kb-noprint" onclick="render()">Back</button></div>`;};

const payRender=render;
render=function(){payRender();if(!user)return;
 if(page==='School fees'&&user.role==='Admin')$('view').insertAdjacentHTML('afterbegin',monthCard());
 if(page==='Daily feeding'&&roles[user.role]?.includes('Daily feeding'))$('view').insertAdjacentHTML('afterbegin',siblingCard()+mealCard());};

const drawAssets=inventoryDraw;
inventoryDraw=function(id){drawAssets(id);
 $('view').querySelectorAll('button[onclick^="inventoryDraw(\'"]').forEach(b=>b.insertAdjacentHTML('afterend',` <button class="secondary" onclick="kbAssetDelete('${b.getAttribute('onclick').split("'")[1]}')">Delete</button>`));
 for(const [name,list] of [['category',['Furniture','ICT equipment','Books','Kitchen','Sports','Teaching materials']],['location',['Office','Store','Kitchen',...classes.map(c=>c+' classroom')]]]){const i=$('view').querySelector(`input[name="${name}"]`);if(!i)continue;i.setAttribute('list','kb-'+name);i.insertAdjacentHTML('afterend',`<datalist id="kb-${name}">${list.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`);}
};
window.kbAssetDelete=async id=>{const a=inventoryRows.find(x=>x.id===id);if(!a||!confirm('Permanently delete '+a.name+'?'))return;
 const r=await client.from('kidsb_inventory').delete().eq('id',id).select('id');
 if(r.error||!r.data.length)return alert('Not deleted. Run the delete permission SQL in Supabase first.'+(r.error?'\n'+r.error.message:''));await inventoryLoad();};

/* Grouped menu, one place for year/term, payment edit, fees reset */
const GROUPS={'Staff & Enrolment':['Admissions','Pupils','Staff'],'Academics':['Academics','Attendance','Report cards'],'Finance':['School fees','Daily feeding','Expenses','Reports']};
function groupMenu(){const nav=$('nav');for(const [name,list] of Object.entries(GROUPS)){const items=list.map(k=>nav.querySelector(`button[onclick="go('${k}')"]`)).filter(Boolean);if(items.length<2)continue;const d=document.createElement('details');d.className='kb-group';d.open=list.includes(page);d.innerHTML=`<summary>${esc(name)}</summary>`;items[0].before(d);items.forEach(b=>d.append(b));}}

const TYPES=['Monthly fee','Tuition','Admission','Examination','Books','Uniform','ICT','Transport','Other'];
const chosen=(list,v)=>list.map(x=>{const [val,text]=Array.isArray(x)?x:[x,x];return`<option value="${esc(val)}" ${val===v?'selected':''}>${esc(text)}</option>`;}).join('');
window.kbEditPay=id=>{const x=db.fees.find(p=>p.id===id);if(!x||user?.role!=='Admin')return;
 const drop=(label,name,list,v)=>`<div><label>${label}</label><select name="${name}">${chosen(list,v)}</select></div>`;
 $('view').innerHTML=`<div class="card"><h2>Edit payment</h2><form onsubmit="kbSavePay(event,'${x.id}')">${drop('Pupil','pupil',db.pupils.map(p=>[p.id,p.name+' — '+p.class]),x.pupil)}${drop('Fee type','type',TYPES,x.type)}${field('Amount (GH₵) — ignored for Monthly fee','amount','number',x.amount)}${field('First month (Monthly fee)','from','month',x.months?.[0]||x.date.slice(0,7))}${field('Number of months (Monthly fee)','months','number',x.months?.length||1)}${field('Date','date','date',x.date)}${drop('Method','method',['Cash','Mobile Money','Bank'],x.method)}${field('Reason for the change','reason')}<button>Save changes</button> <button type="button" class="secondary" onclick="render()">Cancel</button></form></div>`;};
window.kbSavePay=(e,id)=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),i=db.fees.findIndex(p=>p.id===id),old=db.fees[i];if(!old)return;
 if(!f.reason.trim())return alert('Give a reason for the change.');
 const next={...old,pupil:f.pupil,type:f.type,date:f.date||old.date,method:f.method,amount:Number(f.amount)};
 if(f.type==='Monthly fee'){const n=Number(f.months);if(!f.from||!Number.isInteger(n)||n<1||n>12)return alert('Choose a first month and 1 to 12 months.');
  next.months=Array.from({length:n},(_,k)=>addMonth(f.from,k));
  if(db.fees.some(p=>p.id!==id&&p.pupil===f.pupil&&p.months?.some(m=>next.months.includes(m))))return alert('One of those months is already paid.');
  if(n!==old.months?.length)next.amount=n*feeRate();else next.amount=Number(old.amount);
 }else delete next.months;
 if(!(next.amount>0))return alert('Enter an amount above zero.');
 (db.voided=db.voided||[]).push({kind:'fees',record:{...old},reason:'Edited: '+f.reason.trim(),by:user.login||user.name,at:new Date().toISOString()});
 db.fees[i]=next;save();render();};

window.kbZeroFees=()=>{if(user?.role!=='Admin')return;const n=db.fees.length,b=(db.charges||[]).length;if(!n&&!b)return alert('Fees are already at zero.');
 if(prompt(`This removes ${n} payment(s) and ${b} bill(s) from the totals. Type ZERO to continue.`)!=='ZERO')return;
 const at=new Date().toISOString(),by=user.login||user.name;db.voided=db.voided||[];
 db.fees.forEach(record=>db.voided.push({kind:'fees',record,reason:'Reset to zero',by,at}));(db.charges||[]).forEach(record=>db.voided.push({kind:'charges',record,reason:'Reset to zero',by,at}));
 db.fees=[];db.charges=[];save();render();};

const tidyRender=render;
render=function(){tidyRender();if(!user)return;groupMenu();
 if(user.role!=='Admin')return;
 if(page==='School fees'){$('view').querySelectorAll('button[onclick^="receipt("]').forEach(b=>b.insertAdjacentHTML('afterend',` <button class="secondary" onclick="kbEditPay('${b.getAttribute('onclick').split("'")[1]}')">Edit</button>`));
  $('view').insertAdjacentHTML('beforeend','<div class="card kb-noprint"><h3>Clear trial entries</h3><p>Sets all school fee payments and bills to zero. Feeding records are not touched.</p><button class="secondary" onclick="kbZeroFees()">Start fees from zero</button></div>');}
 if(page==='Settings'){const card=[...$('view').querySelectorAll('.card')].find(c=>c.querySelector('h2')?.textContent==='School settings');
  if(card)card.innerHTML=`<h2>School settings</h2><p>Academic year and term are set in Academics → Academic Setup.</p><form onsubmit="kbSettings(event)">${field('Feeding rate per day (GH₵)','rate','number',db.rate)}${field('Monthly school fee (GH₵)','fee','number',feeRate())}<button>Save settings</button></form><button onclick="backup()">Export backup</button>`;}};
window.kbSettings=e=>{e.preventDefault();const f=new FormData(e.target),r=Number(f.get('rate')),m=Number(f.get('fee'));if(!(r>0&&m>0))return alert('Enter amounts above zero.');db.rate=r;db.monthlyFee=m;save();render();};

/* Administrator-only feeding reset with archived records */
window.kbZeroFeeding=()=>{
 if(user?.role!=='Admin')return;
 const n=db.feeding.length;if(!n)return alert('Feeding is already at zero.');
 const form=document.createElement('form');form.className='card';
 form.innerHTML='<h3>Reset daily feeding</h3><p>Archive all '+n+' feeding records, including advance payments. Pupil records and school fees are unaffected. Only proceed if these are trial entries.</p><label>Type ZERO to confirm</label><input name="confirmation" required autocomplete="off"><button>Archive and reset</button> <button type="button" class="secondary">Cancel</button>';
 form.querySelector('button[type="button"]').onclick=()=>form.remove();
 form.onsubmit=async e=>{e.preventDefault();if(user?.role!=='Admin'||new FormData(form).get('confirmation')!=='ZERO')return alert('Type ZERO exactly.');
 if(failed||pending||revision===null)return alert('Wait for cloud synchronization before resetting.');
 if(db.feeding.length!==n)return alert('Records changed. Reopen the reset form.');
 form.querySelector('button').disabled=true;
 const at=new Date().toISOString();(db.feedingArchives=db.feedingArchives||[]).push({at,by:user.login||user.name,records:JSON.parse(JSON.stringify(db.feeding))});db.feeding=[];save();await chain;if(!failed){render();alert('Feeding reset saved. Previous records archived.');}
 };
 $('view').prepend(form);form.scrollIntoView({block:'start'});
};
const feedingResetRender=render;
render=function(){feedingResetRender();if(user?.role==='Admin'&&page==='Daily feeding')$('view').insertAdjacentHTML('beforeend','<div class="card kb-noprint"><h3>Clear trial feeding entries</h3><p>Archive feeding records and start daily feeding from zero.</p><button type="button" class="secondary" onclick="kbZeroFeeding()">Start feeding from zero</button></div>');};
/* Individual financial corrections */
function correctionForm(title,description,submit){
 const f=document.createElement('form');f.className='card';
 f.innerHTML='<h3>'+esc(title)+'</h3><p>'+esc(description)+'</p><label>Reason for correction</label><textarea name="reason" required></textarea><button>Confirm correction</button> <button type="button" class="secondary">Cancel</button>';
 f.querySelector('button[type="button"]').onclick=()=>f.remove();
 f.onsubmit=async e=>{e.preventDefault();if(user?.role!=='Admin'||failed||pending||revision===null)return alert('Wait for cloud synchronization.');const reason=new FormData(f).get('reason').trim();if(!reason)return alert('Enter a reason.');f.querySelector('button').disabled=true;if(!submit(reason)){f.querySelector('button').disabled=false;return;}save();await chain;if(!failed){render();alert('Correction saved.');}};
 $('view').prepend(f);f.scrollIntoView({block:'start'});
}
function auditCorrection(kind,old,next,reason){(db.financialCorrections=db.financialCorrections||[]).push({kind,old:JSON.parse(JSON.stringify(old)),next:next?JSON.parse(JSON.stringify(next)):null,reason,by:user.login||user.name,at:new Date().toISOString()});}
window.kbReverseFee=id=>{if(user?.role!=='Admin')return;const old=db.fees.find(x=>x.id===id);if(!old)return;correctionForm('Reverse school fee payment',pupil(old.pupil)+' — '+money(old.amount),reason=>{if(!db.fees.includes(old))return false;auditCorrection('fees',old,null,reason);(db.voided=db.voided||[]).push({kind:'fees',record:{...old},reason,by:user.login||user.name,at:new Date().toISOString()});db.fees=db.fees.filter(x=>x.id!==id);return true;});};
window.kbCorrectMeal=(id,status)=>{if(user?.role!=='Admin')return;const old=db.feeding.find(x=>x.id===id);if(!old)return;correctionForm('Correct feeding record',pupil(old.pupil)+' — '+old.date+' → '+status,reason=>{if(!db.feeding.includes(old))return false;const next=status==='Not recorded'?null:{...old,status,amount:status==='Absent'?0:old.amount||mealRate(old.pupil)};if(next&&status!=='Paid'){delete next.batch;delete next.paidOn;delete next.method;}auditCorrection('feeding',old,next,reason);db.feeding=db.feeding.flatMap(x=>x.id===id?(next?[next]:[]):[x]);return true;});};
const auditedFeed=feed;
feed=function(id,status){const old=db.feeding.find(x=>x.pupil===id&&x.date===feedDate);if(old&&old.status!==status){if(user?.role!=='Admin')return alert('Ask the administrator to correct an existing payment.');return kbCorrectMeal(old.id,status);}return auditedFeed(id,status);};
const correctionRender=render;
render=function(){correctionRender();if(user?.role!=='Admin')return;
 if(page==='School fees')$('view').querySelectorAll('button[onclick^="receipt("]').forEach(b=>{const id=b.getAttribute('onclick').split("'")[1];if(id)b.insertAdjacentHTML('afterend',` <button type="button" class="secondary" onclick="kbReverseFee('${esc(id)}')">Reverse payment</button>`);});
 if(page==='Daily feeding'){$('view').insertAdjacentHTML('beforeend',`<details class="card"><summary>Correct individual feeding payments</summary>${table(['Pupil','Date','Status','Correction'],db.feeding.filter(x=>x.date===feedDate).map(x=>row(esc(pupil(x.pupil)),esc(x.date),esc(x.status),['Paid','Unpaid','Absent','Not recorded'].filter(t=>t!==x.status).map(t=>`<button type="button" class="secondary" onclick="kbCorrectMeal('${esc(x.id)}','${t}')">${t}</button>`).join(' '))))}</details>`);}
 if(['School fees','Daily feeding'].includes(page))$('view').insertAdjacentHTML('beforeend',`<details class="card"><summary>Correction history</summary>${table(['Date','Pupil','Original','Corrected','Reason','By'],(db.financialCorrections||[]).filter(x=>x.kind===(page==='School fees'?'fees':'feeding')).map(x=>row(esc(x.at.slice(0,10)),esc(pupil(x.old.pupil)),esc(x.old.status||money(x.old.amount)),esc(x.next?.status||'Reversed / removed'),esc(x.reason),esc(x.by))))}</details>`);
};
const css=document.createElement('style');
css.textContent=`details.report-controls{display:none}
.att-status{min-width:125px}
.kb-sticky td:first-child,.kb-sticky th:first-child{position:sticky;left:0;background:#fff;z-index:1;max-width:130px;white-space:normal}
.kb-letter{display:none;gap:14px;align-items:center;border-bottom:3px solid #1b2a4e;padding-bottom:10px;margin-bottom:12px}
.kb-letter img{width:110px}.kb-letter.kb-show{display:flex}
@media print{.kb-letter{display:flex}}
.kb-term{border:1px solid #d5dce6;border-radius:8px;padding:10px;margin:8px 0}
.kb-group summary{cursor:pointer;padding:12px;color:#dce7f5;font-weight:700}.kb-group button{padding-left:28px}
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
const formatDates=()=>{const v=$('view');if(!v)return;const walker=document.createTreeWalker(v,NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode()){if(n.parentElement.closest('script,style,textarea,select'))continue;const t=n.nodeValue.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g,'$3/$2/$1');if(t!==n.nodeValue)n.nodeValue=t;}};
let dateQueued=false;new MutationObserver(()=>{if(dateQueued)return;dateQueued=true;queueMicrotask(()=>{dateQueued=false;formatDates();});}).observe($('view'),{childList:true,subtree:true});
formatDates();
})();
