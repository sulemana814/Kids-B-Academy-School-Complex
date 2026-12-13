const cfg=window.KIDSB_CLOUD;
const client=cfg?.url&&cfg?.publishableKey&&window.supabase ? window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:false,autoRefreshToken:true}}):null;
let revision=null, pending=0, failed=false, chain=Promise.resolve(), generation=0;
function syncStatus(t){let el=document.querySelector('header .pill');if(el)el.textContent=t;}
function cleanState(){let copy=JSON.parse(JSON.stringify(db));delete copy.users;return copy;}
function saveCloud(){if(!user||failed||revision===null)return;const payload=cleanState(),g=generation;pending++;syncStatus('Syncing…');chain=chain.then(async()=>{if(failed||g!==generation)return;const {data,error}=await client.rpc('kidsb_save',{expected_revision:revision,new_payload:payload});if(error)throw error;revision=data;}).catch(e=>{failed=true;alert('Save failed. Changes are not synced. Do not continue editing. '+e.message);}).finally(()=>{pending--;syncStatus(failed?'NOT SAVED — reload required':pending?'Syncing…':'All changes synced');if(failed){document.querySelector('main').inert=true;document.querySelector('aside').inert=true;}});}
async function cloudLogin(e){e.preventDefault();if(!client)return alert('Configure the Supabase URL and publishable key first.');let f=new FormData(e.target);let {data,error}=await client.auth.signInWithPassword({email:f.get('login'),password:f.get('password')});if(error)return alert(error.message);let r=await client.from('kidsb_state').select('payload,revision').eq('id',1).single();if(r.error){return openTeacher(data.user);}db={...r.data.payload,users:[]};revision=r.data.revision;user={name:'Administrator',login:data.user.email,role:'Admin'};failed=false;generation++;document.body.classList.remove('login-mode');document.querySelector('aside').style.display='';document.querySelector('main').style.marginLeft='';page='Overview';render();}
async function cloudLogout(){if(pending)return alert('Wait for synchronization to finish.');await client?.auth.signOut();generation++;user=null;revision=null;db=emptyState();loginScreen();}
async function cloudPassword(e){e.preventDefault();let f=new FormData(e.target);if(f.get('password')!==f.get('confirm')||f.get('password').length<12)return alert('Use matching passwords of at least 12 characters.');let r=await client.auth.updateUser({password:f.get('password')});alert(r.error?r.error.message:'Password updated.');if(!r.error)render();}
setInterval(async()=>{if(!user||user.role!=='Admin'||pending||failed)return;let g=generation;let r=await client.from('kidsb_state').select('revision').eq('id',1).single();if(g!==generation||pending||!user)return;if(r.error){syncStatus('Connection unavailable');return;}if(r.data.revision!==revision){syncStatus('New changes — reload to refresh');}else syncStatus('All changes synced');},10000);

async function openTeacher(account){
 const c=await client.rpc('kidsb_my_classes');
 if(c.error||!Array.isArray(c.data)||!c.data.length){await client.auth.signOut();return alert('Teacher access is pending approval or class assignment.');}
 const p=await client.rpc('kidsb_my_pupils');
 if(p.error){await client.auth.signOut();return alert('Unable to load assigned pupils.');}
 user={name:account.email,login:account.email,role:'Teacher'};
 db=emptyState(); revision=null;
 document.body.classList.remove('login-mode');
 document.querySelector('aside').style.display='none';
 document.querySelector('main').style.marginLeft='0';
 $('heading').textContent='Teacher portal';
 $('view').innerHTML=`<div class="card"><h2>Teacher portal</h2><p>${esc(account.email)}</p><p>Assigned classes: ${esc(c.data.map(x=>x.class_name).join(', '))}</p><button onclick="cloudLogout()">Sign out</button></div><div class="card"><h2>Assigned pupils</h2>${table(['Admission','Name','Class'],p.data.map(x=>row(esc(x.admission||''),esc(x.name||''),esc(x.class||''))))}</div><div class="card">Read-only teacher access. Gradebook, attendance, messaging and offline editing are not enabled in this build.</div>`;
 syncStatus('Online — teacher access');
}
