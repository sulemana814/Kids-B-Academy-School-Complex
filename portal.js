let portalPupils=[], portalClasses=[], portalEntries=[], portalAccount=null, portalPage='Dashboard';
const portalMenus=['Dashboard','My Classes','My Pupils','Attendance','Gradebook','Broadsheet','Report Cards','My Account'];
async function openTeacher(account){
 const c=await client.rpc('kidsb_my_classes');
 if(c.error) return alert(c.error.message);
 let teacher=c.data?.length>0;
 const p=await client.rpc(teacher?'kidsb_my_pupils':'kidsb_parent_pupils');
 if(p.error||(!teacher&&!p.data?.length)){await client.auth.signOut();return alert('Access pending approval or assignment.');}
 portalAccount=account;portalPupils=p.data;portalClasses=teacher?c.data.map(x=>x.class_name):[...new Set(p.data.map(x=>x.class))];
 user={name:account.email,login:account.email,role:teacher?'Teacher':'Parent'};db=emptyState();revision=null;
 document.body.classList.remove('login-mode');$('side').style.display='';document.querySelector('main').style.marginLeft='';
 portalPage='Dashboard';await portalRefresh();portalDraw();
}
async function portalRefresh(){let r=await client.from('kidsb_learning_entries').select('*').order('created_at',{ascending:false});if(r.error){syncStatus('Learning records unavailable');return;}portalEntries=r.data;syncStatus('Online');}
function portalGo(p){portalPage=p;$('side').classList.remove('open');portalDraw();}
function portalDraw(){let teacher=user.role==='Teacher';let menus=teacher?portalMenus:['Dashboard','My Pupils','Attendance','Report Cards','My Account'];$('nav').innerHTML=menus.map(p=>`<button class="${p===portalPage?'active':''}" onclick="portalGo('${p}')">${p}</button>`).join('')+'<button onclick="cloudLogout()">Sign out</button>';$('heading').textContent=portalPage;let v='';
 if(portalPage==='Dashboard')v=`<div class="card"><h2>${esc(user.role)} dashboard</h2><p>${esc(user.login)}</p><div class="grid">${metric('Classes',portalClasses.length)}${metric('Pupils',portalPupils.length)}</div></div>`;
 else if(portalPage==='My Classes')v=table(['Class','Pupils'],portalClasses.map(c=>row(esc(c),portalPupils.filter(p=>p.class===c).length)));
 else if(portalPage==='My Pupils')v=table(['Admission','Name','Class'],portalPupils.map(p=>row(esc(p.admission),esc(p.name),esc(p.class))));
 else if(portalPage==='My Account'){accountView();return;}
 else {let kind=portalPage==='Attendance'?'attendance':'grade';let entries=portalEntries.filter(x=>x.kind===kind);let seen=new Set();entries=entries.filter(x=>{let k=JSON.stringify([x.pupil_id,x.period,x.subject]);if(seen.has(k))return false;seen.add(k);return true;});
 if(teacher&&['Attendance','Gradebook'].includes(portalPage))v=`<div class="card"><form onsubmit="portalSave(event,'${kind}')">${select('Pupil','pupil',portalPupils.map(p=>[p.id,p.name+' — '+p.class]))}${field(kind==='attendance'?'Date':'Academic year / term','period',kind==='attendance'?'date':'text')}${kind==='attendance'?select('Status','status',['Present','Absent','Late']):field('Subject','subject')+'<label>CA / 40</label><input name="ca" type="number" min="0" max="40" required><label>Exam / 60</label><input name="exam" type="number" min="0" max="60" required>'}<button>Save</button></form></div>`;
 v+=`<div class="card">${table(['Pupil','Period','Subject','Record'],entries.map(x=>row(esc(portalPupils.find(p=>p.id===x.pupil_id)?.name),esc(x.period),esc(x.subject),esc(kind==='attendance'?x.value.status:`CA ${x.value.ca} / Exam ${x.value.exam} / Total ${Number(x.value.ca)+Number(x.value.exam)}`))))}<button onclick="print()">Print / PDF</button></div>`;}
 $('view').innerHTML=v;}
async function portalSave(e,kind){e.preventDefault();let f=Object.fromEntries(new FormData(e.target));let entry={id:crypto.randomUUID(),pupil_id:f.pupil,kind,period:f.period,subject:f.subject||'',value:kind==='attendance'?{status:f.status}:{ca:Number(f.ca),exam:Number(f.exam)}};let r=await client.from('kidsb_learning_entries').insert(entry);if(r.error)return alert('Not saved: '+r.error.message);await portalRefresh();portalDraw();}
