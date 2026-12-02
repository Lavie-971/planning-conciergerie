(function(){

var gateStage=document.getElementById('gateStage'); if(gateStage) gateStage.textContent='Chargement du code principal…';

/* ============================================================
   PWA — manifest + icône + service worker (tout inline)
   ============================================================ */
(function setupPWA(){
  try{
    if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
      window.addEventListener('load',function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
    }
  }catch(e){ reportNonFatalError(e); }
})();

window.addEventListener('error', function(e){
  // Les erreurs génériques provenant d'un script externe (CDN, police, aperçu WhatsApp, etc.)
  // ne doivent pas faire croire que l'application ou le stockage distant est en panne.
  const msg = e && e.message ? String(e.message) : '';
  if(!msg || msg === 'Script error.' || msg === 'Script error') return;
  showErrorBanner(msg);
});
window.addEventListener('unhandledrejection', function(e){
  const msg = e && e.reason && e.reason.message ? String(e.reason.message) : '';
  if(!msg) return;
  showErrorBanner(msg);
});
function showErrorBanner(msg){
  let bar = document.getElementById('errBanner');
  if(!bar){
    bar = document.createElement('div');
    bar.id = 'errBanner';
    bar.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#D2574B;color:#fff;padding:10px 16px;font:13px/1.4 sans-serif;z-index:9999;text-align:center;';
    document.body.prepend(bar);
  }
  bar.textContent = 'Un problème technique est survenu : ' + msg + ' — essayez de recharger la page.';
}

const _nonFatalErrorLastSeen = new Map();
function reportNonFatalError(error){
  const message=error && (error.message||error.name) ? String(error.message||error.name) : 'Erreur inconnue';
  const key=message.slice(0,180);
  const now=Date.now();
  const last=_nonFatalErrorLastSeen.get(key)||0;
  if(now-last<30000)return;
  _nonFatalErrorLastSeen.set(key,now);
  console.warn('[Planning Conciergerie] Erreur récupérée sans interruption de l’application :',message);
}

function showConfirm(message, onYes){
  const backdrop = document.getElementById('confirmBackdrop');
  const modal = backdrop.querySelector('.modal');
  const content = document.getElementById('confirmMessage');
  content.textContent = String(message || '').replace(/\n/g, '\n');
  content.style.lineHeight = '1.6';
  content.style.overflowWrap = 'anywhere';
  if(modal){
    modal.style.width = 'min(520px, calc(100vw - 28px))';
    modal.style.maxWidth = '520px';
    modal.style.maxHeight = 'min(80vh, 680px)';
    modal.style.overflowY = 'auto';
  }
  backdrop.style.zIndex = '10060';
  backdrop.hidden = false;
  const yesBtn = document.getElementById('confirmYesBtn');
  const noBtn = document.getElementById('confirmNoBtn');
  const cleanup = ()=>{ backdrop.hidden = true; yesBtn.onclick = null; noBtn.onclick = null; };
  yesBtn.onclick = ()=>{ cleanup(); onYes(); };
  noBtn.onclick = cleanup;
}


function askConfirm(message){
  return new Promise(resolve=>{
    const backdrop=document.getElementById('confirmBackdrop');
    const title=backdrop.querySelector('.modal-head h2');
    const yes=document.getElementById('confirmYesBtn');
    const no=document.getElementById('confirmNoBtn');
    const content=document.getElementById('confirmMessage');
    const oldTitle=title?title.textContent:'Confirmation';
    if(title)title.textContent='Confirmation';
    content.textContent=String(message||'');
    yes.textContent='Confirmer';no.textContent='Annuler';no.hidden=false;
    backdrop.style.zIndex='10060';backdrop.hidden=false;
    const finish=value=>{
      backdrop.hidden=true;yes.onclick=null;no.onclick=null;
      yes.textContent='Confirmer';no.textContent='Annuler';
      if(title)title.textContent=oldTitle;
      resolve(value);
    };
    yes.onclick=()=>finish(true);no.onclick=()=>finish(false);
  });
}
function askText(message, defaultValue=''){
  return new Promise(resolve=>{
    const backdrop=document.getElementById('confirmBackdrop');
    const title=backdrop.querySelector('.modal-head h2');
    const content=document.getElementById('confirmMessage');
    const yes=document.getElementById('confirmYesBtn');
    const no=document.getElementById('confirmNoBtn');
    const oldTitle=title?title.textContent:'';
    const input=document.createElement('input');
    input.type='text';input.value=String(defaultValue||'');
    input.autocomplete='off';input.style.cssText='width:100%;margin-top:12px;padding:11px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--text);font:inherit';
    if(title)title.textContent='Saisie';
    content.textContent=String(message||'');content.appendChild(input);
    yes.textContent='Valider';no.textContent='Annuler';no.hidden=false;
    backdrop.style.zIndex='10060';backdrop.hidden=false;
    const finish=value=>{
      backdrop.hidden=true;yes.onclick=null;no.onclick=null;input.remove();
      yes.textContent='Confirmer';no.textContent='Annuler';
      if(title)title.textContent=oldTitle;
      resolve(value);
    };
    yes.onclick=()=>finish(input.value);no.onclick=()=>finish(null);
    input.addEventListener('keydown',event=>{
      if(event.key==='Enter'){event.preventDefault();finish(input.value);}
      if(event.key==='Escape'){event.preventDefault();finish(null);}
    });
    requestAnimationFrame(()=>input.focus());
  });
}

function showNotice(message){
  const backdrop=document.getElementById('confirmBackdrop');
  const title=backdrop.querySelector('.modal-head h2');
  const content=document.getElementById('confirmMessage');
  const yesBtn=document.getElementById('confirmYesBtn');
  const noBtn=document.getElementById('confirmNoBtn');
  const previousTitle=title ? title.textContent : '';
  const previousYes=yesBtn.textContent;
  const previousNo=noBtn.textContent;
  if(title) title.textContent='Information';
  content.textContent=String(message==null?'':message);
  content.style.lineHeight='1.6';
  content.style.overflowWrap='anywhere';
  noBtn.hidden=true;
  yesBtn.textContent='OK';
  backdrop.style.zIndex='10060';
  backdrop.hidden=false;
  const cleanup=()=>{
    backdrop.hidden=true;
    yesBtn.onclick=null;
    noBtn.onclick=null;
    noBtn.hidden=false;
    yesBtn.textContent=previousYes;
    noBtn.textContent=previousNo;
    if(title) title.textContent=previousTitle;
  };
  yesBtn.onclick=cleanup;
  noBtn.onclick=cleanup;
}

// Les messages d'information utilisent une modale non bloquante, adaptée à la PWA.
function alert(message){ showNotice(message); }

const STATUSES = [
  {key:'indisponible',   label:'Indisponible',        cls:'st-indisponible',   color:'var(--st-indisponible)'},
  {key:'option',         label:'Option',               cls:'st-option',         color:'var(--st-option)'},
  {key:'nemeconcerne',   label:'Ne me concerne pas',   cls:'st-nemeconcerne',   color:'var(--st-nemeconcerne)'},
  {key:'arrhes',         label:'Arrhes payées',        cls:'st-arrhes',         color:'var(--st-arrhes)'},
  {key:'annulation',     label:'Annulation',           cls:'st-annulation',     color:'var(--st-annulation)'},
  {key:'paye',           label:'Payé',                 cls:'st-paye',           color:'var(--st-paye)'},
];
const STATUS_MAP = Object.fromEntries(STATUSES.map(s=>[s.key,s]));

const SOURCES = [
  {key:'airbnb',   label:'Airbnb',       color:'#D9484F'},
  {key:'booking',  label:'Booking.com',  color:'#2E6DA4'},
  {key:'direct',   label:'Direct',       color:'var(--accent)'},
  {key:'autre',    label:'Autre',        color:'#9A8C78'},
];
const SOURCE_MAP = Object.fromEntries(SOURCES.map(s=>[s.key,s]));

let apartments = [];   // {id, name, owner, sortOrder}
let bookings = [];     // {id, apartmentId, client, checkin, checkout, status, source, adults, children, pricePerNight, total, notes}
let hideNeMeConcerne = false;

// Ordre stable des logements : la position est stockée dans chaque enregistrement
// Supabase (JSONB) et dans le cache local propre à chaque compte.
function applyApartmentOrder(list){
  const arr=Array.isArray(list)?list.slice():[];
  const hasSavedOrder=arr.some(a=>a && a.sortOrder!=null && Number.isFinite(Number(a.sortOrder)));
  if(hasSavedOrder){
    return arr.map((a,i)=>({a,i})).sort((x,y)=>{
      const ax=x.a && x.a.sortOrder!=null && Number.isFinite(Number(x.a.sortOrder)) ? Number(x.a.sortOrder) : x.i;
      const ay=y.a && y.a.sortOrder!=null && Number.isFinite(Number(y.a.sortOrder)) ? Number(y.a.sortOrder) : y.i;
      return ax-ay || x.i-y.i;
    }).map(x=>x.a);
  }
  // Compatibilité avec les anciennes données : si le cache de cet utilisateur
  // connaît encore l'ordre manuel, on le conserve lors de la première migration.
  try{
    const raw=window.localStorage.getItem(LS_PREFIX+'apartments');
    const cached=raw?JSON.parse(raw):null;
    if(Array.isArray(cached) && cached.length===arr.length){
      const ids=new Set(arr.map(a=>String(a&&a.id)));
      if(cached.every(a=>a && ids.has(String(a.id))) && new Set(cached.map(a=>String(a.id))).size===arr.length){
        const byId=new Map(arr.map(a=>[String(a.id),a]));
        return cached.map(a=>byId.get(String(a.id))).filter(Boolean);
      }
    }
  }catch(e){ reportNonFatalError(e); }
  return arr;
}
function stampApartmentOrder(list){
  (list||[]).forEach((apt,index)=>{ if(apt) apt.sortOrder=index; });
  return list;
}
let currentYear, currentMonth; // month 0-11
let viewMode = 'month'; // 'month' | 'week'
let currentWeekStartISO = null; // ISO du lundi de la semaine affichée

function mondayOf(iso){
  const p = parseISO(iso);
  const d = new Date(Date.UTC(p.y,p.m,p.d));
  const dow = d.getUTCDay(); // 0=dim..6=sam
  const diff = (dow===0 ? -6 : 1-dow);
  return addDaysISO(iso, diff);
}

function getViewRange(){
  if(viewMode==='week'){
    if(!currentWeekStartISO) currentWeekStartISO = mondayOf(todayISO());
    return {
      startISO: currentWeekStartISO,
      nDays: 7,
      label: `${fmtDateShort(currentWeekStartISO)} → ${fmtDateShort(addDaysISO(currentWeekStartISO,6))}`
    };
  }
  const startISO = toISO(currentYear, currentMonth, 1);
  return {
    startISO,
    nDays: daysInMonth(currentYear, currentMonth),
    label: fmtMonthLabel(currentYear, currentMonth)
  };
}
let editingBookingId = null;

const todayISO = () => {
  const d = new Date();
  return toISO(d.getFullYear(), d.getMonth(), d.getDate());
};

function generateId(){
  try{
    if(window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
  }catch(e){ reportNonFatalError(e); }
  return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2,10);
}

function openSyncModal(){
  document.getElementById('syncPwInput').value = '';
  document.getElementById('syncEmailInput').value = (sbSession() && sbSession().user && sbSession().user.email) || '';
  const hint=document.getElementById('syncTestHint'); if(hint) hint.textContent='Le test n’écrit aucune réservation : il vérifie uniquement le serveur, Supabase, sans modifier tes réservations ni tes logements.';
  document.getElementById('syncFormError').style.display = 'none';
  const diag=document.getElementById('syncDiagnostic');
  let lastErr='';
  try{ lastErr=window.localStorage.getItem(LS_PREFIX+'syncLastError')||''; }catch(e){ reportNonFatalError(e); }
  if(lastErr){
    diag.style.display='block';
    diag.textContent='Dernière erreur de synchronisation :\n'+lastErr;
  }else{
    diag.style.display='none'; diag.textContent='';
  }
  document.getElementById('syncStatusLine').textContent = syncUrl
    ? 'Synchronisation actuellement activée.'
    : "Aucune synchronisation active pour l'instant (données enregistrées sur cet appareil uniquement).";
  document.getElementById('flightApiKeyInput').value = getFlightApiKey();
  document.getElementById('flightApiKeyStatus').textContent = '';
  openModal('syncBackdrop');
}
function closeSyncModal(){
  document.getElementById('syncBackdrop').hidden = true;
}
let _syncWriteUrl = null;

/* ===== Connexion et stockage Supabase ===== */
const SB_URL='https://pezxvjollptmwmadykfk.supabase.co';
const SB_KEY='sb_publishable_18iXDJZ_uUphC2DeZA60wQ__cZTIiC_';
const SB_SESSION_KEY='conciergerie_sb_session';
function sbSession(){ try{ return JSON.parse(window.localStorage.getItem(SB_SESSION_KEY)||'null'); }catch(e){ return null; } }
function sbSetSession(s){ try{ if(s) window.localStorage.setItem(SB_SESSION_KEY,JSON.stringify(s)); else window.localStorage.removeItem(SB_SESSION_KEY); }catch(e){ reportNonFatalError(e); } }
function sbHasSession(){ const s=sbSession(); return !!(s && s.refresh_token); }
function sbLogout(){ sbSetSession(null); }

async function sbAuthRequest(grant, body){
  let r;
  try{
    r=await fetch(SB_URL+'/auth/v1/token?grant_type='+grant,{method:'POST',headers:{'apikey':SB_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  }catch(e){ const off=new Error('Connexion impossible : vérifie ta connexion Internet.'); off.offline=true; throw off; }
  let j=null; try{ j=await r.json(); }catch(e){ reportNonFatalError(e); }
  if(!r.ok || !j || !j.access_token){
    let msg=(j && (j.error_description||j.msg||j.message)) || 'Connexion refusée.';
    if(/invalid login/i.test(msg)) msg='E-mail ou mot de passe incorrect.';
    const err=new Error(msg); err.auth=true; err.status=r.status; throw err;
  }
  const s={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||(Math.floor(Date.now()/1000)+(j.expires_in||3600)),user:{id:j.user&&j.user.id,email:j.user&&j.user.email}};
  sbSetSession(s);
  if(grant==='password' && s.user && s.user.id) setAccountScope(s.user.id);
  return s;
}
function sbLogin(email,password){ return sbAuthRequest('password',{email:email,password:password}); }

async function sbSignUp(email,password){
  let r;
  try{
    r=await fetch(SB_URL+'/auth/v1/signup',{method:'POST',headers:{'apikey':SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:email,password:password})});
  }catch(e){ const off=new Error('Connexion impossible : vérifie ta connexion Internet.'); off.offline=true; throw off; }
  let j=null; try{ j=await r.json(); }catch(e){ reportNonFatalError(e); }
  if(!r.ok || !j || j.error){
    let msg=(j && (j.msg||j.message||j.error_description)) || 'Inscription impossible.';
    if(/already registered|already been registered/i.test(msg)) msg='Cette adresse e-mail possède déjà un compte.';
    throw new Error(msg);
  }
  if(j.access_token){
    const session={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||(Math.floor(Date.now()/1000)+(j.expires_in||3600)),user:{id:j.user&&j.user.id,email:j.user&&j.user.email}};
    sbSetSession(session);
    if(session.user && session.user.id) setAccountScope(session.user.id);
    return {session:true};
  }
  return {session:false};
}

let _sbRefreshing=null;
async function sbToken(){
  const s=sbSession();
  if(!s){ const e=new Error('Connexion requise.'); e.auth=true; throw e; }
  if(s.expires_at-60 > Date.now()/1000) return s.access_token;
  if(!_sbRefreshing){ _sbRefreshing=sbAuthRequest('refresh_token',{refresh_token:s.refresh_token}).finally(()=>{ _sbRefreshing=null; }); }
  try{ return (await _sbRefreshing).access_token; }
  catch(e){
    if(e && e.auth){ sbLogout(); throw e; }
    const off=new Error('Hors ligne.'); off.offline=true; throw off;
  }
}

async function sbRest(method, path, body, extra){
  const token=await sbToken();
  const current=sbSession();
  const currentUserId=current && current.user && current.user.id ? String(current.user.id) : null;
  if(!activeUserId || !currentUserId || currentUserId!==activeUserId){
    const e=new Error('Le compte actif a changé dans un autre onglet. Reconnecte-toi pour continuer.'); e.auth=true;
    showLockScreen(); throw e;
  }
  let r;
  try{
    r=await fetch(SB_URL+'/rest/v1/'+path,{method:method,headers:Object.assign({'apikey':SB_KEY,'Authorization':'Bearer '+token,'Content-Type':'application/json'},extra||{}),body:body==null?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  }catch(e){ const off=new Error('Hors ligne.'); off.offline=true; throw off; }
  if(r.status===401){ const e=new Error('Session expirée.'); e.auth=true; throw e; }
  const txt=await r.text();
  if(!r.ok) throw new Error('Supabase '+r.status+' : '+txt.slice(0,200));
  return txt ? JSON.parse(txt) : null;
}

async function sbSelectAll(table){
  const out=[], step=1000;
  for(let from=0; from<1000000; from+=step){
    const rows=await sbRest('GET',table+'?select=id,data&deleted=eq.false&order=id.asc',null,{'Range-Unit':'items','Range':from+'-'+(from+step-1)});
    if(!rows || !rows.length) break;
    for(const x of rows) out.push(x);
    if(rows.length<step) break;
  }
  return out;
}
async function sbUpsertRows(table, items){
  items=(items||[]).filter(o=>o && o.id!=null && o.id!=='');
  if(!items.length) return;
  const nowIso=new Date().toISOString();
  const rows=items.map(o=>({id:String(o.id),data:o,deleted:false,updated_at:nowIso}));
  for(let i=0;i<rows.length;i+=200){
    await sbRest('POST',table+'?on_conflict=user_id,id',rows.slice(i,i+200),{'Prefer':'resolution=merge-duplicates,return=minimal'});
  }
}
async function sbMarkDeleted(table, ids){
  ids=(ids||[]).map(String).filter(Boolean);
  for(let i=0;i<ids.length;i+=100){
    const list=ids.slice(i,i+100).map(x=>'"'+x.replace(/"/g,'')+'"').join(',');
    await sbRest('PATCH',table+'?id=in.('+encodeURIComponent(list)+')',{deleted:true,updated_at:new Date().toISOString()},{'Prefer':'return=minimal'});
  }
}
async function sbGetSettings(){
  const rows=await sbRest('GET','user_settings?select=data');
  return (rows && rows[0] && rows[0].data) || {};
}
async function sbSetSetting(key,value){
  const cur=await sbGetSettings();
  cur[key]=value;
  await sbRest('POST','user_settings?on_conflict=user_id',[{data:cur,updated_at:new Date().toISOString()}],{'Prefer':'resolution=merge-duplicates,return=minimal'});
}
async function sbBatchBookings(years, replaceAll){
  const all=[];
  Object.keys(years||{}).forEach(y=>(years[y]||[]).forEach(b=>{ if(b && b.id) all.push(b); }));
  await sbUpsertRows('bookings',all);
  if(replaceAll){
    const keep=new Set(all.map(b=>String(b.id)));
    const existing=await sbSelectAll('bookings');
    await sbMarkDeleted('bookings',existing.map(r=>r.id).filter(id=>!keep.has(String(id))));
  }
  return {ok:true,key:'bookings_batch',count:all.length};
}

async function sbCall(p){
  const a=p && p.action;
  try{
    if(a==='ping') return {ok:true};
    if(a==='auth'){ await sbToken(); return {ok:true,auth:true}; }
    if(a==='get'){
      if(p.key==='apartments') return {ok:true,key:'apartments',value:JSON.stringify((await sbSelectAll('apartments')).map(r=>r.data))};
      if(p.key==='bookings_all') return {ok:true,key:'bookings_all',value:JSON.stringify((await sbSelectAll('bookings')).map(r=>r.data))};
      const st=await sbGetSettings(); const v=st[p.key];
      return {ok:true,key:p.key,value:v==null?'':String(v)};
    }
    if(a==='upsert_apartment'){ await sbUpsertRows('apartments',[JSON.parse(p.apartment||'{}')]); return {ok:true,key:'apartments_upsert'}; }
    if(a==='delete_apartment'){ await sbMarkDeleted('apartments',[p.id]); return {ok:true,key:'apartments_delete'}; }
    if(a==='upsert_booking'){ await sbUpsertRows('bookings',[JSON.parse(p.booking||'{}')]); return {ok:true,key:'bookings_upsert'}; }
    if(a==='delete_booking'){
      let ids=[]; try{ ids=JSON.parse(p.ids||'[]')||[]; }catch(e){ reportNonFatalError(e); }
      if(!ids.length && p.id) ids=[p.id];
      await sbMarkDeleted('bookings',ids);
      return {ok:true,key:'bookings_delete',count:ids.length};
    }
    if(a==='batch_bookings') return await sbBatchBookings(JSON.parse(p.years||'{}'),String(p.replaceAll)==='1');
    if(a==='set_key'){ await sbSetSetting(String(p.key||''),String(p.value==null?'':p.value)); return {ok:true,key:String(p.key||'')}; }
    if(a==='sync_probe'){
      await sbSetSetting('__sync_probe__',String(p.value||''));
      const st=await sbGetSettings();
      return {ok:true,key:'__sync_probe__',value:String(st['__sync_probe__']||'')};
    }
    return {ok:false,error:'Action inconnue : '+a};
  }catch(e){
    if(e && e.auth){ showLockScreen(); return {ok:false,auth:false,error:'Connexion requise.'}; }
    if(e && e.offline) return {ok:false,offline:true,error:'Hors ligne.'};
    return {ok:false,error:(e && e.message) ? e.message : String(e)};
  }
}

function callSyncJsonp(url, params, timeoutMs){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Délai dépassé lors de la synchronisation.')), Math.max(timeoutMs||15000,30000));
    sbCall(params||{}).then(d=>{
      clearTimeout(timer);
      if(d && d.offline) reject(new Error('Hors ligne : les modifications seront envoyées au retour du réseau.'));
      else resolve(d);
    },err=>{ clearTimeout(timer); reject(err); });
  });
}
async function postSyncLargePayload(payload, timeoutMs){
  const p=payload||{};
  if(p.key==='bookings_batch') return sbBatchBookings(p.years||{},p.replaceAll===true);  const d=await callSyncJsonp(SB_URL,{action:'set_key',key:String(p.key||''),value:String(p.value==null?'':p.value)},timeoutMs);
  if(!d || d.ok!==true) throw new Error((d&&d.error)||'Écriture refusée.');
  return d;
}

function showAccountAccessMessage(title, message){
  setAppAccessVisible(false);
  const old=document.getElementById('accountAccessScreen');
  if(old) old.remove();
  const box=document.createElement('div');
  box.id='accountAccessScreen';
  box.style.cssText='position:fixed;inset:0;z-index:10001;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:24px;';
  box.innerHTML='<div style="background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:26px;max-width:380px;width:100%;text-align:center;">'
    +'<div style="font-size:34px;">🔐</div>'
    +'<h2 style="font-family:Fraunces,serif;font-style:italic;color:var(--accent-dark);margin:6px 0 14px;"></h2>'
    +'<p style="font-size:14px;line-height:1.5;margin:0 0 18px;"></p>'
    +'<button type="button" id="accountAccessRetry" class="btn primary" style="width:100%;margin-bottom:8px;">Vérifier à nouveau</button>'
    +'<button type="button" id="accountAccessLogout" class="btn" style="width:100%;">Se déconnecter</button></div>';
  box.querySelector('h2').textContent=title;
  box.querySelector('p').textContent=message;
  document.body.appendChild(box);
  hideAccountGate();
  document.getElementById('accountAccessRetry').addEventListener('click',()=>{ box.remove(); sbAfterLogin(); });
  document.getElementById('accountAccessLogout').addEventListener('click',()=>{
    accountApproved=false; agendaEvents=[];
    setAppAccessVisible(false);
    sbLogout(); setAccountScope(null); apartments=[]; bookings=[];
    box.remove(); showLockScreen(); renderAll();
  });
}

let accountApproved=false;
function setAppAccessVisible(visible){
  const app=document.getElementById('app');
  if(app) app.classList.toggle('app-access-hidden',!visible);
}
function showAccountGate(){ const g=document.getElementById('accountGate'); if(g) g.hidden=false; setAppAccessVisible(false); }
function hideAccountGate(){ const g=document.getElementById('accountGate'); if(g) g.hidden=true; }
function setAccountGateStage(message){ const el=document.getElementById('gateStage'); if(el) el.textContent=message; }
function approvedCacheKey(uid){ return 'conciergerie_approved_'+uid; }
async function sbAfterLogin(){
  stopSiteBookingRequestNotifications();
  const s=sbSession();
  const userId=s && s.user && s.user.id ? String(s.user.id) : null;
  if(!userId){ setAppAccessVisible(false); hideAccountGate(); showLockScreen(); return; }
  // Le contenu reste masqué tant que le statut du compte n'est pas connu.
  accountApproved=false;
  showAccountGate();
  setAccountGateStage('Vérification de votre autorisation…');
  setAccountScope(userId);
  syncUrl=SB_URL; _syncWriteUrl=null;
  // Ne jamais réutiliser les données en mémoire de l'utilisateur précédent.
  apartments=[]; bookings=[]; agendaEvents=[];
  agendaPendingOps=readAgendaQueue();
  agendaColorOverrides={};
  stopAutoRefresh();
  setSyncStatus('syncing'); renderAll();
  try{
    // Le profil est vérifié avant tout chargement de données métier.
    const profiles=await sbRest('GET','user_profiles?select=role,status&user_id=eq.'+encodeURIComponent(userId));
    const profile=profiles && profiles[0];
    if(!profile){
      showAccountAccessMessage('Compte non activé','Ton profil n’est pas encore disponible. Contacte l’administrateur.');
      setSyncStatus('off'); renderAll(); return;
    }
    if(profile.status!=='approved'){
      try{ window.localStorage.removeItem(approvedCacheKey(userId)); }catch(e){ reportNonFatalError(e); }
      const pending=profile.status==='pending';
      const paused=profile.status==='paused';
      showAccountAccessMessage(
        paused?'Compte mis en pause':(pending?'Demande en attente':'Accès refusé'),
        paused
          ?'Ton compte est temporairement suspendu par l’administrateur. Tes logements, réservations et données sont conservés. Contacte l’administrateur pour demander sa réactivation.'
          :pending
            ?'Ton inscription a bien été reçue. Tu pourras utiliser l’application dès que l’administrateur aura validé ton compte.'
            :'L’administrateur n’a pas autorisé l’accès à ce compte.'
      );
      setSyncStatus('off'); renderAll(); return;
    }
    try{ window.localStorage.setItem(approvedCacheKey(userId),'1'); }catch(e){ reportNonFatalError(e); }
    accountApproved=true;
    _lastProfileStatusCheckAt=Date.now();
    const accessScreen=document.getElementById('accountAccessScreen');
    if(accessScreen) accessScreen.remove();
    accountRole=profile.role;
    ownerSiteSlug=null;ownerSiteEnabled=false;ownerSiteReviewStatus=null;ownerSiteReviewNote='';
    // Lecture du site propriétaire lancée tout de suite, sans bloquer le chargement des données (voir Promise.all plus bas).
    let ownerSitePromise=Promise.resolve();
    if(profile.role==='user'||profile.role==='admin'){
      ownerSitePromise=sbRest('GET','public_owner_sites?select=site_slug,site_enabled,site_review_status,site_review_note&user_id=eq.'+encodeURIComponent(userId)+'&limit=1')
        .then(ownerSites=>{
          if(ownerSites&&ownerSites[0]){
            ownerSiteSlug=String(ownerSites[0].site_slug||'');
            ownerSiteEnabled=ownerSites[0].site_enabled===true;ownerSiteReviewStatus=ownerSites[0].site_review_status||null;ownerSiteReviewNote=ownerSites[0].site_review_note||'';
          }
        })
        .catch(siteError=>{console.warn('Chargement du site propriétaire indisponible',siteError);});
    }
    if(profile.role==='admin') addAdminUsersButton();
    else { const adminButton=document.getElementById('adminUsersFloatingButton'); if(adminButton) adminButton.remove(); }
    updateOwnerSiteActions();
    setAccountGateStage('Chargement des logements, réservations et de l’agenda…');
    // Ces chargements sont indépendants les uns des autres (l'agenda ne lit ni les logements ni les
    // réservations) : ils partent ensemble. Avant : 4 étapes réseau l'une après l'autre.
    await Promise.all([ownerSitePromise,loadData(),loadAgendaColors(),syncAgendaPending()]);
    updateOwnerSiteActions();
    setAccountGateStage('Finalisation de l’affichage…');
    renderAll();
    setAppAccessVisible(true);
    hideAccountGate();
    centerOnToday(3);
    // À l'ouverture, repartir du haut de la page ; les défilements manuels restent ensuite libres.
    window.scrollTo(0,0);
    startAutoRefresh();
    startSiteBookingRequestNotifications();
    schedulePendingSync();
    checkWhatsAppSchedules();
  }catch(e){
    console.error('Vérification du profil utilisateur',e);
    if(e && e.auth){ hideAccountGate(); showLockScreen(); return; }
    let knownApproved=false;
    try{ knownApproved=!!window.localStorage.getItem(approvedCacheKey(userId)); }catch(x){ reportNonFatalError(x); }
    if(e && e.offline && knownApproved){
      // Hors ligne : compte déjà validé auparavant, on ouvre les données gardées sur cet appareil.
      accountApproved=true;
      await loadDataFromLocal();
      readAgendaColorsLocal();
      agendaEvents=readAgendaLocal();
      setSyncStatus('error');
      renderAll();
      setAppAccessVisible(true);
      hideAccountGate();
      checkWhatsAppSchedules();
      return;
    }
    setSyncStatus('error'); renderAll();
    showAccountAccessMessage('Vérification impossible',
      'Impossible de vérifier ton autorisation auprès de Supabase. Vérifie ta connexion puis réessaie. Aucun logement ni aucune réservation ne sera chargé avant cette vérification.');
  }
}

async function openAdminUsersPanel(){
  const old=document.getElementById('adminUsersPanel'); if(old){old.remove();return;}
  const panel=document.createElement('div'); panel.id='adminUsersPanel';
  panel.style.cssText='position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.48);display:flex;align-items:center;justify-content:center;padding:16px;';
  panel.innerHTML='<div style="background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:14px;padding:20px;max-width:680px;width:100%;max-height:85vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.2)"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 style="margin:0;font-family:Fraunces,serif">Gestion des gérants</h2><button type="button" id="adminUsersClose" class="btn">Fermer</button></div><p style="font-size:13px;opacity:.75">Pour chaque gérant, consulte le statut du Planning et celui de son site. Les validations du Planning et de la création du site sont totalement indépendantes.</p><div id="adminUsersList">Chargement…</div></div>';
  document.body.appendChild(panel);
  panel.querySelector('#adminUsersClose').onclick=()=>panel.remove();
  const list=panel.querySelector('#adminUsersList');
  try{
    const [rows,sites]=await Promise.all([
      sbRest('GET','user_profiles?select=user_id,email,full_name,role,status,created_at&order=created_at.desc'),
      sbRest('GET','public_owner_sites?select=id,user_id,site_name,site_slug,created_at,site_enabled,site_review_status,site_review_note')
    ]);
    list.innerHTML='';
    const users=(rows||[]).filter(u=>u.role==='user');
    const siteByUser=new Map((sites||[]).map(site=>[site.user_id,site]));
    if(!users.length){list.textContent='Aucun utilisateur pour le moment.';return;}
    users.forEach(u=>{
      const site=siteByUser.get(u.user_id);
      const card=document.createElement('div'); card.style.cssText='border:1px solid var(--line);border-radius:10px;padding:12px;margin:10px 0;';
      const name=document.createElement('div');name.style.fontWeight='700';name.textContent=u.full_name||u.email||'Gérant';
      const email=document.createElement('div');email.style.cssText='font-size:12px;opacity:.75;margin-top:2px';email.textContent=u.email||'E-mail non renseigné';
      const planning=document.createElement('div');planning.style.cssText='font-size:13px;margin-top:9px';planning.textContent='Planning : '+({pending:'En attente de validation',approved:'Actif',rejected:'Refusé',paused:'En pause'}[u.status]||u.status||'Statut inconnu');
      let siteStatus='Aucun site demandé';
      if(site){
        if(site.site_enabled) siteStatus='Site activé';
        else if(site.site_review_status==='pending' && site.site_review_note==='Demande de création depuis Planning Conciergerie') siteStatus='Création en attente de validation';
        else if(site.site_review_status==='draft' && String(site.site_review_note||'').includes('Création acceptée par l’administrateur')) siteStatus='Création acceptée — site non publié';
        else if(site.site_review_status==='draft') siteStatus='Aucune demande de création';
        else if(site.site_review_status==='rejected') siteStatus='Création refusée';
        else if(site.site_review_status==='pending') siteStatus='Publication en attente de validation';
        else siteStatus='Espace créé — site non activé';
      }
      const siteLine=document.createElement('div');siteLine.style.cssText='font-size:13px;margin-top:5px';siteLine.textContent='Site : '+siteStatus;
      card.append(name,email,planning,siteLine);
      const statusLabels={pending:'En attente de validation',approved:'Actif',rejected:'Refusé',paused:'En pause'};
      if(['pending','approved','paused','rejected'].includes(u.status)){
        const actions=document.createElement('div'); actions.style.cssText='display:flex;gap:8px;margin-top:10px;flex-wrap:wrap';
        const heading=document.createElement('div');heading.style.cssText='width:100%;font-size:12px;font-weight:700;opacity:.75';heading.textContent=u.status==='pending'?'VALIDATION DU PLANNING':'GESTION DU COMPTE';actions.append(heading);
        const choices=u.status==='pending'
          ?[['Accepter','approved'],['Refuser','rejected']]
          :u.status==='approved'
            ?[['Mettre en pause','paused']]
            :[['Réactiver le compte','approved']];
        choices.forEach(([label,value])=>{
          const b=document.createElement('button'); b.type='button'; b.className='btn'+(value==='approved'?' primary':''); b.textContent=label;
          b.onclick=async()=>{
            if(value==='paused'){
              const expectedIdentifier=String(u.email||'').trim();
              if(!expectedIdentifier){
                alert('Impossible de suspendre ce compte : son adresse e-mail est absente.');
                return;
              }
              const enteredIdentifier=await askText(
                'CONFIRMATION DE SUSPENSION\\n\\nPour mettre en pause le compte de '+(u.full_name||'ce gérant')+', saisis exactement son identifiant de connexion (adresse e-mail) :\\n\\n'+expectedIdentifier
              );
              if(enteredIdentifier===null) return;
              if(enteredIdentifier.trim().toLowerCase()!==expectedIdentifier.toLowerCase()){
                alert('Identifiant incorrect. Le compte n’a pas été modifié.');
                return;
              }
              if(!(await askConfirm('Dernière confirmation : mettre en pause le compte de '+expectedIdentifier+' ?\\n\\nAucune donnée ne sera supprimée.'))){
                return;
              }
            }else if(value==='approved' && u.status==='paused'){
              if(!(await askConfirm('Réactiver le compte de '+(u.email||u.full_name||'ce gérant')+' ? Ses données conservées redeviendront accessibles.'))) return;
            }else if(value==='rejected'){
              if(!(await askConfirm('Refuser cette demande d’accès ?'))) return;
            }
            b.disabled=true;b.textContent='…';
            try{
              await sbRest('POST','rpc/admin_set_user_status',{target_user_id:u.user_id,new_status:value},{'Prefer':'return=minimal'});
              panel.remove();
              await openAdminUsersPanel();
            }catch(e){b.disabled=false;b.textContent=label;alert('Impossible de modifier le compte : '+e.message);}
          };
          actions.append(b);
        });
        card.append(actions);
      }
      if(site && site.site_review_status==='pending' && site.site_review_note==='Demande de création depuis Planning Conciergerie'){
        const siteActions=document.createElement('div');siteActions.style.cssText='display:flex;gap:8px;margin-top:10px;flex-wrap:wrap';
        const heading=document.createElement('div');heading.style.cssText='width:100%;font-size:12px;font-weight:700;opacity:.75';heading.textContent='VALIDATION DE LA CRÉATION DU SITE';siteActions.append(heading);
        [['Accepter la création','approve'],['Refuser','reject']].forEach(([label,decision])=>{
          const b=document.createElement('button');b.type='button';b.className='btn'+(decision==='approve'?' primary':'');b.textContent=label;
          b.onclick=async()=>{
            const prompt=decision==='approve'?'Accepter la création de cet espace ? Le site restera non publié et invisible aux clients.':'Refuser cette demande de création ?';
            if(!(await askConfirm(prompt)))return;
            b.disabled=true;b.textContent='…';
            try{
              await sbRest('PATCH','public_owner_sites?id=eq.'+encodeURIComponent(site.id),decision==='approve'
                ?{site_enabled:false,site_review_status:'draft',site_review_note:'Création acceptée par l’administrateur depuis Planning Conciergerie',updated_at:new Date().toISOString()}
                :{site_enabled:false,site_review_status:'rejected',site_review_note:'Demande de création refusée par l’administrateur',updated_at:new Date().toISOString()},
                {'Prefer':'return=minimal'});
              site.site_review_status=decision==='approve'?'draft':'rejected';
              site.site_review_note=decision==='approve'?'Création acceptée par l’administrateur depuis Planning Conciergerie':'Demande de création refusée par l’administrateur';
              siteLine.textContent='Site : '+(decision==='approve'?'Création acceptée — site non publié':'Création refusée');
              siteActions.remove();
            }catch(e){b.disabled=false;b.textContent=label;alert('Impossible de traiter la demande de création : '+e.message);}
          };
          siteActions.append(b);
        });
        card.append(siteActions);
      }
      list.append(card);
    });
  }catch(e){list.textContent='Impossible de charger les utilisateurs et leurs sites : '+e.message;}
}
function addAdminUsersButton(){
  if(document.getElementById('adminUsersFloatingButton')) return;
  const oldSitesButton=document.getElementById('adminSiteRequestsFloatingButton');if(oldSitesButton)oldSitesButton.remove();
  const b=document.createElement('button'); b.id='adminUsersFloatingButton'; b.type='button'; b.className='btn primary'; b.textContent='👥 Gestion des gérants';
  b.style.cssText='position:fixed;right:16px;bottom:18px;z-index:9998;box-shadow:0 4px 18px rgba(0,0,0,.18);';
  b.addEventListener('click',openAdminUsersPanel); document.body.appendChild(b);
}

async function sbSendPasswordRecovery(email){
  const redirect=window.location.origin+window.location.pathname;
  let r;
  try{
    r=await fetch(SB_URL+'/auth/v1/recover?redirect_to='+encodeURIComponent(redirect),{
      method:'POST',headers:{'apikey':SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:email})
    });
  }catch(e){const off=new Error('Connexion impossible : vérifie ta connexion Internet.');off.offline=true;throw off;}
  let j=null;try{j=await r.json();}catch(e){ reportNonFatalError(e); }
  if(!r.ok){throw new Error((j&&(j.msg||j.message||j.error_description))||'Impossible d’envoyer le lien de réinitialisation.');}
  return true;
}
async function sbCompletePasswordRecovery(accessToken,newPassword){
  let r;
  try{
    r=await fetch(SB_URL+'/auth/v1/user',{
      method:'PUT',headers:{'apikey':SB_KEY,'Authorization':'Bearer '+accessToken,'Content-Type':'application/json'},
      body:JSON.stringify({password:newPassword})
    });
  }catch(e){const off=new Error('Connexion impossible : vérifie ta connexion Internet.');off.offline=true;throw off;}
  let j=null;try{j=await r.json();}catch(e){ reportNonFatalError(e); }
  if(!r.ok){throw new Error((j&&(j.msg||j.message||j.error_description))||'Le changement de mot de passe a échoué.');}
  return true;
}
function recoveryTokenFromUrl(){
  try{
    const h=new URLSearchParams((window.location.hash||'').replace(/^#/,'') );
    if(h.get('type')==='recovery' && h.get('access_token')) return h.get('access_token');
  }catch(e){ reportNonFatalError(e); }
  return null;
}
function showPasswordRecoveryScreen(token){
  const old=document.getElementById('lockScreen');if(old)old.remove();
  const box=document.createElement('div');box.id='lockScreen';
  box.style.cssText='position:fixed;inset:0;z-index:10001;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:24px;';
  const fld='width:100%;padding:11px;border:1px solid var(--line);border-radius:8px;margin-bottom:8px;';
  box.innerHTML='<div style="background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:26px;max-width:360px;width:100%;text-align:center;">'
    +'<div style="font-size:34px;">🔑</div><h2 style="font-family:Fraunces,serif;font-style:italic;color:var(--accent-dark);margin:6px 0 14px;">Nouveau mot de passe</h2>'
    +'<input type="password" id="newPwInput" placeholder="Nouveau mot de passe" autocomplete="new-password" style="'+fld+'">'
    +'<input type="password" id="confirmPwInput" placeholder="Confirmer le mot de passe" autocomplete="new-password" style="'+fld+'">'
    +'<div id="recoveryErr" style="color:var(--st-annulation);font-size:12.5px;min-height:18px;margin-bottom:6px;"></div>'
    +'<button type="button" id="saveNewPwBtn" class="btn primary" style="width:100%;">Enregistrer le nouveau mot de passe</button></div>';
  document.body.appendChild(box);
  document.getElementById('saveNewPwBtn').addEventListener('click',async()=>{
    const a=document.getElementById('newPwInput').value,b=document.getElementById('confirmPwInput').value,err=document.getElementById('recoveryErr'),btn=document.getElementById('saveNewPwBtn');
    if(a.length<8){err.textContent='Le mot de passe doit contenir au moins 8 caractères.';return;}
    if(a!==b){err.textContent='Les deux mots de passe ne correspondent pas.';return;}
    btn.disabled=true;btn.textContent='Enregistrement…';err.textContent='';
    try{
      await sbCompletePasswordRecovery(token,a);
      try{window.history.replaceState({},document.title,window.location.pathname+window.location.search);}catch(e){ reportNonFatalError(e); }
      box.remove();showLockScreen();
      const msg=document.getElementById('lockErr');if(msg)msg.textContent='Mot de passe modifié. Tu peux maintenant te connecter.';
    }catch(e){err.textContent=e.message||'Réinitialisation impossible.';btn.disabled=false;btn.textContent='Enregistrer le nouveau mot de passe';}
  });
}

function showLockScreen(){
  if(document.getElementById('lockScreen')) return;
  const sbk=document.getElementById('syncBackdrop');
  if(sbk && !sbk.hidden) return;
  let em=''; try{ em=window.localStorage.getItem('conciergerie_sb_email')||''; }catch(e){ reportNonFatalError(e); }
  const box=document.createElement('div');
  box.id='lockScreen';
  box.style.cssText='position:fixed;inset:0;z-index:10000;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:24px;';
  const fld='width:100%;padding:11px;border:1px solid var(--line);border-radius:8px;margin-bottom:8px;';
  box.innerHTML='<div style="background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:26px;max-width:340px;width:100%;text-align:center;">'
    +'<div style="font-size:34px;">🔒</div>'
    +'<h2 style="font-family:Fraunces,serif;font-style:italic;color:var(--accent-dark);margin:6px 0 14px;">Conciergerie</h2>'
    +'<input type="email" id="lockEmailInput" placeholder="E-mail" autocomplete="username" style="'+fld+'">'
    +'<input type="password" id="lockPwInput" placeholder="Mot de passe" autocomplete="current-password" style="'+fld+'">'
    +'<div id="lockErr" style="color:var(--st-annulation);font-size:12.5px;min-height:18px;margin-bottom:6px;"></div>'
    +'<button type="button" id="lockBtn" class="btn primary" style="width:100%;">Se connecter</button>'
    +'<button type="button" id="lockForgotBtn" class="btn" style="width:100%;margin-top:8px;">Mot de passe oublié ?</button>'
    +'<button type="button" id="lockSignupBtn" class="btn" style="width:100%;margin-top:8px;">Demander un accès / Créer un compte</button>'
    +'</div>';
  document.body.appendChild(box);
  const emI=document.getElementById('lockEmailInput'), pwI=document.getElementById('lockPwInput');
  emI.value=em;
  const go=async()=>{
    const err=document.getElementById('lockErr');
    const email=emI.value.trim(), pw=pwI.value;
    if(!email || !pw){ err.textContent='Entre ton e-mail et ton mot de passe.'; return; }
    err.textContent='Connexion…';
    try{
      await sbLogin(email,pw);
      try{ window.localStorage.setItem('conciergerie_sb_email',email); }catch(e){ reportNonFatalError(e); }
      box.remove();
      sbAfterLogin();
    }catch(e){ err.textContent=(e && e.message) || 'Connexion impossible.'; }
  };
  document.getElementById('lockBtn').addEventListener('click',go);
  document.getElementById('lockForgotBtn').addEventListener('click',async()=>{
    const err=document.getElementById('lockErr');const email=emI.value.trim();
    if(!email){err.textContent='Entre ton adresse e-mail pour recevoir le lien de réinitialisation.';emI.focus();return;}
    const b=document.getElementById('lockForgotBtn');b.disabled=true;b.textContent='Envoi…';err.textContent='';
    try{await sbSendPasswordRecovery(email);err.textContent='Si cette adresse correspond à un compte, un e-mail de réinitialisation va être envoyé. Vérifie aussi tes courriers indésirables.';}
    catch(e){err.textContent=e.message||'Envoi impossible.';}
    b.disabled=false;b.textContent='Mot de passe oublié ?';
  });
  document.getElementById('lockSignupBtn').addEventListener('click',async()=>{
    const err=document.getElementById('lockErr');
    const email=emI.value.trim(), pw=pwI.value;
    if(!email || !pw){ err.textContent='Entre ton e-mail et choisis un mot de passe.'; return; }
    if(pw.length<8){ err.textContent='Choisis un mot de passe de 8 caractères minimum.'; return; }
    err.textContent='Envoi de la demande…';
    try{
      const result=await sbSignUp(email,pw);
      if(result.session){ box.remove(); await sbAfterLogin(); }
      else { err.textContent='Demande envoyée. Vérifie ta boîte e-mail si une confirmation est demandée. Ton accès restera bloqué jusqu’à validation par l’administrateur.'; }
    }catch(e){ err.textContent=(e&&e.message)||'Inscription impossible.'; }
  });
  pwI.addEventListener('keydown',ev=>{ if(ev.key==='Enter') go(); });
  setTimeout(()=>(em?pwI:emI).focus(),50);
}

function normalizeSyncUrl(url){ return String(url||'').trim() ? SB_URL : ''; }

async function postSyncPayload(payload){
  if(!syncUrl) throw new Error('Synchronisation non activée.');
  const base=normalizeSyncUrl(syncUrl);
  const p=payload||{};
  const q={};
  if(p.key==='apartments_upsert'){
    q.action='upsert_apartment';
    q.apartment=JSON.stringify(p.apartment||{});
  }else if(p.key==='apartments_delete'){
    q.action='delete_apartment';
    q.id=String(p.id||'');
  }else if(p.key==='bookings_upsert'){
    q.action='upsert_booking';
    q.booking=JSON.stringify(p.booking||{});
  }else if(p.key==='bookings_delete'){
    q.action='delete_booking';
    q.ids=JSON.stringify(Array.isArray(p.ids)?p.ids.map(String).filter(Boolean):[]);
  }else if(p.key==='bookings_batch'){
    q.action='batch_bookings';
    q.years=JSON.stringify(p.years||{});
    q.replaceAll=p.replaceAll?'1':'0';
  }else if(p.key==='sync_probe' || p.key==='__sync_probe__'){
    q.action='sync_probe';
    q.value=String(p.value||'');
  }else{
    q.action='set_key';
    q.key=String(p.key||'');
    q.value=String(p.value==null?'':p.value);
  }
  if(p.key==='bookings_batch'){
    try{
      await postSyncLargePayload({key:'bookings_batch',years:p.years||{},replaceAll:p.replaceAll===true},30000);
      const expected=[];
      const years=p.years||{};
      Object.keys(years).forEach(y=>(years[y]||[]).forEach(b=>{if(b&&b.id) expected.push(String(b.id));}));
      const remote=await loadBookingsFromSync();
      const remoteIds=new Set((Array.isArray(remote)?remote:[]).map(b=>String(b&&b.id||'')));
      const missing=expected.filter(id=>!remoteIds.has(id));
      if(missing.length){
        throw new Error('Supabase n’a pas confirmé '+missing.length+' réservation(s) après l\'écriture.');
      }
      clearSyncError();
      return {ok:true,key:'bookings_batch',verified:true,count:expected.length};
    }catch(e){ recordSyncError(e); throw e; }
  }
  let data;
  try{ data=await callSyncJsonp(base,q,20000); }
  catch(e){ recordSyncError(e); throw e; }
  if(!data || data.ok!==true){ const e=new Error((data&&data.error)||'Supabase a refusé l’écriture.'); recordSyncError(e); throw e; }
  clearSyncError();
  return data;
}

async function testSyncUrl(){
  const email=document.getElementById('syncEmailInput').value.trim();
  const pw=document.getElementById('syncPwInput').value;
  const statusLine=document.getElementById('syncStatusLine');
  const errEl=document.getElementById('syncFormError');
  errEl.style.display='none';
  try{
    if(email && pw){
      statusLine.textContent='Connexion…';
      await sbLogin(email,pw);
      try{ window.localStorage.setItem('conciergerie_sb_email',email); }catch(e){ reportNonFatalError(e); }
    }else if(!sbHasSession()){
      errEl.style.display='block'; errEl.textContent='Entre ton e-mail et ton mot de passe.';
      return false;
    }
    statusLine.textContent='Test de lecture et d’écriture…';
    const probe='test-'+Date.now();
    const d=await callSyncJsonp(SB_URL,{action:'sync_probe',value:probe},20000);
    if(!d || d.ok!==true || d.value!==probe) throw new Error((d && d.error) || 'Le test de lecture/écriture a échoué.');
    statusLine.textContent='✅ Connecté : la synchronisation fonctionne.';
    return true;
  }catch(e){
    const msg=(e && e.message) || 'Échec du test.';
    statusLine.textContent='❌ '+msg;
    errEl.style.display='block'; errEl.textContent=msg;
    return false;
  }
}
function mergeRecordsById(localList, remoteList){
  const out = [];
  const seen = new Set();
  const add = (item)=>{
    if(!item || !item.id || seen.has(item.id)) return;
    seen.add(item.id); out.push(item);
  };
  // Les données locales sont ajoutées en premier : lors d'une restauration,
  // elles ne peuvent donc pas être effacées par une feuille distante vide.
  (Array.isArray(localList)?localList:[]).forEach(add);
  (Array.isArray(remoteList)?remoteList:[]).forEach(add);
  return out;
}

async function readRemoteKeyStrict(key){
  if(!syncUrl) return null;
  const data=await callSyncJsonp(syncUrl,{action:'get',key:String(key)},20000);
  if(!data || data.ok!==true) throw new Error((data&&data.error)||'Lecture Supabase impossible.');
  return String(data.value||'');
}

async function saveApartmentsToSync(list){
  if(!syncUrl) return true;
  const arr=Array.isArray(list)?list:[];
  // Les logements sont envoyés un par un : on évite les URL GET trop longues.
  for(const apt of arr){ await postSyncPayload({key:'apartments_upsert',apartment:apt}); }
  return true;
}

async function initialSyncLocalToRemote(localApts, localBookings, replaceAll=false){
  if(!syncUrl) return;
  _initialSyncInProgress = true;
  _lastRestoreTimestamp = Date.now();
  setSyncStatus('syncing');
  try{
    // On lit d'abord le distant, mais UNE erreur de lecture ne doit jamais effacer le local.
    let remoteApts=[];
    let remoteBookings=[];
    try{
      const remoteAptRaw = await readRemoteKeyStrict('apartments');
      if(remoteAptRaw && remoteAptRaw.trim()){
        const parsed=JSON.parse(remoteAptRaw);
        if(Array.isArray(parsed)) remoteApts=parsed;
      }
      const rb=await loadBookingsFromSync();
      if(Array.isArray(rb)) remoteBookings=rb;
      else if(replaceAll) throw new Error('Lecture des réservations distantes impossible.');
    }catch(e){
      console.error('Lecture initiale Supabase',e);
      // En mode remplacement, une lecture distante incomplète doit bloquer l'opération.
      if(replaceAll) throw new Error('Impossible de vérifier les données distantes. Restauration annulée pour éviter une suppression accidentelle.');
    }

    // En restauration explicite, le fichier est la source de vérité. Sinon, fusion prudente.
    const mergedApts=replaceAll ? (Array.isArray(localApts)?localApts:[]) : mergeRecordsById(localApts,remoteApts);
    const mergedBookings=replaceAll ? (Array.isArray(localBookings)?localBookings:[]) : mergeRecordsById(localBookings,remoteBookings);
    apartments=mergedApts;
    bookings=mergedBookings;
    try{localStorage.setItem(LS_PREFIX+'apartments',JSON.stringify(apartments));}catch(e){ reportNonFatalError(e); }
    try{localStorage.setItem(LS_PREFIX+'bookings',JSON.stringify(bookings));}catch(e){ reportNonFatalError(e); }
    renderAll();

    // Écriture rapide : les réservations sont envoyées en une seule opération serveur.
    try{
      await postSyncPayload({key:'bookings_batch',years:groupBookingsByYear(mergedBookings),replaceAll:!!replaceAll});
      const verifyBookings = await loadBookingsFromSync();
      const invalidCount = !Array.isArray(verifyBookings) || (replaceAll
        ? verifyBookings.length !== mergedBookings.length
        : verifyBookings.length < mergedBookings.length);
      if(invalidCount){
        throw new Error('Écriture des réservations envoyée mais vérification incomplète ('+(Array.isArray(verifyBookings)?verifyBookings.length:0)+'/'+mergedBookings.length+').');
      }
    }catch(e){
      console.error('Écriture groupée réservations',e);
      if(replaceAll) throw e;
      for(const b of mergedBookings) queueBookingUpsert(b);
    }
    for(const apt of mergedApts){
      try{ await postSyncPayload({key:'apartments_upsert',apartment:apt}); }
      catch(e){ console.error('Écriture logement',apt&&apt.id,e); throw e; }
    }
    if(replaceAll){
      const keepApts=new Set(mergedApts.map(a=>String(a && a.id || '')).filter(Boolean));
      for(const apt of remoteApts){
        if(apt && apt.id && !keepApts.has(String(apt.id))) await postSyncPayload({key:'apartments_delete',id:apt.id});
      }
    }
    setSyncStatus('ok');
  }catch(e){
    console.error('Synchronisation initiale',e);
    setSyncStatus('error');
  }finally{
    _initialSyncInProgress=false;
    startAutoRefresh();
  }
}

async function saveSyncUrl(){
  const ok=await testSyncUrl();
  if(!ok) return;
  closeSyncModal();
  sbAfterLogin();
}
function disableSync(){
  sbLogout();
  setAccountScope(null);
  apartments=[]; bookings=[];
  clearSyncError();
  setSyncStatus('off');
  closeSyncModal();
  stopAutoRefresh();
  renderAll();
  showLockScreen();
}

/* ---------------- actualisation automatique ---------------- */
let autoRefreshTimer = null;
// Le statut d'approbation est conservé en mémoire pendant la session et revérifié périodiquement.
const PROFILE_STATUS_CHECK_MS = 5 * 60 * 1000;
let _lastProfileStatusCheckAt = 0;
// Actualisation automatique : toutes les AUTO_REFRESH_MS, UNE requête minuscule (rpc/sync_signature)
// compare l'empreinte des réservations + logements. Les tables ne sont retéléchargées que si elle
// a changé (ou au plus tard toutes les FULL_RELOAD_MAX_AGE_MS par sécurité).
// Avant : 2 téléchargements complets (réservations + logements) toutes les 30 s, même sans changement.
const AUTO_REFRESH_MS = 60000;
const BACKGROUND_REFRESH_MS = 5 * 60 * 1000;
const FULL_RELOAD_MAX_AGE_MS = 10 * 60 * 1000;
let _lastRemoteSignature = null;
let _lastFullLoadAt = 0;
let _lastVisibilityRefreshAt = 0;
async function sbRemoteSignature(){
  try{
    const sig = await sbRest('POST','rpc/sync_signature',{});
    return (typeof sig === 'string' && sig) ? sig : null;
  }catch(e){
    return null; // sonde indisponible : on retombe sur le rechargement complet
  }
}
let _lastCalendarUserScrollAt = 0;
let _userHasScrolledPlanning = false;
function noteCalendarUserScroll(){
  _lastCalendarUserScrollAt = Date.now();
}
function markPlanningScrollIntent(){
  _userHasScrolledPlanning = true;
  noteCalendarUserScroll();
}
function preservePlanningScrollAndRender(){
  const pageX = window.scrollX || 0;
  const pageY = window.scrollY || 0;
  const calendar = document.getElementById('calendarScroll');
  const calendarLeft = calendar ? calendar.scrollLeft : 0;
  renderAll();
  requestAnimationFrame(()=>{
    window.scrollTo(pageX, pageY);
    const refreshedCalendar = document.getElementById('calendarScroll');
    if(refreshedCalendar) refreshedCalendar.scrollLeft = calendarLeft;
  });
}
function anyModalOpen(){
  return !document.getElementById('modalBackdrop').hidden
    || !document.getElementById('apartmentsBackdrop').hidden
    || !document.getElementById('syncBackdrop').hidden
    || !document.getElementById('statsBackdrop').hidden
    || !document.getElementById('annualBackdrop').hidden
    || !document.getElementById('advancesRecapBackdrop').hidden
    || !document.getElementById('monthlyRecapBackdrop').hidden
    || !document.getElementById('myProfileBackdrop').hidden
    || !document.getElementById('backupBackdrop').hidden
    || !document.getElementById('drawerBackdrop').hidden
    || !document.getElementById('detailBackdrop').hidden
    || !document.getElementById('confirmBackdrop').hidden
    || !document.getElementById('siteBookingRequestsBackdrop').hidden;
}
function openModal(id){
  const el = document.getElementById(id);
  if(!el) return;
  el.hidden = false;
  // Remettre le contenu de la fenêtre en haut dès l'ouverture
  requestAnimationFrame(()=>{
    const modal = el.querySelector('.modal');
    if(modal) modal.scrollTop = 0;
  });
}
function openDrawer(){
  renderSummary();
  document.getElementById('drawerBackdrop').hidden = false;
}
function closeDrawer(){
  document.getElementById('drawerBackdrop').hidden = true;
}
let _silentRefreshInProgress = false;
async function silentRefresh(){
  // Un onglet masqué ne déclenche aucune requête Supabase ; la reprise se fait au retour.
  if(document.visibilityState === 'hidden' || !accountApproved || !syncUrl || !sbHasSession() || !activeUserId || _silentRefreshInProgress) return;
  _silentRefreshInProgress = true;
  try{
    // Le profil est vérifié à la connexion, puis toutes les 5 minutes.
    // La suspension reste contrôlée côté serveur sur les opérations sensibles.
    if(Date.now()-_lastProfileStatusCheckAt>=PROFILE_STATUS_CHECK_MS){
      try{
        const currentProfile=await sbRest('GET','user_profiles?select=status&user_id=eq.'+encodeURIComponent(activeUserId));
        _lastProfileStatusCheckAt=Date.now();
        if(!currentProfile || !currentProfile[0] || currentProfile[0].status!=='approved'){
          await sbAfterLogin();
          return;
        }
      }catch(statusError){
        console.warn('Vérification du statut du compte reportée.',statusError);
        return;
      }
    }
    if(anyModalOpen() || _initialSyncInProgress || document.visibilityState==='hidden') return;
    // Ne pas écraser les données si une sauvegarde est en cours ou vient de se terminer
    if(_savingInProgress) return;
    if(Date.now() - _lastSaveTimestamp < 20000) return; // délai de sécurité après une sauvegarde pour éviter d'écraser une modification récente
    // Ne jamais reconstruire le planning pendant que l'utilisateur le parcourt.
    // Le rafraîchissement reprend après 30 secondes sans défilement.
    if(_userHasScrolledPlanning || Date.now() - _lastCalendarUserScrollAt < 30000) return;
    const signature = await sbRemoteSignature();
    if(signature && signature === _lastRemoteSignature && Date.now() - _lastFullLoadAt < FULL_RELOAD_MAX_AGE_MS) return;
    const loaded = await loadData();
    if(loaded !== false && signature){ _lastRemoteSignature = signature; _lastFullLoadAt = Date.now(); }
    // Après le premier défilement manuel, les données peuvent se synchroniser en arrière-plan,
    // mais le planning visible ne doit plus être reconstruit pendant cette session.
    if(document.visibilityState==='hidden' || _userHasScrolledPlanning || Date.now() - _lastCalendarUserScrollAt < 30000) return;
    preservePlanningScrollAndRender();
  }finally{
    _silentRefreshInProgress = false;
  }
}
function scheduleAutoRefresh(){
  if(autoRefreshTimer){ clearTimeout(autoRefreshTimer); autoRefreshTimer = null; }
  if(!syncUrl || !sbHasSession() || !activeUserId) return;
  const delay = document.visibilityState === 'hidden' ? BACKGROUND_REFRESH_MS : AUTO_REFRESH_MS;
  autoRefreshTimer = setTimeout(()=>{
    autoRefreshTimer = null;
    if(document.visibilityState !== 'hidden') silentRefresh();
    scheduleAutoRefresh();
  }, delay);
}
function startAutoRefresh(){
  stopAutoRefresh();
  if(!syncUrl || !sbHasSession() || !activeUserId) return;
  _lastRemoteSignature = null;
  document.addEventListener('visibilitychange', onVisibilityRefresh);
  window.addEventListener('focus', onVisibilityRefresh);
  scheduleAutoRefresh();
}
function stopAutoRefresh(){
  if(autoRefreshTimer){ clearTimeout(autoRefreshTimer); autoRefreshTimer = null; }
  _lastRemoteSignature = null;
  document.removeEventListener('visibilitychange', onVisibilityRefresh);
  window.removeEventListener('focus', onVisibilityRefresh);
}
function onVisibilityRefresh(){
  scheduleAutoRefresh();
  if(document.visibilityState === undefined || document.visibilityState === 'visible'){
    const now = Date.now();
    if(now - _lastVisibilityRefreshAt < 10000) return; // « focus » et « visibilitychange » arrivent presque ensemble
    _lastVisibilityRefreshAt = now;
    silentRefresh();
  }
}

/* ---------------- storage ---------------- */
/* Stockage distant Supabase, avec cache local pour préserver l'accès hors ligne. */
let activeUserId = (sbSession() && sbSession().user && sbSession().user.id) ? String(sbSession().user.id) : null;
let accountRole=null;
let ownerSiteSlug=null;
let ownerSiteEnabled=false;
let ownerSiteReviewStatus=null;
let ownerSiteReviewNote='';
const OWNER_PUBLIC_SITE_BASE='https://lavie-971.github.io/planning-conciergerie/vacances-en-guadeloupe/';
function ownerPublicSiteUrl(){return ownerSiteSlug?OWNER_PUBLIC_SITE_BASE+'?site='+encodeURIComponent(ownerSiteSlug):'';}
function updateOwnerSiteActions(){
  const request=document.getElementById('ownerSiteRequestBtn');
  const access=document.getElementById('ownerSiteAccessBtn');
  const share=document.getElementById('ownerSiteShareBtn');
  if(!access||!share||!request)return;
  const manager=accountApproved&&(accountRole==='user'||accountRole==='admin');
  const accepted=accountRole==='admin'||ownerSiteReviewStatus==='approved'||(ownerSiteReviewStatus==='draft'&&String(ownerSiteReviewNote||'').includes('Création acceptée par l’administrateur'));
  const requested=ownerSiteReviewStatus==='pending'&&ownerSiteReviewNote==='Demande de création depuis Planning Conciergerie';
  request.hidden=!manager||accepted||requested;
  request.textContent=ownerSiteReviewStatus==='rejected'?'＋ Faire une nouvelle demande de site':'＋ Demander la création de mon site';
  access.hidden=!manager||!accepted;
  share.hidden=!manager||!accepted;
  access.title=accepted?'Ouvrir votre espace de gestion du site':'';
  // Le bouton reste cliquable : au clic, le statut de publication est vérifié à nouveau.
  share.disabled=!accepted;
  share.title=!ownerSiteEnabled?'Vérifier si votre site est publié et prêt à être partagé.':'Partager le lien public de votre site';
  const notifications=document.getElementById('siteBookingNotificationsBtn');
  // Le bouton reste masqué jusqu'au retour de la vérification des demandes en attente.
  if(notifications)notifications.hidden=true;
}
async function requestOwnerSiteCreation(){
  if(!accountApproved||(accountRole!=='user'&&accountRole!=='admin')||!activeUserId)return;
  if(ownerSiteReviewStatus==='pending'&&ownerSiteReviewNote==='Demande de création depuis Planning Conciergerie'){alert('Votre demande de création est déjà en attente de validation.');return;}
  const name=await askText('Quel nom souhaitez-vous donner à votre site de locations ?','Mon site de vacances');
  if(name===null)return;
  const siteName=name.trim();
  if(!siteName){alert('Indiquez un nom pour votre site.');return;}
  const btn=document.getElementById('ownerSiteRequestBtn');
  if(btn)btn.disabled=true;
  try{
    const slug=ownerSiteSlug||('proprietaire-'+activeUserId.toLowerCase());
    const payload={site_name:siteName,site_review_status:'pending',site_review_note:'Demande de création depuis Planning Conciergerie',site_enabled:false,tagline:'Votre séjour en Guadeloupe',updated_at:new Date().toISOString()};
    let created;
    if(ownerSiteSlug) created=await sbRest('PATCH','public_owner_sites?user_id=eq.'+encodeURIComponent(activeUserId)+'&site_slug=eq.'+encodeURIComponent(ownerSiteSlug),payload);
    else created=await sbRest('POST','public_owner_sites',Object.assign({user_id:activeUserId,site_slug:slug},payload));
    ownerSiteSlug=String((Array.isArray(created)?created[0]:created)?.site_slug||slug);
    ownerSiteEnabled=false;ownerSiteReviewStatus='pending';ownerSiteReviewNote='Demande de création depuis Planning Conciergerie';
    updateOwnerSiteActions();
    alert('Demande envoyée.');
  }catch(e){
    console.error('Demande de création du site',e);
    alert('Impossible d’envoyer la demande : '+(e.message||'erreur inconnue'));
  }finally{if(btn)btn.disabled=false;}
}
function openOwnerSiteSpace(){
  if(!ownerSiteSlug)return;
  const url=OWNER_PUBLIC_SITE_BASE+'?site='+encodeURIComponent(ownerSiteSlug)+'#admin';
  window.open(url,'_blank','noopener');
}

let siteBookingRequestPollTimer=null;
let siteBookingRequests=[];
let siteBookingRequestKnownIds=new Set();
let siteBookingRequestsInitialized=false;
function ownerSiteCreationAccepted(){
 return ownerSiteReviewStatus==='approved'||(ownerSiteReviewStatus==='draft'&&String(ownerSiteReviewNote||'').includes('Création acceptée par l’administrateur'));
}
async function siteBookingRequestApi(payload){
 const token=await sbToken();
 const response=await fetch(SB_URL+'/functions/v1/public-booking-requests',{
  method:'POST',headers:{apikey:SB_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)
 });
 let data={};try{data=await response.json();}catch(e){ reportNonFatalError(e); }
 if(!response.ok||data.error)throw new Error(data.error||'Impossible de récupérer les demandes.');
 return data;
}
function showSiteBookingToast(count){
 let toast=document.getElementById('siteBookingToast');
 if(!toast){toast=document.createElement('div');toast.id='siteBookingToast';toast.className='site-request-toast';document.body.appendChild(toast);}
 toast.textContent=count===1?'Nouvelle demande de réservation reçue depuis votre site.':count+' nouvelles demandes de réservation reçues depuis votre site.';
 clearTimeout(toast._timer);toast._timer=setTimeout(()=>toast.remove(),6500);
}
function siteBookingStatusMessage(request,status){
 const fmt=value=>{const p=String(value||'').split('-').map(Number);return p.length===3?new Date(p[0],p[1]-1,p[2]).toLocaleDateString('fr-FR'):'—';};
 const name=String(request.guest_name||'').trim(),logement=String(request.listing_title||'notre logement');
 const dates='du '+fmt(request.checkin)+' au '+fmt(request.checkout);
 const greeting='Bonjour '+(name||'')+' \u{2600}\uFE0F';
 const signature='\n\nL’équipe Conciergerie Évasion Soleil';
 const message=status==='rejected'
  ?greeting+'\n\nNous vous remercions sincèrement d’avoir pensé à notre logement pour votre séjour en Guadeloupe ('+dates+').\n\nMalheureusement, nous ne sommes pas en mesure de donner une suite favorable à votre demande de réservation pour les dates souhaitées.\n\nNous sommes désolés de ne pas pouvoir vous accueillir cette fois-ci et espérons avoir l’occasion de vous recevoir lors d’un prochain séjour sous le soleil des Antilles. \u{1F334}\n\nNous vous souhaitons une excellente recherche et un très beau séjour en Guadeloupe !'+signature
  :status==='accepted'
   ?greeting+'\n\nExcellente nouvelle ! Nous avons le plaisir de vous confirmer que votre demande de réservation pour '+logement+' ('+dates+') est acceptée. \u{1F389}\n\nNous sommes ravis de pouvoir vous accueillir prochainement en Guadeloupe !\n\nNous vous communiquerons les prochaines informations utiles pour préparer votre arrivée et profiter pleinement de votre séjour.\n\nÀ très bientôt sous le soleil des Antilles ! \u{1F334}'+signature
   :greeting+'\n\nMerci beaucoup pour votre intérêt et pour votre demande de séjour dans '+logement+' ('+dates+') !\n\nNous avons bien reçu votre demande et sommes ravis que vous envisagiez de séjourner chez nous en Guadeloupe. \u{1F334}\n\nNous vérifions actuellement les disponibilités et les détails de votre séjour.\n\nNous revenons vers vous très rapidement avec une réponse.\n\nÀ très bientôt,'+signature;
 const rawPhone=String(request.guest_phone||'').trim(),digits=rawPhone.replace(/\D/g,'');
 if(digits){
   let waNumber=digits;
   if((digits.length===10&&digits.startsWith('0690'))||(digits.length===10&&digits.startsWith('0691')))waNumber='590'+digits.slice(1);
   else if(digits.length===10&&digits.startsWith('0'))waNumber='33'+digits.slice(1);
   const encodedMessage=encodeURIComponent(String(message).normalize('NFC'));
   if(encodedMessage.toUpperCase().includes('%EF%BF%BD')){
    alert("Les emojis n’ont pas été correctement encodés. Aucun message n’a été préparé. Recharge l’application puis réessaie.");
    return null;
   }
   const isMobileDevice=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent||'');
   const url=isMobileDevice
    ?'https://wa.me/'+waNumber+'?text='+encodedMessage
    :'https://web.whatsapp.com/send?phone='+waNumber+'&text='+encodedMessage;
   return {url,channel:'WhatsApp',message};
 }
 const email=String(request.guest_email||'').trim();
 if(email)return {url:'mailto:'+email+'?subject='+encodeURIComponent(status==='rejected'?'Réponse à votre demande de réservation':'Votre demande de réservation est en cours de traitement')+'&body='+encodeURIComponent(message),channel:'e-mail',message};
 return null;
}
function renderSiteBookingRequests(){
 const target=document.getElementById('siteBookingRequestsList');if(!target)return;
 target.innerHTML='';
 if(!siteBookingRequests.length){target.innerHTML='<div class="site-request-empty">Aucune demande de réservation en attente.</div>';return;}
 const fmt=value=>{const p=String(value||'').split('-').map(Number);return p.length===3?new Date(p[0],p[1]-1,p[2]).toLocaleDateString('fr-FR'):'—';};
 siteBookingRequests.forEach(request=>{
  const card=document.createElement('article');card.className='site-request-card';
  const title=document.createElement('h3');title.textContent=(request.guest_name||'Voyageur')+' · '+(request.listing_title||request.apartment_id||'Logement');card.appendChild(title);
  const meta=document.createElement('div');meta.className='site-request-meta';
  meta.textContent=fmt(request.checkin)+' → '+fmt(request.checkout)+' · '+(Number(request.adults||0)+Number(request.children||0)+Number(request.babies||0))+' voyageur(s)\n'+(request.guest_email||'E-mail non renseigné')+' · '+(request.guest_phone||'Téléphone non renseigné')+(request.message?'\nMessage : '+request.message:'');
  meta.style.whiteSpace='pre-line';card.appendChild(meta);
  const contacts=document.createElement('div');contacts.className='site-request-contact';
  const email=String(request.guest_email||'').trim();
  if(email){
   const statusMessage=siteBookingStatusMessage(request,'pending');
   const link=document.createElement('a');link.className='email';link.href='mailto:'+email+'?subject='+encodeURIComponent('Votre demande de réservation est en cours de traitement')+'&body='+encodeURIComponent(statusMessage?.message||'Votre demande de réservation est en cours de traitement.');link.textContent='✉ Message : demande en traitement';contacts.appendChild(link);
  }
  const rawPhone=String(request.guest_phone||'').trim();
  const digits=rawPhone.replace(/\D/g,'');
  if(digits){
   const link=document.createElement('a');link.className='phone';link.href='tel:'+rawPhone;link.textContent='☎ Appeler';contacts.appendChild(link);
   const statusMessage=siteBookingStatusMessage(request,'pending');
   const wa=document.createElement('a');wa.className='whatsapp';wa.href=statusMessage?.url||'#';wa.target='_blank';wa.rel='noopener noreferrer';wa.textContent='◉ Envoyer : demande en cours de traitement';contacts.appendChild(wa);
  }
  if(contacts.children.length)card.appendChild(contacts);
  const help=document.createElement('div');help.className='site-request-help';help.textContent='Vous pouvez contacter le voyageur pour lui communiquer votre tarif et convenir des modalités. Ajoutez ensuite la demande au planning après son accord.';card.appendChild(help);
  const actions=document.createElement('div');actions.className='site-request-actions';
  const accept=document.createElement('button');accept.type='button';accept.className='accept';accept.textContent='Ajouter au planning après accord';
  const reject=document.createElement('button');reject.type='button';reject.className='reject';reject.textContent='Refuser la demande';
  accept.addEventListener('click',()=>decideSiteBookingRequest(request,'accept',accept,reject));
  reject.addEventListener('click',()=>decideSiteBookingRequest(request,'reject',reject,accept));
  actions.append(accept,reject);card.appendChild(actions);target.appendChild(card);
 });
}
async function refreshSiteBookingRequests(){
 if(!accountApproved||!activeUserId){
  const button=document.getElementById('siteBookingNotificationsBtn');if(button)button.hidden=true;
  return [];
 }
 try{
  const result=await siteBookingRequestApi({action:'manager_list'});
  const pending=(result.requests||[]).filter(r=>r.status==='pending');
  const newRequests=siteBookingRequestsInitialized?pending.filter(r=>!siteBookingRequestKnownIds.has(String(r.id))):[];
  pending.forEach(r=>siteBookingRequestKnownIds.add(String(r.id)));
  siteBookingRequests=pending;siteBookingRequestsInitialized=true;
  const button=document.getElementById('siteBookingNotificationsBtn');
  const count=document.getElementById('siteBookingNotificationCount');
  // Afficher uniquement lorsqu'un propriétaire avec site accepté a des demandes en attente.
  if(button){button.hidden=pending.length===0;button.classList.remove('has-pending');}
  if(count){count.textContent=String(pending.length);count.hidden=pending.length===0;}
  if(button)button.title=pending.length+' demande(s) en attente';
  if(!document.getElementById('siteBookingRequestsBackdrop').hidden)renderSiteBookingRequests();
  if(newRequests.length)showSiteBookingToast(newRequests.length);
  return pending;
 }catch(error){console.warn('Notifications des demandes du site indisponibles',error);return siteBookingRequests;}
}
async function refreshOwnerSiteReviewState(){
 if(!activeUserId||!ownerSiteSlug)return;
 const rows=await sbRest('GET','public_owner_sites?select=site_slug,site_enabled,site_review_status,site_review_note&user_id=eq.'+encodeURIComponent(activeUserId)+'&limit=1');
 if(rows&&rows[0]){
  ownerSiteSlug=String(rows[0].site_slug||ownerSiteSlug);
  ownerSiteEnabled=rows[0].site_enabled===true;
  ownerSiteReviewStatus=rows[0].site_review_status||null;
  ownerSiteReviewNote=rows[0].site_review_note||'';
  updateOwnerSiteActions();
 }
}
function startSiteBookingRequestNotifications(){
 stopSiteBookingRequestNotifications();
 if(!accountApproved||!activeUserId||!ownerSiteSlug||(accountRole!=='user'&&accountRole!=='admin'))return;
 let polling=false;
 let pollCount=0;
 const poll=async()=>{
  if(polling||document.visibilityState==='hidden')return;
  polling=true;
  try{
   // Une fois le site validé et publié, son statut change très rarement : il n'est relu que
   // toutes les 5 vérifications (avant : une lecture de public_owner_sites à chaque minute).
   const settled=ownerSiteReviewStatus==='approved'&&ownerSiteEnabled===true;
   if(!settled||pollCount%5===0)await refreshOwnerSiteReviewState();
   pollCount++;
   await refreshSiteBookingRequests();
  }
  catch(error){console.warn('Actualisation du statut du site impossible',error);}
  finally{polling=false;}
 };
 poll();
 // Vérification toutes les 5 minutes (onglet visible uniquement) pour limiter les lectures réseau, sans désactiver les notifications.
 siteBookingRequestPollTimer=setInterval(poll,300000);
}
function stopSiteBookingRequestNotifications(){
 if(siteBookingRequestPollTimer){clearInterval(siteBookingRequestPollTimer);siteBookingRequestPollTimer=null;}
 siteBookingRequests=[];siteBookingRequestKnownIds=new Set();siteBookingRequestsInitialized=false;
 const button=document.getElementById('siteBookingNotificationsBtn');if(button){button.hidden=true;}
 const count=document.getElementById('siteBookingNotificationCount');if(count){count.textContent='0';count.hidden=true;}
}
async function openSiteBookingRequests(){
 document.getElementById('siteBookingRequestsBackdrop').hidden=false;
 renderSiteBookingRequests();
 await refreshSiteBookingRequests();
}
async function decideSiteBookingRequest(request,decision,button,otherButton){
 const message=decision==='accept'?'Le voyageur a-t-il accepté votre tarif et les conditions du séjour ? La demande sera ajoutée au planning avec le statut Option.':'Refuser cette demande de réservation ? Un message de refus sera préparé dans WhatsApp ou dans votre messagerie e-mail.';
 if(!(await askConfirm(message)))return;
 // Préparer le message correspondant à la décision, sans jamais l’envoyer automatiquement.
 const statusMessage=decision==='reject'?siteBookingStatusMessage(request,'rejected'):decision==='accept'?siteBookingStatusMessage(request,'accepted'):null;
 const messageWindow=statusMessage?window.open('about:blank','_blank'):null;
 button.disabled=true;if(otherButton)otherButton.disabled=true;
 try{
  await siteBookingRequestApi({action:'manager_decide',request_id:request.id,decision});
  if(decision==='accept'){await loadData();renderAll();}
  if(statusMessage){
   const actionLabel=decision==='reject'?'refusée':'acceptée';
   if(messageWindow&&statusMessage.url){messageWindow.location.href=statusMessage.url;messageWindow.opener=null;}
   else if(statusMessage.url){alert('La demande a bien été '+actionLabel+', mais le navigateur a bloqué l’ouverture du message. Autorisez les fenêtres surgissantes pour le préparer.');}
   else if(messageWindow){messageWindow.close();}
  }
  await refreshSiteBookingRequests();
 }catch(error){if(messageWindow)messageWindow.close();alert('Impossible de traiter cette demande : '+error.message);button.disabled=false;if(otherButton)otherButton.disabled=false;}
}
async function shareOwnerPublicSite(){
  if(!ownerSiteSlug){
    alert('Aucun site public n’est associé à votre compte.');
    return;
  }
  // Relecture du statut pour éviter qu'un état ancien désactive ou bloque le partage.
  if(!ownerSiteEnabled){
    try{await refreshOwnerSiteReviewState();}
    catch(error){console.warn('Vérification de la publication du site',error);}
  }
  if(!ownerSiteEnabled){
    alert('Votre site n’est pas encore publié. Dès que sa publication sera activée, vous pourrez le partager ici.');
    return;
  }
  const url=ownerPublicSiteUrl();
  const field=document.getElementById('ownerSiteShareUrl');
  const status=document.getElementById('ownerSiteShareStatus');
  if(field)field.value=url;
  if(status)status.textContent='';
  const qr=document.getElementById('ownerSiteQrImage');
  if(qr)qr.src=ownerSiteQrImageUrl(url);
  const qrLink=document.getElementById('ownerSiteQrOpenBtn');
  if(qrLink)qrLink.href=ownerSiteQrImageUrl(url);
  const backdrop=document.getElementById('ownerSiteShareBackdrop');
  if(backdrop)backdrop.hidden=false;
}
function ownerSiteQrImageUrl(url){
  // Le QR code est généré à partir du lien public propre à chaque compte.
  return 'https://api.qrserver.com/v1/create-qr-code/?size=320x320&format=png&margin=12&data='+encodeURIComponent(url);
}
function closeOwnerSiteShare(){
  const backdrop=document.getElementById('ownerSiteShareBackdrop');
  if(backdrop)backdrop.hidden=true;
}
async function copyOwnerSiteLink(){
  const url=ownerPublicSiteUrl();
  const status=document.getElementById('ownerSiteShareStatus');
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText) await navigator.clipboard.writeText(url);
    else{
      const field=document.getElementById('ownerSiteShareUrl');
      if(!field)throw new Error('Champ du lien introuvable');
      field.focus();field.select();
      throw new Error('Copiez le lien sélectionné avec Ctrl+C (ou le menu Copier).');
    }
    if(status)status.textContent='✓ Lien copié ! Vous pouvez le coller dans votre message.';
  }catch(e){
    const field=document.getElementById('ownerSiteShareUrl');
    if(field){field.focus();field.select();}
    if(status)status.textContent='Sélectionnez le lien ci-dessus puis copiez-le.';
  }
}
function shareOwnerSiteWhatsApp(){
  const url=ownerPublicSiteUrl();
  const message='Découvrez notre site de locations de vacances en Guadeloupe et nos hébergements : '+url;
  window.open('https://wa.me/?text='+encodeURIComponent(message),'_blank','noopener');
}
function shareOwnerSiteEmail(){
  const url=ownerPublicSiteUrl();
  const subject='Découvrez nos locations de vacances en Guadeloupe';
  const body='Bonjour,\n\nDécouvrez notre site de locations de vacances en Guadeloupe et nos hébergements :\n'+url+'\n\nÀ bientôt !';
  window.location.href='mailto:?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
async function shareOwnerSiteNative(){
  const url=ownerPublicSiteUrl();
  const payload={title:'Découvrez nos locations en Guadeloupe',text:'Découvrez notre site de locations de vacances en Guadeloupe et nos hébergements disponibles.',url};
  if(navigator.share){
    try{await navigator.share(payload);}catch(e){if(!e||e.name!=='AbortError'){const status=document.getElementById('ownerSiteShareStatus');if(status)status.textContent='Le partage n’a pas pu être ouvert. Vous pouvez copier le lien.';}}
  }else await copyOwnerSiteLink();
}

let LS_PREFIX = activeUserId ? ('conciergerie_user_'+activeUserId+'_') : 'conciergerie_locked_';
function setAccountScope(userId){
  activeUserId = userId ? String(userId) : null;
  LS_PREFIX = activeUserId ? ('conciergerie_user_'+activeUserId+'_') : 'conciergerie_locked_';
}
let syncUrl = SB_URL;
window.addEventListener('storage', (event)=>{
  if(event.key!==SB_SESSION_KEY) return;
  const s=sbSession();
  const nextId=s && s.user && s.user.id ? String(s.user.id) : null;
  if(nextId===activeUserId) return; // refresh-token rotation for the same account
  stopAutoRefresh();
  setAppAccessVisible(false);
  apartments=[]; bookings=[];
  setAccountScope(nextId);
  renderAll();
  if(nextId){
    setSyncStatus('syncing');
    sbAfterLogin();
  }else{
    setSyncStatus('off');
    showLockScreen();
  }
});

function recordSyncError(err){
  const msg = String(err && err.message ? err.message : err || 'Erreur inconnue');
  try{ window.localStorage.setItem(LS_PREFIX+'syncLastError', msg); }catch(e){ reportNonFatalError(e); }
  const diag=document.getElementById('syncDiagnostic');
  if(diag){ diag.style.display='block'; diag.textContent='Dernière erreur de synchronisation :\n'+msg; }
  return msg;
}
function clearSyncError(){
  try{ window.localStorage.removeItem(LS_PREFIX+'syncLastError'); }catch(e){ reportNonFatalError(e); }
  const diag=document.getElementById('syncDiagnostic');
  if(diag){ diag.style.display='none'; diag.textContent=''; }
}
function setSyncStatus(state){
  const btn = document.getElementById('syncBtn');
  if(!btn) return;
  if(state==='ok'){ btn.textContent = '☁️ Synchronisé'; btn.style.color = 'var(--accent-dark)'; }
  else if(state==='syncing'){ btn.textContent = '☁️ Synchronisation…'; btn.style.color = 'var(--accent)'; }
  else if(state==='error'){ btn.textContent = '⚠️ Synchro (erreur)'; btn.style.color = 'var(--st-annulation)'; }
  else { btn.textContent = '☁️ Synchro'; btn.style.color = ''; }
}

/* Année de rattachement d'une réservation : celle de son check-in (repli sur le check-out
   si le check-in est absent/invalide). Une réservation à cheval sur le nouvel an est donc
   rangée sous l'année de son arrivée. */
function bookingYear(b){
  const raw = (b && (b.checkin || b.checkout)) || '';
  const y = parseInt(String(raw).slice(0,4), 10);
  return Number.isFinite(y) && y > 1970 ? y : new Date().getFullYear();
}
function groupBookingsByYear(list){
  const map = {};
  (list||[]).forEach(b=>{
    const y = bookingYear(b);    if(!map[y]) map[y] = [];
    map[y].push(b);
  });
  return map;
}

async function loadDataFromLocal(){
  try{
    const a = window.localStorage.getItem(LS_PREFIX+'apartments');
    apartments = applyApartmentOrder(a ? JSON.parse(a) : []);
  }catch(e){ apartments = []; }
  try{
    const b = window.localStorage.getItem(LS_PREFIX+'bookings');
    bookings = b ? JSON.parse(b) : [];
    showInvalidBookingDateWarning();
  }catch(e){ bookings = []; }
}

let _savingInProgress = false; // verrou : bloque les refreshs pendant une sauvegarde
let _lastSaveTimestamp = 0;   // timestamp de la dernière sauvegarde
let _syncQueue = Promise.resolve(); // évite les POST concurrents et garde les sauvegardes dans l'ordre
let _lastRestoreTimestamp = 0; // protège les données restaurées pendant la propagation vers Supabase
let _initialSyncInProgress = false; // bloque les lectures distantes tant que la première synchronisation n'est pas terminée

async function storageGetRaw(key){
  if(syncUrl){
    try{
      const data=await callSyncJsonp(syncUrl,{action:'get',key:String(key)},20000);
      if(data && data.ok===true) return String(data.value||'');
    }catch(e){ console.error('Lecture Supabase',e); }
    return '';
  }
  try{
    if(window.storage && typeof window.storage.get === 'function'){
      const r = await window.storage.get(key);
      return r ? r.value : '';
    }
  }catch(e){ reportNonFatalError(e); }
  try{ return window.localStorage.getItem(LS_PREFIX+key) || ''; }catch(e){ return ''; }
}

async function storageSetRaw(key, value){
  _savingInProgress = true;
  let ok = true;
  try{ window.localStorage.setItem(LS_PREFIX+key, value); }catch(e){ reportNonFatalError(e); }
  if(syncUrl){
    try{
      if(key==='apartments'){
        const arr=JSON.parse(value||'[]');
        await saveApartmentsToSync(arr);
      }else{
        await postSyncPayload({key, value});
      }
      setSyncStatus('ok');
    }catch(e){
      ok = false;
      setSyncStatus('error');
      console.error('Erreur de synchronisation', e);
    }
  } else {
    try{
      if(window.storage && typeof window.storage.set === 'function'){ await window.storage.set(key, value); }
    }catch(e){ reportNonFatalError(e); }
  }
  _lastSaveTimestamp = Date.now();
  _savingInProgress = false;
  return ok;
}
/* Une seule lecture Supabase récupère l'ensemble des réservations. */
async function loadBookingsFromSync(){
  if(!syncUrl) return null;
  try{
    const data=await callSyncJsonp(syncUrl,{action:'get',key:'bookings_all'},20000);
    if(!data || data.ok!==true) throw new Error((data&&data.error)||'Lecture réservations impossible');
    const text=String(data.value||'');
    if(!text.trim()) return [];
    const parsed=JSON.parse(text);
    if(!Array.isArray(parsed)) throw new Error('Réponse réservations invalide');
    return parsed;
  }catch(e){ console.error('Lecture Supabase',e); return null; }
}

function readPendingOps(){
  try{ const raw=window.localStorage.getItem(LS_PREFIX+'pendingBookingOps'); return raw?JSON.parse(raw):[]; }catch(e){return [];} 
}
function writePendingOps(ops){
  try{ if(ops.length) window.localStorage.setItem(LS_PREFIX+'pendingBookingOps',JSON.stringify(ops)); else window.localStorage.removeItem(LS_PREFIX+'pendingBookingOps'); }catch(e){ reportNonFatalError(e); }
}
function queueBookingUpsert(booking){
  const ops=readPendingOps().filter(op=>!(op.type==='upsert'&&op.booking&&op.booking.id===booking.id));
  ops.push({opId:crypto.randomUUID(),type:'upsert',booking:JSON.parse(JSON.stringify(booking)),savedAt:Date.now()});
  writePendingOps(ops); schedulePendingSync();
}
function queueBookingDelete(id){
  const ops=readPendingOps().filter(op=>!(op.type==='upsert'&&op.booking&&op.booking.id===id));
  if(!ops.some(op=>op.type==='delete'&&op.id===id)) ops.push({opId:crypto.randomUUID(),type:'delete',id,savedAt:Date.now()});
  writePendingOps(ops); schedulePendingSync();
}
let _pendingSyncTimer=null;
function schedulePendingSync(){
  if(!syncUrl||_pendingSyncTimer) return;
  _pendingSyncTimer=setTimeout(()=>{_pendingSyncTimer=null;flushPendingSync();},150);
}
async function flushPendingSync(){
  if(!syncUrl) return;
  if(_savingInProgress){ schedulePendingSync(); return; }
  const snapshot=readPendingOps();
  if(!snapshot.length) return;
  _savingInProgress=true; setSyncStatus('syncing');
  try{
    const latest={};
    for(const op of snapshot){
      const id=String(op.id || (op.booking&&op.booking.id) || '');
      if(id) latest[id]=op;
    }
    const effective=Object.values(latest);
    const upserts=effective.filter(op=>op.type==='upsert'&&op.booking&&op.booking.id);
    const deletes=effective.filter(op=>op.type==='delete'&&op.id);
    if(upserts.length){
      const years=groupBookingsByYear(upserts.map(op=>op.booking));
      await postSyncPayload({key:'bookings_batch',years,replaceAll:false});
    }
    if(deletes.length){
      await postSyncPayload({key:'bookings_delete',ids:deletes.map(op=>op.id)});
    }
    // Ne retirer que les opérations présentes dans le lot envoyé.
    // Une modification ajoutée pendant la requête possède un nouvel opId et reste en attente.
    const sentOperationIds=new Set(snapshot.map(op=>op.opId).filter(Boolean));
    const sentLegacyOperations=new Set(snapshot.filter(op=>!op.opId).map(op=>JSON.stringify(op)));
    const remaining=readPendingOps().filter(op=>{
      if(op.opId) return !sentOperationIds.has(op.opId);
      return !sentLegacyOperations.has(JSON.stringify(op));
    });
    writePendingOps(remaining);
    setSyncStatus(remaining.length ? 'syncing' : 'ok');
    if(remaining.length) schedulePendingSync();
  }catch(e){
    setSyncStatus('error');
    recordSyncError(e);
    console.error('Synchronisation en attente',e);
    schedulePendingSync();
  }finally{
    _savingInProgress=false;
  }
}

async function saveBookingsToSync(list, replaceAll=false){
  if(!syncUrl) return true;
  const years=groupBookingsByYear(list);
  await postSyncPayload({key:'bookings_batch',years,replaceAll:!!replaceAll});
  return true;
}
async function refreshBookingsFromRemote(){
  if(!syncUrl) return false;
  const remote=await loadBookingsFromSync();
  if(Array.isArray(remote)){
    // L'actualisation automatique ne doit jamais écraser les opérations locales
    // qui attendent encore leur synchronisation avec Supabase.
    const byId=new Map(remote.filter(b=>b&&b.id).map(b=>[String(b.id),b]));
    for(const op of readPendingOps()){
      const id=String(op && (op.id || (op.booking&&op.booking.id)) || '');
      if(!id) continue;
      if(op.type==='delete') byId.delete(id);
      else if(op.type==='upsert'&&op.booking) byId.set(id,op.booking);
    }
    bookings=Array.from(byId.values());
    showInvalidBookingDateWarning();
    try{localStorage.setItem(LS_PREFIX+'bookings',JSON.stringify(bookings));}catch(e){ reportNonFatalError(e); }
    return true;
  }
  return false;
}
async function refreshApartmentsFromRemote(){
  if(!syncUrl) return;
  try{
    const raw=await storageGetRaw('apartments');
    if(raw&&raw.trim()){
      apartments=applyApartmentOrder(JSON.parse(raw));
      try{localStorage.setItem(LS_PREFIX+'apartments',JSON.stringify(apartments));}catch(e){ reportNonFatalError(e); }
    }
  }catch(e){ console.error('Lecture de l’ordre des logements',e); }
}
async function loadData(){
  // Après une restauration ou une première fusion, laisser quelques secondes à Google
  // avant d'autoriser un rafraîchissement distant à remplacer l'état local.
  if(syncUrl && _lastRestoreTimestamp && (Date.now()-_lastRestoreTimestamp)<30000){
    await loadDataFromLocal();
    return true;
  }
  if(syncUrl){
    try{
      const apartmentsDirty=localStorage.getItem(LS_PREFIX+'apartmentsDirty')==='1';
      const [textA,remoteBookings]=await Promise.all([
        apartmentsDirty ? Promise.resolve('') : storageGetRaw('apartments'),
        loadBookingsFromSync()
      ]);
      if(Array.isArray(remoteBookings)){
        if(apartmentsDirty){
          // Les logements modifiés hors ligne restent prioritaires et seront renvoyés.
          const localApts=localStorage.getItem(LS_PREFIX+'apartments');
          if(localApts) apartments=applyApartmentOrder(JSON.parse(localApts));
        }else if(textA&&textA.trim()){
          apartments=applyApartmentOrder(JSON.parse(textA));
          try{localStorage.setItem(LS_PREFIX+'apartments',JSON.stringify(apartments));}catch(e){ reportNonFatalError(e); }
        }
        let finalBookings=remoteBookings;
        const ops=readPendingOps();
        const byId=new Map(finalBookings.map(b=>[b.id,b]));
        for(const op of ops){
          if(op.type==='delete') byId.delete(op.id);
          else if(op.type==='upsert'&&op.booking) byId.set(op.booking.id,op.booking);
        }
        finalBookings=Array.from(byId.values());
        bookings=finalBookings;
        showInvalidBookingDateWarning();
        try{localStorage.setItem(LS_PREFIX+'bookings',JSON.stringify(bookings));}catch(e){ reportNonFatalError(e); }
        setSyncStatus(ops.length||apartmentsDirty?'syncing':'ok');
        if(ops.length) schedulePendingSync();
        if(apartmentsDirty) await saveApartments();
        return true;
      }
      throw new Error('Réponse serveur invalide');
    }catch(e){setSyncStatus('error');console.error('Chargement Supabase',e);await loadDataFromLocal();return false;}
  }
  await loadDataFromLocal(); return true;
}
async function saveApartments(){
  // L'ordre du tableau devient une donnée persistante, synchronisée sur tous les appareils.
  stampApartmentOrder(apartments);
  // Le marqueur reste présent tant que l'envoi ET le nettoyage distant ne sont pas terminés.
  try{ localStorage.setItem(LS_PREFIX+'apartmentsDirty','1'); }catch(e){ reportNonFatalError(e); }
  let ok=await storageSetRaw('apartments',JSON.stringify(apartments));
  if(syncUrl && ok){
    try{
      // Une lecture stricte évite de prendre une erreur réseau pour une liste distante vide.
      const raw=await readRemoteKeyStrict('apartments');
      const remote=raw.trim()?JSON.parse(raw):[];
      if(!Array.isArray(remote)) throw new Error('Liste distante des logements invalide.');
      const localIds=new Set(apartments.map(a=>String(a.id)));
      for(const a of remote){
        if(a && a.id && !localIds.has(String(a.id))){
          await postSyncPayload({key:'apartments_delete',id:a.id});
        }
      }
    }catch(e){
      ok=false;
      setSyncStatus('error');
      recordSyncError(e);
      console.error('Nettoyage logements distants reporté',e);
    }
  }
  if(ok){ try{ localStorage.removeItem(LS_PREFIX+'apartmentsDirty'); }catch(e){ reportNonFatalError(e); } }
  return ok;
}
function saveBookings(){
  const snapshot=JSON.parse(JSON.stringify(bookings));
  try{localStorage.setItem(LS_PREFIX+'bookings',JSON.stringify(snapshot));}catch(e){ reportNonFatalError(e); }
  _lastSaveTimestamp=Date.now();
  return Promise.resolve(true);
}

/* ---------------- date helpers (UTC-safe) ---------------- */
function pad(n){ return n<10 ? '0'+n : ''+n; }
function toISO(y,m,d){ return `${y}-${pad(m+1)}-${pad(d)}`; }

function parseISO(s){
  if(typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)){
    return {y:NaN, m:NaN, d:NaN};
  }
  const [y,m,d] = s.split('-').map(Number);
  const check = new Date(Date.UTC(y,m-1,d));
  if(!Number.isFinite(y) || y<1000 || check.getUTCFullYear()!==y ||
     check.getUTCMonth()!==m-1 || check.getUTCDate()!==d){
    return {y:NaN, m:NaN, d:NaN};
  }
  return {y, m:m-1, d};
}
function isValidISODate(s){
  const p=parseISO(s);
  return Number.isFinite(p.y) && Number.isFinite(p.m) && Number.isFinite(p.d);
}
function dateInTimeZoneISO(date, timeZone){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return values.year+'-'+values.month+'-'+values.day;
}
function showInvalidBookingDateWarning(){
  const invalid=(bookings||[]).filter(b=>{
    if(!b) return false;
    const start=String(b.checkin||'').slice(0,10), end=String(b.checkout||'').slice(0,10);
    return !isValidISODate(start) || !isValidISODate(end) || end<start;
  });
  let banner=document.getElementById('invalidBookingDateWarning');
  if(!invalid.length){if(banner)banner.remove();return;}
  if(!banner){
    banner=document.createElement('div');
    banner.id='invalidBookingDateWarning';
    banner.setAttribute('role','alert');
    banner.style.cssText='position:fixed;z-index:10070;top:12px;left:12px;right:12px;max-width:760px;margin:auto;padding:12px 16px;background:#fff3cd;color:#664d03;border:1px solid #ffecb5;border-radius:10px;box-shadow:0 4px 18px #0002;font:14px/1.45 system-ui';
    document.body.appendChild(banner);
  }
  banner.textContent='Attention : '+invalid.length+' réservation(s) ont une date invalide ou incohérente. Elles sont conservées dans vos données ; vérifiez leurs dates avant de les modifier. ';
  const close=document.createElement('button');close.type='button';close.textContent='Fermer';close.style.cssText='margin-left:10px;padding:5px 9px;border:1px solid currentColor;border-radius:6px;background:transparent;color:inherit;cursor:pointer';close.addEventListener('click',()=>banner.remove());banner.appendChild(close);
}

function utcVal(iso){
  const p = parseISO(iso);
  return Date.UTC(p.y, p.m, p.d);
}
function daysInMonth(y,m){ return new Date(Date.UTC(y, m+1, 0)).getUTCDate(); }
function nightsBetween(inISO, outISO){ return window.FinancialCalculations.getNights({checkin:inISO,checkout:outISO}); }
function addDaysISO(iso, n){
  const v = utcVal(iso) + n*86400000;
  const d = new Date(v);
  return toISO(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}
const MONTH_NAMES = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const DOW_NAMES = ['D','L','M','M','J','V','S'];
function fmtMonthLabel(y,m){ return `${MONTH_NAMES[m]} ${y}`; }
function fmtDateShort(iso){
  const p = parseISO(iso);
  return `${pad(p.d)}/${pad(p.m+1)}/${p.y}`;
}
function fmtEuro(n){
  if(n===null||n===undefined||isNaN(n)) return '—';
  return n.toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:2}) + ' €';
}

let privacyMode = false;
try{ privacyMode = window.localStorage.getItem(LS_PREFIX+'privacy') === '1'; }catch(e){ reportNonFatalError(e); }

function maskEuro(n){
  if(privacyMode) return '••••• €';
  return fmtEuro(n);
}
function maskNum(n){
  if(privacyMode) return '•••';
  return n;
}
function togglePrivacyMode(){
  privacyMode = !privacyMode;
  try{ window.localStorage.setItem(LS_PREFIX+'privacy', privacyMode ? '1' : '0'); }catch(e){ reportNonFatalError(e); }
  document.querySelectorAll('.eye-toggle').forEach(btn=>{
    btn.textContent = '👁';
    btn.classList.toggle('active', privacyMode);
    btn.title = privacyMode ? 'Afficher les chiffres' : 'Masquer les chiffres';
  });
  renderSummary();
  if(!document.getElementById('statsBackdrop').hidden) renderApartmentStats();
  if(!document.getElementById('annualBackdrop').hidden) renderAnnualRecap();
  if(!document.getElementById('advancesRecapBackdrop').hidden) renderAdvancesRecap();
  if(!document.getElementById('monthlyRecapBackdrop').hidden) renderMonthlyRecap();
}

function getCommissionAmount(b){ return window.FinancialCalculations.getCommissionAmount(b); }

function getServicesTotal(b){
  if(!b.services || !b.services.length) return 0;
  return b.services.reduce((sum,s)=> sum + (s.price>0 ? s.price : 0), 0);
}

/* Conversion jj/mm/aaaa <-> ISO (yyyy-mm-dd), et masque de saisie */
function frToISO(str){
  if(!str) return null;
  const m = str.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(!m) return null;
  const d = parseInt(m[1],10), mo = parseInt(m[2],10), y = parseInt(m[3],10);
  if(mo<1||mo>12) return null;
  if(d<1||d>daysInMonth(y,mo-1)) return null;
  return toISO(y, mo-1, d);
}
function isoToFR(iso){
  if(!iso) return '';
  const p = parseISO(iso);
  return `${pad(p.d)}/${pad(p.m+1)}/${p.y}`;
}
function attachDateMask(input){
  input.addEventListener('input', ()=>{
    let digits = input.value.replace(/\D/g,'').slice(0,8);
    let out = digits;
    if(digits.length>4) out = digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4);
    else if(digits.length>2) out = digits.slice(0,2)+'/'+digits.slice(2);
    input.value = out;
  });
}

function attachPhoneMask(input){
  if(!input || input.dataset.phoneMaskAttached === '1') return;
  input.dataset.phoneMaskAttached = '1';
  input.addEventListener('input', ()=>{
    const raw = input.value;
    // Les numéros avec indicatif international sont formatés selon leur pays.
    // Sans indicatif, le format national par défaut est celui de la Guadeloupe.
    if(window.libphonenumber && window.libphonenumber.AsYouType){
      try{
        const hasPlus = raw.trim().startsWith('+');
        const formatter = new window.libphonenumber.AsYouType(hasPlus ? undefined : 'GP');
        const cursorAtEnd = input.selectionEnd === raw.length;
        const formatted = formatter.input(raw);
        if(formatted){
          input.value = formatted;
          if(cursorAtEnd) input.setSelectionRange(formatted.length, formatted.length);
        }
      }catch(e){ /* conserver la saisie d'origine en cas d'échec */ }
    }
    // Sans bibliothèque, ne pas imposer un faux format : tous les formats
    // nationaux et internationaux restent acceptés tels qu'ils sont saisis.
  });
}

/* ---------------- mini-calendrier (sélection de date par clic) ---------------- */
let miniCalOpenFor = null;
let miniCalViewYear = null, miniCalViewMonth = null;

function closeAllMiniCalendars(){
  document.querySelectorAll('.mini-calendar').forEach(el=> el.hidden = true);
  miniCalOpenFor = null;
}

function toggleMiniCalendar(inputId){
  const popup = document.getElementById('miniCal_'+inputId);
  if(!popup) return;
  if(miniCalOpenFor === inputId){ closeAllMiniCalendars(); return; }
  closeAllMiniCalendars();
  const input = document.getElementById(inputId);
  const iso = frToISO(input.value);
  const base = iso ? parseISO(iso) : (()=>{ const t=new Date(); return {y:t.getFullYear(), m:t.getMonth()}; })();
  miniCalViewYear = base.y;
  miniCalViewMonth = base.m;
  miniCalOpenFor = inputId;
  popup.hidden = false;
  renderMiniCalendar(inputId);
}

function renderMiniCalendar(inputId){
  const popup = document.getElementById('miniCal_'+inputId);
  if(!popup) return;
  const input = document.getElementById(inputId);
  const selectedISO = frToISO(input.value);
  const nDays = daysInMonth(miniCalViewYear, miniCalViewMonth);
  const firstDow = new Date(Date.UTC(miniCalViewYear, miniCalViewMonth, 1)).getUTCDay();
  const leadingBlanks = (firstDow===0) ? 6 : firstDow-1; // grille commençant le lundi
  const todayIso = todayISO();

  let html = `
    <div class="mini-calendar-head">
      <button type="button" data-act="prev">‹</button>
      <span class="mini-calendar-title">${MONTH_NAMES[miniCalViewMonth]} ${miniCalViewYear}</span>
      <button type="button" data-act="next">›</button>
    </div>
    <div class="mini-calendar-grid">
      ${['L','M','M','J','V','S','D'].map(d=>`<div class="mini-calendar-dow">${d}</div>`).join('')}
  `;
  for(let i=0;i<leadingBlanks;i++) html += `<div class="mini-calendar-day empty"></div>`;
  for(let d=1; d<=nDays; d++){
    const iso = toISO(miniCalViewYear, miniCalViewMonth, d);
    const isSelected = iso === selectedISO;
    const isToday = iso === todayIso;
    html += `<div class="mini-calendar-day${isSelected?' selected':''}${isToday?' today-marker':''}" data-iso="${iso}">${d}</div>`;
  }
  html += `</div>`;
  popup.innerHTML = html;

  popup.querySelector('[data-act=prev]').addEventListener('click', (e)=>{
    e.stopPropagation();
    miniCalViewMonth--; if(miniCalViewMonth<0){miniCalViewMonth=11;miniCalViewYear--;}
    renderMiniCalendar(inputId);
  });
  popup.querySelector('[data-act=next]').addEventListener('click', (e)=>{
    e.stopPropagation();
    miniCalViewMonth++; if(miniCalViewMonth>11){miniCalViewMonth=0;miniCalViewYear++;}
    renderMiniCalendar(inputId);
  });
  popup.querySelectorAll('.mini-calendar-day[data-iso]').forEach(cell=>{
    cell.addEventListener('click', (e)=>{
      e.stopPropagation();
      const iso = cell.getAttribute('data-iso');
      input.value = isoToFR(iso);
      input.dispatchEvent(new Event('input', {bubbles:true}));
      closeAllMiniCalendars();
    });
  });
}
/* ======== ASSISTANT VOCAL v2 (moteur local + interface) ======== */
/* ======================================================================
   ASSISTANT VOCAL v2 — moteur de compréhension local
   ----------------------------------------------------------------------
   Tout ce qui est une QUESTION sur les données (réservations, logements,
   agenda, revenus…) est compris ici, instantanément et sans réseau.
   Seuls les ORDRES (créer / modifier / supprimer) partent vers l'IA.
   Principes :
   - normalisation (accents, apostrophes, tirets, nombres en lettres,
     abréviations et erreurs de transcription courantes) ;
   - un analyseur de dates/périodes (demain, ce week-end, du 10 au 15
     décembre, dans 3 jours, fin du mois, Noël…) ;
   - reconnaissance floue des logements et des clients ;
   - une table d'intentions riche en synonymes ;
   - une mémoire de conversation (« et demain ? », « son téléphone ? »).
   ====================================================================== */
const VX_MONTHS_FR = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const VX_DAYS_FR = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const VX_MONTH_RE = '(janvier|janv|fevrier|fevr|mars|avril|avr|mai|juin|juillet|juil|aout|septembre|sept|octobre|oct|novembre|nov|decembre|dec)';
const VX_DAY_RE = '(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)';

const vxCtx = { intent:null, params:null, aptIds:null, bookingId:null, focusType:null, result:null };

/* ---------- Normalisation ---------- */
const VX_SYN = [
  [/\bair ?b ?(?:and|n|en|&)? ?b\b|\bair ?bnb\b|\berbnb\b|\bair bi and bi\b|\bairbnb?\b/g, 'airbnb'],
  [/\bbooking ?(?:com|point com)?\b|\bbouking\b|\bbookin\b|\bbouquin\b/g, 'booking'],
  [/\bresas\b/g, 'reservations'], [/\bresa\b/g, 'reservation'],
  [/\brese(?:rvation)?s?\b/g, m=>/s$/.test(m)?'reservations':'reservation'],
  [/\bapparts\b/g, 'appartements'], [/\bappart\b/g, 'appartement'],
  [/\bproprios\b/g, 'proprietaires'], [/\bproprio\b/g, 'proprietaire'],
  [/\bchek ?in\b|\bcheck ?in\b|\bcheckin\b/g, 'checkin'], [/\bchek ?out\b|\bcheck ?out\b|\bcheckout\b/g, 'checkout'],
  [/\bmenache\b|\bmenaj\b|\bmenages\b|\bnettoyages?\b|\bremise au propre\b|\bremise en etat\b/g, 'menage'],
  [/\b(?:arrivee|arrivees|arriver|arrivent|checkin|check in|chek in)\b/g, 'arrivee'],
  [/\b(?:depart|departs|partir|checkout|check out|chek out)\b/g, 'depart'],
  [/\b(?:attribue|attribuer|affecte|affecter|associe|associer|reaffecte|reaffecter)\b/g, 'attribuer'],
  [/\b(?:decale|decaler|reporte|reporter|repousse|repousser)\b/g, 'decaler'],
  [/\b(?:prolonge|prolonger|rallonge|rallonger)\b/g, 'prolonger'],
  [/\b(?:raccourcis|raccourcir|ecourte|ecourter)\b/g, 'raccourcir'],
  [/\bweek ?ends?\b|\bweekends?\b/g, 'weekend'], [/\bw ?e\b/g, 'weekend'],
  [/\bsvp\b|\bstp\b|\bs il (?:te|vous) plait\b/g, ' '],
  [/\bdispos\b|\bdispo\b/g, 'disponible'],
  [/\bqu est ce qui\b|\bquest ce qui\b/g, 'quoi'], [/\bj ai\b/g, 'jai'], [/\bc est\b/g, 'cest'], [/\bqu est ce que?\b/g, 'quest ce que'],
];
const VX_NUM_UNITS = {zero:0,un:1,une:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10,onze:11,douze:12,treize:13,quatorze:14,quinze:15,seize:16};
const VX_NUM_TENS = {vingt:20,vingts:20,trente:30,quarante:40,cinquante:50,soixante:60};

function vxNorm(s){
  return String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g,'oe').replace(/æ/g,'ae')
    .replace(/[’'`´]/g,' ')
    .replace(/-/g,' ')
    .replace(/&/g,' et ')
    .replace(/[^a-z0-9\/: ]/g,' ')
    .replace(/\s+/g,' ').trim();
}
function vxNumberWords(t){
  const tk = t.split(' '), out = [];
  const isNum = w => /^\d+$/.test(w);
  for(let i=0;i<tk.length;i++){
    const w = tk[i];
    if(w === 'premier' || w === 'premiere'){ out.push('1'); continue; }
    if(w === 'sept' && out.length && isNum(out[out.length-1]) && Number(out[out.length-1]) <= 31){ out.push(w); continue; }
    let v = null, j = i;
    if(w === 'quatre' && (tk[i+1] === 'vingt' || tk[i+1] === 'vingts')){
      v = 80; j = i+2;
      if(tk[j] === 'dix'){ v = 90; j++; const u = VX_NUM_UNITS[tk[j]]; if(u >= 1 && u <= 9){ v += u; j++; } }
      else { const u = VX_NUM_UNITS[tk[j]]; if(u >= 1 && u <= 9){ v += u; j++; } }
    }else if(w === 'dix' && ['sept','huit','neuf'].includes(tk[i+1])){
      v = 10 + VX_NUM_UNITS[tk[i+1]]; j = i+2;
    }else if(w in VX_NUM_TENS){
      v = VX_NUM_TENS[w]; j = i+1;
      if(tk[j] === 'et' && (tk[j+1] === 'un' || tk[j+1] === 'une' || tk[j+1] === 'onze')){ v += tk[j+1] === 'onze' ? 11 : 1; j += 2; }
      else if(w === 'soixante' && tk[j] === 'dix'){ v = 70; j++; const u = VX_NUM_UNITS[tk[j]]; if(u >= 1 && u <= 9){ v += u; j++; } }
      else { const u = VX_NUM_UNITS[tk[j]]; if(u >= 1 && u <= 9 && tk[j] !== 'une'){ v += u; j++; } else if(tk[j] === 'un'){ v += 1; j++; } }
    }else if(w in VX_NUM_UNITS){
      v = VX_NUM_UNITS[w]; j = i+1;
    }
    if(v !== null){ out.push(String(v)); i = j-1; } else out.push(w);
  }
  return out.join(' ');
}
/* Texte « préparé » : normalisé + synonymes + nombres en chiffres. */
function vxPrep(s){
  let t = vxNorm(s);
  VX_SYN.forEach(([re, rep]) => { t = t.replace(re, rep); });
  t = vxNumberWords(t);
  return t.replace(/\b(\d{1,2}) ?(?:er|eme|e)\b/g, '$1').replace(/\s+/g,' ').trim();
}

/* ---------- Dates ---------- */
function vxDow(iso){ return new Date(utcVal(iso)).getUTCDay(); }
function vxMonthIdx(w){
  const s = w.slice(0,3);
  if(s === 'jui') return w.startsWith('juil') ? 6 : 5;
  return {jan:0,fev:1,mar:2,avr:3,mai:4,aou:7,sep:8,oct:9,nov:10,dec:11}[s];
}
function vxYearOf(iso){ return Number(String(iso).slice(0,4)); }
function vxDayLabel(iso){
  const today = todayISO(), d = Math.round((utcVal(iso) - utcVal(today)) / 86400000);
  if(d === 0) return 'aujourd’hui'; if(d === 1) return 'demain'; if(d === 2) return 'après-demain';
  if(d === -1) return 'hier'; if(d === -2) return 'avant-hier';
  const p = parseISO(iso);
  return VX_DAYS_FR[vxDow(iso)] + ' ' + p.d + (p.d === 1 ? 'er' : '') + ' ' + VX_MONTHS_FR[p.m] + (p.y !== vxYearOf(today) ? ' ' + p.y : '');
}
function vxDateLong(iso){
  if(!iso || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return 'date non renseignée';
  const p = parseISO(iso), ty = vxYearOf(todayISO());
  return p.d + (p.d === 1 ? 'er' : '') + ' ' + VX_MONTHS_FR[p.m] + (p.y !== ty ? ' ' + p.y : '');
}
const VX_MONTHS_ABBR = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
function vxDateDay(iso){ // « lun. 5 déc. »
  if(!iso || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return 'date non renseignée';
  const p = parseISO(iso);
  return VX_DAYS_FR[vxDow(iso)].slice(0,3) + '. ' + p.d + ' ' + VX_MONTHS_ABBR[p.m];
}
function vxMonthLabel(y, m){ return VX_MONTHS_FR[m] + (y !== vxYearOf(todayISO()) ? ' ' + y : ''); }
function vxRangeLabel(start, endExcl){
  const last = addDaysISO(endExcl, -1);
  if(last <= start) return vxDayLabel(start);
  const a = parseISO(start), b = parseISO(last), dd = n => n === 1 ? '1er' : n;
  if(a.y === b.y && a.m === b.m) return 'du ' + dd(a.d) + ' au ' + dd(b.d) + ' ' + VX_MONTHS_FR[b.m] + (b.y !== vxYearOf(todayISO()) ? ' ' + b.y : '');
  return 'du ' + vxDateLong(start) + ' au ' + vxDateLong(last);
}
function vxPickYear(month, day, prefer){
  const today = todayISO(), ty = vxYearOf(today);
  if(prefer === 'future'){ return toISO(ty, month, day) < today ? ty + 1 : ty; }
  let best = ty, bestGap = Infinity;
  [ty-1, ty, ty+1].forEach(y => {
    const gap = Math.abs(utcVal(toISO(y, month, Math.min(day, daysInMonth(y, month)))) - utcVal(today));
    if(gap < bestGap){ bestGap = gap; best = y; }
  });
  return best;
}
function vxEaster(y){
  const a = y % 19, b = Math.floor(y/100), c = y % 100, d = Math.floor(b/4), e = b % 4, f = Math.floor((b+8)/25), g = Math.floor((b-f+1)/3);
  const h = (19*a + b - d - g + 15) % 30, i = Math.floor(c/4), k = c % 4, l = (32 + 2*e + 2*i - h - k) % 7, m = Math.floor((a + 11*h + 22*l)/451);
  const month = Math.floor((h + l - 7*m + 114)/31) - 1, day = ((h + l - 7*m + 114) % 31) + 1;
  return toISO(y, month, day);
}

/* Analyse d'une période dans la phrase préparée. prefer : 'future' | 'past' */
function vxPeriod(t, prefer){
  const today = todayISO(), ty = vxYearOf(today), tm = parseISO(today).m, td = parseISO(today).d;
  const mk = (start, end, label, kind, extra) => Object.assign({ start, end, label, name:label, kind }, extra || {});
  const day = (iso, label) => mk(iso, addDaysISO(iso,1), label || vxDayLabel(iso), 'day');
  const monthP = (y, m) => mk(toISO(y,m,1), toISO(m === 11 ? y+1 : y, (m+1)%12, 1), 'en ' + vxMonthLabel(y,m), 'month', { year:y, month:m, name:vxMonthLabel(y,m) });
  let m;

  // 1) « du 10 au 15 décembre », « entre le 10 et le 15 »
  m = t.match(new RegExp('\\b(?:du|entre le|entre|a partir du|depuis le)\\s+(\\d{1,2})(?:\\s+'+VX_MONTH_RE+')?(?:\\s+(20\\d\\d))?\\s+(?:au|et le|et|jusqu au|jusqu a|a)\\s+(?:le\\s+)?(\\d{1,2})\\s+'+VX_MONTH_RE+'(?:\\s+(20\\d\\d))?'));
  if(m){
    const d1 = +m[1], d2 = +m[4], m2 = vxMonthIdx(m[5]);
    let m1 = m[2] ? vxMonthIdx(m[2]) : (d1 > d2 ? (m2 + 11) % 12 : m2);
    let y2 = m[6] ? +m[6] : (m[3] ? +m[3] : vxPickYear(m2, d2, prefer));
    let y1 = m[3] ? +m[3] : (m1 > m2 ? y2 - 1 : y2);
    const s = toISO(y1, m1, Math.min(d1, daysInMonth(y1,m1))), e = toISO(y2, m2, Math.min(d2, daysInMonth(y2,m2)));
    if(e > s) return mk(s, addDaysISO(e,1), vxRangeLabel(s, addDaysISO(e,1)), 'stay', { stayEnd:e });
  }
  m = t.match(/\b(?:du|entre le|entre)\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s+(?:au|et le|et|jusqu au|a)\s+(?:le\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if(m){
    const yy = v => v ? (v.length === 2 ? 2000 + +v : +v) : null;
    const m2 = +m[5]-1, d2 = +m[4], m1 = +m[2]-1, d1 = +m[1];
    const y2 = yy(m[6]) || vxPickYear(m2, d2, prefer), y1 = yy(m[3]) || (m1 > m2 ? y2-1 : y2);
    const s = toISO(y1,m1,d1), e = toISO(y2,m2,d2);
    if(e > s && m1 >= 0 && m1 < 12 && m2 >= 0 && m2 < 12) return mk(s, addDaysISO(e,1), vxRangeLabel(s, addDaysISO(e,1)), 'stay', { stayEnd:e });
  }
  m = t.match(/\b(?:du|entre le)\s+(\d{1,2})\s+(?:au|et le|et|jusqu au)\s+(\d{1,2})\b(?! ?(?:h\b|heures?|:|\/))/);
  if(m && +m[1] < +m[2] && +m[2] <= 31){
    let y = ty, mo = tm;
    if(prefer !== 'past' && +m[2] < td){ mo++; if(mo > 11){ mo = 0; y++; } }
    const e = toISO(y, mo, Math.min(+m[2], daysInMonth(y,mo))), s0 = toISO(y, mo, +m[1]);
    return mk(s0, addDaysISO(e,1), vxRangeLabel(s0, addDaysISO(e,1)), 'stay', { stayEnd:e });
  }
  // 1 bis) « à partir du 10 décembre », « jusqu'au 15 »
  m = t.match(new RegExp('\\b(?:a partir du|a partir de|des le|depuis le)\\s+(\\d{1,2})\\s+'+VX_MONTH_RE+'(?:\\s+(20\\d\\d))?'));
  if(m){
    const mo = vxMonthIdx(m[2]), y = m[3] ? +m[3] : vxPickYear(mo, +m[1], prefer), s = toISO(y, mo, +m[1]);
    return mk(s, addDaysISO(s, 60), 'à partir du ' + vxDateLong(s), 'from', { open:true });
  }
  // 2) date unique : « 15 décembre », « le 15/12/2026 »
  m = t.match(new RegExp('\\b(?:le\\s+)?(\\d{1,2})\\s+'+VX_MONTH_RE+'(?:\\s+(20\\d\\d))?\\b'));
  if(m){
    const mo = vxMonthIdx(m[2]), d = +m[1];
    if(d >= 1 && d <= 31){
      const y = m[3] ? +m[3] : vxPickYear(mo, d, prefer);
      if(d <= daysInMonth(y, mo)) return day(toISO(y, mo, d));
    }
  }
  m = t.match(/\b(?:le\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if(m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31){
    const mo = +m[2]-1, d = +m[1];
    const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : vxPickYear(mo, d, prefer);
    if(d <= daysInMonth(y, mo)) return day(toISO(y, mo, d));
  }
  // 3) événements et saisons
  if(/\bnoel\b/.test(t) && !/\bvacances\b/.test(t)){ const y = vxPickYear(11,24,prefer); return mk(toISO(y,11,24), toISO(y,11,27), 'à Noël', 'range'); }
  if(/\bvacances de noel\b/.test(t)){ const y = vxPickYear(11,20,prefer); return mk(toISO(y,11,20), toISO(y+1,0,5), 'pendant les vacances de Noël', 'range'); }
  if(/\b(?:nouvel an|reveillon|saint sylvestre|jour de l an)\b/.test(t)){ const y = vxPickYear(11,31,prefer); return mk(toISO(y,11,30), toISO(y+1,0,3), 'pour le Nouvel An', 'range'); }
  if(/\bpaques\b/.test(t)){ let y = ty; let e = vxEaster(y); if(prefer === 'future' && addDaysISO(e,2) < today){ y++; e = vxEaster(y); } return mk(addDaysISO(e,-2), addDaysISO(e,2), 'à Pâques', 'range'); }
  if(/\btoussaint\b/.test(t)){ const y = vxPickYear(10,1,prefer); return mk(toISO(y,9,31), toISO(y,10,3), 'à la Toussaint', 'range'); }
  if(/\b(?:cet ete|l ete|vacances d ete|grandes vacances)\b/.test(t)){ const y = vxPickYear(6,15,prefer); return mk(toISO(y,6,1), toISO(y,8,1), 'cet été', 'range'); }

  // 4) jours relatifs
  if(/\bapres demain\b/.test(t)) return day(addDaysISO(today,2));
  if(/\bavant hier\b/.test(t)) return day(addDaysISO(today,-2));
  if(/\bdemain\b/.test(t)) return day(addDaysISO(today,1));
  if(/\bhier\b/.test(t)) return day(addDaysISO(today,-1));
  m = t.match(/\bdans (\d{1,3}) (jour|jours|semaine|semaines|mois)\b/);
  if(m){
    const n = +m[1];
    if(/^jour/.test(m[2])) return day(addDaysISO(today, n), n === 1 ? 'demain' : 'dans ' + n + ' jours (' + vxDayLabel(addDaysISO(today,n)) + ')');
    if(/^semaine/.test(m[2])){ const s = addDaysISO(today, 7*n); return mk(s, addDaysISO(s,7), 'dans ' + n + ' semaine' + (n>1?'s':''), 'range'); }
    const d0 = new Date(Date.UTC(ty, tm + n, 1)); return monthP(d0.getUTCFullYear(), d0.getUTCMonth());
  }
  m = t.match(/\bil y a (\d{1,3}) (jour|jours|semaine|semaines|mois)\b/);
  if(m){
    const n = +m[1];
    if(/^jour/.test(m[2])) return day(addDaysISO(today, -n));
    if(/^semaine/.test(m[2])){ const s = addDaysISO(today, -7*n); return mk(s, addDaysISO(s,7), 'il y a ' + n + ' semaine' + (n>1?'s':''), 'range'); }
    const d0 = new Date(Date.UTC(ty, tm - n, 1)); return monthP(d0.getUTCFullYear(), d0.getUTCMonth());
  }
  if(/\b(?:aujourd hui|ce jour|ce soir|ce matin|cet apres midi|cette nuit|cette journee|ce midi|tout de suite|en ce moment|actuellement|maintenant)\b/.test(t)) return day(today, 'aujourd’hui');

  // 5) week-end
  if(/\bweekend\b/.test(t)){
    const dow = vxDow(today);
    let fri = addDaysISO(today, (5 - dow + 7) % 7);
    if(dow === 6) fri = addDaysISO(today,-1); else if(dow === 0) fri = addDaysISO(today,-2);
    if(/\b(?:prochain|suivant|d apres|qui vient)\b/.test(t)) fri = addDaysISO(fri,7);
    else if(/\b(?:dernier|precedent|passe)\b/.test(t)) fri = addDaysISO(fri,-7);
    return mk(fri, addDaysISO(fri,3), 'le week-end du ' + vxDateLong(addDaysISO(fri,1)), 'range', { weekend:true });
  }
  // 6) jour de la semaine
  m = t.match(new RegExp('\\b'+VX_DAY_RE+'\\b(?:\\s+(prochain|dernier|passe|precedent|suivant|qui vient))?'));
  if(m){
    const target = VX_DAYS_FR.indexOf(m[1]), dow = vxDow(today);
    const past = m[2] && /dernier|passe|precedent/.test(m[2]);
    let diff = past ? -(((dow - target) + 6) % 7 + 1) : (target - dow + 7) % 7;
    if(!past && /prochain|suivant|qui vient/.test(m[2] || '') && diff === 0) diff = 7;
    return day(addDaysISO(today, diff));
  }
  // 7) semaines et fenêtres glissantes
  const monday = () => addDaysISO(today, -((vxDow(today) + 6) % 7));
  if(/\b(?:semaine prochaine|semaine suivante|la semaine d apres|semaine qui vient|prochaine semaine)\b/.test(t)){ const s = addDaysISO(monday(),7); return mk(s, addDaysISO(s,7), 'la semaine prochaine', 'range'); }
  if(/\b(?:semaine derniere|semaine precedente|semaine passee|derniere semaine)\b/.test(t)){ const s = addDaysISO(monday(),-7); return mk(s, addDaysISO(s,7), 'la semaine dernière', 'range'); }
  if(/\b(?:cette semaine|de la semaine|la semaine|sur la semaine)\b/.test(t)){ const mon = monday(), end = addDaysISO(mon,7); return mk(mon, end, 'cette semaine', 'range'); }
  m = t.match(/\b(\d{1,3}) (?:prochains? )?jours?\b/);
  if(m && /prochain|a venir|suivant/.test(t) && +m[1] >= 2 && +m[1] <= 366) return mk(today, addDaysISO(today, +m[1]), 'les ' + m[1] + ' prochains jours', 'range', { rolling:true });
  if(/\b(?:quinzaine|quinze jours)\b/.test(t)) return mk(today, addDaysISO(today,15), 'les quinze prochains jours', 'range', { rolling:true });
  if(/\b(?:prochains jours|jours a venir|jours qui viennent|prochainement|bientot|dans les jours)\b/.test(t)) return mk(today, addDaysISO(today,7), 'les 7 prochains jours', 'range', { rolling:true });

  // 8) mois
  if(/\bd ici la fin (?:du|de) mois\b|\bjusqu a la fin (?:du|de) mois\b|\bjusqu a fin (?:du )?mois\b/.test(t)){ return mk(today, toISO(ty, tm, daysInMonth(ty,tm)) < today ? today : addDaysISO(toISO(ty,tm,daysInMonth(ty,tm)),1), 'd’ici la fin du mois', 'range', { rolling:true }); }
  if(/\bfin (?:du|de) mois\b/.test(t)){ const s = toISO(ty,tm,Math.max(21,td)); return mk(s, addDaysISO(toISO(ty,tm,daysInMonth(ty,tm)),1), 'la fin du mois', 'range'); }
  if(/\b(?:mois prochain|mois suivant|le mois d apres|prochain mois|mois a venir)\b/.test(t)) return monthP(tm === 11 ? ty+1 : ty, (tm+1)%12);
  if(/\b(?:mois dernier|mois precedent|mois passe|dernier mois)\b/.test(t)) return monthP(tm === 0 ? ty-1 : ty, (tm+11)%12);
  m = t.match(new RegExp('\\b(debut|milieu|mi|fin)(?: de| d)?\\s+'+VX_MONTH_RE+'(?:\\s+(20\\d\\d))?\\b'));
  if(m){
    const mo = vxMonthIdx(m[2]), y = m[3] ? +m[3] : vxPickYear(mo, 15, prefer), n = daysInMonth(y, mo);
    const [a, b] = m[1] === 'debut' ? [1,10] : (m[1] === 'fin' ? [21,n] : [11,20]);
    return mk(toISO(y,mo,a), addDaysISO(toISO(y,mo,b),1), (m[1] === 'debut' ? 'début ' : m[1] === 'fin' ? 'fin ' : 'mi-') + VX_MONTHS_FR[mo] + (y !== ty ? ' ' + y : ''), 'range');
  }
  m = t.match(new RegExp('\\b'+VX_MONTH_RE+'(?:\\s+(20\\d\\d))?\\b'));
  if(m){
    const mo = vxMonthIdx(m[1]);
    let y;
    if(m[2]) y = +m[2];
    else if(prefer === 'future') y = mo < tm ? ty + 1 : ty;
    else y = (mo - tm) > 6 ? ty - 1 : ((tm - mo) > 6 ? ty + 1 : ty);
    return monthP(y, mo);
  }
  if(/\b(?:ce mois|mois en cours|du mois|mois courant|ce mois ci|le mois)\b/.test(t)) return monthP(ty, tm);

  // 9) trimestre / année
  m = t.match(/\b(?:(1|2|3|4|premier|deuxieme|troisieme|quatrieme) )?trimestre\b/);
  if(m){
    const q = /^[1-4]$/.test(m[1] || '') ? +m[1] : (m[1] ? ['premier','deuxieme','troisieme','quatrieme'].indexOf(m[1]) + 1 : Math.floor(tm/3) + 1);
    return mk(toISO(ty,(q-1)*3,1), toISO(q === 4 ? ty+1 : ty, (q*3)%12, 1), q + 'e trimestre ' + ty, 'range');
  }
  m = t.match(/\b(?:en |de |pour |sur |l annee |annee )?(20\d\d)\b/);
  if(m && !/\b\d{1,2}\/\d{1,2}\/20\d\d\b/.test(t)){ const y = +m[1]; return mk(toISO(y,0,1), toISO(y+1,0,1), 'sur l’année ' + y, 'year', { year:y, name:'l’année ' + y }); }
  if(/\b(?:cette annee|sur l annee|de l annee|l annee en cours|depuis janvier)\b/.test(t)) return mk(toISO(ty,0,1), toISO(ty+1,0,1), 'sur l’année ' + ty, 'year', { year:ty, name:'l’année ' + ty });
  if(/\b(?:annee prochaine|l an prochain|annee suivante)\b/.test(t)) return mk(toISO(ty+1,0,1), toISO(ty+2,0,1), 'sur l’année ' + (ty+1), 'year', { year:ty+1, name:'l’année ' + (ty+1) });
  if(/\b(?:annee derniere|l an dernier|annee passee|annee precedente)\b/.test(t)) return mk(toISO(ty-1,0,1), toISO(ty,0,1), 'sur l’année ' + (ty-1), 'year', { year:ty-1, name:'l’année ' + (ty-1) });

  // 10) « le 15 » sans mois
  m = t.match(/\ble (\d{1,2})\b(?! ?(?:h|heures?|:|e |eme))/);
  if(m && +m[1] >= 1 && +m[1] <= 31){
    const d = +m[1]; let y = ty, mo = tm;
    if(prefer === 'past'){ if(d > td){ mo--; if(mo < 0){ mo = 11; y--; } } }
    else if(d < td){ mo++; if(mo > 11){ mo = 0; y++; } }
    if(d <= daysInMonth(y, mo)) return day(toISO(y, mo, d));
  }
  return null;
}

/* ---------- Accès aux données ---------- */
// Une indisponibilité bloque le calendrier, mais ne représente pas un voyageur ni un séjour.
const vxActive = b => !!b && !['annulation','nemeconcerne','indisponible'].includes(b.status);
const vxBlocking = b => !!b && BLOCKING_STATUSES.includes(b.status);
const vxAptName = id => { const a = apartments.find(x => String(x.id) === String(id)); return a ? a.name : 'logement inconnu'; };
const vxStatusLabel = k => (STATUSES.find(s => s.key === k) || {}).label || k || 'statut non précisé';
const vxPlural = (n, s, p) => n + ' ' + (n > 1 ? (p || s + 's') : s);
const vxNights = b => Math.max(0, nightsBetween(b.checkin, b.checkout));
const vxGuests = b => (Number(b.adults) || 0) + (Number(b.children) || 0) + (Number(b.babies) || 0);
const vxOverlap = (b, start, end) => !!b.checkin && !!b.checkout && b.checkin < end && b.checkout > start;
const vxMoney = n => fmtEuro(Math.round((Number(n) || 0) * 100) / 100);
const vxCap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const vxList = a => a.length <= 1 ? (a[0] || '') : a.slice(0,-1).join(', ') + ' et ' + a[a.length-1];

/* ---------- Reconnaissance floue ---------- */
function vxEdit(a, b){
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for(let i = 1; i <= a.length; i++){
    let diag = prev[0]; prev[0] = i;
    for(let j = 1; j <= b.length; j++){
      const up = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j-1] + 1, diag + (a[i-1] === b[j-1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length];
}
function vxTokMatch(x, y){
  if(x === y) return true;
  const L = Math.max(x.length, y.length);
  if(L < 5 || Math.abs(x.length - y.length) > 2) return false;
  const d = vxEdit(x, y);
  return d <= (L >= 8 ? 2 : 1) && 1 - d / L >= 0.75;
}
const VX_GENERIC_APT = new Set('le la les l un une de du des d et au aux villa appartement studio maison residence logement chez bungalow gite t1 t2 t3 t4 f1 f2 f3 loft duplex'.split(' '));
const VX_STOP = new Set(('le la les l un une des de du d et ou a au aux en dans sur sous pour par avec sans chez ce cet cette ces mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs je tu il elle on nous vous ils elles me te se moi toi lui eux y qui que quoi dont quel quels quelle quelles quand comment combien pourquoi est sont suis es sommes etes etait sera seront ai as avons avez ont avait aura fait faire fais peux peut peuvent veux veut voudrais pourrais dis dit donne montre merci bonjour salut alors donc puis aussi encore deja toujours jamais plus moins tres trop bien mal tout tous toute toutes rien plusieurs autre autres meme ca cela ceci voici voila ici pas ne non oui si mais car comme entre vers jusqu depuis avant apres pendant ' +
  'reservation reservations client clients sejour sejours logement logements appartement appartements villa studio maison arrivee arrivees arrive arrivent depart departs libre libres disponible disponibles occupe occupes occupation taux menage menages agenda evenement evenements gagne gagner gagnes revenus commission commissions option options prochain prochaine prochains prochaines dernier derniere demain hier aujourd hui semaine mois annee jour jours liste lister affiche afficher cherche chercher recherche rechercher retrouve retrouver trouve trouver numero telephone prix montant total nuits nuit personnes adultes enfants bebes statut origine source plateforme dossier fiche madame monsieur mme mlle quest jai cest').split(' '));

function vxFindApts(t){
  const words = t.split(' '), padded = ' ' + t + ' ';
  const cand = apartments.filter(a => a && a.name).map(a => {
    const n = vxNorm(a.name);
    return { a, n, toks: n.split(' ').filter(w => w && !VX_GENERIC_APT.has(w) && !/^\d+$/.test(w)) };
  }).filter(c => c.n);
  const res = [];
  cand.forEach(c => {
    if(padded.includes(' ' + c.n + ' ')){ res.push({ a:c.a, score:1 }); return; }
    if(!c.toks.length) return;
    const matched = c.toks.filter(tk => words.some(w => vxTokMatch(tk, w)));
    if(matched.length === c.toks.length){ res.push({ a:c.a, score:0.95 }); return; }
    if(matched.length){
      const distinct = matched.some(tk => !cand.some(o => o !== c && o.toks.includes(tk)));
      if(distinct) res.push({ a:c.a, score:0.6 * matched.length / c.toks.length });
    }
  });
  const best = Math.max(0, ...res.map(r => r.score));
  return res.filter(r => r.score >= best - 0.01 || r.score >= 0.9).map(r => r.a);
}
function vxFindClients(t){
  const words = t.split(' ').filter(w => w.length >= 3 && !VX_STOP.has(w) && !/^\d+$/.test(w));
  const padded = ' ' + t + ' ', byName = new Map();
  bookings.forEach(b => {
    if(!b || !b.client) return;
    const n = vxNorm(b.client);
    if(n.replace(/ /g,'').length < 3) return;
    let rec = byName.get(n);
    if(rec === undefined){
      const ctoks = n.split(' ').filter(w => w.length >= 3 && !VX_STOP.has(w));
      const full = padded.includes(' ' + n + ' ');
      let hits = 0;
      ctoks.forEach(ct => { if(words.some(w => vxTokMatch(ct, w))) hits++; });
      rec = (full || hits > 0) ? { name:b.client, n, hits:full ? Math.max(hits, 2) : hits, total:ctoks.length, exactHit: ctoks.some(ct => words.includes(ct)), longHit: ctoks.some(ct => (ct.length >= 5 && words.includes(ct)) || (ct.length >= 7 && words.some(w => vxTokMatch(ct, w)))), strong: full || hits >= 2 || (ctoks.length === 1 && hits === 1 && ctoks[0].length >= 5 && words.length <= 3), bookings:[] } : null;
      byName.set(n, rec);
    }
    if(rec) rec.bookings.push(b);
  });
  return [...byName.values()].filter(Boolean).sort((a, b) => (b.strong - a.strong) || (b.hits - a.hits));
}

/* ---------- Lexique des intentions ---------- */
const VX_RE = {
  greet: /^(?:bonjour|bonsoir|salut|coucou|hello|hey|allo|yo)\b/,
  thanks: /\b(?:merci|parfait|genial|nickel|excellent|bravo|impeccable|formidable|super|top|tres bien|c est bon|cest bon)\b/,
  bye: /\b(?:au revoir|a plus|a bientot|bonne nuit|ciao|a tout a l heure|bonne (?:journee|soiree))\b/,
  help: /\b(?:aide|aidez moi|que sais tu|que peux tu|tu sais faire|tu peux faire|sais tu faire|quest ce que tu (?:sais|peux)|comment (?:ca marche|t utiliser|utiliser)|exemples?|mode d emploi|tu fais quoi|fonctionnalites|commandes|quelles questions)\b/,
  whoami: /\b(?:qui es tu|tu es qui|comment tu t appelles|ton nom|tu t appelles)\b/,
  dateq: /\b(?:quel jour (?:on est|sommes)|on est quel jour|quelle date|quelle heure (?:est il|il est)|il est quelle heure|l heure qu il est|la date d aujourd hui|on est le combien|quel jour est on)\b/,
  repeat: /\b(?:repete|repeter|redis|redire|encore une fois|je n ai pas (?:compris|entendu)|j ai pas compris|pas compris)\b/,
  more: /^(?:et )?(?:plus de details|plus de detail|detaille\w*|developpe\w*|en detail|dis m en plus|lesquels|lesquelles|liste complete|toute la liste|montre tout|affiche tout|voir tout|tous|toutes|la liste|et apres|la suite|suite|continue)\b/,
  follow: /^(?:et|pareil|meme chose|idem|aussi|alors|et si|et pour|et en|et le|et la|et les|et celui|et celle|ceux|celle)\b/,
  arr: /\b(?:arriv\w*|checkin|entrees?|entrent|debarqu\w*|atterri\w*|accueil des voyageurs|remise des cles|prise des cles|nouveaux? (?:voyageurs?|clients?|locataires?|vacanciers?|arrivants?)|qui (?:vient|viennent))\b/,
  dep: /\b(?:depart\w*|checkout|sortie|sortent|sortir|quitt\w*|liber\w*|repart(?:ent|ir|ira|iront)?|partent|partira\w*|part|partir|rendre les cles|restitution des cles|fin de sejour)\b/,
  moves: /\b(?:mouvements?|rotations?|turn ?over|changements? de (?:locataires?|clients?|voyageurs?)|va et vient|ca bouge|noria)\b/,
  free: /\b(?:libres?|disponibles?|disponibilites?|vacants?|vides?|inoccupes?|louables?|reservables?|creux|trous?|sans reservations?|pas (?:occupes?|reserves?|loues?)|non (?:occupes?|reserves?|loues?)|reste t il|reste de la place|il reste|de la place|peut on (?:louer|reserver)|puis je (?:louer|reserver)|je peux (?:louer|reserver)|possible de (?:louer|reserver)|on peut (?:louer|reserver)|periodes? (?:libres?|vides?)|quand (?:est|sera) (?:il|elle))\b/,
  occ: /\b(?:taux (?:d |de )?(?:occupation|remplissage)|occupation|remplissage|rempli\w*|pourcentage d occupation)\b/,
  money: /\b(?:gagn\w*|gains?|revenus?|chiffre d affaires|commissions?|benefices?|rapport\w*|touch\w*|encaiss\w*|recettes?|marges?|resultats?|rentabilite|rentables?|combien d argent|mes sous|performances?)\b/,
  opt: /\b(?:options?|en attente|a confirmer|pas (?:encore )?confirm\w*|non confirm\w*|pre ?reservations?|provisoires?|en suspens|a valider|non valid\w*|sans confirmation)\b/,
  unpaid: /\b(?:en attente de (?:paiement|reglement)|factures? (?:en attente|impayee\w*|a payer|non payee\w*)|impaye\w*|reste a payer|restant (?:du|a payer)|reliquat|soldes?|doit|doivent|redevable|pas (?:encore )?(?:paye\w*|regle\w*)|non (?:paye\w*|regle\w*)|n a pas paye|paiements? (?:en attente|manquants?|restants?)|a regler|a encaisser|relanc\w*|retard de paiement|me doit\w*|a payer)\b/,
  deposit: /\b(?:acomptes?|arrhes|avances?|versements?)\b/,
  clean: /\b(?:menages?|nettoy\w*|nettoie\w*|remise en etat|lessive|linge|draps|blanchisserie|femme de menage|preparer? le logement)\b/,
  agenda: /\b(?:agenda|evenements?|rendez ?vous|rdv|taches?|a faire|programme|planning|prevu\w*|planifie\w*|calendrier|emploi du temps|interventions?|maintenance|entretien|reparations?|travaux|visites?|plombier|electricien|artisans?|rappels?|ma journee|ma semaine|jai quoi|jai des|jai quelque chose|rien de prevu|quoi de prevu|mon programme)\b/,
  who: /\b(?:occupee?s?|qui (?:est|sont|sera\w*|serait|loge\w*|habite\w*|occupe\w*|dort\w*|sejourne\w*|se trouve\w*)|qui y a|y a t il quelqu un|occupants?|loges?|heberges?|presents?|sur place|en sejour|sejours? en cours|en cours)\b/,
  count: /\b(?:combien|nombre|total|compte\w*|statistiques?|stats?|moyenne|moyen\w*|plus (?:long|court|gros|petit|cher)\w*|meilleur\w*|pire|repartition|classement|palmares|top|record)\b/,
  nextOne: /\b(?:prochain|prochaine|premier|premiere|suivant|suivante)\s+(?:reservation|client|sejour|arrivee|depart|voyageur|locataire|vacancier)\b/,
  prevOne: /\b(?:dernier|derniere|precedent|precedente)\s+(?:reservation|client|sejour|arrivee|depart|voyageur|locataire|vacancier)\b/,
  clientCue: /\b(?:client\w*|monsieur|madame|mme|mr|mlle|famille|locataire|voyageur|vacancier|dossier|fiche|au nom de|reservation (?:de|du|au nom)|sejour (?:de|du)|chez)\b/,
  pronoun: /\b(?:il|elle|lui|son|sa|ses|leur|leurs|eux|ils|elles|ce client|cette reservation|ce sejour|cette personne|ce dossier)\b/,
  aptField: /\b(?:proprietaire|bailleur|mandant|commission|pourcentage|capacite|couchages|chambres?|adresse|commune|ville|quartier|secteur|type de logement|duree du menage|temps de menage|accueill\w*|accueille)\b/,
  statsKw: /\b(?:repartition|par plateforme|par origine|par source|par canal|plateformes?|d ou viennent|provenance|canaux)\b/,
  bestKw: /\b(?:meilleur mois|mois (?:le )?plus (?:charge|rentable|occupe|rempli)|plus gros mois|meilleur\w* (?:logement|appartement|bien|villa)|(?:logement|appartement|bien|villa)\b.*\b(?:rapporte(?: le)? plus|plus rentable|mieux occupe|plus occupe|plus rempli|plus demande|meilleur))\b/,
  missing: /\b(?:informations? manquantes?|donnees? manquantes?|incomplet\w*|a completer|non renseigne\w*|pas renseigne\w*|sans telephone|sans numero|sans montant|sans tarif|sans prix|sans heure|sans vol|sans logement|sans acompte|sans adresse|pas de telephone|pas de numero|pas de montant|pas de tarif|pas de prix|pas d acompte|n a pas de telephone|n a pas de numero)\b/,
  conflicts: /\b(?:conflits?|chevauchements?|double reservations?|doublons? de reservations?|reservations? en meme temps|dates? qui se chevauchent)\b/,
  brief: /\b(?:resume|bilan|point sur|quoi de neuf|du nouveau|que se passe|quoi se passe|situation|vue d ensemble|synthese|recap\w*|programme du jour|journee)\b/,
  booking: /\b(?:reservations?|sejours?|bookings?|dossiers?|locations?|clients?|voyageurs?|locataires?|vacanciers?)\b/,
  apt: /\b(?:logements?|appartements?|villas?|studios?|maisons?|biens?|proprietes?|hebergements?|residences?|bungalows?|gites?)\b/,
  services: /\b(?:prestations?|services?|supplements?|extras?|navettes?|petit dejeuner)\b/,
  flights: /\b(?:vols?|avions?|aeroport|atterri\w*|aerien|pointe a pitre|numero de vol)\b/,
  babies: /\b(?:bebes?|lits? bebe|lit parapluie|chaise haute|nourrissons?|tout petits?|enfants?)\b/,
  startsQ: /^(?:et )?(?:qui|quel|quels|quelle|quelles|combien|quand|ou|comment|pourquoi|est ce|est il|est elle|sont ils|y a t il|a t il|a t elle|ai je|a t on|reste t il|lequel|lesquels|laquelle|lesquelles|quest ce|jai|cest quoi|c est quoi)\b/,
  anyQ: /\b(?:qui|quel|quels|quelle|quelles|combien|quand|est ce que|est ce qu|y a t il|ai je|reste t il|lequel|lesquels|laquelle|lesquelles)\b/,
};
const VX_CMD = 'ajoute|ajouter|rajoute|rajouter|cree|creer|enregistre|enregistrer|saisis|saisir|inscris|inscrire|programme|programmer|planifie|planifier|prevois|prevoir|reserve|reserver|bloque|bloquer|modifie|modifier|change|changer|corrige|corriger|rectifie|rectifier|decale|decaler|deplace|deplacer|reporte|reporter|prolonge|prolonger|raccourcis|raccourcir|ecourte|ecourter|annule|annuler|supprime|supprimer|efface|effacer|retire|retirer|enleve|enlever|mets|met|mettre|passe|passer|marque|marquer|note|noter|renomme|renommer|remplace|remplacer|ajuste|ajuster|actualise|actualiser|complete|completer|renseigne|renseigner|confirme|confirmer|valide|valider|duplique|dupliquer|ouvre|ouvrir|attribue|attribuer|associe|associer|affecte|affecter|reaffecte|reaffecter|transfere|transferer|reprogramme|reprogrammer|avance|avancer|retarde|retarder|augmente|augmenter|diminue|diminuer';
const VX_CMD_LEAD = new RegExp('^(?:(?:alors|bon|ok|et|donc|peux tu|pouvez vous|pourrais tu|pourriez vous|tu peux|vous pouvez|je veux|je voudrais|j aimerais|il faut|il faudrait|n oublie pas de|merci de|essaie de|vas y|allez|s il te plait|rappelle moi de)\\s+)*(?:' + VX_CMD + ')\\b');
const VX_CMD_ANY = /\b(?:ajoute|ajouter|rajoute|cree|creer|supprime|supprimer|efface|effacer|modifie|modifier|annule|annuler|decale|decaler|deplace|deplacer|prolonge|prolonger|enregistre|enregistrer|raccourcis|ecourte|attribue|attribuer|associe|associer|affecte|affecter|reaffecte|reaffecter|transfere|transferer|reprogramme|reprogrammer|avance|avancer|retarde|retarder|augmente|augmenter|diminue|diminuer)\b/;

const VX_SOURCES = [['airbnb', /\bairbnb\b/], ['booking', /\bbooking\b/], ['direct', /\b(?:directes?|en direct|sans plateforme|sans intermediaire)\b/]];
const VX_STATUS_WORDS = [
  ['option', /\b(?:options?|en option|pre ?reservations?|provisoires?)\b/],
  ['arrhes', /\b(?:arrhes|acomptes?|avances?)\b/],
  ['paye', /\b(?:payee?s?|soldee?s?|reglee?s?|confirmee?s?|validee?s?)\b/],
  ['annulation', /\b(?:annulee?s?|annulations?|annul\w*)\b/],
  ['indisponible', /\b(?:indisponibles?|bloquee?s?|blocages?)\b/],
  ['nemeconcerne', /\b(?:ne me concerne pas|hors perimetre)\b/],
];
const VX_CATEGORIES = [
  ['menage', /\b(?:menages?|nettoy\w*|linge|draps)\b/],
  ['maintenance', /\b(?:maintenance|entretien|reparations?|plombier|electricien|panne|fuite|travaux|depannage|artisans?|piscine|jardin|climatisation)\b/],
  ['proprietaire', /\b(?:proprietaires?|proprio\w*|bailleurs?)\b/],
  ['administratif', /\b(?:administratif\w*|admin|papiers?|impots|declarations?|comptabilite|comptable)\b/],
  ['personnel', /\b(?:personnels?|perso|personnel)\b/],
];

/* ---------- Extraction des « features » d'une phrase ---------- */
function vxFeatures(phrase){
  const raw = String(phrase || '');
  const t = vxPrep(raw);
  const F = { raw, t, words: t ? t.split(' ') : [] };
  F.q = raw.indexOf('?') >= 0 || VX_RE.startsQ.test(t) || VX_RE.anyQ.test(t);
  F.apts = t ? vxFindApts(t) : [];
  F.perApt = /\bpar (?:logement|appartement|bien|villa)\b|\bchaque (?:logement|appartement|bien)\b|\btous les (?:logements|appartements|biens)\b|\bdetail par\b/.test(t);
  F.source = (VX_SOURCES.find(([, re]) => re.test(t)) || [])[0] || null;
  F.status = (VX_STATUS_WORDS.find(([, re]) => re.test(t)) || [])[0] || null;
  F.category = (VX_CATEGORIES.find(([, re]) => re.test(t)) || [])[0] || null;
  F.verbose = /\b(?:detail\w*|complet\w*|tout|toutes|tous|en entier|liste)\b/.test(t) && !/\btous les (?:logements|appartements)\b/.test(t);
  const memo = {};
  F.period = pref => { const k = pref || 'auto'; if(!(k in memo)) memo[k] = vxPeriod(t, pref); return memo[k]; };
  F.clients = null;
  F.getClients = () => F.clients || (F.clients = vxFindClients(t));
  return F;
}

/* ---------- Calculs réutilisables ---------- */
function vxOccupiedNights(aptId, start, end){
  const n = Math.max(0, Math.round((utcVal(end) - utcVal(start)) / 86400000));
  const intervals = bookings
    .filter(b => String(b.apartmentId) === String(aptId) && vxBlocking(b) && vxOverlap(b, start, end))
    .map(b => ({
      start: b.checkin < start ? start : b.checkin,
      end: b.checkout > end ? end : b.checkout
    }))
    .filter(x => x.start < x.end)
    .sort((a,b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  // Fusionner les périodes qui se chevauchent pour ne jamais compter deux fois
  // une même nuit lorsqu'il existe un conflit de réservations.
  let used = 0, cursor = null;
  intervals.forEach(x => {
    if(cursor === null){ cursor = { start:x.start, end:x.end }; return; }
    if(x.start <= cursor.end){
      if(x.end > cursor.end) cursor.end = x.end;
    }else{
      used += Math.max(0, Math.round((utcVal(cursor.end)-utcVal(cursor.start))/86400000));
      cursor = { start:x.start, end:x.end };
    }
  });
  if(cursor) used += Math.max(0, Math.round((utcVal(cursor.end)-utcVal(cursor.start))/86400000));
  return { used: Math.min(n, used), n };
}
function vxRevenue(start, end, aptSet, source){
  let com = 0, serv = 0, pend = 0, gross = 0, count = 0;
  bookings.forEach(b => {
    if(!b || !(b.checkin >= start && b.checkin < end)) return;
    if(aptSet && !aptSet.has(String(b.apartmentId))) return;
    if(source && b.source !== source) return;
    if(['arrhes','paye'].includes(b.status)) com += getCommissionAmount(b) || 0;
    if(b.status === 'option') pend += getCommissionAmount(b) || 0;
    if(b.status !== 'annulation') serv += getServicesTotal(b) || 0;
    if(vxActive(b)){ count++; if(b.total != null) gross += Number(b.total) || 0; }
  });
  if(!source) apartments.forEach(apt => { if(!aptSet || aptSet.has(String(apt.id))) serv += getGlobalServicesTotal(apt, start, end) || 0; });
  return { com, serv, pend, gross, count, total: com + serv };
}
function vxFreeGaps(aptId, fromISO, horizonDays){
  const limit = addDaysISO(fromISO, horizonDays || 400);
  const list = bookings.filter(b => String(b.apartmentId) === String(aptId) && vxBlocking(b) && b.checkout > fromISO && b.checkin < limit)
    .sort((a, b) => a.checkin.localeCompare(b.checkin));
  const gaps = []; let cursor = fromISO;
  list.forEach(b => {
    if(b.checkin > cursor) gaps.push({ start: cursor, end: b.checkin });
    if(b.checkout > cursor) cursor = b.checkout;
  });
  gaps.push({ start: cursor, end: null });
  return { gaps, current: list.find(b => b.checkin <= fromISO && b.checkout > fromISO) || null };
}

const VX_STATUS_ADJ = { option:['en option','en option'], arrhes:['avec arrhes','avec arrhes'], paye:['payée','payées'], annulation:['annulée','annulées'], indisponible:['indisponible','indisponibles'], nemeconcerne:['hors périmètre','hors périmètre'] };
const vxStatusAdj = (k, n) => (VX_STATUS_ADJ[k] || [k, k])[n > 1 ? 1 : 0];

/* ---------- Fabrication des réponses ---------- */
function vxR(text, o){ o = o || {}; return { text, items:o.items || [], speech:o.speech || null, chips:o.chips || [], intent:o.intent || null, tone:o.tone || 'info', more:o.more || 0 }; }
function vxLimit(F){ return F && F.verbose ? 30 : 8; }
function vxSay(arr, fn, max){
  const n = arr.length, shown = arr.slice(0, max || 4).map(fn);
  return vxList(shown) + (n > shown.length ? ' et ' + (n - shown.length) + ' autre' + (n - shown.length > 1 ? 's' : '') : '');
}
function vxBookingItem(b, extra){
  const n = vxNights(b);
  const parts = [vxAptName(b.apartmentId), n ? vxPlural(n, 'nuit') : null, vxGuests(b) ? vxPlural(vxGuests(b), 'voyageur') : null, extra].filter(Boolean);
  return { t: b.client || 'Client sans nom', s: parts.join(' • '), b: (b.checkin ? vxDateDay(b.checkin) : 'arrivée manquante') + ' → ' + (b.checkout ? vxDateDay(b.checkout) : 'départ manquant'), c: b.status };
}
function vxItems(list, fn, F, o){
  const max = (o && o.max) || vxLimit(F);
  const items = list.slice(0, max).map(fn);
  return { items, more: Math.max(0, list.length - items.length) };
}
function vxPeriodOr(F, prefer, fallbackDays, fallbackLabel){
  const p = F.period(prefer);
  if(p) return p;
  const today = todayISO();
  return { start: today, end: addDaysISO(today, fallbackDays), label: fallbackLabel, kind: 'range', rolling: true, implicit: true };
}
const VX_CHIPS = {
  arr: ['Et les départs ?', 'Les vols à l’arrivée', 'Plus de détails'],
  dep: ['Et les arrivées ?', 'Quels ménages sont à faire ?', 'Plus de détails'],
  free: ['Et le mois prochain ?', 'Quand est-ce libre ?', 'Taux d’occupation'],
  occ: ['Et le mois dernier ?', 'Par logement', 'Combien ai-je gagné ?'],
  money: ['Et le mois dernier ?', 'Par logement', 'Taux d’occupation'],
  who: ['Quelles sont les arrivées demain ?', 'Quels ménages sont à faire ?'],
  client: ['Son téléphone ?', 'Combien doit-il ?', 'Quand part-il ?'],
  agenda: ['Et demain ?', 'Quels ménages sont à faire ?'],
  options: ['Qui n’a pas encore payé ?', 'Prochaines arrivées'],
  unpaid: ['Quelles réservations sont en option ?', 'Prochaines arrivées'],
};

/* ====================== LES INTENTIONS ====================== */
const VXH = {};

VXH.greet = F => {
  const today = todayISO();
  const arr = bookings.filter(b => vxActive(b) && b.checkin === today).length;
  const dep = bookings.filter(b => vxActive(b) && b.checkout === today).length;
  const here = apartments.filter(a => bookings.some(b => String(b.apartmentId) === String(a.id) && vxBlocking(b) && b.status !== 'indisponible' && b.checkin <= today && b.checkout > today)).length;
  const hour = new Date().getHours();
  const hello = /\bbonsoir\b/.test(F.t) ? 'Bonsoir' : /\b(?:salut|coucou|hello|hey|yo)\b/.test(F.t) ? 'Salut' : (hour >= 18 || hour < 5) && !/\bbonjour\b/.test(F.t) ? 'Bonsoir' : 'Bonjour';
  const bits = [];
  if(arr) bits.push(vxPlural(arr, 'arrivée')); if(dep) bits.push(vxPlural(dep, 'départ'));
  if(here) bits.push(vxPlural(here, 'logement') + ' occupé' + (here > 1 ? 's' : ''));
  return vxR(hello + ' ! ' + (bits.length ? 'Aujourd’hui : ' + vxList(bits) + '.' : 'Rien de particulier aujourd’hui.') + ' Que veux-tu savoir ?', { intent:'greet', chips:['Résumé de la journée', 'Qui est là en ce moment ?', 'Prochaines arrivées'] });
};
VXH.thanks = () => vxR(['Avec plaisir !', 'De rien !', 'Toujours là si besoin.'][Math.floor(Math.random() * 3)], { intent:'thanks' });
VXH.bye = () => vxR('À bientôt !', { intent:'bye' });VXH.whoami = () => vxR('Je suis l’assistant de ta conciergerie : je réponds à tes questions sur les réservations, les logements, l’Agenda et les revenus, et je prépare les créations ou modifications à valider.', { intent:'whoami' });
VXH.dateq = () => {
  const today = todayISO(), now = new Date();
  return vxR('Nous sommes ' + VX_DAYS_FR[vxDow(today)] + ' ' + vxDateLong(today) + ', il est ' + now.getHours() + ' h ' + String(now.getMinutes()).padStart(2,'0') + '.', { intent:'dateq' });
};
VXH.help = () => vxR('Je peux consulter ton planning et préparer des actions dans l’application :', {
  intent:'help',
  items: [
    { t:'Réservations', s:'Créer, retrouver, ouvrir, modifier, annuler ou supprimer après confirmation' },
    { t:'Fiches clients', s:'Téléphone, dates, logement, voyageurs, montant, acompte, solde, statut, vol, prestations et remarques' },
    { t:'Calendrier et disponibilités', s:'Qui est présent, dates libres, périodes occupées, prochaines disponibilités et conflits' },
    { t:'Arrivées et départs', s:'Aujourd’hui, demain, semaine, horaires, vols, voyageurs et équipements bébé' },
    { t:'Revenus et commissions', s:'Chiffre d’affaires, commissions, montants en attente, comparaisons par mois, année, logement ou plateforme' },
    { t:'Paiements', s:'Réservations en option, arrhes, soldes à encaisser, impayés et factures enregistrées' },
    { t:'Logements', s:'Consulter les fiches, propriétaires, communes, capacité, chambres, commissions et durée de ménage ; ajouter, modifier ou supprimer' },
    { t:'Agenda et interventions', s:'Créer, consulter, ouvrir, modifier ou supprimer un événement : ménage, linge, maintenance, visite, remise de clés, tâche ou rappel' },
    { t:'Prestations et services', s:'Retrouver les prestations ajoutées aux séjours et les services enregistrés par logement' },
    { t:'Statistiques', s:'Taux d’occupation, nuitées, durée moyenne, voyageurs, classement des logements, meilleurs mois et répartition des plateformes' },
    { t:'Contrôle du planning', s:'Détecter les chevauchements de réservations et les fiches incomplètes : coordonnées manquantes, montants, acomptes, horaires ou vols' },
    { t:'Demandes naturelles', s:'Tu peux parler normalement, corriger une information, préciser « et demain ? », « pour ce logement ? » ou « plus de détails »' },
    { t:'Accès direct', s:'« Ouvre la fiche de Dupont », « nouvelle réservation », « ouvre l’Agenda » ou « ouvre les logements »' },
  ],
  chips:['Résumé de la journée','Qui n’a pas encore payé ?','Quand est-ce libre ?','Nouvelle réservation','Que sais-tu faire ?'],
  speech:'Je peux gérer les réservations, les clients, les logements, le calendrier, les disponibilités, les arrivées, les départs, les revenus, les commissions, les paiements, l’Agenda, les ménages, les prestations et les statistiques. Je peux aussi ouvrir directement une fiche ou préparer un formulaire. Les changements doivent être vérifiés et enregistrés par toi.'
});
VXH.repeat = () => vxCtx.result ? vxCtx.result : vxR('Je n’ai encore rien dit. Pose-moi une question !', { intent:'repeat' });

/* --- Qui est là (à une date) --- */
VXH.who = F => {
  const p = F.period('future'), day = p && (p.kind === 'day') ? p.start : todayISO();
  const list = F.apts.length ? F.apts : apartments;
  if(!list.length) return vxR('Aucun logement enregistré.', { intent:'who' });
  const rows = list.map(a => {
    const cur = bookings.filter(b => String(b.apartmentId) === String(a.id) && vxBlocking(b) && b.checkin <= day && b.checkout > day).sort((x, y) => x.checkout.localeCompare(y.checkout))[0];
    return { a, cur };
  });
  const when = day === todayISO() ? 'en ce moment' : vxDayLabel(day);
  const items = rows.map(({ a, cur }) => !cur ? { t:a.name, s:'Libre', b:'libre', c:'libre' }
    : cur.status === 'indisponible' ? { t:a.name, s:'Indisponible jusqu’au ' + vxDateLong(cur.checkout), b:'indisponible', c:'indisponible' }
    : { t:a.name, s:(cur.client || 'Client non renseigné') + (cur.status === 'option' ? ' (option)' : '') + ' • départ ' + vxDayLabel(cur.checkout), b:vxGuests(cur) ? vxPlural(vxGuests(cur), 'voyageur') : '', c:cur.status });
  const occ = rows.filter(r => r.cur && r.cur.status !== 'indisponible'), free = rows.filter(r => !r.cur);
  const speech = (occ.length ? 'Occupés ' + when + ' : ' + vxSay(occ, r => r.a.name + ' par ' + (r.cur.client || 'un client'), 5) + '. ' : 'Personne ' + when + '. ') + (free.length ? 'Libres : ' + vxSay(free, r => r.a.name, 5) + '.' : '');
  return vxR(occ.length + ' logement' + (occ.length > 1 ? 's' : '') + ' occupé' + (occ.length > 1 ? 's' : '') + ' sur ' + rows.length + ' ' + when + ' :', { intent:'who', items, speech, chips:VX_CHIPS.who });
};

/* --- Arrivées / départs / mouvements --- */
function vxMovements(F, kind){
  const p = vxPeriodOr(F, 'future', 8, 'les 7 prochains jours');
  const arrOk = kind !== 'dep', depOk = kind !== 'arr';
  const wantFlight = VX_RE.flights.test(F.t), wantBaby = VX_RE.babies.test(F.t) && /\b(?:bebes?|lits? bebe|chaise haute|nourrissons?)\b/.test(F.t);
  const rows = [];
  bookings.forEach(b => {
    if(!vxActive(b)) return;
    if(F.apts.length && !F.apts.some(a => String(a.id) === String(b.apartmentId))) return;
    if(F.source && b.source !== F.source) return;
    if(F.status && b.status !== F.status) return;
    if(arrOk && b.checkin >= p.start && b.checkin < p.end) rows.push({ b, type:'arr', date:b.checkin });
    if(depOk && b.checkout >= p.start && b.checkout < p.end) rows.push({ b, type:'dep', date:b.checkout });
  });
  let list = rows;
  if(wantFlight) list = list.filter(r => r.type === 'arr' && (r.b.flightNumber || r.b.flightTime));
  if(wantBaby) list = list.filter(r => Number(r.b.babies) > 0);
  list.sort((a, b) => a.date.localeCompare(b.date) || (a.type === 'dep' ? -1 : 1));
  const noun = kind === 'arr' ? 'arrivée' : kind === 'dep' ? 'départ' : 'mouvement';
  const where = F.apts.length ? ' (' + vxList(F.apts.map(a => a.name)) + ')' : '';
  const intent = kind === 'arr' ? 'arr' : kind === 'dep' ? 'dep' : 'moves';
  if(!list.length){
    const what = wantFlight ? 'Aucun vol renseigné pour les arrivées' : wantBaby ? 'Aucun bébé attendu' : 'Aucun' + (kind === 'arr' ? 'e arrivée' : kind === 'dep' ? ' départ' : ' mouvement');
    return vxR(what + ' ' + p.label + where + '.', { intent, chips:VX_CHIPS[intent] });
  }
  const guests = list.reduce((s, r) => s + vxGuests(r.b), 0);
  const head = (wantFlight ? 'Vols : ' : wantBaby ? 'Bébés attendus : ' : '') + vxPlural(list.length, noun, noun === 'mouvement' ? 'mouvements' : noun + 's') + ' ' + p.label + where + (guests && kind === 'arr' ? ' (' + vxPlural(guests, 'voyageur') + ')' : '') + ' :';
  const { items, more } = vxItems(list, r => {
    const extra = [];
    if(r.type === 'arr' && r.b.checkinTime) extra.push('arrivée ' + r.b.checkinTime);
    if(r.type === 'dep' && r.b.checkoutTime) extra.push('départ ' + r.b.checkoutTime);
    if(r.type === 'arr' && (r.b.flightNumber || r.b.flightTime)) extra.push('vol ' + [r.b.flightNumber, r.b.flightTime].filter(Boolean).join(' '));
    if(Number(r.b.babies) > 0) extra.push(vxPlural(Number(r.b.babies), 'bébé'));
    const it = vxBookingItem(r.b, extra.join(' • '));
    it.b = (kind === 'both' ? (r.type === 'arr' ? 'Arrivée · ' : 'Départ · ') : '') + vxDayLabel(r.date);
    return it;
  }, F);
  const speech = head.replace(/ :$/, ' : ') + vxSay(list, r => (r.b.client || 'client sans nom') + ' à ' + vxAptName(r.b.apartmentId) + (p.kind !== 'day' ? ' ' + vxDayLabel(r.date) : '') + (kind === 'both' ? (r.type === 'arr' ? ', arrivée' : ', départ') : '') + (wantFlight && r.b.flightTime ? ', vol à ' + r.b.flightTime : ''), F.verbose ? 8 : 4) + '.';
  return vxR(head, { intent, items, more, speech, chips:VX_CHIPS[intent] || [] });
}
VXH.arr = F => vxMovements(F, 'arr');
VXH.dep = F => vxMovements(F, 'dep');
VXH.moves = F => vxMovements(F, 'both');

/* --- Disponibilités --- */
VXH.free = F => {
  const today = todayISO();
  // « Quand est-ce libre ? » / prochaine disponibilité
  if(/\b(?:quand|prochaine?s? (?:disponibilites?|dispo\w*|creneau\w*|periode\w*)|a partir de quand|jusqu a quand|premiere? (?:date|dispo\w*))\b/.test(F.t) && !F.period('future')){
    const list = F.apts.length ? F.apts : apartments;
    const items = list.map(a => {
      const { gaps, current } = vxFreeGaps(a.id, today, 400);
      const g = gaps[0];
      if(!g) return { t:a.name, s:'Aucune période libre trouvée' };
      const len = g.end ? nightsBetween(g.start, g.end) : null;
      const s = (current ? 'Occupé jusqu’au ' + vxDateLong(current.checkout) + '. ' : '') + (g.start === today ? 'Libre dès maintenant' : 'Libre à partir du ' + vxDateLong(g.start)) + (g.end ? ' jusqu’au ' + vxDateLong(g.end) + ' (' + vxPlural(len, 'nuit') + ')' : ' sans limite connue');
      return { t:a.name, s, b: g.start === today ? 'libre' : vxDayLabel(g.start), c: g.start === today ? 'libre' : 'option' };
    });
    const speech = vxSay(list.map((a, i) => ({ a, it: items[i] })), x => x.a.name + ' : ' + x.it.s.replace(/\.$/, ''), 3) + '.';
    return vxR('Prochaines disponibilités :', { intent:'free', items, speech, chips:VX_CHIPS.free });
  }
  const p = vxPeriodOr(F, 'future', 1, 'ce soir');
  if(p.implicit) { p.label = 'ce soir'; }
  const isStay = p.kind === 'stay';
  let start = p.start; const end = isStay ? p.stayEnd : p.end;
  if(!isStay && p.start < today && p.end > today){ start = today; if(p.kind === 'month') p.label = 'd’ici la fin de ' + VX_MONTHS_FR[p.month]; }
  const nights = Math.max(1, nightsBetween(start, end));
  const lab = isStay ? p.label : (p.kind === 'day' ? 'la nuit ' + (p.start === today ? 'prochaine' : 'du ' + vxDateLong(p.start)) : p.label);

  // Un ou plusieurs logements ciblés
  if(F.apts.length){
    const items = [], spoken = [];
    F.apts.forEach(a => {
      const conflicts = bookings.filter(b => String(b.apartmentId) === String(a.id) && vxBlocking(b) && vxOverlap(b, start, end)).sort((x, y) => x.checkin.localeCompare(y.checkin));
      if(!conflicts.length){
        items.push({ t:a.name, s:'Libre ' + (p.kind === 'day' ? lab : p.label) + ' (' + vxPlural(nights, 'nuit') + ')', b:'libre', c:'libre' });
        spoken.push(a.name + ' est libre ' + (p.kind === 'day' ? lab : p.label));
      }else{
        const usedN = vxOccupiedNights(a.id, start, end).used, freeN = nights - usedN;
        const c = conflicts[0];
        items.push({ t:a.name, s: (freeN > 0 ? 'Partiellement libre (' + vxPlural(freeN, 'nuit') + ' sur ' + nights + ')' : 'Pas libre') + ' • ' + (c.client || 'réservation') + ' du ' + vxDateLong(c.checkin) + ' au ' + vxDateLong(c.checkout) + (c.status === 'option' ? ' (option)' : ''), b: freeN > 0 ? 'partiel' : 'occupé', c: freeN > 0 ? 'option' : 'paye' });
        spoken.push(a.name + (freeN > 0 ? ' est partiellement libre, ' + vxPlural(freeN, 'nuit') + ' sur ' + nights : ' n’est pas libre') + ', occupé par ' + (c.client || 'une réservation') + ' du ' + vxDateLong(c.checkin) + ' au ' + vxDateLong(c.checkout));
      }
    });
    return vxR((F.apts.length === 1 ? items[0].s.startsWith('Libre') ? 'Oui, ' + F.apts[0].name + ' est libre ' : 'Non, ' : 'Disponibilités ') + (F.apts.length === 1 ? (items[0].s.startsWith('Libre') ? (p.kind === 'day' ? lab : p.label) + '.' : F.apts[0].name + ' n’est pas entièrement libre ' + (p.kind === 'day' ? lab : p.label) + '.') : (p.kind === 'day' ? lab : p.label) + ' :'), { intent:'free', items: F.apts.length === 1 && items[0].s.startsWith('Libre') ? [] : items, speech: spoken.join('. ') + '.', chips:VX_CHIPS.free });
  }
  // Tous les logements
  const full = [], partial = [], busy = [];
  apartments.forEach(a => {
    const { used, n } = vxOccupiedNights(a.id, start, end);
    if(used === 0) full.push(a); else if(used < n) partial.push({ a, free: n - used }); else busy.push(a);
  });
  const items = [];
  full.forEach(a => items.push({ t:a.name, s:'Libre ' + (p.kind === 'day' ? '' : 'toute la période'), b:'libre', c:'libre' }));
  partial.forEach(x => items.push({ t:x.a.name, s:vxPlural(x.free, 'nuit') + ' libre' + (x.free > 1 ? 's' : ''), b:'partiel', c:'option' }));
  const head = full.length ? vxPlural(full.length, 'logement') + ' libre' + (full.length > 1 ? 's' : '') + ' ' + lab + ' :' : 'Aucun logement n’est libre ' + (p.kind === 'day' ? lab : 'sur toute la période (' + p.label + ')') + (partial.length ? ', mais certains le sont en partie :' : '.');
  const speech = (full.length ? 'Libres ' + lab + ' : ' + vxSay(full, a => a.name, 6) + '.' : 'Aucun logement n’est libre ' + (p.kind === 'day' ? lab : 'sur toute la période') + '.') + (partial.length ? ' Partiellement libres : ' + vxSay(partial, x => x.a.name + ', ' + vxPlural(x.free, 'nuit'), 4) + '.' : '');
  return vxR(head, { intent:'free', items: items.length ? items : [], speech, chips:VX_CHIPS.free });
};

/* --- Taux d'occupation --- */
VXH.occ = F => {
  const p = vxPeriodOr(F, 'past', 0, '') ;
  let start, end, label;
  if(p.implicit){ const t0 = todayISO(), y = vxYearOf(t0), m = parseISO(t0).m; start = toISO(y, m, 1); end = addDaysISO(start, daysInMonth(y, m)); label = vxMonthLabel(y, m); }
  else { start = p.start; end = p.end; label = p.name || p.label; }
  const list = F.apts.length ? F.apts : apartments;
  if(!list.length) return vxR('Aucun logement enregistré.', { intent:'occ' });
  const per = list.map(a => ({ a, ...vxOccupiedNights(a.id, start, end) }));
  const used = per.reduce((s, x) => s + x.used, 0), total = per.reduce((s, x) => s + x.n, 0);
  const rate = total ? Math.round(used / total * 100) : 0;
  let items = [];
  if(p.kind === 'year' || (p.kind === 'range' && nightsBetween(start, end) > 70)){
    // détail mensuel
    const y0 = parseISO(start);
    for(let k = 0; k < 14; k++){
      const d0 = new Date(Date.UTC(y0.y, y0.m + k, 1)), ms = toISO(d0.getUTCFullYear(), d0.getUTCMonth(), 1);
      if(ms >= end) break;
      const me = toISO(d0.getUTCMonth() === 11 ? d0.getUTCFullYear() + 1 : d0.getUTCFullYear(), (d0.getUTCMonth() + 1) % 12, 1);
      const agg = list.reduce((s, a) => { const o = vxOccupiedNights(a.id, ms < start ? start : ms, me > end ? end : me); return { used: s.used + o.used, n: s.n + o.n }; }, { used:0, n:0 });
      if(agg.n && (agg.used || ms >= todayISO())) items.push({ t: vxCap(VX_MONTHS_FR[d0.getUTCMonth()]) + (d0.getUTCFullYear() !== vxYearOf(todayISO()) ? ' ' + d0.getUTCFullYear() : ''), s: agg.used + ' nuitées sur ' + agg.n, b: Math.round(agg.used / agg.n * 100) + ' %', c: agg.used / agg.n >= 0.6 ? 'paye' : agg.used / agg.n >= 0.3 ? 'option' : 'indisponible' });
    }
  }else if(list.length > 1 || F.perApt){
    items = per.map(x => ({ t:x.a.name, s:x.used + ' nuitées sur ' + x.n, b:(x.n ? Math.round(x.used / x.n * 100) : 0) + ' %', c: x.used / x.n >= 0.6 ? 'paye' : x.used / x.n >= 0.3 ? 'option' : 'indisponible' }));
  }
  const head = 'Taux d’occupation ' + (/^(?:du |de la|de l’|des |d’|le |les |à |pour |pendant |cet |cette |ce |aujourd|demain|hier|la |dans |il y a|jusqu|avant|après)/.test(label) ? '' : 'de ') + label + (F.apts.length ? ' (' + vxList(F.apts.map(a => a.name)) + ')' : '') + ' : ' + rate + ' % (' + used + ' nuitées sur ' + total + ').';
  return vxR(head, { intent:'occ', items, speech:'Taux d’occupation ' + (/^(?:du |de la|de l’|des |d’|le |les |à |pour |pendant |cet |cette |ce |aujourd|demain|hier|la |dans |il y a|jusqu|avant|après)/.test(label) ? '' : 'de ') + label + (F.apts.length ? ', ' + vxList(F.apts.map(a => a.name)) : '') + ' : ' + rate + ' pour cent.', chips:VX_CHIPS.occ });
};

/* --- Revenus --- */
VXH.money = F => {
  const p = vxPeriodOr(F, 'past', 0, '');
  const t0 = todayISO(), ty = vxYearOf(t0), tm = parseISO(t0).m;
  let start, end, label, prev = null;
  if(p.implicit){ start = toISO(ty, tm, 1); end = addDaysISO(start, daysInMonth(ty, tm)); label = vxMonthLabel(ty, tm); }
  else { start = p.start; end = p.end; label = p.name || p.label; }
  if(p.kind === 'month' || p.implicit){
    const y = parseISO(start).y, m = parseISO(start).m, py = m === 0 ? y - 1 : y, pm = (m + 11) % 12;
    prev = { start: toISO(py, pm, 1), end: start, label: vxMonthLabel(py, pm) };
  }
  const aptSet = F.apts.length ? new Set(F.apts.map(a => String(a.id))) : null;
  const r = vxRevenue(start, end, aptSet, F.source);
  const items = [
    { t:'Commissions encaissées', s:'Réservations « Arrhes payées » ou « Payé »', b:vxMoney(r.com) },
    { t:'Prestations', s:'Liées aux réservations et services généraux', b:vxMoney(r.serv) },
  ];
  if(r.pend) items.push({ t:'Commissions en option', s:'Pas encore comptées dans le total', b:vxMoney(r.pend), c:'option' });
  if(r.gross) items.push({ t:'Montant des séjours (brut)', s:vxPlural(r.count, 'réservation') + ' arrivant sur la période', b:vxMoney(r.gross) });
  if((list => list.length > 1)(F.apts.length ? F.apts : apartments) && (F.perApt || !F.apts.length)){
    (F.apts.length ? F.apts : apartments).forEach(a => { const x = vxRevenue(start, end, new Set([String(a.id)]), F.source); if(x.total || x.gross) items.push({ t:'· ' + a.name, s:'Commission + prestations', b:vxMoney(x.total) }); });
  }
  let cmp = '';
  if(prev){
    const pr = vxRevenue(prev.start, prev.end, aptSet, F.source);
    if(pr.total || r.total){ const d = Math.round((r.total - pr.total) * 100) / 100; cmp = ' ' + (d === 0 ? 'Identique à ' : d > 0 ? 'En hausse de ' + vxMoney(d) + ' par rapport à ' : 'En baisse de ' + vxMoney(-d) + ' par rapport à ') + prev.label + ' (' + vxMoney(pr.total) + ').'; }
  }
  const who = F.apts.length ? ' (' + vxList(F.apts.map(a => a.name)) + ')' : '';
  const src = F.source ? ' via ' + (SOURCES.find(s => s.key === F.source) || {}).label : '';
  const head = 'Pour ' + label + who + src + ' : ' + vxMoney(r.total) + ' au total (commissions ' + vxMoney(r.com) + ', prestations ' + vxMoney(r.serv) + ').' + cmp;
  return vxR(head, { intent:'money', items, speech:'Pour ' + label + (F.apts.length ? ', ' + vxList(F.apts.map(a => a.name)) : '') + src + ', tu as ' + vxMoney(r.total) + ' : ' + vxMoney(r.com) + ' de commissions et ' + vxMoney(r.serv) + ' de prestations.' + cmp, chips:VX_CHIPS.money });
};

/* --- Options (réservations à confirmer) --- */
VXH.opts = F => {
  const today = todayISO(), p = F.period('future');
  let list = bookings.filter(b => b.status === 'option' && b.checkout && b.checkout >= today);
  if(p) list = list.filter(b => vxOverlap(b, p.start, p.end));
  if(F.apts.length) list = list.filter(b => F.apts.some(a => String(a.id) === String(b.apartmentId)));
  if(F.source) list = list.filter(b => b.source === F.source);
  list.sort((a, b) => (a.checkin || '').localeCompare(b.checkin || ''));
  if(!list.length) return vxR('Aucune réservation en option à confirmer' + (p ? ' ' + p.label : '') + '.', { intent:'opts', chips:VX_CHIPS.options });
  const { items, more } = vxItems(list, b => vxBookingItem(b), F);
  return vxR(vxPlural(list.length, 'réservation') + ' en option à confirmer' + (p ? ' ' + p.label : '') + ' :', { intent:'opts', items, more, speech: vxPlural(list.length, 'réservation') + ' en option : ' + vxSay(list, b => (b.client || 'client sans nom') + ' à ' + vxAptName(b.apartmentId) + ' du ' + vxDateLong(b.checkin), F.verbose ? 8 : 4) + '.', chips:VX_CHIPS.options });
};

/* --- Paiements à suivre --- */
VXH.unpaid = F => {
  const today = todayISO(), p = F.period('future');
  let list = bookings.filter(b => (b.status === 'option' || b.status === 'arrhes') && b.checkout && b.checkout >= (p ? p.start : addDaysISO(today, -30)));
  if(p) list = list.filter(b => vxOverlap(b, p.start, p.end));
  if(F.apts.length) list = list.filter(b => F.apts.some(a => String(a.id) === String(b.apartmentId)));
  if(F.source) list = list.filter(b => b.source === F.source);
  const onlyDeposit = VX_RE.deposit.test(F.t) && !/\b(?:solde|reste|doit)\b/.test(F.t);
  const depMissing = VX_RE.deposit.test(F.t) && /\b(?:pas|non|manqu\w*|sans|encore|attente)\b/.test(F.t);
  if(depMissing) list = list.filter(b => b.status === 'option' || (b.status === 'arrhes' && !(Number(b.depositAmount) > 0)));
  else if(onlyDeposit) list = list.filter(b => b.status === 'arrhes');
  const rows = list.map(b => {
    const total = b.total != null ? Number(b.total) : null, dep = b.depositAmount != null ? Number(b.depositAmount) : null;
    const rest = b.status === 'arrhes' ? (total != null ? Math.max(0, total - (dep || 0)) : null) : total;
    return { b, rest };
  }).sort((x, y) => (x.b.checkin || '').localeCompare(y.b.checkin || ''));
  if(!rows.length) return vxR('Aucun paiement en attente' + (p ? ' ' + p.label : '') + '. 👍', { intent:'unpaid', chips:VX_CHIPS.unpaid });
  const sum = rows.reduce((s, r) => s + (r.rest || 0), 0);
  const { items, more } = vxItems(rows, r => {
    const it = vxBookingItem(r.b, r.b.status === 'option' ? 'aucun acompte reçu' : 'arrhes reçues');
    it.b = r.rest != null ? vxMoney(r.rest) : 'à régler'; return it;
  }, F);
  return vxR(vxPlural(rows.length, 'réservation') + ' avec un paiement à suivre' + (sum ? ' (reste à encaisser : ' + vxMoney(sum) + ')' : '') + ' :', { intent:'unpaid', items, more, speech: vxPlural(rows.length, 'réservation') + ' avec un paiement à suivre' + (sum ? ', soit ' + vxMoney(sum) + ' à encaisser' : '') + '. ' + vxSay(rows, r => (r.b.client || 'client sans nom') + (r.rest != null ? ' ' + vxMoney(r.rest) : ''), 4) + '.', chips:VX_CHIPS.unpaid });
};

/* --- Agenda / ménages --- */
function vxEventDay(ev){
  if(!ev || !ev.start_at) return '';
  try{
    if(typeof agendaDateValue === 'function') return agendaDateValue(ev.start_at).slice(0,10);
  }catch(e){ reportNonFatalError(e); }
  return String(ev.start_at).slice(0,10);
}
function vxEventCategory(ev){
  return vxNorm(String(ev && ev.category || '')).replace(/[ _-]+/g,'');
}
function vxAgendaList(F, cat){
  const p = vxPeriodOr(F, 'future', 8, 'les 7 prochains jours');
  let list = (Array.isArray(agendaEvents) ? agendaEvents : []).filter(ev => {
    const day = vxEventDay(ev);
    return day && day >= p.start && day < p.end;
  });
  if(cat) list = list.filter(ev => vxEventCategory(ev) === vxNorm(cat).replace(/[ _-]+/g,''));
  if(F.apts.length) list = list.filter(ev => F.apts.some(a => String(a.id) === String(ev.apartment_id)));
  // recherche libre (« quand passe le plombier ? »)
  const key = F.words.filter(w => w.length >= 4 && !VX_STOP.has(w) && !VX_RE.agenda.test(w) && !F.apts.some(a => vxNorm(a.name).includes(w)));
  if(!cat && key.length){
    const hit = list.filter(ev => { const hay = vxNorm((ev.title || '') + ' ' + (ev.description || '') + ' ' + (ev.location || '')); return key.some(k => hay.includes(k)); });
    if(hit.length) list = hit;
  }
  list.sort((a, b) => a.start_at.localeCompare(b.start_at));
  return { list, p };
}
function vxNextEvent(F, cat, afterISO){
  const ev = (Array.isArray(agendaEvents) ? agendaEvents : []).filter(e => e && e.start_at && vxEventDay(e) >= afterISO && (!cat || vxEventCategory(e) === vxNorm(cat).replace(/[ _-]+/g,'')) && (!F.apts.length || F.apts.some(a => String(a.id) === String(e.apartment_id)))).sort((a, b) => agendaDateValue(a.start_at).localeCompare(agendaDateValue(b.start_at)))[0];
  if(!ev) return '';
  const apt = apartments.find(a => String(a.id) === String(ev.apartment_id));
  return ' Le prochain est « ' + (ev.title || 'événement') + ' »' + (apt ? ' (' + apt.name + ')' : '') + ' ' + vxDayLabel(vxEventDay(ev)) + '.';
}
const VX_CAT_LABEL = { menage:'ménage', maintenance:'maintenance', proprietaire:'propriétaire', administratif:'administratif', personnel:'personnel' };
VXH.clean = F => {
  const p = vxPeriodOr(F, 'future', 8, 'les 7 prochains jours');
  const aptAllowed = id => !F.apts.length || F.apts.some(a => String(a.id) === String(id));
  // Les catégories historiques peuvent avoir été enregistrées sous plusieurs libellés.
  const isCleaningEvent = ev => {
    const cat = vxNorm(String(ev && ev.category || '')).replace(/[ _-]+/g,'');
    const words = vxNorm([ev && ev.title, ev && ev.description, ev && ev.location].filter(Boolean).join(' '));
    return /^(menage|menages|nettoyage|nettoyages|cleaning|housekeeping)$/.test(cat) ||
      /\b(menage|menages|nettoy\w*|remise au propre|rotation|linge|draps|blanchisserie)\b/.test(words);
  };
  const events = (Array.isArray(agendaEvents) ? agendaEvents : []).filter(ev => {
    const day = vxEventDay(ev);
    return day && day >= p.start && day < p.end && aptAllowed(ev.apartment_id) && isCleaningEvent(ev);
  }).sort((a,b) => String(a.start_at||'').localeCompare(String(b.start_at||'')));
  // Un départ actif implique un ménage à prévoir, même si aucun événement Agenda
  // n'a encore été créé. On n'en ajoute pas un second si un ménage existe déjà
  // pour le même logement et le même jour.
  const departures = (Array.isArray(bookings) ? bookings : []).filter(b =>
    vxActive(b) && b.checkout && b.checkout >= p.start && b.checkout < p.end && aptAllowed(b.apartmentId)
  ).sort((a,b) => String(a.checkout).localeCompare(String(b.checkout)));
  const eventKeys = new Set(events.map(ev => String(ev.apartment_id||'') + '|' + vxEventDay(ev)));
  const plannedDepartures = departures.filter(b => !eventKeys.has(String(b.apartmentId||'') + '|' + String(b.checkout)));
  const sameDay = ev => {
    const d = vxEventDay(ev);
    return bookings.some(b => vxActive(b) && String(b.apartmentId) === String(ev.apartment_id) && b.checkin === d);
  };
  const rows = [
    ...events.map(ev => ({ type:'event', value:ev, day:vxEventDay(ev) })),
    ...plannedDepartures.map(b => ({ type:'departure', value:b, day:b.checkout }))
  ].sort((a,b) => a.day.localeCompare(b.day) || (a.type === 'event' ? -1 : 1));
  if(!rows.length){
    return vxR('Aucun ménage enregistré dans l’Agenda et aucun départ nécessitant un ménage ' + p.label + '.', { intent:'clean', chips:VX_CHIPS.agenda });
  }
  const { items, more } = vxItems(rows, row => {
    if(row.type === 'departure'){
      const b = row.value;
      return { t:vxAptName(b.apartmentId), s:'Ménage à prévoir après le départ' + (b.client ? ' de ' + b.client : ''), b:vxDayLabel(row.day), c:'option' };
    }
    const ev = row.value, apt = apartments.find(a => String(a.id) === String(ev.apartment_id));
    return { t:apt ? apt.name : (ev.title || 'Ménage'), s:(ev.title && vxNorm(ev.title) !== 'menage' ? ev.title + ' • ' : '') + vxDayLabel(row.day) + (ev.start_at ? ' à ' + new Date(ev.start_at).toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }) : ''), b:sameDay(ev) ? 'arrivée le jour même' : 'Agenda', c:sameDay(ev) ? 'annulation' : 'paye' };
  }, F);
  const eventCount = events.length, departureCount = plannedDepartures.length;
  const summary = eventCount && departureCount
    ? vxPlural(eventCount, 'ménage planifié') + ' dans l’Agenda et ' + vxPlural(departureCount, 'départ à nettoyer')
    : eventCount ? vxPlural(eventCount, 'ménage planifié') + ' dans l’Agenda'
    : vxPlural(departureCount, 'départ à nettoyer') + ' (ménage à prévoir)';
  const speechRows = rows.map(row => {
    if(row.type === 'departure') return vxAptName(row.value.apartmentId) + ' après le départ' + (row.value.client ? ' de ' + row.value.client : '') + ', ' + vxDayLabel(row.day);
    const apt = apartments.find(a => String(a.id) === String(row.value.apartment_id));
    return (apt ? apt.name : 'logement non précisé') + ' ' + vxDayLabel(row.day);
  });
  return vxR(summary + ' ' + p.label + ' :', { intent:'clean', items, more, speech:summary + ' ' + p.label + ' : ' + vxSay(speechRows, x => x, 6) + '.', chips:VX_CHIPS.agenda });
};
VXH.agenda = F => {
  const { list, p } = vxAgendaList(F, F.category === 'menage' ? null : F.category);
  const catLabel = F.category && VX_CAT_LABEL[F.category] ? ' (' + VX_CAT_LABEL[F.category] + ')' : '';
  if(!list.length) return vxR('Rien de prévu dans l’Agenda' + catLabel + ' ' + p.label + '.' + vxNextEvent(F, F.category === 'menage' ? null : F.category, p.end), { intent:'agenda', chips:VX_CHIPS.agenda });
  const { items, more } = vxItems(list, ev => {
    const apt = apartments.find(a => String(a.id) === String(ev.apartment_id));
    return { t:ev.title || vxCap(VX_CAT_LABEL[vxEventCategory(ev)] || 'Événement'), s:vxDayLabel(vxEventDay(ev)) + ' à ' + new Date(ev.start_at).toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }) + (apt ? ' • ' + apt.name : ev.location ? ' • ' + ev.location : ''), b:VX_CAT_LABEL[vxEventCategory(ev)] || '' };
  }, F);
  return vxR(vxPlural(list.length, 'événement') + ' dans l’Agenda' + catLabel + ' ' + p.label + ' :', { intent:'agenda', items, more, speech: vxPlural(list.length, 'événement') + ' ' + p.label + ' : ' + vxSay(list, ev => (ev.title || 'événement') + ' ' + vxDayLabel(vxEventDay(ev)) + ' à ' + new Date(ev.start_at).getHours() + ' h' + (new Date(ev.start_at).getMinutes() ? String(new Date(ev.start_at).getMinutes()).padStart(2,'0') : ''), F.verbose ? 8 : 4) + '.', chips:VX_CHIPS.agenda });
};

/* --- Résumé de la journée --- */
VXH.brief = F => {
  const p = vxPeriodOr(F, 'future', 1, 'aujourd’hui');
  const act = bookings.filter(b => vxActive(b));
  const arr = act.filter(b => b.checkin >= p.start && b.checkin < p.end), dep = act.filter(b => b.checkout >= p.start && b.checkout < p.end);
  const here = apartments.filter(a => bookings.some(b => String(b.apartmentId) === String(a.id) && vxBlocking(b) && b.status !== 'indisponible' && vxOverlap(b, p.start, p.end)));
  const events = (Array.isArray(agendaEvents) ? agendaEvents : []).filter(ev => ev && ev.start_at && vxEventDay(ev) >= p.start && vxEventDay(ev) < p.end);
  const opts = bookings.filter(b => b.status === 'option' && b.checkout >= todayISO() && vxOverlap(b, p.start, p.end)).length;
  const items = [
    { t:'Arrivées', s: arr.length ? vxSay(arr, b => (b.client || 'client sans nom') + ' (' + vxAptName(b.apartmentId) + ')', 4) : 'Aucune', b:String(arr.length), c: arr.length ? 'paye' : '' },
    { t:'Départs', s: dep.length ? vxSay(dep, b => (b.client || 'client sans nom') + ' (' + vxAptName(b.apartmentId) + ')', 4) : 'Aucun', b:String(dep.length), c: dep.length ? 'option' : '' },
    { t:'Logements occupés pendant la période', s: here.length ? vxSay(here, a => a.name, 5) : 'Aucun', b: here.length + '/' + apartments.length },
    { t:'Agenda', s: events.length ? vxSay(events, ev => ev.title || 'événement', 4) : 'Rien de prévu', b:String(events.length) },
  ];
  if(opts) items.push({ t:'À confirmer', s:vxPlural(opts, 'réservation') + ' en option', b:String(opts), c:'option' });
  return vxR('Résumé ' + (p.label.startsWith('aujourd') || p.label === 'demain' ? (p.label === 'demain' ? 'de demain' : 'd’aujourd’hui') : p.label) + ' :', {
    intent:'brief', items,
    speech: 'Résumé ' + p.label + ' : ' + vxPlural(arr.length, 'arrivée') + ', ' + vxPlural(dep.length, 'départ') + ', ' + vxPlural(here.length, 'logement') + ' occupé' + (here.length > 1 ? 's' : '') + ' et ' + vxPlural(events.length, 'événement') + ' dans l’Agenda' + (opts ? '. ' + vxPlural(opts, 'réservation') + ' en option à confirmer' : '') + '.',
    chips:['Les arrivées', 'Les départs', 'Quels ménages sont à faire ?'] });
};

/* --- Statistiques --- */
VXH.stats = F => {
  const t = F.t, p = vxPeriodOr(F, 'past', 0, '');
  const t0 = todayISO(), ty = vxYearOf(t0), tm = parseISO(t0).m;
  let start, end, label;
  if(p.implicit){ start = toISO(ty, 0, 1); end = toISO(ty + 1, 0, 1); label = 'sur l’année ' + ty; }
  else { start = p.start; end = p.end; label = p.label; }
  let list = bookings.filter(b => b && b.checkin && b.checkin >= start && b.checkin < end);
  if(F.apts.length) list = list.filter(b => F.apts.some(a => String(a.id) === String(b.apartmentId)));
  if(F.source) list = list.filter(b => b.source === F.source);
  const wantCancel = F.status === 'annulation';
  const act = list.filter(b => wantCancel ? b.status === 'annulation' : vxActive(b));
  const who = (F.apts.length ? ' pour ' + vxList(F.apts.map(a => a.name)) : '') + (F.source ? ' via ' + (SOURCES.find(s => s.key === F.source) || {}).label : '');
  if(/\b(?:meilleur\w*|plus (?:charge|rentable|occupe|rempli|gros)|top)\b/.test(t) && /\b(?:mois)\b/.test(t)){
    const y = p.implicit ? ty : (p.year || parseISO(start).y);
    const rows = VX_MONTHS_FR.map((nm, m) => { const s = toISO(y, m, 1), e = toISO(m === 11 ? y + 1 : y, (m + 1) % 12, 1); const r = vxRevenue(s, e, F.apts.length ? new Set(F.apts.map(a => String(a.id))) : null, F.source); const nights = (F.apts.length ? F.apts : apartments).reduce((sum, a) => sum + vxOccupiedNights(a.id, s, e).used, 0); return { nm, r, nights }; });
    const byRev = rows.slice().sort((a, b) => b.r.total - a.r.total)[0], byNights = rows.slice().sort((a, b) => b.nights - a.nights)[0];
    const items = rows.filter(x => x.nights || x.r.total).map(x => ({ t:vxCap(x.nm), s:x.nights + ' nuitées', b:vxMoney(x.r.total) }));
    return vxR('En ' + y + ', le mois le plus rentable est ' + byRev.nm + ' (' + vxMoney(byRev.r.total) + ') et le plus occupé ' + byNights.nm + ' (' + byNights.nights + ' nuitées).', { intent:'stats', items, speech:'En ' + y + ', le mois le plus rentable est ' + byRev.nm + ' avec ' + vxMoney(byRev.r.total) + ', et le plus occupé est ' + byNights.nm + ' avec ' + byNights.nights + ' nuitées.' });
  }
  if(/\b(?:meilleur\w*|plus (?:rentable|occupe|rempli|demande|reserve)|rapporte(?: le)? plus|top)\b/.test(t) && /\b(?:logements?|appartements?|villas?|biens?)\b/.test(t)){
    const rows = apartments.map(a => ({ a, r: vxRevenue(start, end, new Set([String(a.id)]), F.source), occ: vxOccupiedNights(a.id, start, end) })).sort((x, y) => y.r.total - x.r.total);
    if(!rows.length) return vxR('Aucun logement enregistré.', { intent:'stats' });
    return vxR('Le logement le plus rentable ' + label + ' est ' + rows[0].a.name + ' (' + vxMoney(rows[0].r.total) + ').', { intent:'stats', items: rows.map(x => ({ t:x.a.name, s:x.occ.used + ' nuitées sur ' + x.occ.n, b:vxMoney(x.r.total) })), speech:'Le logement le plus rentable ' + label + ' est ' + rows[0].a.name + ' avec ' + vxMoney(rows[0].r.total) + '.' });
  }
  if(/\b(?:plus long\w*|plus court\w*|plus gros\w*|plus cher\w*|plus petit\w*|record)\b/.test(t)){
    const longest = /\bplus long/.test(t), shortest = /\bplus court/.test(t), biggest = /\bplus (?:gros|cher)/.test(t), smallest = /\bplus petit/.test(t);
    const key = (longest || shortest) ? vxNights : (b => Number(b.total) || 0);
    const sorted = act.filter(b => key(b) > 0).sort((a, b) => (longest || biggest) ? key(b) - key(a) : key(a) - key(b));
    if(!sorted.length) return vxR('Aucune réservation à comparer ' + label + '.', { intent:'stats' });
    const b = sorted[0];
    const what = longest ? 'Le séjour le plus long' : shortest ? 'Le séjour le plus court' : biggest ? 'La plus grosse réservation' : 'La plus petite réservation';
    const detail = (b.client || 'client sans nom') + ', ' + vxAptName(b.apartmentId) + ', du ' + vxDateLong(b.checkin) + ' au ' + vxDateLong(b.checkout) + ' (' + vxPlural(vxNights(b), 'nuit') + (b.total != null ? ', ' + vxMoney(b.total) : '') + ')';
    return vxR(what + ' ' + label + who + ' : ' + detail + '.', { intent:'stats', items:[vxBookingItem(b)], speech: what + ' : ' + detail + '.' });
  }
  if(/\b(?:repartition|par plateforme|par origine|par source|plateformes?|origines?|d ou viennent|provenance)\b/.test(t)){
    const by = {};
    act.forEach(b => { const k = b.source || 'autre'; by[k] = by[k] || { n:0, nights:0, gross:0 }; by[k].n++; by[k].nights += vxNights(b); by[k].gross += Number(b.total) || 0; });
    const keys = Object.keys(by).sort((a, b) => by[b].n - by[a].n);
    if(!keys.length) return vxR('Aucune réservation ' + label + '.', { intent:'stats' });
    const lab = k => (SOURCES.find(s => s.key === k) || {}).label || k;
    return vxR('Répartition des réservations par origine ' + label + who + ' :', { intent:'stats', items: keys.map(k => ({ t:lab(k), s:vxPlural(by[k].nights, 'nuit') + ' • ' + vxMoney(by[k].gross), b:vxPlural(by[k].n, 'réservation') })), speech:vxCap(label) + ' : ' + vxList(keys.map(k => by[k].n + ' ' + lab(k))) + '.' });
  }
  const nights = act.reduce((s, b) => s + vxNights(b), 0), guests = act.reduce((s, b) => s + vxGuests(b), 0);
  const avg = act.length ? Math.round(nights / act.length * 10) / 10 : 0;
  const gross = act.reduce((s, b) => s + (b.total != null ? Number(b.total) : 0), 0);
  const noun = wantCancel ? 'annulation' : 'réservation';
  if(/\bduree moyenne|\bmoyenne\b.*\b(?:sejour|nuits?)\b|\bnuits? en moyenne\b/.test(t))
    return vxR('Durée moyenne des séjours ' + label + who + ' : ' + String(avg).replace('.', ',') + ' nuits (' + vxPlural(act.length, 'réservation') + ').', { intent:'stats' });
  if(/\bnuit(?:ee)?s?\b|\bnuitees\b/.test(t) && !/\bmoyenne\b/.test(t))
    return vxR(vxPlural(nights, 'nuit') + ' réservée' + (nights > 1 ? 's' : '') + ' ' + label + who + ' (' + vxPlural(act.length, 'réservation') + ').', { intent:'stats' });
  if(/\b(?:voyageurs?|personnes?|adultes?|enfants?|bebes?|monde)\b/.test(t) && !/\b(?:reservations?|sejours?)\b/.test(t))
    return vxR(vxPlural(guests, 'voyageur') + ' ' + label + who + ' (' + vxPlural(act.length, 'réservation') + ').', { intent:'stats' });
  if(/\bclients?\b/.test(t) && !/\b(?:reservations?|sejours?)\b/.test(t)){
    const names = new Set(act.map(b => vxNorm(b.client)).filter(Boolean));
    return vxR(vxPlural(names.size, 'client') + ' différent' + (names.size > 1 ? 's' : '') + ' ' + label + who + '.', { intent:'stats' });
  }
  const items = [{ t:'Nuitées', s:'Total des nuits réservées', b:String(nights) }, { t:'Durée moyenne', s:'Par séjour', b:String(avg).replace('.', ',') + ' nuits' }, { t:'Voyageurs', s:'Adultes, enfants et bébés', b:String(guests) }];
  if(gross) items.push({ t:'Montant des séjours', s:'Total brut', b:vxMoney(gross) });
  return vxR(vxPlural(act.length, noun) + ' ' + label + who + ' (' + vxPlural(nights, 'nuit') + ').', { intent:'stats', items: act.length ? items : [], speech: vxPlural(act.length, noun) + ' ' + label + who + ', soit ' + vxPlural(nights, 'nuit') + ' et ' + vxPlural(guests, 'voyageur') + '.' });
};

/* --- Contrôles qualité : informations manquantes et conflits de dates --- */
VXH.missing = F => {
  const p = F.period('auto'), today = todayISO();
  let list = bookings.filter(b => b && !['annulation','nemeconcerne','indisponible'].includes(b.status));
  if(p) list = list.filter(b => vxOverlap(b, p.start, p.end));
  else list = list.filter(b => !b.checkout || b.checkout >= today);
  if(F.apts.length) list = list.filter(b => F.apts.some(a => String(a.id) === String(b.apartmentId)));
  if(F.source) list = list.filter(b => b.source === F.source);

  const t = F.t;
  const checks = [];
  if(/\b(?:telephone|numero|portable|mobile|contact)\b/.test(t)) checks.push(['Téléphone', b => !String(b.phone||'').trim()]);
  if(/\b(?:montant|prix|tarif|total|facture)\b/.test(t)) checks.push(['Montant', b => b.total == null || b.total === '' || !Number.isFinite(Number(b.total))]);
  if(/\b(?:acompte|arrhes|avance)\b/.test(t)) checks.push(['Acompte', b => b.status === 'option' || !(Number(b.depositAmount) > 0)]);
  if(/\b(?:heure|horaire|check ?in|arrivee)\b/.test(t)) checks.push(['Heure d’arrivée', b => !b.checkinTime]);
  if(/\b(?:heure|horaire|check ?out|depart)\b/.test(t)) checks.push(['Heure de départ', b => !b.checkoutTime]);
  if(/\b(?:vol|avion|aeroport)\b/.test(t)) checks.push(['Informations de vol', b => !b.flightNumber && !b.flightTime]);
  if(/\b(?:adresse)\b/.test(t)) checks.push(['Adresse de facturation', b => !b.tenantAddress]);
  if(!checks.length){
    checks.push(
      ['Nom du client', b => !String(b.client||'').trim()],
      ['Logement', b => !b.apartmentId || !apartments.some(a => String(a.id) === String(b.apartmentId))],
      ['Date d’arrivée', b => !b.checkin],
      ['Date de départ', b => !b.checkout]
    );
  }
  const rows = list.map(b => ({b, missing:checks.filter(([,test])=>test(b)).map(([label])=>label)})).filter(x=>x.missing.length);
  rows.sort((a,b)=>(a.b.checkin||'').localeCompare(b.b.checkin||''));
  if(rows.length === 1){
    vxCtx.bookingId = rows[0].b.id;
    vxCtx.focusType = 'booking';
    voiceLastBookingId = rows[0].b.id;
  }
  const scope = p ? ' ' + p.label : ' à venir';
  if(!rows.length) return vxR('Aucune réservation avec les informations demandées manquantes' + scope + '. 👍', {intent:'missing',chips:['Qui n’a pas de téléphone ?','Quelles réservations sont en option ?','Résumé de la journée']});
  const {items,more}=vxItems(rows, x=>({
    t:x.b.client || 'Client sans nom',
    s:[
      vxAptName(x.b.apartmentId),
      x.b.checkin ? 'arrivée '+vxDateLong(x.b.checkin) : 'arrivée manquante',
      x.b.checkout ? 'départ '+vxDateLong(x.b.checkout) : 'départ manquant',
      'À compléter : '+x.missing.join(', ')
    ].join(' • '),
    b:vxStatusLabel(x.b.status),
    c:x.b.status
  }),F);
  return vxR(vxPlural(rows.length,'réservation')+' à compléter'+scope+' :', {
    intent:'missing',items,more,
    speech:vxSay(rows,x=>(x.b.client||'client sans nom')+' à '+vxAptName(x.b.apartmentId)+' : '+x.missing.join(', '),4)+'.',
    chips:['Plus de détails','Qui n’a pas encore payé ?','Vérifie les conflits de dates']
  });
};

VXH.conflicts = F => {
  const p=F.period('auto');
  let list=bookings.filter(b=>b && vxBlocking(b) && b.checkin && b.checkout);
  if(p) list=list.filter(b=>vxOverlap(b,p.start,p.end));
  if(F.apts.length) list=list.filter(b=>F.apts.some(a=>String(a.id)===String(b.apartmentId)));
  const conflicts=[];
  const byApt=new Map();
  list.forEach(b=>{
    const key=String(b.apartmentId||'');
    if(!key) return;
    if(!byApt.has(key)) byApt.set(key,[]);
    byApt.get(key).push(b);
  });
  byApt.forEach((items,aptId)=>{
    items.sort((a,b)=>a.checkin.localeCompare(b.checkin));
    for(let i=0;i<items.length;i++){
      for(let j=i+1;j<items.length;j++){
        const a=items[i],b=items[j];
        if(b.checkin>=a.checkout) break;
        const start=a.checkin>b.checkin?a.checkin:b.checkin;
        const end=a.checkout<b.checkout?a.checkout:b.checkout;
        if(start<end) conflicts.push({aptId,a,b,start,end,nights:nightsBetween(start,end)});
      }
    }
  });
  conflicts.sort((a,b)=>a.start.localeCompare(b.start));
  if(!conflicts.length) return vxR('Aucun chevauchement de réservations détecté'+(p?' '+p.label:' dans le planning')+'. 👍',{intent:'conflicts',chips:['Vérifie les informations manquantes','Quelles sont les arrivées demain ?']});
  const {items,more}=vxItems(conflicts,x=>({
    t:vxAptName(x.aptId),
    s:(x.a.client||'Client 1')+' ('+vxDateLong(x.a.checkin)+' – '+vxDateLong(x.a.checkout)+') / '+(x.b.client||'Client 2')+' ('+vxDateLong(x.b.checkin)+' – '+vxDateLong(x.b.checkout)+')',
    b:vxPlural(x.nights,'nuit')
  }),F);
  return vxR(vxPlural(conflicts.length,'chevauchement')+' détecté'+(conflicts.length>1?'s':'')+(p?' '+p.label:'')+' :',{
    intent:'conflicts',items,more,
    speech:vxSay(conflicts,x=>vxAptName(x.aptId)+' : '+(x.a.client||'premier séjour')+' et '+(x.b.client||'second séjour')+' se chevauchent du '+vxDateLong(x.start)+' au '+vxDateLong(x.end),3)+'.',
    chips:['Plus de détails','Vérifie les informations manquantes']
  });
};

/* --- Liste de réservations --- */
VXH.list = F => {
  const today = todayISO(), p = F.period('auto');
  let list = bookings.filter(b => b && b.checkin && b.checkout);
  if(p) list = list.filter(b => vxOverlap(b, p.start, p.end)); else list = list.filter(b => b.checkout >= today);
  if(F.apts.length) list = list.filter(b => F.apts.some(a => String(a.id) === String(b.apartmentId)));
  if(F.source) list = list.filter(b => b.source === F.source);
  if(F.status) list = list.filter(b => b.status === F.status);
  else list = list.filter(b => !['nemeconcerne','indisponible','annulation'].includes(b.status));
  list.sort((a, b) => a.checkin.localeCompare(b.checkin));
  const what = (F.status ? vxStatusAdj(F.status, list.length) + ' ' : '');
  const lab = p ? p.label : 'à venir', who = (F.apts.length ? ' (' + vxList(F.apts.map(a => a.name)) + ')' : '') + (F.source ? ' via ' + (SOURCES.find(s => s.key === F.source) || {}).label : '');
  if(!list.length) return vxR('Aucune réservation ' + what + lab + who + '.', { intent:'list' });
  const { items, more } = vxItems(list, b => vxBookingItem(b, F.status ? '' : vxStatusLabel(b.status)), F);
  return vxR(vxPlural(list.length, 'réservation') + ' ' + what + lab + who + ' :', { intent:'list', items, more, speech: vxPlural(list.length, 'réservation') + ' ' + what + lab + ' : ' + vxSay(list, b => (b.client || 'client sans nom') + ' à ' + vxAptName(b.apartmentId) + ' du ' + vxDateLong(b.checkin), F.verbose ? 8 : 4) + '.', chips:['Plus de détails', 'Combien de nuits ?', 'Combien ai-je gagné ?'] });
};

/* --- Prochaine / dernière réservation --- */
VXH.nextOne = (F, dir) => {
  const today = todayISO();
  let list = bookings.filter(b => vxActive(b) && b.checkin);
  if(F.apts.length) list = list.filter(b => F.apts.some(a => String(a.id) === String(b.apartmentId)));
  if(F.source) list = list.filter(b => b.source === F.source);
  let b;
  const byDep = /\bdepart\w*/.test(F.t) && !/\barriv\w*/.test(F.t);
  if(dir === 'prev'){ b = list.filter(b => b.checkout <= today).sort((x, y) => y.checkout.localeCompare(x.checkout))[0]; }
  else if(byDep) b = list.filter(b => b.checkout >= today).sort((x, y) => x.checkout.localeCompare(y.checkout))[0];
  else b = list.filter(b => b.checkin >= today).sort((x, y) => x.checkin.localeCompare(y.checkin))[0];
  const who = F.apts.length ? ' pour ' + vxList(F.apts.map(a => a.name)) : '';
  if(!b) return vxR((dir === 'prev' ? 'Aucun séjour terminé' : 'Aucune réservation à venir') + who + '.', { intent:'nextOne' });
  vxCtx.bookingId = b.id; vxCtx.focusType = 'booking'; voiceLastBookingId = b.id;
  const d = Math.round((utcVal(dir === 'prev' || byDep ? b.checkout : b.checkin) - utcVal(today)) / 86400000);
  const when = dir === 'prev' ? 'terminé ' + (d === 0 ? 'aujourd’hui' : 'il y a ' + vxPlural(-d, 'jour')) : byDep ? (d === 0 ? 'part aujourd’hui' : 'part dans ' + vxPlural(d, 'jour')) : (d === 0 ? 'arrive aujourd’hui' : 'arrive dans ' + vxPlural(d, 'jour'));
  return vxR((dir === 'prev' ? 'Dernier séjour' : byDep ? 'Prochain départ' : 'Prochaine réservation') + who + ' : ' + (b.client || 'client sans nom') + ', ' + vxAptName(b.apartmentId) + ', du ' + vxDateLong(b.checkin) + ' au ' + vxDateLong(b.checkout) + ' (' + when + ').', { intent:'nextOne', items:[vxBookingItem(b, vxStatusLabel(b.status))], chips:VX_CHIPS.client });
};

/* --- Fiche client --- */
const VX_FIELDS = [
  ['flight', /\b(?:vol|avion|aeroport|atterri\w*|numero de vol)\b/],
  ['phone', /\b(?:telephone|numero|joindre|appeler|contact|portable|mobile|tel|coordonnees|rappeler)\b/],
  ['hours', /\b(?:heure|a quelle heure|horaire)\b/],
  ['balance', /\b(?:doit|reste|solde|a payer|paye|regle|impaye|acompte|arrhes|avance|verse)\b/],
  ['total', /\b(?:prix|tarif|montant|cout|coute|total|somme|facture|combien (?:ca|il|elle|vaut)|combien est)\b/],
  ['guests', /\b(?:personnes|voyageurs|adultes|enfants|bebes|monde|combien sont)\b/],
  ['nights', /\b(?:nuits?|duree|combien de temps|combien de jours)\b/],
  ['apt', /\b(?:ou (?:loge|est|dort|habite|sejourne)|quel logement|dans quel|logement|appartement|villa)\b/],
  ['dates', /\b(?:quand|date|dates|arrive|arrivee|part|depart|repart|sejour|du|jusqu)\b/],
  ['source', /\b(?:origine|source|plateforme|airbnb|booking|par ou|via|canal)\b/],
  ['notes', /\b(?:remarques?|notes?|commentaires?|infos? (?:en plus|supplementaires?)|precisions?)\b/],
  ['services', /\b(?:prestations?|services?|supplements?|options?)\b/],
  ['status', /\b(?:statut|etat|confirme\w*|valide\w*|annule\w*)\b/],
];
VXH.client = (F, rec, viaPronoun) => {
  const today = todayISO();
  let bk = rec ? rec.bookings.slice() : [bookings.find(b => String(b.id) === String(vxCtx.bookingId || voiceLastBookingId))].filter(Boolean);
  if(!bk.length) return null;
  const requestedPeriod = F.period('auto');
  if(requestedPeriod && rec){
    bk = bk.filter(b => b.checkin && b.checkout && vxOverlap(b, requestedPeriod.start, requestedPeriod.end));
    if(!bk.length) return vxR('Je ne trouve aucun séjour de ' + (rec.name || 'ce client') + ' ' + requestedPeriod.label + '. Je préfère ne pas choisir une autre réservation.', { intent:'client' });
  }
  if(F.apts.length) bk = bk.filter(b => F.apts.some(a => String(a.id) === String(b.apartmentId)));
  if(!bk.length) return vxR('Je ne trouve pas de séjour correspondant à ce logement pour ce client.', { intent:'client' });
  bk.sort((a, b) => { const fa = a.checkout >= today ? 0 : 1, fb = b.checkout >= today ? 0 : 1; return fa - fb || (fa === 0 ? a.checkin.localeCompare(b.checkin) : b.checkin.localeCompare(a.checkin)); });
  if(bk.length > 1 && rec){
    const choices = bk.slice(0,6).map(b => ({ t:vxAptName(b.apartmentId), s:(b.checkin ? vxDateDay(b.checkin) : 'arrivée inconnue') + ' → ' + (b.checkout ? vxDateDay(b.checkout) : 'départ inconnu'), b:vxStatusLabel(b.status) }));
    return vxR('Plusieurs séjours correspondent à ' + (rec.name || 'ce client') + '. Précise le logement ou les dates pour que je ne mélange pas ses réservations.', { intent:'client', items:choices, more:Math.max(0,bk.length-choices.length) });
  }
  const b = bk[0], name = b.client || 'Ce client';
  vxCtx.bookingId = b.id; vxCtx.focusType = 'booking'; voiceLastBookingId = b.id;
  const field = (VX_FIELDS.find(([, re]) => re.test(F.t)) || [])[0];
  const fmtPhone = p => String(p).replace(/\D/g, '').replace(/(\d{2})(?=\d)/g, '$1 ').trim();
  const dates = b.checkin && b.checkout
    ? 'du ' + vxDateLong(b.checkin) + ' au ' + vxDateLong(b.checkout) + ' (' + vxPlural(vxNights(b), 'nuit') + ')'
    : 'dates d’arrivée et de départ non renseignées';
  const total = b.total != null ? Number(b.total) : null, dep = b.depositAmount != null ? Number(b.depositAmount) : null;
  const many = bk.length > 1 ? ' ' + bk.length + ' séjours trouvés, voici le plus proche.' : '';
  let text = null;
  switch(field){
    case 'phone': text = b.phone ? 'Téléphone de ' + name + ' : ' + b.phone + '.' : 'Aucun numéro de téléphone renseigné pour ' + name + '.'; if(b.phone) return vxR(text, { intent:'client', speech:'Le numéro de ' + name + ' est le ' + fmtPhone(b.phone) + '.', chips:VX_CHIPS.client }); break;
    case 'flight': text = (b.flightNumber || b.flightTime) ? 'Vol de ' + name + ' : ' + [b.flightNumber, b.flightTime ? 'à ' + b.flightTime : ''].filter(Boolean).join(' ') + '.' : 'Aucun vol renseigné pour ' + name + '.'; break;
    case 'hours': text = (b.checkinTime || b.checkoutTime) ? name + ' : ' + [b.checkinTime ? 'arrivée à ' + b.checkinTime : '', b.checkoutTime ? 'départ à ' + b.checkoutTime : ''].filter(Boolean).join(', ') + '.' : 'Aucune heure d’arrivée ou de départ renseignée pour ' + name + '.'; break;
    case 'balance': {
      if(b.status === 'paye') text = name + ' a tout payé (statut « Payé »).';
      else if(b.status === 'arrhes') text = name + ' a versé des arrhes' + (dep != null ? ' (' + vxMoney(dep) + ')' : '') + (total != null ? ', il reste ' + vxMoney(Math.max(0, total - (dep || 0))) + ' à régler sur ' + vxMoney(total) : '') + '.';
      else if(b.status === 'option') text = 'Réservation de ' + name + ' encore en option : aucun acompte reçu' + (total != null ? ' (' + vxMoney(total) + ' au total)' : '') + '.';
      else text = 'Statut de ' + name + ' : ' + vxStatusLabel(b.status) + '.';
      break; }
    case 'total': text = total != null ? 'Séjour de ' + name + ' : ' + vxMoney(total) + (b.pricePerNight != null ? ' (' + vxMoney(b.pricePerNight) + ' la nuit)' : '') + '.' : 'Aucun montant renseigné pour ' + name + '.'; break;
    case 'guests': text = vxGuests(b) ? name + ' : ' + [b.adults ? vxPlural(Number(b.adults), 'adulte') : '', Number(b.children) > 0 ? vxPlural(Number(b.children), 'enfant') : '', Number(b.babies) > 0 ? vxPlural(Number(b.babies), 'bébé') : ''].filter(Boolean).join(', ') + '.' : 'Nombre de voyageurs non renseigné pour ' + name + '.'; break;
    case 'nights': text = name + ' reste ' + vxPlural(vxNights(b), 'nuit') + ', ' + dates.replace(/ \(.*\)$/, '') + '.'; break;
    case 'apt': text = name + ' loge à ' + vxAptName(b.apartmentId) + ', ' + dates + '.'; break;
    case 'source': text = 'Réservation de ' + name + ' : origine ' + ((SOURCES.find(s => s.key === b.source) || {}).label || 'non précisée') + '.'; break;
    case 'notes': text = b.notes ? 'Remarques sur ' + name + ' : ' + b.notes : 'Aucune remarque enregistrée pour ' + name + '.'; break;
    case 'services': text = (b.services && b.services.length) ? 'Prestations de ' + name + ' : ' + b.services.map(s => s.label + (s.price != null ? ' (' + vxMoney(s.price) + ')' : '')).join(', ') + '.' : 'Aucune prestation pour ' + name + '.'; break;
    case 'status': text = 'Statut de ' + name + ' : ' + vxStatusLabel(b.status) + '.'; break;
    case 'dates': {
      const d1 = Math.round((utcVal(b.checkin) - utcVal(today)) / 86400000);
      text = name + ' : ' + dates + ' à ' + vxAptName(b.apartmentId) + (d1 > 0 ? ', arrivée ' + vxDayLabel(b.checkin) : d1 === 0 ? ', arrive aujourd’hui' : b.checkout >= today ? ', actuellement sur place' : ', séjour terminé') + '.'; break; }
  }
  if(text) return vxR(text + (many && rec ? many : ''), { intent:'client', items: rec && bk.length > 1 ? bk.slice(0, 6).map(x => vxBookingItem(x, vxStatusLabel(x.status))) : [], chips:VX_CHIPS.client });
  // fiche complète
  const items = [
    { t:'Séjour', s:dates, b:vxStatusLabel(b.status), c:b.status },
    { t:'Logement', s:vxAptName(b.apartmentId) },
  ];
  if(vxGuests(b)) items.push({ t:'Voyageurs', s:[b.adults ? vxPlural(Number(b.adults), 'adulte') : '', Number(b.children) > 0 ? vxPlural(Number(b.children), 'enfant') : '', Number(b.babies) > 0 ? vxPlural(Number(b.babies), 'bébé') : ''].filter(Boolean).join(', ') });
  if(total != null) items.push({ t:'Montant', s:b.pricePerNight != null ? vxMoney(b.pricePerNight) + ' la nuit' : 'Total', b:vxMoney(total) });
  if(dep != null) items.push({ t:'Acompte', s:'Versé', b:vxMoney(dep) });
  if(b.phone) items.push({ t:'Téléphone', s:b.phone });
  if(b.source) items.push({ t:'Origine', s:(SOURCES.find(s => s.key === b.source) || {}).label || b.source });
  if(b.flightNumber || b.flightTime) items.push({ t:'Vol', s:[b.flightNumber, b.flightTime].filter(Boolean).join(' ') });
  if(b.notes) items.push({ t:'Remarques', s:b.notes });
  if(b.services && b.services.length) items.push({ t:'Prestations', s:b.services.map(s => s.label).join(', ') });
  const speech = name + ' : ' + dates + ' à ' + vxAptName(b.apartmentId) + ', statut ' + vxStatusLabel(b.status).toLowerCase() + (total != null ? ', ' + vxMoney(total) : '') + '.' + (many ? many : '');
  return vxR('Voici le séjour de ' + name + '.' + many, { intent:'client', items, speech, chips:VX_CHIPS.client });
};

/* --- Logements --- */
VXH.apts = F => {
  if(F.apts && F.apts.length){ vxCtx.aptIds = F.apts.map(a => String(a.id)); vxCtx.focusType = 'apartment'; }
  if(!apartments.length) return vxR('Aucun logement enregistré.', { intent:'apts' });
  const t = F.t;
  if(F.apts.length){
    const fieldRules = [
      ['owner', /\b(?:proprietaire|bailleur|mandant)\b/, a => a.owner ? 'Le propriétaire de ' + a.name + ' est ' + a.owner + '.' : 'Aucun propriétaire renseigné pour ' + a.name + '.'],
      ['phone', /\b(?:telephone|numero|joindre|appeler)\b/, a => a.ownerPhone ? 'Téléphone du propriétaire de ' + a.name + ' : ' + a.ownerPhone + '.' : 'Aucun téléphone propriétaire pour ' + a.name + '.'],
      ['commission', /\b(?:commission|pourcentage|taux|frais de gestion)\b/, a => a.commissionPercent != null ? 'Commission sur ' + a.name + ' : ' + a.commissionPercent + ' %.' : 'Aucune commission renseignée pour ' + a.name + '.'],
      ['capacity', /\b(?:capacite|couchages|places|maximum|combien de (?:personnes|voyageurs))\b/, a => a.maxGuests != null ? a.name + ' accueille ' + vxPlural(Number(a.maxGuests), 'voyageur') + ' au maximum.' : 'Capacité non renseignée pour ' + a.name + '.'],
      ['bedrooms', /\b(?:chambres?)\b/, a => a.bedroomCount != null ? a.name + ' a ' + vxPlural(Number(a.bedroomCount), 'chambre') + '.' : 'Nombre de chambres non renseigné pour ' + a.name + '.'],
      ['address', /\b(?:adresse|situe|ou (?:est|se trouve)|localisation|commune|ville|quartier|secteur)\b/, a => (a.propertyAddress || a.commune) ? a.name + ' : ' + [a.propertyAddress, a.commune].filter(Boolean).join(', ') + '.' : 'Aucune adresse renseignée pour ' + a.name + '.'],
      ['cleaning', /\b(?:duree|temps|minutes?)\b.*\bmenage\b|\bmenage\b.*\b(?:dure|duree|temps|minutes?)\b/, a => a.cleaningDurationMinutes ? 'Le ménage de ' + a.name + ' dure ' + a.cleaningDurationMinutes + ' minutes.' : 'Durée du ménage non renseignée pour ' + a.name + '.'],
      ['type', /\b(?:type|quel genre)\b/, a => a.propertyType ? a.name + ' est de type : ' + a.propertyType + '.' : 'Type non renseigné pour ' + a.name + '.'],
    ];
    const fr = fieldRules.find(([, re]) => re.test(t));
    if(fr) return vxR(F.apts.map(a => fr[2](a)).join(' '), { intent:'apts' });
    const items = F.apts.map(a => {
      const d = [];
      if(a.propertyType) d.push(a.propertyType); if(a.commune) d.push(a.commune);
      if(a.bedroomCount != null) d.push(vxPlural(Number(a.bedroomCount), 'chambre')); if(a.maxGuests != null) d.push(vxPlural(Number(a.maxGuests), 'voyageur') + ' max');
      if(a.owner) d.push('propriétaire ' + a.owner); if(a.commissionPercent != null) d.push('commission ' + a.commissionPercent + ' %');
      if(a.cleaningDurationMinutes) d.push('ménage ' + a.cleaningDurationMinutes + ' min'); if(a.propertyAddress) d.push(a.propertyAddress);
      return { t:a.name, s:d.length ? d.join(' • ') : 'Aucune information complémentaire enregistrée' };
    });
    return vxR(F.apts.length === 1 ? 'Fiche de ' + F.apts[0].name + ' :' : 'Fiches des logements :', { intent:'apts', items, speech: items.map(i => i.t + ' : ' + i.s).join('. ') + '.' });
  }
  if(/\bcombien\b/.test(t)) return vxR('Tu as ' + vxPlural(apartments.length, 'logement') + ' enregistré' + (apartments.length > 1 ? 's' : '') + '.', { intent:'apts', items: apartments.map(a => ({ t:a.name, s:[a.propertyType, a.commune].filter(Boolean).join(' • ') })) });
  return vxR('Logements enregistrés (' + apartments.length + ') :', { intent:'apts', items: apartments.map(a => ({ t:a.name, s:[a.propertyType, a.commune, a.maxGuests != null ? vxPlural(Number(a.maxGuests), 'voyageur') + ' max' : ''].filter(Boolean).join(' • ') })), speech:'Tu as ' + vxPlural(apartments.length, 'logement') + ' : ' + vxList(apartments.map(a => a.name)) + '.' });
};

/* --- Prestations --- */
VXH.services = F => {
  const p = F.period('auto'), items = [];
  bookings.filter(b => b.status !== 'annulation' && (!p || vxOverlap(b, p.start, p.end))).forEach(b => (b.services || []).forEach(s => { if(s && s.label) items.push({ label:s.label, price:s.price, apt:vxAptName(b.apartmentId), date:b.checkin }); }));
  apartments.forEach(a => (a.globalServices || []).forEach(s => { if(s && s.label && (!p || (s.date >= p.start && s.date < p.end))) items.push({ label:s.label, price:s.price, apt:a.name, date:s.date }); }));
  const f = items.filter(x => !F.apts.length || F.apts.some(a => a.name === x.apt));
  if(!f.length) return vxR('Aucune prestation enregistrée' + (F.apts.length ? ' pour ' + vxList(F.apts.map(a => a.name)) : '') + (p ? ' ' + p.label : '') + '.', { intent:'services' });
  const total = f.reduce((s, x) => s + (Number(x.price) || 0), 0), shown = f.slice(-vxLimit(F));
  return vxR(vxPlural(f.length, 'prestation') + (p ? ' ' + p.label : '') + ' — total ' + vxMoney(total) + ' :', { intent:'services', items: shown.map(x => ({ t:x.label, s:x.apt + ' • ' + vxDateLong(x.date), b:vxMoney(x.price || 0) })), more: Math.max(0, f.length - shown.length), speech: vxPlural(f.length, 'prestation') + ' pour un total de ' + vxMoney(total) + '.' });
};

/* ====================== ROUTEUR ====================== */
function vxIsCommand(F){
  const t = F.t;
  if(!t) return false;
  const namedClients = F.getClients();
  const hasBookingFields = F.apts.length > 0 ||
    /\b(?:arrivee|arriver|depart|partir|checkin|checkout|date|dates|logement|appartement|villa|maison|studio|tarif|prix|commission|acompte|arrhes|statut|plateforme|source)\b/.test(t);
  if(namedClients.length === 1 && namedClients[0].bookings.length === 1 &&
     hasBookingFields && !F.q &&
     !/\b(?:quelle|quelles|combien|quand|qui|est ce que|est ce qu)\b/.test(t)) return true;
  if(/^(?:nouvelle|nouveau|nouvel) (?:reservation|client|evenement|tache|rendez ?vous|logement|menage|sejour)\b/.test(t)) return true;
  if(/\b(?:peut on|puis je|je peux|est il possible|est ce possible|possible de|on peut)\b/.test(t) && /\b(?:reserver|louer)\b/.test(t)) return false;
  if(VX_CMD_LEAD.test(t)){
    // « note » / « passe » / « met » ne sont des ordres que s'ils débutent la phrase
    return true;
  }
  if(!VX_RE.startsQ.test(t) && VX_CMD_ANY.test(t) && !/\b(?:qui|quel|quels|quelle|quelles|combien|quand)\b/.test(t)) return true;
  // dictée sans verbe : « client Dupont du 10 au 15 décembre Villa X »
  const p = F.period('future');
  if(F.apts.length && p && p.kind === 'stay' && /\bclient\b/.test(t) && !F.q) return true;
  return false;
}

function vxRoute(F){
  const t = F.t, words = F.words.length;
  if(!t) return null;
  if(vxIsCommand(F)) return { cmd:true };
  const R = VX_RE;
  const short = words <= 4;

  // Social / méta
  if(R.greet.test(t) && words <= 5 && !R.arr.test(t) && !R.free.test(t)) return { h:'greet' };
  if(R.whoami.test(t)) return { h:'whoami' };
  if(R.dateq.test(t)) return { h:'dateq' };
  if(R.help.test(t) && !R.booking.test(t.replace(/exemples?/, ''))) return { h:'help' };
  if(R.repeat.test(t) && short) return { h:'repeat' };
  if(R.bye.test(t) && short) return { h:'bye' };
  if(R.thanks.test(t) && short && !F.q) return { h:'thanks' };

  // « plus de détails » → relance de la dernière réponse
  if(R.more.test(t) && words <= 3 && vxCtx.intent) return { follow:true, verbose:true };

  // Les questions suivantes sur « son adresse », « sa capacité », etc. gardent le logement évoqué.
  if(!F.apts.length && vxCtx.aptIds && vxCtx.aptIds.length){
    const aptFollow = /\b(?:son|sa|ses|ce logement|cet appartement|cette villa|ce bien|le logement|l appartement|la villa|cette fiche)\b/.test(t) || R.aptField.test(t);
    if(aptFollow) F.apts = apartments.filter(a => vxCtx.aptIds.includes(String(a.id)));
  }
  // Une relance sur « cette réservation » ou « son téléphone » garde le dernier séjour identifié.
  const bookingFollow = (vxCtx.bookingId || voiceLastBookingId) &&
    (/\b(?:son|sa|ses|ce client|cette reservation|la reservation|ce sejour|ce dossier|cette fiche)\b/.test(t) ||
     (R.pronoun.test(t) && (VX_FIELDS.some(([, re]) => re.test(t)) || R.booking.test(t))));
  if(bookingFollow && !F.getClients().length && !F.apts.length) return { h:'client', pronoun:true };

  // Client (nom reconnu) — priorité aux fiches
  const clients = F.getClients();
  const cue = R.clientCue.test(t);
  const topic = R.arr.test(t) || R.dep.test(t) || R.free.test(t) || R.occ.test(t) || R.money.test(t) || R.clean.test(t) || R.opt.test(t) || R.moves.test(t) || R.unpaid.test(t) || R.agenda.test(t) || R.who.test(t) || R.count.test(t) || R.booking.test(t) || R.services.test(t) || R.flights.test(t) || R.aptField.test(t) || R.brief.test(t) || R.bestKw.test(t) || R.statsKw.test(t);
  const fieldQ = !topic && VX_FIELDS.some(([, re]) => re.test(t));
  const distinct = rec => rec && rec.hits >= 1 && (rec.strong || cue || rec.longHit || fieldQ || (words <= 2 && rec.exactHit));
  const topClient = clients.length && distinct(clients[0]) && !(F.apts.length && clients[0].bookings.every(b => String(b.apartmentId) !== String(F.apts[0].id)) && !cue && !clients[0].strong) ? clients[0] : null;
  if(topClient) return { h:'client', rec:topClient };
  const tp = t.replace(/\b(?:y a t il|il y a|reste t il|il reste|il faut|il est|est il)\b/g, ' ');
  if(R.pronoun.test(tp) && (vxCtx.bookingId || voiceLastBookingId) && VX_FIELDS.some(([, re]) => re.test(t)) && !R.apt.test(t) && !(R.arr.test(t) && !/\b(?:il|elle)\b/.test(tp) && !/\b(?:son|sa|ses)\b/.test(tp))) return { h:'client', pronoun:true };

  // Relance : « et demain ? », « et pour la villa X ? », « en janvier ? »
  const followable = ['arr','dep','moves','free','occ','money','opts','unpaid','clean','agenda','brief','stats','list','who','services','missing','conflicts'].includes(vxCtx.intent);
  if(followable && !topic && ((R.follow.test(t) && (F.period() || F.apts.length || words <= 3)) || (words <= 4 && (F.period() || F.apts.length)))) return { follow:true };

  if(R.conflicts.test(t)) return { h:'conflicts' };
  if(R.missing.test(t)) return { h:'missing' };
  if(R.bestKw.test(t)) return { h:'stats' };
  if(R.brief.test(t) && !R.agenda.test(t.replace(/programme du jour/, ''))) return { h:'brief' };
  // Question sur un champ d'un logement (propriétaire, capacité, adresse…)
  if(F.apts.length && R.aptField.test(t) && !/\b(?:gagn\w*|revenus?|touch\w*|encaiss\w*|rapport\w*|chiffre|resultats?)\b/.test(t) && !R.arr.test(t) && !R.dep.test(t) && !R.free.test(t) && !R.occ.test(t)) return { h:'apts' };
  if(R.statsKw.test(t) || R.bestKw.test(t)) return { h:'stats' };

  // Prochain / dernier (singulier)
  if(R.nextOne.test(t)) return { h:'nextOne', dir:'next' };
  if(R.prevOne.test(t)) return { h:'nextOne', dir:'prev' };

  // Questions de gestion
  if(R.flights.test(t) && (R.arr.test(t) || !R.dep.test(t))) return { h:'arr' };
  if(R.babies.test(t) && /\b(?:bebes?|lits? bebe|chaise haute|nourrissons?)\b/.test(t)) return { h:'arr' };
  if(R.unpaid.test(t) || (R.deposit.test(t) && /\b(?:pas|non|manqu\w*|sans|attente|verse)\b/.test(t))) return { h:'unpaid' };
  if(R.opt.test(t) && !R.free.test(t) && !R.agenda.test(t) && !R.services.test(t.replace(/options?/g, ''))) return { h:'opts' };
  if(R.clean.test(t)) return { h:'clean' };
  if(R.money.test(t) && !R.agenda.test(t) && !(R.count.test(t) && /\b(?:reservations?|sejours?|nuits?)\b/.test(t) && !/\b(?:gagn\w*|revenus?|commissions?|chiffre|rapport\w*|touch\w*)\b/.test(t))) return { h:'money' };
  if(R.occ.test(t)) return { h:'occ' };
  if(R.free.test(t) && !R.agenda.test(t)) return { h:'free' };
  if(R.who.test(t) && !R.arr.test(t) && !R.dep.test(t)) return { h:'who' };
  if(R.moves.test(t)) return { h:'moves' };
  const arr = R.arr.test(t), dep = R.dep.test(t);
  if(arr && dep) return { h:'moves' };
  if(arr && !R.count.test(t.replace(/combien de (?:personnes|voyageurs)/g, ''))) return { h:'arr' };
  if(dep && !R.count.test(t)) return { h:'dep' };
  if(R.agenda.test(t) && !R.booking.test(t)) return { h:'agenda' };
  if((arr || dep) && R.count.test(t)) return { h: arr && !dep ? 'arr' : 'dep' };
  if(R.agenda.test(t) && F.category) return { h:'agenda' };
  if(R.count.test(t) && (R.booking.test(t) || /\b(?:nuit|nuits|nuitees?|voyageurs?|personnes|moyenne|duree|plus long\w*|plus court\w*|plus gros\w*|meilleur\w*|repartition|annulations?|plateformes?|origines?|classement|top|record)\b/.test(t))) return { h:'stats' };
  if(R.services.test(t) && !R.apt.test(t)) return { h:'services' };
  if(!R.booking.test(t) && (R.apt.test(t) || F.apts.length)) return { h:'apts' };
  if(R.booking.test(t) || F.status || F.source) return { h:'list' };
  if(/\b(?:resume|bilan|point|programme|quoi de neuf|du nouveau|que se passe|qu est ce qui se passe|quest ce qui se passe|situation|vue d ensemble|synthese|recap\w*)\b/.test(t)) return { h:'brief' };

  // Relance (« et demain ? », « et pour Villa X ? »)
  if(followable && (R.follow.test(t) || F.period() || F.apts.length) && words <= 8) return { follow:true };
  return null;
}

function vxAnswer(phrase, commit){
  const F = vxFeatures(phrase);
  let route = vxRoute(F);
  if(!route) return null;
  if(route.cmd) return null;
  let h = route.h, FF = F;
  if(route.follow && vxCtx.intent){
    // relance : on rejoue la dernière intention avec les nouveaux paramètres
    h = vxCtx.intent;
    FF = Object.assign({}, vxCtx.F || F);
    const np = F.period();
    if(np) FF.period = () => np;
    if(F.apts.length) FF.apts = F.apts;
    if(route.verbose) FF.verbose = true;
    if(F.source) FF.source = F.source;
    if(F.status) FF.status = F.status;
    // « et les départs ? » : l'intention elle-même peut changer
    const R = VX_RE;
    if(R.dep.test(F.t) && !R.arr.test(F.t) && (h === 'arr' || h === 'moves')) h = 'dep';
    else if(R.arr.test(F.t) && !R.dep.test(F.t) && (h === 'dep' || h === 'moves')) h = 'arr';
    if(R.money.test(F.t)) h = 'money'; else if(R.occ.test(F.t)) h = 'occ';
    if(!VXH[h]) return null;
  }
  let res;
  try{
    if(h === 'client') res = VXH.client(FF, route.rec, route.pronoun);
    else if(h === 'nextOne') res = VXH.nextOne(FF, route.dir);
    else res = VXH[h] ? VXH[h](FF) : null;
  }catch(error){
    console.error('Assistant vocal (moteur local) :', error);
    return null;
  }
  if(!res) return null;
  if(commit){
    if(h !== 'repeat'){ vxCtx.intent = h; vxCtx.F = FF; vxCtx.result = res; }
  }
  return res;
}

/* ======================================================================
   ASSISTANT VOCAL v2 — interface (panneau, micro, voix)
   ====================================================================== */
let voiceChatOpen = false;
let voiceRecognition = null;
let voiceListening = false;
let voiceBusy = false;
let voiceSpeaking = false;
let voiceLastBookingId = null;
let voiceSpeakToken = 0;
let voiceVoiceCache = null;

const VOICE_SUGGESTIONS = [
  'Résumé de la journée',
  'Qui est là en ce moment ?',
  'Quelles sont les arrivées demain ?',
  'Quels sont les prochains départs ?',
  'Quels logements sont libres ce mois-ci ?',
  'Quand sera libre la Villa X ?',
  'Combien ai-je gagné ce mois-ci ?',
  'Détaille mes commissions cette année',
  'Quel logement rapporte le plus ?',
  'Quel est le taux d’occupation ce mois-ci ?',
  'Qui n’a pas encore payé ?',
  'Quelles réservations sont en option ?',
  'Quelles réservations ont des informations manquantes ?',
  'Y a-t-il des conflits de dates ?',
  'Quels ménages sont à faire ?',
  'Quels événements sont prévus cette semaine ?',
  'Quelles prestations ai-je facturées ?',
  'Combien de réservations viennent de Booking ?',
  'Ouvre la fiche de réservation de Dupont',
  'Que sais-tu faire ?',
];

const VX_CSS = `
.vx-panel{position:fixed;right:18px;bottom:18px;width:min(430px,calc(100vw - 24px));height:min(690px,calc(100dvh - 36px));z-index:10050;display:flex;flex-direction:column;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:22px;box-shadow:0 24px 70px rgba(20,44,39,.30);overflow:hidden;font-family:inherit;animation:vx-in .22s ease-out;}
.vx-panel[hidden]{display:none;}
@media (max-width:560px){.vx-panel{right:0;bottom:0;left:0;width:100%;height:min(94dvh,780px);border-radius:22px 22px 0 0;border-bottom:0;}}
@keyframes vx-in{from{opacity:0;transform:translateY(14px) scale(.98);}to{opacity:1;transform:none;}}
.vx-head{display:flex;align-items:center;gap:12px;padding:14px 10px 13px 16px;background:linear-gradient(135deg,var(--accent-dark),var(--accent));color:#fff;}
.vx-avatar{width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:19px;flex:0 0 auto;}
.vx-title{flex:1;min-width:0;}
.vx-title strong{display:block;font-size:15px;letter-spacing:.01em;}
.vx-status{display:flex;align-items:center;gap:6px;font-size:12px;opacity:.92;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.vx-dot{width:8px;height:8px;border-radius:50%;background:#9be39b;flex:0 0 auto;}
.vx-panel.is-listening .vx-dot{background:#ff8a80;animation:vx-blink 1s infinite;}
.vx-panel.is-busy .vx-dot{background:#ffd27a;animation:vx-blink .7s infinite;}
.vx-panel.is-speaking .vx-dot{background:#8ec9ff;animation:vx-blink .9s infinite;}
@keyframes vx-blink{50%{opacity:.25;}}
.vx-iconbtn{border:0;background:transparent;color:#fff;font-size:18px;width:40px;height:40px;border-radius:12px;cursor:pointer;display:grid;place-items:center;touch-action:manipulation;}
.vx-iconbtn:hover,.vx-iconbtn:focus-visible{background:rgba(255,255,255,.16);outline:0;}
.vx-msgs{flex:1;overflow-y:auto;padding:14px 12px 6px;display:flex;flex-direction:column;gap:10px;background:var(--bg);scroll-behavior:smooth;overscroll-behavior:contain;}
.vx-b{max-width:92%;font-size:14px;line-height:1.45;animation:vx-pop .18s ease-out;}
@keyframes vx-pop{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}
.vx-user{align-self:flex-end;background:var(--accent);color:#fff;padding:9px 13px;border-radius:16px 16px 4px 16px;white-space:pre-wrap;word-break:break-word;}
.vx-ghost{align-self:flex-end;border:1.5px dashed var(--accent);color:var(--accent-dark);padding:8px 12px;border-radius:16px 16px 4px 16px;font-style:italic;background:transparent;}
.vx-bot{align-self:flex-start;width:min(100%,400px);background:var(--surface);border:1px solid var(--line);padding:11px 12px 10px;border-radius:16px 16px 16px 4px;box-shadow:0 1px 2px rgba(20,44,39,.05);}
.vx-bot p{margin:0;white-space:pre-wrap;word-break:break-word;}
.vx-rows{display:flex;flex-direction:column;gap:6px;margin-top:9px;}
.vx-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:var(--bg);border-left:4px solid var(--vx-c,var(--line));}
.vx-row-main{flex:1;min-width:0;}
.vx-row-t{font-weight:700;font-size:13.5px;line-height:1.25;overflow-wrap:anywhere;}
.vx-row-s{font-size:12px;color:var(--ink-soft);margin-top:2px;line-height:1.35;overflow-wrap:anywhere;}
.vx-row-b{flex:0 0 auto;max-width:44%;text-align:right;font-size:12px;font-weight:700;color:var(--accent-dark);line-height:1.25;}
.vx-more{margin-top:8px;border:1px dashed var(--accent);background:transparent;color:var(--accent-dark);border-radius:10px;padding:8px 10px;width:100%;font-size:12.5px;font-weight:700;cursor:pointer;}
.vx-more:hover{background:var(--accent-soft);}
.vx-foot{display:flex;gap:4px;margin-top:6px;justify-content:flex-end;}
.vx-mini{border:0;background:transparent;color:var(--ink-faint);font-size:15px;width:32px;height:30px;border-radius:8px;cursor:pointer;}
.vx-mini:hover{background:var(--line-soft);color:var(--ink);}
.vx-typing{align-self:flex-start;display:flex;gap:5px;padding:12px 14px;background:var(--surface);border:1px solid var(--line);border-radius:16px 16px 16px 4px;}
.vx-typing i{width:7px;height:7px;border-radius:50%;background:var(--ink-faint);animation:vx-bounce 1s infinite;}
.vx-typing i:nth-child(2){animation-delay:.15s;}.vx-typing i:nth-child(3){animation-delay:.3s;}
@keyframes vx-bounce{0%,60%,100%{transform:none;opacity:.5;}30%{transform:translateY(-5px);opacity:1;}}
.vx-chips{display:flex;gap:7px;overflow-x:auto;padding:9px 12px 4px;background:var(--bg);scrollbar-width:none;-webkit-overflow-scrolling:touch;}
.vx-chips::-webkit-scrollbar{display:none;}
.vx-chip{flex:0 0 auto;min-height:36px;padding:0 13px;border:1px solid var(--accent);border-radius:999px;background:var(--surface);color:var(--ink);font-size:12.5px;font-weight:600;white-space:nowrap;cursor:pointer;touch-action:manipulation;}
.vx-chip:hover,.vx-chip:focus-visible{background:var(--accent-soft);outline:0;}
.vx-composer{display:flex;align-items:center;gap:8px;padding:8px 10px calc(10px + env(safe-area-inset-bottom,0px));background:var(--bg);}
.vx-input{flex:1;min-width:0;border:1px solid var(--line);border-radius:999px;padding:11px 15px;background:var(--surface);color:var(--ink);font-size:14px;font-family:inherit;}
.vx-input:focus{outline:2px solid var(--accent);outline-offset:0;border-color:transparent;}
.vx-send{border:0;border-radius:50%;width:42px;height:42px;background:var(--accent-soft);color:var(--accent-dark);font-size:17px;cursor:pointer;flex:0 0 auto;}
.vx-send:disabled{opacity:.45;cursor:default;}
.vx-mic{position:relative;border:0;border-radius:50%;width:48px;height:48px;background:var(--accent);color:#fff;font-size:21px;cursor:pointer;flex:0 0 auto;display:grid;place-items:center;touch-action:manipulation;box-shadow:0 4px 12px rgba(47,111,98,.35);}
.vx-mic.is-on{background:#D2574B;box-shadow:0 4px 12px rgba(210,87,75,.4);}
.vx-mic.is-on::before,.vx-mic.is-on::after{content:'';position:absolute;inset:0;border-radius:50%;border:2px solid #D2574B;animation:vx-ring 1.6s ease-out infinite;}
.vx-mic.is-on::after{animation-delay:.8s;}
@keyframes vx-ring{from{transform:scale(1);opacity:.65;}to{transform:scale(1.75);opacity:0;}}
.vx-wave{display:none;gap:3px;align-items:center;height:20px;}
.vx-mic.is-on .vx-wave{display:flex;}.vx-mic.is-on .vx-micico{display:none;}
.vx-wave i{width:3px;border-radius:2px;background:#fff;animation:vx-wave .9s ease-in-out infinite;height:8px;}
.vx-wave i:nth-child(2){animation-delay:.1s}.vx-wave i:nth-child(3){animation-delay:.2s}.vx-wave i:nth-child(4){animation-delay:.3s}.vx-wave i:nth-child(5){animation-delay:.4s}
@keyframes vx-wave{0%,100%{height:6px}50%{height:19px}}
@media (prefers-reduced-motion:reduce){.vx-panel,.vx-b,.vx-mic::before,.vx-mic::after,.vx-wave i,.vx-typing i,.vx-dot{animation:none!important;}}
`;

function voiceEnsureStyle(){
  if(document.getElementById('vxStyle')) return;
  const st = document.createElement('style');
  st.id = 'vxStyle';
  st.textContent = VX_CSS;
  document.head.appendChild(st);
}
const VX_TONE = { libre:'#3F9142', partiel:'var(--st-option)', paye:'var(--st-paye)', arrhes:'var(--st-arrhes)', option:'var(--st-option)', annulation:'var(--st-annulation)', indisponible:'var(--st-indisponible)', nemeconcerne:'var(--st-nemeconcerne)' };

function voiceIsMuted(){
  try{ return localStorage.getItem(LS_PREFIX + 'voiceMuted') === '1'; }catch(e){ return false; }
}
function voiceSetMuted(value){
  try{ localStorage.setItem(LS_PREFIX + 'voiceMuted', value ? '1' : '0'); }catch(e){ reportNonFatalError(e); }
}
function refreshVoiceMuteButton(){
  const button = document.getElementById('voiceChatMute');
  if(!button) return;
  const muted = voiceIsMuted();
  button.textContent = muted ? '🔇' : '🔊';
  button.setAttribute('aria-pressed', muted ? 'true' : 'false');
  button.setAttribute('aria-label', muted ? 'Activer la voix' : 'Couper la voix');
  button.title = muted ? 'Activer la voix' : 'Couper la voix';
}
function voiceSetState(state, text){
  const panel = document.getElementById('voiceChatPanel');
  if(panel){
    panel.classList.toggle('is-listening', state === 'listening');
    panel.classList.toggle('is-busy', state === 'busy');
    panel.classList.toggle('is-speaking', state === 'speaking');
  }
  const status = document.getElementById('voiceChatStatus');
  if(status && text != null) status.textContent = text;
}
function voiceIdleText(){ return voiceListening ? 'Je t’écoute…' : 'Parle ou écris ta question'; }
function voiceShowInterim(text){
  const list = document.getElementById('voiceChatMessages');
  if(!list) return;
  let ghost = document.getElementById('vxGhost');
  if(!text){ if(ghost) ghost.remove(); return; }
  if(!ghost){ ghost = document.createElement('div'); ghost.id = 'vxGhost'; ghost.className = 'vx-b vx-ghost'; list.appendChild(ghost); }
  ghost.textContent = text + ' …';
  list.scrollTop = list.scrollHeight;
}
function voiceTyping(on){
  const list = document.getElementById('voiceChatMessages');
  if(!list) return;
  let el = document.getElementById('vxTyping');
  if(!on){ if(el) el.remove(); return; }
  if(el) return;
  el = document.createElement('div'); el.id = 'vxTyping'; el.className = 'vx-typing'; el.setAttribute('aria-label', 'L’assistant réfléchit');
  el.innerHTML = '<i></i><i></i><i></i>';
  list.appendChild(el);
  list.scrollTop = list.scrollHeight;
}
function voiceSetChips(chips){
  const box = document.getElementById('voiceChatChips');
  if(!box) return;
  const list = (chips && chips.length ? chips : VOICE_SUGGESTIONS).slice(0, 12);
  box.textContent = '';
  list.forEach(question => {
    const chip = document.createElement('button');
    chip.type = 'button'; chip.className = 'vx-chip'; chip.textContent = question; chip.title = 'Poser cette question';
    chip.addEventListener('click', async event => {
      event.preventDefault(); event.stopPropagation();
      if(voiceBusy) return;
      await submitVoicePhrase(question);
    });
    box.appendChild(chip);
  });
  box.scrollLeft = 0;
}
function resumeVoiceListening(){
  if(voiceChatOpen && !voiceBusy && !voiceSpeaking && voiceRecognition && !voiceListening){
    startVoiceRecognition();
  }
}

/* ---------- Messages ---------- */
function voiceChatAddMessage(role, message){
  const list = document.getElementById('voiceChatMessages');
  if(!list) return null;
  voiceShowInterim('');
  voiceTyping(false);
  const res = (message && typeof message === 'object') ? message : null;
  const bubble = document.createElement('div');
  if(role === 'user'){
    bubble.className = 'vx-b vx-user';
    bubble.textContent = String(message || '');
  }else{
    bubble.className = 'vx-b vx-bot';
    const p = document.createElement('p');
    p.textContent = String(res ? res.text : message || '');
    bubble.appendChild(p);
    if(res && res.items && res.items.length){
      const rows = document.createElement('div'); rows.className = 'vx-rows';
      res.items.forEach(it => {
        const row = document.createElement('div'); row.className = 'vx-row';
        if(it.c && VX_TONE[it.c]) row.style.setProperty('--vx-c', VX_TONE[it.c]);
        const main = document.createElement('div'); main.className = 'vx-row-main';
        const t = document.createElement('div'); t.className = 'vx-row-t'; t.textContent = it.t || '';
        main.appendChild(t);
        if(it.s){ const s = document.createElement('div'); s.className = 'vx-row-s'; s.textContent = it.s; main.appendChild(s); }
        row.appendChild(main);
        if(it.b){ const b = document.createElement('div'); b.className = 'vx-row-b'; b.textContent = it.b; row.appendChild(b); }
        rows.appendChild(row);
      });
      bubble.appendChild(rows);
      if(res.more){
        const more = document.createElement('button'); more.type = 'button'; more.className = 'vx-more';
        more.textContent = '+ ' + res.more + ' autre' + (res.more > 1 ? 's' : '') + ' — tout voir';
        more.addEventListener('click', () => { if(!voiceBusy) submitVoicePhrase('Plus de détails'); });
        bubble.appendChild(more);
      }
    }
    if(res){
      const foot = document.createElement('div'); foot.className = 'vx-foot';
      const replay = document.createElement('button'); replay.type = 'button'; replay.className = 'vx-mini'; replay.textContent = '🔊'; replay.title = 'Écouter'; replay.setAttribute('aria-label', 'Écouter la réponse');
      replay.addEventListener('click', () => speakAnswer(res, true));
      const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'vx-mini'; copy.textContent = '⧉'; copy.title = 'Copier'; copy.setAttribute('aria-label', 'Copier la réponse');
      copy.addEventListener('click', () => {
        const txt = [res.text].concat((res.items || []).map(i => '• ' + [i.t, i.s, i.b].filter(Boolean).join(' — '))).join('\n');
        try{ navigator.clipboard.writeText(txt); copy.textContent = '✓'; setTimeout(() => { copy.textContent = '⧉'; }, 1200); }catch(e){ reportNonFatalError(e); }
      });
      foot.appendChild(replay); foot.appendChild(copy); bubble.appendChild(foot);
    }
  }
  list.appendChild(bubble);
  list.scrollTop = list.scrollHeight;
  return bubble;
}

function voiceNotify(message){
  const res = (message && typeof message === 'object') ? message : null;
  const text = res ? res.text : String(message || '');
  if(voiceChatOpen){
    voiceChatAddMessage('assistant', res || text);
    if(res) voiceSetChips(res.chips);
    speakAnswer(res || text);
  }else{
    alert(text);
  }
}

/* ---------- Panneau ---------- */
function openVoiceChat(){
  voiceEnsureStyle();
  let panel = document.getElementById('voiceChatPanel');
  if(!panel){
    panel = document.createElement('section');
    panel.id = 'voiceChatPanel';
    panel.className = 'vx-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Assistant vocal');
    panel.innerHTML =
      '<div class="vx-head">' +
        '<div class="vx-avatar" aria-hidden="true">🎙️</div>' +
        '<div class="vx-title"><strong>Assistant vocal</strong><div class="vx-status"><span class="vx-dot"></span><span id="voiceChatStatus">Parle ou écris ta question</span></div></div>' +
        '<button type="button" class="vx-iconbtn" id="voiceChatMute" aria-label="Couper la voix" aria-pressed="false">🔊</button>' +
        '<button type="button" class="vx-iconbtn" id="voiceChatClose" aria-label="Fermer" title="Fermer">✕</button>' +
      '</div>' +
      '<div class="vx-msgs" id="voiceChatMessages" aria-live="polite"></div>' +
      '<div class="vx-chips" id="voiceChatChips"></div>' +
      '<form class="vx-composer" id="voiceChatForm" autocomplete="off">' +
        '<input class="vx-input" id="voiceChatInput" type="text" placeholder="Écrire une question…" enterkeyhint="send" autocomplete="off" autocapitalize="sentences">' +
        '<button type="submit" class="vx-send" id="voiceChatSend" aria-label="Envoyer">➤</button>' +
        '<button type="button" class="vx-mic" id="voiceChatMic" aria-label="Parler" title="Parler"><span class="vx-micico">🎙️</span><span class="vx-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>' +
      '</form>';
    document.body.appendChild(panel);
    voiceWelcome();
    voiceSetChips();
    refreshVoiceMuteButton();

    document.getElementById('voiceChatClose').addEventListener('click', closeVoiceChat);
    document.getElementById('voiceChatMute').addEventListener('click', () => {
      voiceSetMuted(!voiceIsMuted());
      if(voiceIsMuted()) voiceStopSpeaking();
      refreshVoiceMuteButton();
    });
    document.getElementById('voiceChatMic').addEventListener('click', () => {
      // Un clic sur le micro interrompt immédiatement la voix de l'assistant.
      if(voiceSpeaking || ('speechSynthesis' in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending))) voiceStopSpeaking();
      if(voiceListening && voiceRecognition){ try{ voiceRecognition.stop(); }catch(e){ reportNonFatalError(e); } return; }
      if(!voiceBusy) startVoiceRecognition(true);
    });
    document.getElementById('voiceChatForm').addEventListener('submit', async e => {
      e.preventDefault();
      const input = document.getElementById('voiceChatInput');
      const phrase = input.value.trim();
      if(!phrase || voiceBusy) return;
      input.value = '';
      voiceStopSpeaking();
      await submitVoicePhrase(phrase);
    });
    panel.addEventListener('keydown', e => { if(e.key === 'Escape'){ e.stopPropagation(); closeVoiceChat(); } });
  }
  panel.hidden = false;
  voiceChatOpen = true;
  // Pas de focus automatique sur le champ texte : cela ouvrirait le clavier mobile.
}
function voiceWelcome(){
  voiceChatAddMessage('assistant', vxR('Bonjour ! Pose-moi une question sur tes réservations, tes logements, l’Agenda ou tes revenus. Tu peux parler ou écrire, et dire « plus de détails » ou « et demain ? » pour poursuivre.', { intent:'welcome' }));
}
function voiceStopSpeaking(){
  voiceSpeakToken++;
  if('speechSynthesis' in window){ try{ window.speechSynthesis.cancel(); }catch(e){ reportNonFatalError(e); } }
  if(voiceSpeaking){ voiceSpeaking = false; voiceSetState(voiceListening ? 'listening' : 'idle', voiceIdleText()); }
}
function closeVoiceChat(){
  // Fermer le panneau coupe immédiatement l'écoute et toute réponse vocale.
  voiceChatOpen = false;
  voiceStopSpeaking();
  const recognition = voiceRecognition;
  voiceRecognition = null;
  voiceListening = false;
  voiceBusy = false;
  if(recognition){
    recognition.onresult = null; recognition.onend = null; recognition.onerror = null; recognition.onstart = null;
    try{ recognition.abort(); }catch(e){ try{ recognition.stop(); }catch(_){ reportNonFatalError(_); } }
  }
  const panel = document.getElementById('voiceChatPanel');
  if(panel) panel.remove();
  const button = document.getElementById('voiceCommandBtn');
  if(button) button.textContent = '🎙️ Assistant vocal';
}

/* ---------- Soumission d'une phrase ---------- */
function answerVoiceQuestion(phrase){ return vxAnswer(phrase, true); }

/* ---------- Ouvertures directes depuis la voix ---------- */
function voiceHandleQuickOpen(phrase){
  const t = vxPrep(phrase);
  const openIntent = /\b(?:ouvre|ouvrir|affiche|montre|accede|va sur|aller sur)\b/.test(t);
  const simple = t.replace(/[.!?]+$/g,'').trim();

  if(/^(?:nouvelle reservation|nouveau sejour|ouvre une nouvelle reservation|ajoute une reservation vide)$/.test(simple)){
    openNewBookingBlank();
    closeVoiceChat();
    return true;
  }
  if(/^(?:nouvel evenement|nouveau rendez vous|nouvelle tache|ouvre agenda|ouvre mon agenda|ouvre l agenda|ajoute un evenement|cree un evenement)$/.test(simple)){
    document.getElementById('agendaBtn').click();
    closeVoiceChat();
    return true;
  }
  if(/^(?:nouveau logement|ajoute un logement|ouvre les logements|ouvre la liste des logements)$/.test(simple)){
    openApartmentsModal();
    closeVoiceChat();
    return true;
  }
  if(/^(?:ouvre le calendrier|affiche le calendrier|va au calendrier|retour au planning)$/.test(simple)){
    document.getElementById('todayBtn').click();
    closeVoiceChat();
    return true;
  }
  if(!openIntent) return false;

  if(/\b(?:reservation|reservations|client|dossier|fiche)\b/.test(t)){
    const candidates = vxFindClients(t);
    if(candidates.length && (candidates[0].strong || candidates[0].exactHit)){
      const score = x => (x.strong ? 10 : 0) + x.hits + (x.longHit ? 1 : 0);
      if(candidates[1] && score(candidates[0]) === score(candidates[1])){
        voiceNotify('J’ai trouvé plusieurs clients possibles. Précise le nom complet pour ouvrir la bonne fiche.');
        return true;
      }
      const list = candidates[0].bookings.slice().sort((a,b)=>{
        const today=todayISO(), fa=a.checkout>=today?0:1, fb=b.checkout>=today?0:1;
        return fa-fb || (fa===0 ? a.checkin.localeCompare(b.checkin) : b.checkin.localeCompare(a.checkin));
      });
      if(list[0]){
        openEditBooking(list[0].id);
        closeVoiceChat();
        return true;
      }
    }
  }

  if(/\b(?:logement|appartement|villa|maison|studio|fiche)\b/.test(t)){
    const found = vxFindApts(t);
    if(found.length===1){
      openApartmentsModal();
      const item=document.querySelector('#apartmentsList [data-apt-id="'+CSS.escape(String(found[0].id))+'"]');
      if(item){
        startEditApartment(item,found[0].id);
        closeVoiceChat();
        return true;
      }
      voiceNotify('Je n’arrive pas à ouvrir cette fiche logement. Réessaie depuis le menu Logements.');
      return true;
    }
    if(found.length>1){
      voiceNotify('Plusieurs logements correspondent. Donne-moi le nom exact du logement à ouvrir.');
      return true;
    }
  }

  if(/\b(?:evenement|tache|menage|intervention)\b/.test(t)){
    const words=t.split(' ').filter(w=>w.length>=4&&!VX_STOP.has(w));
    const matches=(agendaEvents||[]).map(ev=>{
      const hay=vxNorm((ev.title||'')+' '+(ev.description||''));
      return {ev,score:words.filter(w=>hay.includes(w)).length};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
    if(matches.length && (!matches[1] || matches[0].score>matches[1].score)){
      editAgendaEvent(matches[0].ev.id);
      closeVoiceChat();
      return true;
    }
    if(matches.length>1 && matches[0].score===matches[1].score){
      voiceNotify('Plusieurs événements correspondent. Précise leur titre ou leur date.');
      return true;
    }
  }
  return false;
}

async function submitVoicePhrase(phrase){
  phrase = String(phrase || '').trim();
  if(!phrase || voiceBusy) return;
  voiceBusy = true;
  voiceChatAddMessage('user', phrase);
  voiceSetState('busy', 'Je cherche…');
  try{
    if(voiceHandleQuickOpen(phrase)) return;
    const features = vxFeatures(phrase);
    const route = vxRoute(features);
    // Le moteur local répond d'abord aux questions métier qu'il sait traiter :
    // c'est immédiat, fiable et cela évite un appel IA inutile.
    if(!vxIsCommand(features)){
      const local = answerVoiceQuestion(phrase);
      if(local){ voiceNotify(local); return; }
      voiceTyping(true);
      voiceSetState('busy', 'Je consulte le planning…');
      const handled = await interpretVoiceCommandWithAI(phrase, true);
      if(handled) return;
      voiceNotify(vxUnknownReply(phrase));
      return;
    }
    const local = answerVoiceQuestion(phrase);
    if(local){ voiceNotify(local); return; }
    voiceTyping(true);
    voiceSetState('busy', 'Je prépare ta demande…');
    await interpretVoiceCommandWithAI(phrase, false);
  }catch(error){
    voiceNotify('Oups, une erreur est survenue : ' + (error && error.message ? error.message : error));
  }finally{
    voiceTyping(false);
    voiceBusy = false;
    if(voiceChatOpen){
      voiceSetState(voiceSpeaking ? 'speaking' : (voiceListening ? 'listening' : 'idle'), voiceSpeaking ? 'Je réponds…' : voiceIdleText());
      if(!voiceSpeaking && voiceRecognition && !voiceListening) startVoiceRecognition();
    }
  }
}

/* ---------- Reconnaissance vocale ---------- */
function voicePickAlternative(result){
  const alts = [];
  for(let k = 0; k < result.length && k < 4; k++){
    const tr = result[k] && result[k].transcript ? String(result[k].transcript).trim() : '';
    if(tr && !alts.includes(tr)) alts.push(tr);  }
  if(alts.length < 2) return alts[0] || '';
  let best = alts[0], bestScore = -1;
  alts.forEach((a, i) => {
    let score = 0;
    try{
      const route = vxRoute(vxFeatures(a));
      if(route) score = route.cmd ? 1 : (route.h === 'client' ? 3 : 2);
    }catch(e){ reportNonFatalError(e); }
    score -= i * 0.1;
    if(score > bestScore){ bestScore = score; best = a; }
  });
  return best;
}

function startVoiceRecognition(manual){
  // Ne jamais ouvrir le micro pendant que l'assistant parle.
  if(voiceSpeaking || ('speechSynthesis' in window && window.speechSynthesis.speaking)) return;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SpeechRecognition){
    voiceNotify('La reconnaissance vocale n’est pas disponible dans ce navigateur (essaie Chrome ou Safari). Tu peux toujours écrire ta demande.');
    return;
  }
  if(voiceListening || voiceBusy) return;
  if(!voiceRecognition){
    voiceRecognition = new SpeechRecognition();
    voiceRecognition.lang = 'fr-FR';
    voiceRecognition.continuous = false;
    voiceRecognition.interimResults = true;
    voiceRecognition.maxAlternatives = 3;
    voiceRecognition.onstart = () => {
      voiceListening = true;
      voiceSetState('listening', 'Je t’écoute…');
      const mic = document.getElementById('voiceChatMic');
      if(mic){ mic.classList.add('is-on'); mic.setAttribute('aria-label', 'Arrêter l’écoute'); }
      const topButton = document.getElementById('voiceCommandBtn');
      if(topButton) topButton.textContent = '🎙️ Je t’écoute…';
    };
    voiceRecognition.onresult = async event => {
      // Ignore tout résultat tardif capté pendant une réponse vocale.
      if(voiceSpeaking || ('speechSynthesis' in window && window.speechSynthesis.speaking)) return;
      let finalText = '', interim = '';
      for(let i = event.resultIndex; i < event.results.length; i++){
        const part = event.results[i];
        if(part.isFinal) finalText += (finalText ? ' ' : '') + voicePickAlternative(part);
        else interim += (part[0] ? part[0].transcript : '');
      }
      if(!finalText){ voiceShowInterim(interim.trim()); return; }
      voiceShowInterim('');
      if(finalText.trim()) await submitVoicePhrase(finalText.trim());
    };
    voiceRecognition.onerror = event => {
      const code = event && event.error;
      if(code === 'aborted') return;
      if(code === 'no-speech'){ voiceSetState('idle', 'Rien entendu — touche le micro pour reparler'); return; }
      let message = 'Je n’ai pas réussi à comprendre. Réessaie ou écris ta demande.';
      if(code === 'not-allowed' || code === 'service-not-allowed') message = 'Le micro est bloqué. Autorise-le dans les réglages du navigateur pour ce site.';
      else if(code === 'network') message = 'La reconnaissance vocale a besoin d’Internet. Tu peux aussi écrire ta demande.';
      else if(code === 'audio-capture') message = 'Aucun micro n’a été détecté sur cet appareil.';
      voiceChatAddMessage('assistant', message);
    };
    voiceRecognition.onend = () => {
      voiceListening = false;
      const mic = document.getElementById('voiceChatMic');
      if(mic){ mic.classList.remove('is-on'); mic.setAttribute('aria-label', 'Parler'); }
      const topButton = document.getElementById('voiceCommandBtn');
      if(topButton) topButton.textContent = '🎙️ Assistant vocal';
      if(voiceChatOpen && !voiceBusy && !voiceSpeaking){
        const status = document.getElementById('voiceChatStatus');
        if(status && !/Rien entendu/.test(status.textContent)) voiceSetState('idle', voiceIdleText());
      }
    };
  }
  try{ voiceRecognition.start(); }catch(e){ reportNonFatalError(e); }
}

function startVoiceCommand(){
  openVoiceChat();
  startVoiceRecognition(true);
}

/* ---------- Synthèse vocale ---------- */
function voiceDateFR(v){
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? isoToFR(v) : String(v || '');
}
function voiceBestVoice(){
  if(!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if(!voices.length) return voiceVoiceCache;
  if(voiceVoiceCache && voices.includes(voiceVoiceCache)) return voiceVoiceCache;
  const score = v => {
    if(!/^fr/i.test(v.lang)) return -1;
    let s = /^fr[-_]FR$/i.test(v.lang) ? 10 : 5;
    if(/google|amelie|amélie|thomas|audrey|aurelie|marie|denise|henri|eloise|siri|premium|enhanced|natural|neural/i.test(v.name)) s += 6;
    if(/compact|espeak/i.test(v.name)) s -= 4;
    if(v.localService) s += 1;
    return s;
  };
  const best = voices.map(v => ({ v, s: score(v) })).filter(x => x.s >= 0).sort((a, b) => b.s - a.s)[0];
  voiceVoiceCache = best ? best.v : null;
  return voiceVoiceCache;
}
if('speechSynthesis' in window){
  try{ window.speechSynthesis.getVoices(); window.speechSynthesis.addEventListener('voiceschanged', () => { voiceVoiceCache = null; voiceBestVoice(); }); }catch(e){ reportNonFatalError(e); }
}
function voiceCleanSpeech(text){
  const ty = vxYearOf(todayISO());
  return String(text || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g, (m, d, mo, y) => (+d === 1 ? '1er' : +d) + ' ' + VX_MONTHS_FR[+mo - 1] + (+y !== ty ? ' ' + y : ''))
    .replace(/(\d)[\u202f\u00a0 ](?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d),(\d)/g, '$1 virgule $2')
    .replace(/€/g, ' euros').replace(/%/g, ' pour cent')
    .replace(/\b(\d+) ?h ?(\d{2})\b/g, '$1 heures $2')
    .replace(/[•·→⧉]/g, ', ').replace(/\s*—\s*/g, ', ')
    .replace(/\n+/g, '. ').replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
}
function voiceChunks(text){
  const parts = text.match(/[^.!?;:]+[.!?;:]*\s*/g) || [text];
  const chunks = []; let cur = '';
  parts.forEach(p => {
    if((cur + p).length > 190 && cur){ chunks.push(cur.trim()); cur = p; } else cur += p;
  });
  if(cur.trim()) chunks.push(cur.trim());
  return chunks;
}
function speakAnswer(content, force){
  try{
    if(!('speechSynthesis' in window) || (voiceIsMuted() && !force)) return;
    const res = (content && typeof content === 'object') ? content : null;
    let source = res ? (res.speech || ([res.text].concat((res.items || []).slice(0, 4).map(i => [i.t, i.s].filter(Boolean).join(' '))).join('. '))) : content;
    const spoken = voiceCleanSpeech(source);
    if(!spoken) return;
    // Couper le micro pendant toute la réponse : l'assistant ne doit pas se retranscrire lui-même.
    const token = ++voiceSpeakToken;
    voiceSpeaking = true;
    voiceSetState('speaking', 'Je réponds…');
    if(voiceRecognition && voiceListening){ try{ voiceRecognition.stop(); }catch(e){ reportNonFatalError(e); } }
    window.speechSynthesis.cancel();
    const voice = voiceBestVoice();
    const chunks = voiceChunks(spoken);
    const finish = () => {
      if(token !== voiceSpeakToken) return;
      voiceSpeaking = false;
      if(voiceChatOpen) voiceSetState('idle', voiceIdleText());
      resumeVoiceListening();     // reprise de l'écoute uniquement après la fin réelle de la lecture
    };
    chunks.forEach((chunk, idx) => {
      const u = new SpeechSynthesisUtterance(chunk);
      u.lang = 'fr-FR'; u.rate = 1.04; u.pitch = 1;
      if(voice) u.voice = voice;
      if(idx === chunks.length - 1){ u.onend = finish; }
      u.onerror = ev => { if(!ev || ev.error !== 'canceled' && ev.error !== 'interrupted') finish(); };
      window.speechSynthesis.speak(u);
    });
  }catch(e){
    voiceSpeaking = false;
    resumeVoiceListening();
  }
}

/* ---------- Questions non comprises : propositions ---------- */
function vxUnknownReply(phrase){
  const t = vxPrep(phrase);
  let chips;
  if(/\b(?:combien|total|nombre)\b/.test(t)) chips = ['Combien ai-je gagné ce mois-ci ?', 'Combien de réservations cette année ?', 'Quel est le taux d’occupation ce mois-ci ?'];
  else if(/\b(?:qui|quels?|quelles?)\b/.test(t)) chips = ['Qui est là en ce moment ?', 'Quelles sont les arrivées demain ?', 'Qui n’a pas encore payé ?'];
  else if(/\b(?:quand|libre|dispo\w*)\b/.test(t)) chips = ['Quand est-ce libre ?', 'Quels logements sont libres ce mois-ci ?', 'Quelles sont les arrivées demain ?'];
  else chips = ['Résumé de la journée', 'Quels ménages sont à faire ?', 'Que sais-tu faire ?'];
  return vxR('Je n’ai pas bien compris cette demande. Essaie de la reformuler, par exemple :', { intent:'unknown', items: chips.map(c => ({ t:c })), chips, speech:'Je n’ai pas bien compris. Tu peux reformuler, ou demander par exemple : ' + chips[0] + '.' });
}

/* Contexte envoyé à l'IA : les séjours récents / à venir (et ceux dont le client est cité), triés du plus proche
   d'aujourd'hui au plus lointain. Avant : TOUTES les réservations et tous les événements, alors que le
   serveur n'en gardait que les 60 premiers (les plus anciens). Résultat : requête plus légère, réponses plus rapides
   et plus pertinentes. */
function voiceDistanceFromToday(dateText){
  const t = new Date(String(dateText||'').slice(0,10) + 'T12:00:00').getTime();
  return isNaN(t) ? 1e15 : Math.abs(t - Date.now());
}
function voiceContextBookings(phrase){
  const d = new Date(); d.setDate(d.getDate() - 45);
  const pad = n => String(n).padStart(2,'0');
  const cutoff = d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
  const normalized = vxPrep(phrase);
  const period = vxFeatures(phrase).period();
  const namedMatches = vxFindClients(normalized);
  const namedIds = new Set(namedMatches.flatMap(c => (c.bookings || []).map(b => String(b.id))));
  const named = [], inPeriod = [], recent = [];
  const focusMention = /\b(?:son|sa|ses|ce client|cette reservation|cette resa|ce sejour|ce dossier|le meme sejour)\b/.test(normalized);
  const focusId = vxCtx.focusType === 'apartment' ? null : (vxCtx.bookingId || voiceLastBookingId);
  if(!namedIds.size && focusMention && focusId){
    const focused = bookings.find(b => String(b.id) === String(focusId));
    if(focused) named.push(focused);
  }
  (bookings||[]).forEach(b=>{
    if(!b) return;
    const client = vxNorm(b.client || '');
    const cited = namedIds.has(String(b.id)) || (client.length >= 3 && normalized.includes(client));
    const start = String(b.checkin || '');
    const end = String(b.checkout || b.checkin || '');
    const overlapsPeriod = period && start && end &&
      start < String(period.end || '9999-12-31') && end > String(period.start || '0000-01-01');
    if(cited) named.push(b);
    else if(overlapsPeriod) inPeriod.push(b);
    else if(end && end >= cutoff) recent.push(b);
  });
  inPeriod.sort((a,b)=>String(a.checkin||'').localeCompare(String(b.checkin||'')));
  recent.sort((a,b)=>voiceDistanceFromToday(a.checkin||a.checkout) - voiceDistanceFromToday(b.checkin||b.checkout));
  const seen = new Set();
  return named.concat(inPeriod,recent).filter(b=>{
    const id = String(b.id);
    if(seen.has(id)) return false;
    seen.add(id);
    return true;
  }).slice(0,100);
}
function voiceContextAgenda(phrase){
  const todayGuadeloupe=dateInTimeZoneISO(new Date(),'America/Guadeloupe');
  const cutoffDate=new Date(todayGuadeloupe+'T12:00:00-04:00');
  cutoffDate.setDate(cutoffDate.getDate()-7);
  const cutoff=dateInTimeZoneISO(cutoffDate,'America/Guadeloupe');
  const period = phrase ? vxFeatures(phrase).period() : null;
  const relevant = [], recent = [];
  (agendaEvents||[]).forEach(e=>{
    if(!e) return;
    const start = String(e.start_at || '').slice(0,10);
    const end = String(e.end_at || e.start_at || '').slice(0,10);
    const overlaps = period && start &&
      start < String(period.end || '9999-12-31') && end >= String(period.start || '0000-01-01');
    if(overlaps) relevant.push(e);
    else if(end >= cutoff) recent.push(e);
  });
  relevant.sort((a,b)=>String(a.start_at||'').localeCompare(String(b.start_at||'')));
  recent.sort((a,b)=>voiceDistanceFromToday(a.start_at) - voiceDistanceFromToday(b.start_at));
  return (period ? relevant.concat(recent) : recent).slice(0,60);
}

async function interpretVoiceCommandWithAI(phrase, readOnly=false){
  try{
    const explicitNewBooking = !readOnly && /\b(?:nouvelle reservation|nouveau sejour|ajoute(?:r)?|rajoute(?:r)?|cree(?:r)?|enregistre(?:r)?|reserve(?:r)?|mets?|inscris?|planifie(?:r)?)\b/.test(vxPrep(phrase)) && /\b(?:reservation|sejour|client)\b/.test(vxPrep(phrase)) && !/\b(?:modifie|modifier|change|changer|corrige|corriger|prolonge|prolonger|decale|decaler|annule|annuler|supprime|supprimer)\b/.test(vxPrep(phrase));
    let contextualPhrase = phrase;
    if(explicitNewBooking) contextualPhrase += '\n[INSTRUCTION PRIORITAIRE : l’utilisateur demande explicitement de CRÉER UNE NOUVELLE réservation. Action obligatoire = create. Ne jamais choisir update ni cibler une réservation existante, même si les dates ou le logement chevauchent une réservation déjà présente. Le chevauchement doit être signalé comme une alerte séparée.]';
    const normalizedPhrase = vxPrep(phrase);
    const explicitClients = vxFindClients(normalizedPhrase);
    const explicitApts = vxFindApts(normalizedPhrase);
    const focusedBooking = vxCtx.focusType === 'apartment' ? null : bookings.find(b => String(b.id) === String(vxCtx.bookingId || voiceLastBookingId));
    const explicitClient = explicitClients.length === 1 ? explicitClients[0] : null;
    const clientBookings = explicitClient ? (explicitClient.bookings || []) : [];
    const focusedMatchesClient = !!(focusedBooking && clientBookings.some(b => String(b.id) === String(focusedBooking.id)));
    const namedBooking = explicitClient
      ? (clientBookings.length === 1 ? clientBookings[0] : (focusedMatchesClient ? focusedBooking : null))
      : null;
    // Si un nom de client est prononcé, ne jamais retomber silencieusement
    // sur une réservation de contexte appartenant à quelqu'un d'autre.
    const bookingUpdateTarget = !explicitNewBooking
      ? (explicitClients.length ? namedBooking : focusedBooking)
      : null;
    const hasUpdateVerb = /\b(?:modifi\w*|chang\w*|corrig\w*|complet\w*|prolong\w*|decal\w*|deplac\w*|remplac\w*|renseign\w*|attribu\w*|affect\w*|associ\w*|rectifi\w*|actualis\w*|ajust\w*|avanc\w*|retard\w*|augment\w*|diminu\w*)\b/.test(normalizedPhrase);
    const hasBookingFieldCue = explicitApts.length > 0 ||
      /\b(?:arrivee|arriver|depart|partir|checkin|checkout|date|dates|logement|appartement|villa|maison|studio|tarif|prix|commission|acompte|arrhes|statut|plateforme|source)\b/.test(normalizedPhrase);
    const bookingUpdateIntent = !readOnly && !explicitNewBooking &&
      ((!!bookingUpdateTarget && (hasUpdateVerb || hasBookingFieldCue)) ||
       (explicitClients.length > 0 && (hasUpdateVerb || hasBookingFieldCue)));
    if(!readOnly && explicitClients.length > 1 && bookingUpdateIntent){
      voiceNotify('Plusieurs clients correspondent à ta demande : ' +
        explicitClients.slice(0,4).map(c=>c.name).join(', ') +
        '. Lequel veux-tu modifier ?');
      return true;
    }
    if(!readOnly && explicitClient && clientBookings.length > 1 && !namedBooking && bookingUpdateIntent){
      voiceNotify('Il existe plusieurs réservations pour ' + explicitClient.name +
        '. Précise le logement ou les dates du séjour à modifier.');
      return true;
    }
    if(!readOnly && bookingUpdateTarget && hasUpdateVerb &&
       /\b(?:logement|appartement|villa|maison|studio)\b/.test(normalizedPhrase) &&
       explicitApts.length === 0){
      voiceNotify('Pour la réservation de ' + (bookingUpdateTarget.client || 'ce client') + ', quel logement veux-tu attribuer ?');
      return true;
    }
    if(!explicitNewBooking && bookingUpdateTarget && bookingUpdateIntent){
      contextualPhrase += '\n[INSTRUCTION PRIORITAIRE : modifier la réservation existante du client ' +
        (bookingUpdateTarget.client || 'client sans nom') +
        '. Identifiant exact target=' + bookingUpdateTarget.id +
        '. action=update et objectType=reservation obligatoires. Les informations de logement et de dates dictées concernent cette réservation précise. Ne jamais basculer vers une autre réservation qui chevauche les mêmes dates, même logement ou même client. Ne jamais modifier la fiche logement.]';
    }else if(!explicitNewBooking && !explicitClients.length && focusedBooking){
      contextualPhrase += '\n[CONTEXTE PRIORITAIRE : la réservation concernée est celle de ' +
        (focusedBooking.client || 'client sans nom') +
        ', identifiant exact ' + focusedBooking.id +
        ', au logement ' + vxAptName(focusedBooking.apartmentId) +
        ', du ' + (focusedBooking.checkin || 'date manquante') +
        ' au ' + (focusedBooking.checkout || 'date manquante') +
        '. Les mots « son logement », « ses dates », « ce séjour » et « cette réservation » concernent cette réservation.]';
    }else if(!explicitNewBooking && !explicitClients.length && vxCtx.aptIds && vxCtx.aptIds.length){
      const currentApts = apartments.filter(a => vxCtx.aptIds.includes(String(a.id)));
      if(currentApts.length) contextualPhrase += '\n[Contexte : le logement concerné est ' +
        currentApts.map(a => a.name).join(', ') +
        '. La demande actuelle concerne ce logement.]';
    }    const token = await sbToken();
    const today = dateInTimeZoneISO(new Date(),'America/Guadeloupe');

    const bookingModal = document.getElementById('modalBackdrop');
    const bookingIsOpen = bookingModal && !bookingModal.hidden;

    const response = await fetch(
      SB_URL + '/functions/v1/voice-assistant',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SB_KEY,
          'Authorization': 'Bearer ' + token
        },
        signal: AbortSignal.timeout(22000),
        body: JSON.stringify({
          phrase: contextualPhrase,
          today,
          readOnly,
          apartments: apartments.map(a=>({
            id:a.id,
            name:a.name,
            propertyType:a.propertyType,
            commune:a.commune,
            bedroomCount:a.bedroomCount,
            maxGuests:a.maxGuests,
            commissionPercent:a.commissionPercent,
            cleaningDurationMinutes:a.cleaningDurationMinutes
          })),
          statuses: STATUSES.map(s=>({key:s.key,label:s.label})),
          sources: SOURCES.map(s=>({key:s.key,label:s.label})),
          bookings: voiceContextBookings(contextualPhrase).map(b=>({
            id:b.id,
            apartmentId:b.apartmentId,
            client:b.client,
            checkin:b.checkin,
            checkout:b.checkout,
            status:b.status,
            source:b.source,
            adults:b.adults,
            children:b.children,
            babies:b.babies,
            total:b.total,
            pricePerNight:b.pricePerNight,
            commissionPercent:b.commissionPercent,
            commissionAmount:b.commissionAmount,
            depositAmount:b.depositAmount,
            checkinTime:b.checkinTime,
            checkoutTime:b.checkoutTime,
            flightNumber:b.flightNumber,
            flightTime:b.flightTime,
            invoice:b.invoice,
            notes:b.notes,
            services:Array.isArray(b.services)?b.services.map(s=>({label:s.label,price:s.price})):[],
          })),
          agenda: voiceContextAgenda(contextualPhrase).map(e=>({
            id:e.id,
            title:e.title,
            description:e.description,
            start_at:e.start_at,
            end_at:e.end_at,
            apartment_id:e.apartment_id,
            category:e.category,
            location:e.location
          }))
        })
      }
    );

    const data = await response.json();
    if(!response.ok) throw new Error(data.error || 'Erreur du service vocal.');

    const result = data.result || {};
    if(bookingUpdateIntent && bookingUpdateTarget){
      result.action = 'update';
      result.objectType = 'reservation';
      result.target = bookingUpdateTarget.id;
      result.client = result.client || bookingUpdateTarget.client || '';
      result.clarification = '';
      if(explicitApts.length === 1) result.apartmentName = explicitApts[0].name;
      const spoken = vxPrep(phrase);
      const extractDate = cue => {
        // VX_MONTH_RE contient son propre groupe : on le rend non capturant ici.
        const monthPattern = VX_MONTH_RE.slice(1, -1);
        const re = new RegExp('\\b(?:' + cue + ')\\s+(?:le\\s+)?(\\d{1,2})\\s+(' + monthPattern + ')(?:\\s+(20\\d{2}))?\\b');
        const m = spoken.match(re);
        if(!m) return '';
        const month = vxMonthIdx(m[2]), day = Number(m[1]);
        if(!Number.isInteger(month)) return '';
        const year = m[3] ? Number(m[3]) : vxPickYear(month, day, 'future');
        return day >= 1 && day <= daysInMonth(year, month) ? toISO(year, month, day) : '';
      };
      const arrival = extractDate('arrivee|arriver|checkin|check in');
      const departure = extractDate('depart|partir|checkout|check out');
      if(arrival) result.startDate = arrival;
      if(departure) result.endDate = departure;
      const stay = vxPeriod(spoken, 'future');
      if(stay && stay.kind === 'stay'){
        if(!result.startDate) result.startDate = stay.start;
        if(!result.endDate) result.endDate = stay.stayEnd || addDaysISO(stay.end, -1);
      }
    }
    // Une demande explicite de nouvelle réservation ne doit jamais être transformée
    // en modification d’un séjour existant, même si ses dates se chevauchent.
    if(explicitNewBooking && result.objectType === 'reservation' && result.action === 'update'){
      result.action = 'create';
      result.target = null;
    }

    const aiAnswer = String(result.answer || '').trim();
    if(aiAnswer && (!result.action || result.action === 'unknown') && (!result.objectType || result.objectType === 'unknown') && !result.clarification){
      voiceNotify(vxR(aiAnswer, { intent:'ai', chips:['Plus de détails', 'Que sais-tu faire ?'] }));
      return true;
    }

    if(result.clarification){
      voiceNotify(result.clarification);
      return true;
    }

    // Une consultation reste strictement en lecture seule. Si l'IA ne sait pas
    // répondre, on laisse le moteur local essayer plutôt que d'afficher une fausse action.
    if(readOnly) return false;

    if(result.objectType === 'apartment'){
      const aptFields = [
        ['name','Nom'],['owner','Propriétaire'],['commissionPercent','Commission'],
        ['propertyType','Type'],['commune','Commune'],['bedroomCount','Chambres'],
        ['maxGuests','Capacité'],['propertyAddress','Adresse du logement'],
        ['ownerPhone','Téléphone propriétaire'],['ownerEmail','Email propriétaire'],
        ['ownerAddress','Adresse propriétaire'],['cleaningDurationMinutes','Durée ménage']
      ];
      const hasValue = value => value !== null && value !== undefined && value !== '';
      if(result.action === 'delete'){
        const apt = apartments.find(a=>String(a.id)===String(result.target));
        if(!apt){ voiceNotify('Je ne trouve pas ce logement. Précise son nom.'); return; }
        deleteApartment(apt.id);
        return;
      }
      if(!['create','update'].includes(result.action)){
        voiceNotify('Je ne peux pas effectuer cette action sur un logement.');
        return;
      }
      const apt = result.action === 'update'
        ? apartments.find(a=>String(a.id)===String(result.target))
        : null;
      if(result.action === 'update' && !apt){
        voiceNotify('Je ne trouve pas le logement à modifier. Précise son nom.');
        return;
      }
      if(result.action === 'create' && !hasValue(result.name)){
        voiceNotify('Quel nom veux-tu donner à ce logement ?');
        return;
      }
      const changes = aptFields.filter(([key])=>hasValue(result[key]))
        .map(([key,label])=>label+' : '+result[key]);
      if(!changes.length){
        voiceNotify('Je n’ai reconnu aucun champ à renseigner pour ce logement.');
        return;
      }
      const backdrop = document.getElementById('apartmentsBackdrop');
      backdrop.hidden = false;
      renderApartmentsList();
      showConfirm(
        (result.action === 'create' ? 'Préparer l’ajout du logement ?' : 'Préparer la modification de '+apt.name+' ?')+
        '\n\n'+changes.join('\n'),
        ()=>{
          if(result.action === 'create'){
            const fields = {
              name:'newAptName',owner:'newAptOwner',commissionPercent:'newAptCommission',
              propertyType:'newAptType',commune:'newAptCommune',bedroomCount:'newAptBedrooms',
              maxGuests:'newAptMaxGuests',propertyAddress:'newAptPropertyAddress',
              ownerPhone:'newAptOwnerPhone',ownerEmail:'newAptOwnerEmail',
              ownerAddress:'newAptOwnerAddress',cleaningDurationMinutes:'newAptCleaningDuration'
            };
            Object.entries(fields).forEach(([key,id])=>{
              if(hasValue(result[key])) document.getElementById(id).value = result[key];
            });
            voiceNotify('Le formulaire du logement est prêt. Vérifie les informations puis appuie sur « Ajouter ».');
          }else{
            const item = document.querySelector('#apartmentsList [data-apt-id="'+CSS.escape(apt.id)+'"]');
            if(!item){ voiceNotify('Impossible d’ouvrir le formulaire de modification.'); return; }
            startEditApartment(item, apt.id);
            const fields = {
              name:'editAptName',owner:'editAptOwner',commissionPercent:'editAptCommission',
              propertyType:'editAptType',commune:'editAptCommune',bedroomCount:'editAptBedrooms',
              maxGuests:'editAptMaxGuests',propertyAddress:'editAptPropertyAddress',
              ownerPhone:'editAptOwnerPhone',ownerEmail:'editAptOwnerEmail',
              ownerAddress:'editAptOwnerAddress',cleaningDurationMinutes:'editAptCleaningDuration'
            };
            Object.entries(fields).forEach(([key,id])=>{
              if(hasValue(result[key])) document.getElementById(id).value = result[key];
            });
            closeVoiceChat();
          }
        }
      );
      return;
    }

if(result.action === 'delete' && result.objectType === 'reservation'){
  const targetBooking = bookings.find(
    b => String(b.id) === String(result.target)
  );

  if(!targetBooking){
    voiceNotify('Je ne trouve pas la réservation à supprimer. Précise le nom du client et le logement.');
    return;
  }

  showConfirm(
    'Confirmer la suppression de la réservation de ' +
    (targetBooking.client || 'client sans nom') + ' ?',
    ()=>{
      const id = targetBooking.id;
      bookings = bookings.filter(b=>b.id !== id);
      saveBookings();

      if(bookingIsOpen) closeBookingModal();

      requestAnimationFrame(()=>renderAll());

      if(syncUrl){
        queueBookingDelete(id);
        setSyncStatus('syncing');
        flushPendingSync();
      }
    }
  );

  return;
}

  if(!['create','update','delete'].includes(result.action) ||
   !['reservation','agenda'].includes(result.objectType)){
      voiceNotify(vxUnknownReply(phrase));
      return;
    }
    
if(result.objectType === 'agenda'){
  const agendaForm = document.getElementById('agendaForm');
  const agendaPanel = document.getElementById('agendaPanel');

  const targetEvent = agendaEvents.find(
    e => String(e.id) === String(result.target)
  );

  if(result.action === 'delete'){
    if(!targetEvent){
      voiceNotify('Je ne trouve pas cet événement dans l’Agenda.');
      return;
    }

    showConfirm('Supprimer l’événement « ' + targetEvent.title + ' » ?', async ()=>{
      await deleteAgendaEvent(targetEvent.id);
      editingAgendaId = null;
      agendaForm.hidden = true;
      agendaPanel.hidden = true;
      renderAgenda();
      renderCalendar();
    });
    return;
  }

  if(result.action === 'update' && !targetEvent){
    voiceNotify('Je ne trouve pas l’événement à modifier.');
    return;
  }

  const fields = [];
  if(result.title) fields.push('Titre : ' + result.title);
  if(result.startDate) fields.push('Date : ' + voiceDateFR(result.startDate));
  if(result.startTime) fields.push('Heure : ' + result.startTime);
  if(result.endDate) fields.push('Fin : ' + voiceDateFR(result.endDate));
  if(result.endTime) fields.push('Heure de fin : ' + result.endTime);
  if(result.notes) fields.push('Description : ' + result.notes);

  const apartment = apartments.find(a =>
    a.name.trim().toLowerCase() ===
    String(result.apartmentName || '').trim().toLowerCase()
  );
  if(apartment) fields.push('Logement : ' + apartment.name);

  if(!fields.length){
    voiceNotify('Je n’ai reconnu aucune information pour l’Agenda.');
    return;
  }

    // Le formulaire Agenda remplace l'assistant dès son ouverture.
    if(typeof closeVoiceChat === 'function') closeVoiceChat();
    if(result.action === 'update'){
      editingAgendaId = targetEvent.id;
      agendaPanel.hidden = false;
      document.getElementById('agendaAddBtn').hidden = true;
      document.getElementById('agendaEventsList').hidden = true;

      const start = targetEvent.start_at ? new Date(targetEvent.start_at) : null;
      const end = targetEvent.end_at ? new Date(targetEvent.end_at) : null;

      const frDate = d => d && !isNaN(d.getTime())
        ? String(d.getDate()).padStart(2,'0') + '/' +
          String(d.getMonth()+1).padStart(2,'0') + '/' + d.getFullYear()
        : '';

      document.getElementById('agendaTitle').value = targetEvent.title || '';
      document.getElementById('agendaDescription').value = targetEvent.description || '';
      document.getElementById('agendaStartDate').value = frDate(start);
      document.getElementById('agendaStartTime').value = start
        ? String(start.getHours()).padStart(2,'0') + ':' + String(start.getMinutes()).padStart(2,'0')
        : '';
      document.getElementById('agendaEndDate').value = frDate(end);
      document.getElementById('agendaEndTime').value = end
        ? String(end.getHours()).padStart(2,'0') + ':' + String(end.getMinutes()).padStart(2,'0')
        : '';
      document.getElementById('agendaCategory').value = targetEvent.category || 'personnel';
      document.getElementById('agendaApartment').value = targetEvent.apartment_id || '';
      agendaForm.hidden = false;
    }else if(!agendaForm || agendaForm.hidden){
      document.getElementById('agendaBtn').click();
    }

    if(result.title) document.getElementById('agendaTitle').value = result.title;
    if(result.notes) document.getElementById('agendaDescription').value = result.notes;

    const toFR = value => {
      if(!value) return '';
      const p = value.split('-');
      return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : '';
    };

    if(result.startDate) document.getElementById('agendaStartDate').value = toFR(result.startDate);
    if(result.startTime) document.getElementById('agendaStartTime').value = result.startTime;
    if(result.endDate) document.getElementById('agendaEndDate').value = toFR(result.endDate);
    if(result.endTime) document.getElementById('agendaEndTime').value = result.endTime;
    if(apartment) document.getElementById('agendaApartment').value = apartment.id;

    agendaForm.hidden = false;
  return;
}

let targetBooking = null;

if(result.action === 'update'){
  // La réservation déjà sélectionnée dans la conversation reste prioritaire.
  // Les nouveaux logement/dates sont des champs à modifier, jamais un critère
  // pour remplacer silencieusement la réservation cible par une réservation voisine.
  const focusedBooking = vxCtx.focusType === 'booking'
    ? bookings.find(b => String(b.id) === String(vxCtx.bookingId || voiceLastBookingId))
    : null;
  targetBooking = focusedBooking || bookings.find(
    b => String(b.id) === String(result.target)
  );

  if(!targetBooking){
    voiceNotify('Je ne trouve pas la réservation à modifier. Précise le client et le logement.');
    return;
  }
  if(focusedBooking) result.target = focusedBooking.id;
}
    const apartment = apartments.find(a =>
      a.name.trim().toLowerCase() ===
      String(result.apartmentName || '').trim().toLowerCase()
    );

    const hasValue = value =>
      value !== null && value !== undefined && value !== '';

    const changes = [];

    if(apartment) changes.push('Logement : ' + apartment.name);
    if(hasValue(result.client)) changes.push('Client : ' + result.client);
    if(hasValue(result.phone)) changes.push('Téléphone : ' + result.phone);
    if(hasValue(result.startDate)) changes.push('Arrivée : ' + voiceDateFR(result.startDate));
    if(hasValue(result.endDate)) changes.push('Départ : ' + voiceDateFR(result.endDate));
    if(hasValue(result.adults)) changes.push('Adultes : ' + result.adults);
    if(hasValue(result.children)) changes.push('Enfants : ' + result.children);
    if(hasValue(result.babies)) changes.push('Bébés : ' + result.babies);
    if(hasValue(result.pricePerNight)) changes.push('Prix par nuit : ' + result.pricePerNight);
    if(hasValue(result.total)) changes.push('Total : ' + result.total);
    if(hasValue(result.commissionPercent)) changes.push('Commission : ' + result.commissionPercent + '%');
    if(hasValue(result.commissionAmount)) changes.push('Montant commission : ' + result.commissionAmount);
    if(hasValue(result.depositAmount)) changes.push('Acompte : ' + result.depositAmount);
    if(hasValue(result.checkinTime)) changes.push('Heure arrivée : ' + result.checkinTime);
    if(hasValue(result.checkoutTime)) changes.push('Heure départ : ' + result.checkoutTime);
    if(hasValue(result.flightNumber)) changes.push('Vol : ' + result.flightNumber);
    if(hasValue(result.flightTime)) changes.push('Heure du vol : ' + result.flightTime);
    if(hasValue(result.tenantAddress)) changes.push('Adresse : ' + result.tenantAddress);
    if(hasValue(result.notes)) changes.push('Remarques : ' + result.notes);
    if(Array.isArray(result.services) && result.services.length){
  result.services.forEach(s=>{
    if(s && s.label){
      changes.push('Prestation : ' + s.label +
        (s.price != null ? ' — ' + s.price + ' €' : ''));
    }
  });
}
    if(hasValue(result.invoice)) changes.push('Facture : ' + (result.invoice ? 'Oui' : 'Non'));
if(result.status && STATUSES.some(s=>s.key===result.status)){
  const s = STATUSES.find(s=>s.key===result.status);
  changes.push('Statut : ' + s.label);
}

if(result.source && SOURCES.some(s=>s.key===result.source)){
  const s = SOURCES.find(s=>s.key===result.source);
  changes.push('Origine : ' + s.label);
}
    if(!changes.length){
      voiceNotify('Je n’ai reconnu aucun champ à compléter.');
      return;
    }

    const prepareBookingForm = ()=>{
        if(result.action !== 'update' && !bookingIsOpen){
          openNewBookingForCell('', today);
          document.getElementById('bkApartment').value = '';
          document.getElementById('bkCheckin').value = '';
          document.getElementById('bkCheckout').value = '';
          document.getElementById('bkAdults').value = 0;
        }

        const setIfPresent = (id,value)=>{
          if(hasValue(value)) document.getElementById(id).value = value;
        };

        if(apartment) document.getElementById('bkApartment').value = apartment.id;
        setIfPresent('bkClient',result.client);
        setIfPresent('bkPhone',result.phone);
        if(hasValue(result.startDate)) setIfPresent('bkCheckin',isoToFR(result.startDate));
        if(hasValue(result.endDate)) setIfPresent('bkCheckout',isoToFR(result.endDate));
        setIfPresent('bkAdults',result.adults);
        setIfPresent('bkChildren',result.children);
        setIfPresent('bkBabies',result.babies);
        setIfPresent('bkPricePerNight',result.pricePerNight);
        setIfPresent('bkTotal',result.total);
        setIfPresent('bkCommissionPercent',result.commissionPercent);
        setIfPresent('bkCommissionAmount',result.commissionAmount);
        setIfPresent('bkDeposit',result.depositAmount);
        setIfPresent('bkCheckinTime',result.checkinTime);
        setIfPresent('bkCheckoutTime',result.checkoutTime);
        setIfPresent('bkFlightNumber',result.flightNumber);
        setIfPresent('bkFlightTime',result.flightTime);
        setIfPresent('bkTenantAddress',result.tenantAddress);
        setIfPresent('bkNotes',result.notes);
if(Array.isArray(result.services) && result.services.length){
  result.services.forEach(s=>{
    if(!s || !s.label) return;
    const existing = currentServices.find(
      x=>x.label.trim().toLowerCase() === s.label.trim().toLowerCase()
    );
    if(existing){
      if(s.price != null) existing.price = s.price;
    }else{
      currentServices.push({
        label: s.label,
        price: s.price != null ? s.price : null
      });
    }
  });
  renderServicesRows();
  updateServicesHint();
}
        if(hasValue(result.depositAmount)){
          document.getElementById('bkTrackDeposit').checked = true;
          document.getElementById('depositFields').style.display = 'flex';
        }
        if(hasValue(result.checkinTime) || hasValue(result.checkoutTime)){
          document.getElementById('bkTrackTimes').checked = true;
          document.getElementById('timeFields').style.display = 'flex';
        }
        if(hasValue(result.flightNumber) || hasValue(result.flightTime)){
          document.getElementById('bkTrackFlight').checked = true;
          document.getElementById('flightFields').style.display = 'flex';
        }
        if(hasValue(result.invoice)){
          document.getElementById('bkInvoice').checked = result.invoice;
          document.getElementById('invoiceFields').style.display = result.invoice ? '' : 'none';
        }
        if(result.status && STATUSES.some(s=>s.key===result.status)){
  selectedStatus = result.status;
  renderStatusOptions();
}

if(result.source && SOURCES.some(s=>s.key===result.source)){
  selectedSource = result.source;
  renderSourceOptions();
}
        if(hasValue(result.total)) priceEditMode = 'total';
        if(hasValue(result.commissionAmount)) commissionEditMode = 'amount';

        updateBabyReminder();
        updateNightsBadge();
        recalcPriceTotal();
        updateBalanceDisplay();
    };

    if(result.action === 'update'){
      // Vérifier le logement et les dates proposés sur la réservation ciblée,
      // sans jamais exclure ni remplacer cette cible par une autre réservation.
      const proposedApartmentId = apartment ? String(apartment.id) : String(targetBooking.apartmentId || '');
      const proposedStart = hasValue(result.startDate) ? String(result.startDate).slice(0,10) : String(targetBooking.checkin || '');
      const proposedEnd = hasValue(result.endDate) ? String(result.endDate).slice(0,10) : String(targetBooking.checkout || '');
      const overlaps = proposedApartmentId && /^\d{4}-\d{2}-\d{2}$/.test(proposedStart) && /^\d{4}-\d{2}-\d{2}$/.test(proposedEnd) && proposedEnd > proposedStart
        ? findOverlaps(proposedApartmentId, proposedStart, proposedEnd, targetBooking.id)
        : [];
      // Ouvrir directement le formulaire : aucune fenêtre intermédiaire.
      // L'enregistrement reste manuel : seule l'action « Enregistrer » valide les changements.
      if(bookingIsOpen && editingBookingId !== targetBooking.id) closeBookingModal();
      openEditBooking(targetBooking.id);
      prepareBookingForm();
      const updateModal = document.getElementById('modalBackdrop');
      const updateContent = updateModal && updateModal.querySelector('.modal');
      if(updateContent) updateContent.scrollTop = 0;
      if(overlaps.length){
        const aptName = (apartments.find(a=>String(a.id)===proposedApartmentId)||{}).name || 'ce logement';
        const lines = overlaps.map(b=>'• '+(b.client||'Client sans nom')+' : '+fmtDateShort(b.checkin)+' → '+fmtDateShort(b.checkout)).join('\n');
        const warning = document.getElementById('bookingFormError');
        if(warning){
          warning.style.display = 'block';
          warning.textContent = '⚠️ CHEVAUCHEMENT : la réservation de '+(targetBooking.client||'client sans nom')+' reste celle qui sera modifiée. Le logement « '+aptName+' » et les dates proposées chevauchent :\n'+lines;
        }
      }
      closeVoiceChat();
    }else{
      const startDate = hasValue(result.startDate) ? String(result.startDate).slice(0,10) : '';
      const endDate = hasValue(result.endDate) ? String(result.endDate).slice(0,10) : '';
      const overlaps = apartment && /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate > startDate
        ? findOverlaps(String(apartment.id), startDate, endDate, null)
        : [];
      // Ouvrir directement le formulaire de création, sans fenêtre intermédiaire.
      if(typeof closeVoiceChat === 'function') closeVoiceChat();
      prepareBookingForm();
      if(overlaps.length && apartment){
        const lines = overlaps.map(b=>'• '+(b.client||'Client sans nom')+' : '+fmtDateShort(b.checkin)+' → '+fmtDateShort(b.checkout)).join('\n');
        const warning = document.getElementById('bookingFormError');
        if(warning){
          warning.style.display = 'block';
          warning.textContent = '⚠️ ALERTE CHEVAUCHEMENT : ces dates chevauchent déjà une ou plusieurs réservations pour '+apartment.name+' :\n'+lines+'\n\nIl s’agit bien d’une nouvelle réservation. Aucune réservation existante ne sera modifiée.';
        }
      }
    }
  }catch(error){
    if(readOnly){
      console.warn('Consultation IA indisponible, bascule vers le moteur local.', error);
      return false;
    }
    voiceNotify(error && (error.name === 'TimeoutError' || error.name === 'AbortError')
      ? 'L’assistant met trop de temps à répondre. Réessaie dans un instant.'
      : (!navigator.onLine || (error && /Failed to fetch|NetworkError|Load failed/i.test(String(error.message || ''))))
        ? 'Je n’arrive pas à joindre le service (connexion ?). Les questions sur tes réservations, logements et revenus fonctionnent quand même hors ligne.'
        : 'Erreur : ' + (error && error.message ? error.message : error));
    return false;
  }
}

/* ---------------- init ---------------- */
async function init(){
  const now = new Date();
  currentYear = now.getFullYear();
  currentMonth = now.getMonth();

  // Ne jamais charger ni afficher de données métier avant la vérification du compte.
  // Le mode local sans authentification conserve son fonctionnement habituel.
  renderLegend();
  bindEvents();

  // Lien de réinitialisation Supabase : afficher le formulaire avant l'écran de connexion.
  const recoveryToken=recoveryTokenFromUrl();
  if(recoveryToken){ setAppAccessVisible(false); showPasswordRecoveryScreen(recoveryToken); }

  // 2. Si synchro configurée : verrouillage à chaque ouverture, puis rafraîchissement distant
  if(recoveryToken){
    hideAccountGate();
  } else if(syncUrl && !sbHasSession()){
    hideAccountGate();
    showLockScreen();
  } else if(syncUrl){
    // Session existante : le statut du compte est vérifié avant d'afficher quoi que ce soit.
    sbAfterLogin();
  } else {
    await loadDataFromLocal();
    renderAll();
    hideAccountGate();
    setAppAccessVisible(true);
    centerOnToday(3);
    // À l'ouverture, repartir du haut de la page ; les défilements manuels restent ensuite libres.
    window.scrollTo(0,0);
  }

  startFlightAutoUpdate();
  startWhatsAppScheduleMonitor();
  if(privacyMode){
    document.querySelectorAll('.eye-toggle').forEach(btn=>{
      btn.textContent = '👁';
      btn.classList.add('active');
    });
  }
}

function showSyncBadge(state){
  let badge = document.getElementById('syncBadge');
  if(!badge){
    badge = document.createElement('div');
    badge.id = 'syncBadge';
    badge.style.cssText = 'position:fixed;bottom:16px;right:16px;background:var(--accent);color:#fff;border-radius:20px;padding:8px 14px;font-size:13px;font-weight:600;z-index:9999;box-shadow:0 4px 12px rgba(0,0,0,0.2);display:flex;align-items:center;gap:8px;';
    document.body.appendChild(badge);
  }
  badge.innerHTML = state==='sync' ? '⏳ Synchronisation…' : '✅ À jour';
  badge.style.display = 'flex';
}
function hideSyncBadge(){
  const badge = document.getElementById('syncBadge');
  if(!badge) return;
  badge.innerHTML = '✅ À jour';
  badge.style.background = 'var(--st-paye)';
  setTimeout(()=>{ badge.style.display='none'; }, 1500);
}

function renderLegend(){
  const bar = document.getElementById('legendBar');
  bar.innerHTML = '';
  STATUSES.forEach(s=>{
    const item = document.createElement('div');
    item.className='legend-item';
    item.innerHTML = `<span class="swatch" style="background:${s.key==='nemeconcerne' ? 'repeating-linear-gradient(45deg,var(--st-nemeconcerne),var(--st-nemeconcerne) 4px,#CCD3CF 4px,#CCD3CF 8px)' : s.color}"></span>${s.label}`;
    bar.appendChild(item);
  });
  const toggle = document.createElement('div');
  toggle.className='legend-toggle';
  toggle.innerHTML = `<label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
    <input type="checkbox" id="hideNmcChk"> Masquer "Ne me concerne pas" du planning
  </label>`;
  bar.appendChild(toggle);
  document.getElementById('hideNmcChk').addEventListener('change', e=>{
    hideNeMeConcerne = e.target.checked;
    renderCalendar();
  });
}

function renderAll(){
  renderTodayPanel();
  renderCalendar();
  renderSummary();
  refreshApartmentSelects();
  renderList();
}

/* ---------------- panneau "Aujourd'hui" ---------------- */
function renderTodayPanel(){
  renderDayPanel(todayISO(), "📅 Aujourd'hui", 'todayPanel');
  renderDayPanel(addDaysISO(todayISO(),1), "📆 Demain", 'tomorrowPanel');
}

function renderDayPanel(dateISO, title, containerId){
  const aptName = id => {
    const a=apartments.find(x=>x.id===id);
    return a?a.name:'(logement supprimé)';
  };

  const arrivals = bookings.filter(b=> b.checkin===dateISO && !['annulation','nemeconcerne'].includes(b.status));
  const departures = bookings.filter(b=> b.checkout===dateISO && !['annulation','nemeconcerne'].includes(b.status));
  const turnoverAptIds = new Set(departures.filter(d=> arrivals.some(a=>a.apartmentId===d.apartmentId)).map(d=>d.apartmentId));
  const babiesArriving = arrivals.filter(b=> (b.babies||0)>0);

  const dayEvents = (agendaEvents||[]).filter(ev=>{
    return ev.start_at &&
      new Date(ev.start_at).toLocaleDateString('sv-SE')===dateISO;
  }).sort((a,b)=>new Date(a.start_at)-new Date(b.start_at));

  const arrivalLine = b=>{
    let flightInfo = '';
    if(b.flightNumber || b.flightTime){
      flightInfo = ` · ✈️ ${escapeHtml(b.flightNumber||'')}${b.flightTime?' ('+escapeHtml(b.flightTime)+')':''}`;
    }
    return `<div class="today-item" data-id="${b.id}" style="cursor:pointer;">🛬 <strong>${escapeHtml(aptName(b.apartmentId))}</strong> — ${escapeHtml(b.client||'(sans nom)')}${b.phone?` · ${escapeHtml(b.phone)}`:''}${flightInfo}</div>`;
  };

  let html = `<div class="today-panel"><div class="today-panel-title">${title} — ${fmtDateShort(dateISO)}</div><div class="today-cols">`;

  html += `<div class="today-col"><h4>Arrivées (${arrivals.length})</h4>`;
  html += arrivals.length===0
    ? `<div class="today-empty">Aucune arrivée.</div>`
    : arrivals.map(arrivalLine).join('');
  html += `</div>`;

  html += `<div class="today-col"><h4>Départs (${departures.length})</h4>`;
  html += departures.length===0
    ? `<div class="today-empty">Aucun départ.</div>`
    : departures.map(b=>`<div class="today-item" data-id="${b.id}" style="cursor:pointer;">🛫 <strong>${escapeHtml(aptName(b.apartmentId))}</strong> — ${escapeHtml(b.client||'(sans nom)')}</div>`).join('');
  html += `</div></div>`;

  if(departures.length>0){
    const names = departures.map(d=>escapeHtml(aptName(d.apartmentId)));
    if(turnoverAptIds.size>0){
      const urgentNames = departures.filter(d=>turnoverAptIds.has(d.apartmentId)).map(d=>escapeHtml(aptName(d.apartmentId)));
      html += `<div class="cleaning-alert">🧹 <strong>Ménage urgent</strong> — ${urgentNames.join(', ')} : un client arrive le même jour.</div>`;
    } else {
      html += `<div class="cleaning-alert">🧹 Ménage à prévoir : ${names.join(', ')}.</div>`;
    }
  }

  if(babiesArriving.length>0){
    const babyNames = babiesArriving.map(b=>escapeHtml(aptName(b.apartmentId))+' ('+escapeHtml(b.client||'')+')');
    html += `<div class="baby-alert">👶 <strong>Lit parapluie</strong> à prévoir — ${babyNames.join(', ')}.</div>`;
  }

  html += `<div style="margin-top:12px;border-top:1px solid var(--line);padding-top:10px;">
    <h4 style="margin:0 0 8px;color:var(--ink-soft);">📅 Agenda (${dayEvents.length})</h4>`;

  html += dayEvents.length===0
    ? `<div class="today-empty">Aucun rendez-vous.</div>`
    : dayEvents.map(ev=>{
        const heure = new Date(ev.start_at).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
        const apt = apartments.find(a=>a.id===ev.apartment_id);
        return `<div class="today-item" data-agenda-id="${escapeHtml(ev.id)}" style="cursor:pointer;">
          📌 <strong>${heure}</strong> — ${escapeHtml(ev.title||'Rendez-vous')}
          ${apt?' · '+escapeHtml(apt.name):''}
        </div>`;
      }).join('');

  html += `</div></div>`;

  const container = document.getElementById(containerId);
  container.innerHTML = html;

  container.querySelectorAll('.today-item[data-id]').forEach(el=>{
    el.addEventListener('click',()=>{
      openBookingDetail(el.getAttribute('data-id'));
    });
  });

  container.querySelectorAll('.today-item[data-agenda-id]').forEach(el=>{
    el.addEventListener('click',()=>{
      openAgendaDetail(el.getAttribute('data-agenda-id'));
    });
  });
}

/* ---------------- calendar ---------------- */
function goToPrevPeriod(){
  if(viewMode==='week'){
    currentWeekStartISO = addDaysISO(currentWeekStartISO || mondayOf(todayISO()), -7);
  } else if(viewMode==='year'){
    currentYear--;
  } else {
    currentMonth--; if(currentMonth<0){currentMonth=11;currentYear--;}
  }
  renderCalendar(); renderSummary();
  // Sur tout appareil tactile, afficher la fin du mois précédent.
  if(isTouchCalendarDevice()) resetCalendarScrollToStart('end');
}
function goToNextPeriod(){
  if(viewMode==='week'){
    currentWeekStartISO = addDaysISO(currentWeekStartISO || mondayOf(todayISO()), 7);
  } else if(viewMode==='year'){
    currentYear++;
  } else {
    currentMonth++; if(currentMonth>11){currentMonth=0;currentYear++;}
  }
  renderCalendar(); renderSummary();
  // Sur tout appareil tactile, afficher le début du mois suivant.
  if(isTouchCalendarDevice()) resetCalendarScrollToStart('start');
}
function isTouchCalendarDevice(){
  return ('ontouchstart' in window)
    || (navigator.maxTouchPoints > 0)
    || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
}
function resetCalendarScrollToStart(edge='start'){
  const scrollEl = document.getElementById('calendarScroll');
  if(!scrollEl) return;
  requestAnimationFrame(()=>{
    scrollEl.scrollLeft = edge==='end' ? Math.max(0,scrollEl.scrollWidth-scrollEl.clientWidth) : 0;
  });
}

function bindCalendarSwipe(){
  const scrollEl = document.getElementById('calendarScroll');
  if(!scrollEl) return;
  let startX = 0, startY = 0, tracking = false;
  scrollEl.addEventListener('touchstart', (e)=>{
    if(e.touches.length!==1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    tracking = true;
  }, {passive:true});
  scrollEl.addEventListener('touchend', (e)=>{
    if(!tracking) return;
    tracking = false;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const dx = endX - startX;
    const dy = endY - startY;
    if(Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy)*1.5) return;
    const atLeftEdge = scrollEl.scrollLeft <= 2;
    const atRightEdge = scrollEl.scrollLeft >= (scrollEl.scrollWidth - scrollEl.clientWidth - 2);
    if(dx > 0 && atLeftEdge){
      goToPrevPeriod();
    } else if(dx < 0 && atRightEdge){
      goToNextPeriod();
    }
  }, {passive:true});
}

function centerOnToday(daysBeforeToday = 0){
  requestAnimationFrame(()=>{
    const scrollEl = document.getElementById('calendarScroll');
    const todayHead = scrollEl.querySelector('.day-head.today');
    if(!todayHead) return;
    const spacer = document.querySelector('.header-spacer');
    const infoWidth = spacer ? spacer.offsetWidth : 190;
    const scrollRect = scrollEl.getBoundingClientRect();
    const todayRect = todayHead.getBoundingClientRect();
    const todayOffsetInContent = (todayRect.left - scrollRect.left) + scrollEl.scrollLeft;
    // À l'ouverture seulement : laisser trois jours visibles avant aujourd'hui.
    // Le bouton « Aujourd'hui » conserve le centrage habituel.
    const target = daysBeforeToday > 0
      ? todayOffsetInContent - infoWidth - (todayRect.width * daysBeforeToday)
      : todayOffsetInContent - infoWidth - ((scrollEl.clientWidth - infoWidth)/2) + (todayRect.width/2);
    scrollEl.scrollLeft = Math.max(0, target);
  });
}

function apartmentActiveForCalendarRange(apt,startISO,endExclusiveISO){
  const firstMonth=String(startISO||'').slice(0,7);
  const lastDay=addDaysISO(endExclusiveISO,-1);
  const lastMonth=String(lastDay||startISO||'').slice(0,7);
  const contractStart=String(apt&&apt.contractStartDate||'').slice(0,7);
  const contractEnd=String(apt&&apt.contractEndDate||'').slice(0,7);
  return (!contractStart||contractStart<=lastMonth)&&(!contractEnd||contractEnd>=firstMonth);
}

function renderYearView(){
  const scroll = document.getElementById('calendarScroll');
  scroll.innerHTML = '';
  document.getElementById('monthLabel').textContent = String(currentYear);

  if(apartments.length === 0){
    scroll.innerHTML = `<div class="empty-state">
      Aucun logement pour l'instant.<br>
      <button id="emptyAddAptBtn">Ajouter mon premier logement</button>
    </div>`;
    document.getElementById('emptyAddAptBtn').addEventListener('click', openApartmentsModal);
    return;
  }

  const header = document.createElement('div');
  header.className = 'header-row';
  const spacer = document.createElement('div');
  spacer.className = 'header-spacer';
  spacer.textContent = 'Planning';
  spacer.style.fontWeight = '600';
  spacer.style.fontSize = '12.5px';
  spacer.style.color = 'var(--ink-soft)';
  header.appendChild(spacer);
  const monthsHead = document.createElement('div');
  monthsHead.style.display = 'flex';
  MONTH_NAMES.forEach(name=>{
    const cell = document.createElement('div');
    cell.className = 'year-month-head';
    cell.textContent = name.slice(0,3);
    monthsHead.appendChild(cell);
  });
  header.appendChild(monthsHead);
  scroll.appendChild(header);

  const yearStartISO=toISO(currentYear,0,1),yearEndExclISO=toISO(currentYear+1,0,1);
  apartments.filter(apt=>apartmentActiveForCalendarRange(apt,yearStartISO,yearEndExclISO)).forEach(apt=>{
    const row = document.createElement('div');
    row.className = 'apartment-row';
    const info = document.createElement('div');
    info.className = 'apt-info';    info.innerHTML = `<div class="apt-name">${escapeHtml(apt.name)}</div><div class="apt-owner">${escapeHtml(apt.owner||'—')}</div>${apartmentBillingStateInRange(apt,getBillingDotRange())!=='none'?'<span class="apt-billing-dot '+(apartmentBillingStateInRange(apt,getBillingDotRange())==='billed'?'is-billed':'is-unbilled')+'" title="'+(apartmentBillingStateInRange(apt,getBillingDotRange())==='billed'?'Services et avances facturés':'Services ou avances à facturer')+'"></span>':''}`;
    info.title = 'Voir les statistiques de ce logement';
    info.addEventListener('click', ()=> openApartmentStatsModal(apt.id));
    row.appendChild(info);

    const monthsRow = document.createElement('div');
    monthsRow.style.display = 'flex';
    const aptBookings = bookings.filter(b=> b.apartmentId===apt.id && ['indisponible','option','arrhes','paye'].includes(b.status));

    for(let m=0; m<12; m++){
      const mStartISO = toISO(currentYear, m, 1);
      const mDays = daysInMonth(currentYear, m);
      const mEndExclISO = addDaysISO(mStartISO, mDays);
      let nights = 0;
      aptBookings.forEach(b=>{
        if(b.checkin >= mEndExclISO || b.checkout <= mStartISO) return;
        const cs = b.checkin < mStartISO ? mStartISO : b.checkin;
        const ce = b.checkout > mEndExclISO ? mEndExclISO : b.checkout;
        nights += Math.max(0, Math.round((utcVal(ce)-utcVal(cs))/86400000));
      });
      const pct = mDays>0 ? Math.round((nights/mDays)*100) : 0;
      const cell = document.createElement('div');
      cell.className = 'year-month-cell';
      const isCurrentMonth = (m===new Date().getMonth() && currentYear===new Date().getFullYear());
      const inContract=apartmentActiveForCalendarRange(apt,mStartISO,mEndExclISO);
      cell.style.background = !inContract ? 'var(--bg)' : pct>0 ? `linear-gradient(to top, var(--accent) ${Math.min(pct,100)}%, var(--surface) ${Math.min(pct,100)}%)` : 'var(--surface)';
      cell.style.color = inContract&&pct>55 ? '#fff' : 'var(--ink-faint)';
      if(isCurrentMonth&&inContract) cell.style.boxShadow = 'inset 0 0 0 2px var(--accent-dark)';
      cell.textContent = !inContract ? '—' : privacyMode ? '••' : (pct+'%');
      cell.title = !inContract ? `${MONTH_NAMES[m]} ${currentYear} — hors contrat` : `${MONTH_NAMES[m]} ${currentYear} — ${maskNum(nights)}/${mDays} nuits occupées`;
      cell.addEventListener('click', ()=>{
        currentMonth = m;
        if(window.setViewMode) window.setViewMode('month');
      });
      monthsRow.appendChild(cell);
    }
    row.appendChild(monthsRow);
    scroll.appendChild(row);
  });
}

function renderCalendar(){
  if(viewMode==='year'){ renderYearView(); return; }
  const scroll = document.getElementById('calendarScroll');
  scroll.innerHTML = '';
  const range = getViewRange();
  document.getElementById('monthLabel').textContent = range.label;

  const nDays = range.nDays;
  const monthStartISO = range.startISO;
  const monthEndExclISO = addDaysISO(monthStartISO, nDays); // premier jour après la plage affichée
  const isPhone = window.innerWidth <= 720;
  const dayWidth = viewMode==='week' ? (isPhone ? Math.max(38, Math.floor((window.innerWidth-124-24)/7)) : 90) : (isPhone ? 42 : 34);
  const laneHeight = isPhone ? 36 : 28;
  const agendaLaneHeight = isPhone ? 32 : 28;

  if(apartments.length === 0){
    scroll.innerHTML = `<div class="empty-state">
      Aucun logement pour l'instant.<br>
      <button id="emptyAddAptBtn">Ajouter mon premier logement</button>
    </div>`;
    document.getElementById('emptyAddAptBtn').addEventListener('click', openApartmentsModal);
    return;
  }

  // header row
  const header = document.createElement('div');
  header.className = 'header-row';
  const spacer = document.createElement('div');
  spacer.className = 'header-spacer';
  spacer.textContent = 'Planning';
  spacer.style.fontWeight = '600';
  spacer.style.fontSize = '12.5px';
  spacer.style.color = 'var(--ink-soft)';
  header.appendChild(spacer);
  const headerDays = document.createElement('div');
  headerDays.className = 'header-days';
  headerDays.style.display = 'flex';
  for(let d=1; d<=nDays; d++){
    const dISO = addDaysISO(monthStartISO, d-1);
    const p = parseISO(dISO);
    const dateObj = new Date(Date.UTC(p.y, p.m, p.d));
    const dow = dateObj.getUTCDay();
    const isWeekend = dow===0 || dow===6;
    const isToday = dISO === todayISO();
    const cell = document.createElement('div');
    cell.className = 'day-head' + (isWeekend?' weekend':'') + (isToday?' today':'');
    cell.style.width = dayWidth+'px';
    cell.style.flex = `0 0 ${dayWidth}px`;
    cell.innerHTML = `<span class="dow">${DOW_NAMES[dow]}</span><span class="num">${p.d}</span>`;
    headerDays.appendChild(cell);
  }
  header.appendChild(headerDays);
  scroll.appendChild(header);

  // apartment rows
    // Ligne Agenda intégrée au calendrier
  const agendaRow = document.createElement('div');
  agendaRow.className = 'apartment-row agenda-row';
  agendaRow.style.minHeight = '36px';

  const agendaInfo = document.createElement('div');
  agendaInfo.className = 'apt-info';
  agendaInfo.innerHTML = '<div class="apt-name">📅 Agenda</div>';
  agendaRow.appendChild(agendaInfo);

  const agendaDays = document.createElement('div');
  agendaDays.className = 'apt-days';
  agendaDays.style.gridTemplateColumns = `repeat(${nDays*2}, ${dayWidth/2}px)`;

  for(let d=1; d<=nDays; d++){
    const dISO = addDaysISO(monthStartISO, d-1);
    const p = parseISO(dISO);
    const dow = new Date(Date.UTC(p.y,p.m,p.d)).getUTCDay();
    const cell = document.createElement('div');
    cell.className = 'day-cell' + ((dow===0||dow===6)?' weekend':'') + (dISO===todayISO()?' today':'');
    cell.style.gridColumn = `${(d-1)*2+1} / span 2`;
    cell.addEventListener('click', ()=>{ if(recentlyClosedModal()) return; openNewAgendaForDate(dISO); });
    agendaDays.appendChild(cell);
  }

  const agendaColors = getAgendaColors();

  const visibleAgenda = (agendaEvents||[]).filter(ev=>{
    if(!ev.start_at) return false;
    const start = new Date(ev.start_at).toLocaleDateString('sv-SE');
    const end = ev.end_at
      ? new Date(ev.end_at).toLocaleDateString('sv-SE')
      : start;
    return start < monthEndExclISO && end >= monthStartISO;
  });

  const agendaLanes = [];

  visibleAgenda.sort((a,b)=>new Date(a.start_at)-new Date(b.start_at));

  visibleAgenda.forEach(ev=>{
    const startISO = new Date(ev.start_at).toLocaleDateString('sv-SE');
    const endISO = ev.end_at
      ? new Date(ev.end_at).toLocaleDateString('sv-SE')
      : startISO;

    const clipStart = startISO < monthStartISO ? monthStartISO : startISO;
    const lastDay = addDaysISO(endISO,1);
    const clipEnd = lastDay > monthEndExclISO ? monthEndExclISO : lastDay;

    const startCol = Math.round((utcVal(clipStart)-utcVal(monthStartISO))/86400000)+1;
    const endCol = Math.round((utcVal(clipEnd)-utcVal(monthStartISO))/86400000)+1;

    let lane = agendaLanes.findIndex(end=>startCol>=end);
    if(lane<0) lane=agendaLanes.length;
    agendaLanes[lane]=endCol;

    const bar = document.createElement('div');
    bar.className = 'booking-bar agenda-event-bar';
    const eventColor = getAgendaColors()[ev.category] || '#8064A2';
    bar.style.setProperty('--agenda-event-color', eventColor);
    bar.style.setProperty('--agenda-event-bg', eventColor);
    bar.style.gridColumn = `${startCol*2} / ${endCol*2}`;
    bar.style.gridRow = String(lane+1);
    bar.style.cursor = 'pointer';
    bar.innerHTML = `<span class="bname">📌 ${escapeHtml(ev.title||'Rendez-vous')}</span>`;
    bar.title = `${ev.title||'Rendez-vous'} — ${new Date(ev.start_at).toLocaleString('fr-FR')}`;
    bar.addEventListener('click',()=>openAgendaDetail(ev.id));
    agendaDays.appendChild(bar);
  });

  const agendaRowCount = Math.max(1, agendaLanes.length);
  agendaDays.style.gridTemplateRows = `repeat(${agendaRowCount}, ${agendaLaneHeight}px)`;
  agendaRow.style.minHeight = (agendaRowCount*agendaLaneHeight+8)+'px';
  agendaRow.appendChild(agendaDays);
  scroll.appendChild(agendaRow);
  apartments.filter(apt=>apartmentActiveForCalendarRange(apt,monthStartISO,monthEndExclISO)).forEach(apt=>{
    let aptBookings = bookings.filter(b=>b.apartmentId===apt.id && b.checkin < monthEndExclISO && b.checkout > monthStartISO);
    if(hideNeMeConcerne) aptBookings = aptBookings.filter(b=>b.status!=='nemeconcerne');

    // clip + compute grid columns
    aptBookings = aptBookings.map(b=>{
      const clipStartISO = b.checkin < monthStartISO ? monthStartISO : b.checkin;
      const clipEndISO = b.checkout > monthEndExclISO ? monthEndExclISO : b.checkout;
      const startDay = parseISO(clipStartISO).d;
      const endDay = parseISO(clipEndISO).d; // exclusive day number (may be nDays+1 style via addDaysISO logic)
      // compute end day number relative to month: difference in days from monthStart
      const startCol = Math.round((utcVal(clipStartISO)-utcVal(monthStartISO))/86400000) + 1;
      const endCol = Math.round((utcVal(clipEndISO)-utcVal(monthStartISO))/86400000) + 1;
      return Object.assign({}, b, {_startCol:startCol, _endCol:endCol});
    });
    aptBookings.sort((a,b)=> a._startCol - b._startCol);
    const lanesEnd = [];
    aptBookings.forEach(b=>{
      let placed = false;
      for(let i=0;i<lanesEnd.length;i++){
        if(b._startCol >= lanesEnd[i]){ b._lane = i; lanesEnd[i] = b._endCol; placed = true; break; }
      }
      if(!placed){ b._lane = lanesEnd.length; lanesEnd.push(b._endCol); }
    });
    const lanes = Math.max(1, lanesEnd.length);

    const row = document.createElement('div');
    row.className = 'apartment-row';
    row.style.minHeight = (lanes*laneHeight + 8) + 'px';

    const info = document.createElement('div');
    info.className = 'apt-info';
    info.innerHTML = `<div class="apt-name">${escapeHtml(apt.name)}</div><div class="apt-owner">${escapeHtml(apt.owner||'—')}</div>${apartmentBillingStateInRange(apt,getBillingDotRange())!=='none'?'<span class="apt-billing-dot '+(apartmentBillingStateInRange(apt,getBillingDotRange())==='billed'?'is-billed':'is-unbilled')+'" title="'+(apartmentBillingStateInRange(apt,getBillingDotRange())==='billed'?'Services et avances facturés':'Services ou avances à facturer')+'"></span>':''}`;
    info.title = 'Voir les statistiques de ce logement';
    info.addEventListener('click', ()=> openApartmentStatsModal(apt.id));
    row.appendChild(info);

    const daysWrap = document.createElement('div');
    daysWrap.className = 'apt-days';
    daysWrap.style.gridTemplateColumns = `repeat(${nDays*2}, ${dayWidth/2}px)`;
    daysWrap.style.gridTemplateRows = `repeat(${lanes}, ${laneHeight}px)`;

    for(let d=1; d<=nDays; d++){
      const dISO = addDaysISO(monthStartISO, d-1);
      const p = parseISO(dISO);
      const dateObj = new Date(Date.UTC(p.y, p.m, p.d));
      const dow = dateObj.getUTCDay();
      const isWeekend = dow===0 || dow===6;
      const isToday = dISO === todayISO();
      const cell = document.createElement('div');
      cell.className = 'day-cell' + (isWeekend?' weekend':'') + (isToday?' today':'');
      cell.style.gridColumn = `${(d-1)*2+1} / span 2`;
      cell.addEventListener('click', ()=>{ if(recentlyClosedModal()) return; openNewBookingForCell(apt.id, dISO); });
      daysWrap.appendChild(cell);
    }

    aptBookings.forEach(b=>{
      const st = STATUS_MAP[b.status] || STATUSES[0];
      const src = SOURCE_MAP[b.source] || SOURCE_MAP['direct'];
      const bar = document.createElement('div');
      bar.className = 'booking-bar ' + st.cls;
      // décalage d'un demi-jour : arrivée = 2e moitié du jour, départ = 1re moitié du jour
      bar.style.gridColumn = `${b._startCol*2} / ${b._endCol*2}`;
      bar.style.gridRow = (b._lane+1);
      bar.innerHTML = `<span class="source-dot" style="background:${src.color}" title="${src.label}"></span><span class="bname">${escapeHtml(b.client||'(sans nom)')}</span>`;
      bar.title = `${b.client||''} — ${st.label} — ${src.label} — ${fmtDateShort(b.checkin)} → ${fmtDateShort(b.checkout)} — Ma commission : ${fmtEuro(getCommissionAmount(b))}`;
      bar.addEventListener('click', (e)=>{ e.stopPropagation(); openBookingDetail(b.id); });
      daysWrap.appendChild(bar);
    });

    row.appendChild(daysWrap);
    scroll.appendChild(row);
  });
}

function escapeHtml(str){
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML.replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

/* ---------------- summary ---------------- */
function renderSummary(){
  const nDays = daysInMonth(currentYear, currentMonth);
  const monthStartISO = toISO(currentYear, currentMonth, 1);
  const monthEndExclISO = addDaysISO(monthStartISO, nDays);

  let occupiedNights = 0;
  const periodFinancials = window.FinancialCalculations.calculatePeriod(bookings,currentYear,currentMonth);
  let revenue = periodFinancials.revenue;
  let arrivals = 0;
  let myCommission = 0;
  let myServices = 0;

  bookings.forEach(b=>{
    if(b.checkin >= monthEndExclISO || b.checkout <= monthStartISO) return;
    const clipStart = b.checkin < monthStartISO ? monthStartISO : b.checkin;
    const clipEnd = b.checkout > monthEndExclISO ? monthEndExclISO : b.checkout;
    const n = window.FinancialCalculations.overlapNights(b,currentYear,currentMonth);
    if(['indisponible','option','arrhes','paye'].includes(b.status)) occupiedNights += n;
    if(b.checkin >= monthStartISO && b.checkin < monthEndExclISO && b.status!=='annulation'){
      arrivals++;
      myServices += getServicesTotal(b);
    }
    if(b.checkin >= monthStartISO && b.checkin < monthEndExclISO && ['arrhes','paye'].includes(b.status)){
      myCommission += getCommissionAmount(b) || 0;
    }
  });

  const capacity = apartments.length * nDays;
  const occRate = capacity>0 ? Math.round((occupiedNights/capacity)*100) : 0;
  const advancesTotal = apartments.reduce((sum,apt)=> sum + (apt.advances||[]).reduce((s,a)=>s+(a.amount||0),0), 0);
  // Ajouter les services généraux du logement pour le mois en cours
  apartments.forEach(apt=>{
    myServices += getGlobalServicesTotal(apt, monthStartISO, monthEndExclISO);
  });

  const bar = document.getElementById('summaryBar');
  bar.innerHTML = `
    <div class="card"><div class="label">Nuitées occupées</div><div class="value">${maskNum(occupiedNights)}</div></div>
    <div class="card"><div class="label">Taux d'occupation</div><div class="value">${privacyMode?'•••':occRate+'%'}</div></div>
    <div class="card"><div class="label">Revenu confirmé</div><div class="value">${maskEuro(Math.round(revenue))}</div></div>
    <div class="card"><div class="label">Arrivées ce mois-ci</div><div class="value">${maskNum(arrivals)}</div></div>
    <div class="card" style="border-color:var(--accent);"><div class="label">Ma commission (mois)</div><div class="value" style="color:var(--accent);">${maskEuro(Math.round(myCommission*100)/100)}</div></div>
    <div class="card" style="border-color:#9A8C78;"><div class="label">Services facturés (mois)</div><div class="value" style="color:#9A8C78;">${maskEuro(Math.round(myServices*100)/100)}</div></div>
    <div class="card" style="border-color:var(--accent);"><div class="label">Avances restantes</div><div class="value" style="color:var(--accent);">${maskEuro(Math.round(advancesTotal*100)/100)}</div></div>
    <div class="card" style="border-color:var(--accent);background:var(--accent-soft);"><div class="label">💰 Total gagné (mois)</div><div class="value" style="color:var(--accent-dark);font-size:22px;">${maskEuro(Math.round((myCommission+myServices)*100)/100)}</div></div>
  `;
  // Détection indépendante du calcul de revenus : tolère les anciennes données
  // (statut accentué/espaces et montants vides ou composés d'espaces).
  const incompleteBookings = bookings.filter(b => {
    const status = String(b && b.status || "").trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const financial = status === "arrhes" || status === "paye";
    const rawTotal = b && b.total;
    const parsedTotal = window.FinancialCalculations.parseDecimal(rawTotal);
    return financial && parsedTotal === null;
  });
  const financialWarning = document.getElementById("financialWarning");
  if(financialWarning){
    const showWarning = incompleteBookings.length > 0;
    financialWarning.hidden = !showWarning;
    financialWarning.style.display = showWarning ? "block" : "none";
    financialWarning.setAttribute("aria-hidden", showWarning ? "false" : "true");
    financialWarning.textContent = showWarning
      ? `⚠️ ${incompleteBookings.length} réservation(s) au statut « Arrhes » ou « Payé » sans montant total. Elles sont exclues des revenus calculés. Ouvrez ces réservations pour compléter leur montant.`
      : "";
  }
}

/* ---------------- statistiques par logement ---------------- */
let statsApartmentId = null;
let statsYear = new Date().getFullYear();

let statsTab = 'stats';

function openApartmentStatsModal(aptId){
  statsApartmentId = aptId;
  statsYear = new Date().getFullYear();
  switchStatsTab('stats');
  renderApartmentStats();
  openModal('statsBackdrop');
}
function closeStatsModal(){
  document.getElementById('statsBackdrop').hidden = true;
}

function buildPrestatairBlock(p){
  const identity = [p.name, p.company].filter(Boolean).join(' — ');
  return `${escapeHtml(identity||'—')}${p.legalForm?' ('+escapeHtml(p.legalForm)+')':''}
    ${p.address?escapeHtml(p.address).replace(/\n/g,'<br>')+'<br>':''}
    ${p.phone?escapeHtml(p.phone)+'<br>':''}
    ${p.email?escapeHtml(p.email)+'<br>':''}
    ${p.siret?'SIRET : '+escapeHtml(p.siret)+'<br>':''}
    ${p.ape?'Code APE : '+escapeHtml(p.ape)+'<br>':''}
    ${p.rcs?escapeHtml(p.rcs)+'<br>':''}
    ${p.tva&&p.tvaStatus==='oui'?'N° TVA : '+escapeHtml(p.tva):''}`;
}

function buildLegalMentions(p, invoiceDate){
  const tvaLine = p.tvaStatus==='oui'
    ? `TVA ${p.tvaRate||20}% applicable.`
    : `TVA non applicable — art. 293 B du CGI.`;
  const delay = p.paymentDelay || 'À réception';
  const method = p.paymentMethod || 'Virement bancaire';
  const ibanLine = (p.iban && p.paymentMethod==='Virement bancaire')
    ? `IBAN : ${escapeHtml(p.iban)}.` : '';
  return `
    ${tvaLine}<br>
    Règlement ${escapeHtml(delay)} de facture — Mode : ${escapeHtml(method)}. ${ibanLine}<br>
    En cas de retard de paiement, des pénalités au taux de 3 fois le taux d'intérêt légal en vigueur seront appliquées, ainsi qu'une indemnité forfaitaire de recouvrement de 40 €
    (art. L.441-10 et L.441-11 du Code de Commerce).<br>
    Pas d'escompte pour paiement anticipé.
    ${p.legal?'<br>'+escapeHtml(p.legal):''}
  `;
}

function buildInvoiceHtml(b, apt){
  const p = getMyProfile();
  const n = nightsBetween(b.checkin, b.checkout);
  const invoiceNum = 'FACT-' + b.checkin.replace(/-/g,'') + '-' + (b.id ? b.id.slice(0,6).toUpperCase() : generateId().slice(0,6).toUpperCase());
  const todayFR = fmtDateShort(todayISO());
  const tvaStatus = p.tvaStatus || 'non';
  const tvaRate = parseFloat(p.tvaRate) || 20;
  const total = b.total || 0;
  const totalHT = tvaStatus==='oui' ? Math.round(total / (1 + tvaRate/100) * 100) / 100 : total;
  const totalTVA = tvaStatus==='oui' ? Math.round((total - totalHT) * 100) / 100 : 0;
  return `
    <div class="doc-header">
      <h1>Facture</h1>
      <div class="doc-meta">N° ${escapeHtml(invoiceNum)}<br>Date d'émission : ${todayFR}</div>
    </div>
    <div class="doc-parties">
      <div class="doc-party">
        <h3>Prestataire / Gérant</h3>
        <strong>${escapeHtml([p.name,p.company].filter(Boolean).join(' — ')||'—')}</strong>
        <span>
          ${p.legalForm?escapeHtml(p.legalForm)+'<br>':''}
          ${p.address?escapeHtml(p.address).replace(/\n/g,'<br>')+'<br>':''}
          ${p.phone?escapeHtml(p.phone)+'<br>':''}
          ${p.email?escapeHtml(p.email)+'<br>':''}
          ${p.siret?'SIRET : '+escapeHtml(p.siret)+'<br>':''}
          ${p.ape?'APE : '+escapeHtml(p.ape):''}
        </span>
      </div>
      <div class="doc-party">
        <h3>Loueur (Propriétaire)</h3>
        <strong>${escapeHtml(apt.owner||'—')}</strong>
        <span>
          ${apt.ownerPhone?escapeHtml(apt.ownerPhone)+'<br>':''}
          ${apt.ownerEmail?escapeHtml(apt.ownerEmail)+'<br>':''}
          ${apt.ownerAddress?escapeHtml(apt.ownerAddress).replace(/\n/g,'<br>'):''}
        </span>
      </div>
      <div class="doc-party">
        <h3>Locataire</h3>
        <strong>${escapeHtml(b.client||'—')}</strong>
        <span>
          ${b.phone?escapeHtml(b.phone)+'<br>':''}
          ${b.tenantAddress?escapeHtml(b.tenantAddress).replace(/\n/g,'<br>'):''}
        </span>
      </div>
    </div>
    <div class="doc-party" style="margin-bottom:18px;">
      <h3>Logement loué</h3>
      <strong>${escapeHtml(apt.name)}${apt.propertyType?' — '+escapeHtml(apt.propertyType):''}</strong>
      <span>${apt.propertyAddress?escapeHtml(apt.propertyAddress).replace(/\n/g,'<br>'):''}</span>
    </div>
    <table class="doc-table">
      <thead><tr><th>Désignation</th><th class="right">Détail</th></tr></thead>
      <tbody>
        <tr><td>Séjour du ${fmtDateShort(b.checkin)} au ${fmtDateShort(b.checkout)}${b.checkinTime?' — arrivée '+b.checkinTime:''}${b.checkoutTime?' — départ '+b.checkoutTime:''}</td><td class="right">${n} nuit${n>1?'s':''}</td></tr>
        <tr><td>Voyageurs : ${b.adults||0} adulte${(b.adults||0)>1?'s':''}${b.children?', '+b.children+' enfant'+(b.children>1?'s':''):''}${b.babies?', '+b.babies+' bébé'+(b.babies>1?'s':''):''}</td><td class="right">—</td></tr>
        ${tvaStatus==='oui'?`<tr><td>Montant HT</td><td class="right">${fmtEuro(totalHT)}</td></tr><tr><td>TVA ${tvaRate}%</td><td class="right">${fmtEuro(totalTVA)}</td></tr>`:''}
      </tbody>
      <tfoot>
        <tr><td><strong>Total ${tvaStatus==='oui'?'TTC':'du séjour'}</strong></td><td class="right"><strong>${fmtEuro(total)}</strong></td></tr>
      </tfoot>
    </table>
    <div class="doc-footer">
      ${buildLegalMentions(p, todayISO())}
    </div>
  `;
}

async function generateInvoiceFromBooking(bookingId){
  const booking=bookings.find(item=>String(item.id)===String(bookingId));
  if(!booking)return;
  const apt=apartments.find(item=>String(item.id)===String(booking.apartmentId));
  if(!apt){alert('Le logement associé à cette réservation est introuvable.');return;}
  let tenantAddress=String(booking.tenantAddress||'').trim();
  if(!tenantAddress){
    const entered=await askText('Adresse complète du locataire à afficher sur la facture :','');
    if(entered===null)return;
    tenantAddress=entered.trim();
  }
  if(!tenantAddress){alert('L’adresse du locataire est nécessaire pour générer la facture.');return;}
  openPrintDocument(buildInvoiceHtml(Object.assign({},booking,{tenantAddress}),apt));
}

function generateInvoiceFromForm(){
  const errEl = document.getElementById('bookingFormError');
  const apartmentId = document.getElementById('bkApartment').value;
  const apt = apartments.find(a=>a.id===apartmentId);
  const checkin = frToISO(document.getElementById('bkCheckin').value);
  const checkout = frToISO(document.getElementById('bkCheckout').value);
  const client = document.getElementById('bkClient').value.trim();
  const tenantAddress = document.getElementById('bkTenantAddress').value.trim();

  if(!apt || !checkin || !checkout || checkout<=checkin || !client){
    errEl.style.display = 'block';
    errEl.textContent = "Complète d'abord le logement, le client et les dates avant de générer la facture.";
    return;
  }
  if(!tenantAddress){
    errEl.style.display = 'block';
    errEl.textContent = "Merci d'indiquer l'adresse du locataire pour la facture.";
    return;
  }
  errEl.style.display = 'none';
  const b = {
    id: editingBookingId,
    client, phone: document.getElementById('bkPhone').value.trim(),
    checkin, checkout,
    checkinTime: document.getElementById('bkTrackTimes').checked ? document.getElementById('bkCheckinTime').value : null,
    checkoutTime: document.getElementById('bkTrackTimes').checked ? document.getElementById('bkCheckoutTime').value : null,
    adults: parseInt(document.getElementById('bkAdults').value)||0,
    children: parseInt(document.getElementById('bkChildren').value)||0,
    babies: parseInt(document.getElementById('bkBabies').value)||0,
    total: document.getElementById('bkTotal').value===''?null:parseFloat(document.getElementById('bkTotal').value),
    tenantAddress
  };
  openPrintDocument(buildInvoiceHtml(b, apt));
}

function buildOwnerTaxRecapHtml(apt, year){
  const yearStartISO = toISO(year, 0, 1);
  const yearEndExclISO = toISO(year+1, 0, 1);
  const yearBookings = bookings.filter(b=> b.apartmentId===apt.id && b.checkin < yearEndExclISO && b.checkout > yearStartISO && ['arrhes','paye'].includes(b.status));
  let totalRevenue = 0, totalNights = 0, totalFees = 0;
  const monthly = [];
  for(let m=0;m<12;m++){
    const mStartISO = toISO(year,m,1);
    const mDays = daysInMonth(year,m);
    const mEndExclISO = addDaysISO(mStartISO, mDays);
    const periodFinancials = window.FinancialCalculations.calculatePeriod(yearBookings,year,m);
    let mRevenue=periodFinancials.revenue, mNights=0, mFees=periodFinancials.commission;
    yearBookings.forEach(b=>{
      if(b.checkin>=mEndExclISO || b.checkout<=mStartISO) return;
      const cs=b.checkin<mStartISO?mStartISO:b.checkin, ce=b.checkout>mEndExclISO?mEndExclISO:b.checkout;
      const n=window.FinancialCalculations.overlapNights(b,year,m);
      const totalN = nightsBetween(b.checkin,b.checkout)||1;
      mNights+=n;
      mFees += getServicesTotal(b)*(n/totalN);
    });
    mFees += getGlobalServicesTotal(apt, mStartISO, mEndExclISO);
    totalRevenue+=mRevenue; totalNights+=mNights; totalFees+=mFees;
    monthly.push({m,nights:mNights,revenue:mRevenue,fees:mFees});
  }
  totalFees += 0; // déjà inclus par mois
  return `
    <div class="doc-header">
      <h1>Récapitulatif locatif ${year}</h1>
      <div class="doc-meta">Édité le ${fmtDateShort(todayISO())}</div>
    </div>
    <div class="doc-meta-bar">
      <div>Logement : <span>${escapeHtml(apt.name)}${apt.propertyType?' — '+escapeHtml(apt.propertyType):''}</span></div>
      ${apt.propertyAddress?`<div>Adresse : <span>${escapeHtml(apt.propertyAddress)}</span></div>`:''}
      <div>Propriétaire : <span>${escapeHtml(apt.owner||'—')}</span></div>
    </div>
    <div class="doc-parties" style="margin-bottom:24px;">
      <div class="doc-party">
        <h3>Propriétaire</h3>
        <strong>${escapeHtml(apt.owner||'—')}</strong>
        <span>
          ${apt.ownerPhone?escapeHtml(apt.ownerPhone)+'<br>':''}
          ${apt.ownerEmail?escapeHtml(apt.ownerEmail):''}
        </span>
      </div>
      <div class="doc-party">
        <h3>Géré par</h3>
        <strong>${[getMyProfile().name,getMyProfile().company].filter(Boolean).join(' — ')||'Conciergerie'}</strong>
        <span>
          ${getMyProfile().phone?escapeHtml(getMyProfile().phone)+'<br>':''}
          ${getMyProfile().email?escapeHtml(getMyProfile().email):''}
          ${getMyProfile().siret?'<br>SIRET : '+escapeHtml(getMyProfile().siret):''}
        </span>
      </div>
    </div>
    <table class="doc-table">
      <thead><tr><th>Mois</th><th class="right">Nuitées</th><th class="right">Revenu brut</th><th class="right">Frais conciergerie</th><th class="right">Net perçu</th></tr></thead>
      <tbody>
        ${monthly.map(mo=>`<tr>
          <td>${MONTH_NAMES[mo.m].charAt(0).toUpperCase()+MONTH_NAMES[mo.m].slice(1)}</td>
          <td class="right">${mo.nights}</td>
          <td class="right">${fmtEuro(Math.round(mo.revenue))}</td>
          <td class="right">${fmtEuro(Math.round(mo.fees*100)/100)}</td>
          <td class="right">${fmtEuro(Math.round((mo.revenue-mo.fees)*100)/100)}</td>
        </tr>`).join('')}
      </tbody>
      <tfoot>
        <tr><td>Total ${year}</td><td class="right">${totalNights}</td><td class="right">${fmtEuro(Math.round(totalRevenue))}</td><td class="right">${fmtEuro(Math.round(totalFees*100)/100)}</td><td class="right">${fmtEuro(Math.round((totalRevenue-totalFees)*100)/100)}</td></tr>
      </tfoot>
    </table>
    <div class="doc-footer">
      Le revenu locatif brut correspond aux montants perçus des locataires. Les frais de conciergerie sont susceptibles d'être déductibles de vos revenus fonciers ou régime micro-BIC — consulter un professionnel pour votre déclaration. Le net perçu est indicatif, avant autres charges.
    </div>
  `;
}

function buildOwnerMonthlyInvoiceHtml(apt, year, month){
  const myProfile = getMyProfile();
  const mStartISO = toISO(year, month, 1);
  const mDays = daysInMonth(year, month);
  const mEndExclISO = addDaysISO(mStartISO, mDays);
  const monthLabel = MONTH_NAMES[month].charAt(0).toUpperCase() + MONTH_NAMES[month].slice(1);
  const invoiceNum = 'FACT-' + year + '-' + String(month+1).padStart(2,'0') + '-' + apt.id.slice(0,5).toUpperCase();

  // Réservations du mois
  const monthBookings = bookings.filter(b=>
    b.apartmentId===apt.id &&
    ['arrhes','paye'].includes(b.status) &&
    b.checkin >= mStartISO && b.checkin < mEndExclISO
  );

  // Services des réservations du mois
  const bookingRows = monthBookings.map(b=>{
    const n = nightsBetween(b.checkin,b.checkout);
    const rows = [`<tr><td>${fmtDateShort(b.checkin)}→${fmtDateShort(b.checkout)}</td><td>Location ${escapeHtml(b.client||'locataire')} — ${n} nuit${n>1?'s':''}</td><td class="right">${fmtEuro(b.total)}</td></tr>`];
    const commission = getCommissionAmount(b);
    if(commission) rows.push(`<tr style="color:#666;font-size:12px;"><td></td><td>↳ Commission conciergerie (${b.commissionPercent||'—'}%)</td><td class="right">${fmtEuro(commission)}</td></tr>`);
    const svcs = b.services||[];
    svcs.filter(s=>s.price>0).forEach(s=>{
      rows.push(`<tr><td>${fmtDateShort(b.checkin)}</td><td>Service : ${escapeHtml(s.label||'(service)')}</td><td class="right">${fmtEuro(s.price)}</td></tr>`);
    });
    return rows.join('');
  }).join('');

  // Services généraux du mois
  const globalSvcs = (apt.globalServices||[]).filter(s=> s.date >= mStartISO && s.date < mEndExclISO && s.price>0);
  const globalRows = globalSvcs.map(s=>`<tr><td>${fmtDateShort(s.date)}</td><td>Service général : ${escapeHtml(s.label||'(service)')}</td><td class="right">${fmtEuro(s.price)}</td></tr>`).join('');

  // Avances du mois
  const advances = (apt.advances||[]).filter(a=> a.date >= mStartISO && a.date < mEndExclISO);
  const advanceRows = advances.map(a=>`<tr><td>${fmtDateShort(a.date)}</td><td>Avance : ${escapeHtml(a.description||'(sans description)')} </td><td class="right">${fmtEuro(a.amount)}</td></tr>`).join('');

  const totalRevenue = monthBookings.reduce((s,b)=>s+(b.total||0),0);
  const totalCommission = monthBookings.reduce((s,b)=>s+(getCommissionAmount(b)||0),0);
  const totalBookingServices = monthBookings.reduce((s,b)=>s+getServicesTotal(b),0);
  const totalGlobalServices = globalSvcs.reduce((s,sv)=>s+(sv.price||0),0);
  const totalAdvances = advances.reduce((s,a)=>s+(a.amount||0),0);
  const totalDue = totalCommission + totalBookingServices + totalGlobalServices + totalAdvances;

  return `
    <div class="doc-header">
      <h1>Facture de conciergerie — ${monthLabel} ${year}</h1>
      <div class="doc-meta">N° ${escapeHtml(invoiceNum)}<br>Émise le ${fmtDateShort(todayISO())}</div>
    </div>
    <div class="doc-meta-bar">
      <div>Période : <span>${monthLabel} ${year}</span></div>
      <div>Logement : <span>${escapeHtml(apt.name)}</span></div>
      ${apt.propertyAddress?`<div>Adresse : <span>${escapeHtml(apt.propertyAddress)}</span></div>`:''}
    </div>
    <div class="doc-parties">
      <div class="doc-party">
        <h3>Prestataire</h3>
        <strong>${myProfile.name?escapeHtml(myProfile.name):'Conciergerie'}</strong>
        <span>
          ${myProfile.address?escapeHtml(myProfile.address).replace(/\n/g,'<br>')+'<br>':''}
          ${myProfile.phone?escapeHtml(myProfile.phone)+'<br>':''}
          ${myProfile.email?escapeHtml(myProfile.email)+'<br>':''}
          ${myProfile.siret?'SIRET : '+escapeHtml(myProfile.siret):''}
        </span>
      </div>
      <div class="doc-party">
        <h3>Propriétaire</h3>
        <strong>${escapeHtml(apt.owner||'—')}</strong>
        <span>
          ${apt.ownerPhone?escapeHtml(apt.ownerPhone)+'<br>':''}
          ${apt.ownerEmail?escapeHtml(apt.ownerEmail)+'<br>':''}
          ${apt.ownerAddress?escapeHtml(apt.ownerAddress).replace(/\n/g,'<br>'):''}
        </span>
      </div>
    </div>
    <table class="doc-table">
      <thead><tr><th>Date</th><th>Description</th><th class="right">Montant</th></tr></thead>
      <tbody>
        ${bookingRows||''}${globalRows||''}${advanceRows||''}
        ${(!bookingRows && !globalRows && !advanceRows)?'<tr><td colspan="3" style="color:#999;font-style:italic;">Aucune opération ce mois-ci.</td></tr>':''}
      </tbody>
      <tfoot>
        <tr><td colspan="2">Revenu locatif brut</td><td class="right">${fmtEuro(totalRevenue)}</td></tr>
        <tr><td colspan="2">Commission conciergerie</td><td class="right">${fmtEuro(totalCommission)}</td></tr>
        <tr><td colspan="2">Services facturés</td><td class="right">${fmtEuro(totalBookingServices+totalGlobalServices)}</td></tr>
        <tr><td colspan="2">Avances à rembourser</td><td class="right">${fmtEuro(totalAdvances)}</td></tr>
        <tr style="font-size:16px;"><td colspan="2"><strong>Total dû par le propriétaire</strong></td><td class="right"><strong>${fmtEuro(totalDue)}</strong></td></tr>
      </tfoot>
    </table>
    ${myProfile.legal?`<div class="doc-footer">${escapeHtml(myProfile.legal)}</div>`:''}
    <div class="doc-footer">
      ${buildLegalMentions(myProfile, todayISO())}
    </div>
  `;
}

function buildSelfFiscalRecapHtml(year){
  let totalCommission=0, totalServices=0, totalCount=0;
  const byApt = {};
  apartments.forEach(apt=>{ byApt[apt.id] = {name:apt.name, commission:0, services:0}; });
  const yearStartISO = toISO(year,0,1), yearEndExclISO = toISO(year+1,0,1);
  bookings.forEach(b=>{
    if(b.status==='annulation'||b.status==='nemeconcerne') return;
    if(b.checkin>=yearEndExclISO || b.checkout<=yearStartISO) return;
    if(!byApt[b.apartmentId]) return;
    if(['arrhes','paye'].includes(b.status)){
      byApt[b.apartmentId].commission += getCommissionAmount(b)||0;
      totalCommission += getCommissionAmount(b)||0;
      totalCount++;
    }
    byApt[b.apartmentId].services += getServicesTotal(b);
    totalServices += getServicesTotal(b);
  });
  apartments.forEach(apt=>{
    const gs = getGlobalServicesTotal(apt, yearStartISO, yearEndExclISO);
    byApt[apt.id].services += gs;
    totalServices += gs;
  });
  const rows = Object.values(byApt).filter(a=>a.commission>0 || a.services>0);
  const myProfile = getMyProfile();
  return `
    <div class="doc-header">
      <h1>Récapitulatif de revenus ${year}</h1>
      <div class="doc-meta">Édité le ${fmtDateShort(todayISO())}</div>
    </div>
    <div class="doc-meta-bar">
      <div>Activité : <span>Conciergerie locative</span></div>
      <div>Année : <span>${year}</span></div>
      <div>Réservations facturées : <span>${totalCount}</span></div>
    </div>
    <div class="doc-parties">
      <div class="doc-party">
        <h3>Prestataire</h3>
        <strong>${escapeHtml([myProfile.name,myProfile.company].filter(Boolean).join(' — ')||'—')}</strong>
        <span>
          ${myProfile.address?escapeHtml(myProfile.address).replace(/\n/g,'<br>')+'<br>':''}
          ${myProfile.phone?escapeHtml(myProfile.phone)+'<br>':''}
          ${myProfile.email?escapeHtml(myProfile.email)+'<br>':''}
          ${myProfile.siret?'SIRET : '+escapeHtml(myProfile.siret):''}
        </span>
      </div>
    </div>
    <table class="doc-table">
      <thead><tr><th>Logement</th><th class="right">Commission</th><th class="right">Services</th><th class="right">Total</th></tr></thead>
      <tbody>
        ${rows.length===0?'<tr><td colspan="4" style="font-style:italic;color:#999;">Aucune donnée pour cette année.</td></tr>':rows.map(a=>`<tr>
          <td>${escapeHtml(a.name)}</td>
          <td class="right">${fmtEuro(Math.round(a.commission*100)/100)}</td>
          <td class="right">${fmtEuro(Math.round(a.services*100)/100)}</td>
          <td class="right">${fmtEuro(Math.round((a.commission+a.services)*100)/100)}</td>
        </tr>`).join('')}
      </tbody>
      <tfoot>
        <tr><td>Total ${year}</td><td class="right">${fmtEuro(Math.round(totalCommission*100)/100)}</td><td class="right">${fmtEuro(Math.round(totalServices*100)/100)}</td><td class="right">${fmtEuro(Math.round((totalCommission+totalServices)*100)/100)}</td></tr>
      </tfoot>
    </table>
    <div class="doc-footer">
      Total des revenus perçus au titre de l'activité de conciergerie sur l'année ${year}, tous logements confondus. À déclarer selon votre régime fiscal (micro-BIC, réel...) — consulter un professionnel comptable pour votre déclaration.
      ${myProfile.legal?'<br>'+escapeHtml(myProfile.legal):''}
    </div>
  `;
}

function switchStatsTab(tab){
  statsTab = tab;
  ['stats','advances','servicesGlobal','comment'].forEach(t=>{
    document.getElementById('tab'+t.charAt(0).toUpperCase()+t.slice(1)+'Btn').classList.toggle('active', t===tab);
    document.getElementById(t+'TabPanel').style.display = (t===tab) ? '' : 'none';
  });
  if(tab==='stats') renderApartmentStats();
  if(tab==='advances') renderAdvances();
  if(tab==='servicesGlobal') renderGlobalServices();
  if(tab==='comment') renderComment();
}

function renderAdvances(){
  const apt = apartments.find(a=>a.id===statsApartmentId);
  if(!apt) return;
  const advances = apt.advances || [];
  const total = advances.reduce((sum,a)=>sum+(a.amount||0),0);
  document.getElementById('advancesTotal').textContent = maskEuro(Math.round(total*100)/100);
  const list = document.getElementById('advancesList');
  if(!advances.length){
    list.innerHTML = '<p style="font-size:13px;color:var(--ink-faint);">Aucune avance enregistrée pour ce logement.</p>';
    return;
  }
  const sorted = advances.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  list.innerHTML = sorted.map(a=>`
    <div class="advance-row" data-id="${a.id}">
      <div style="flex:1;min-width:0;">
        <span class="date">${a.date ? fmtDateShort(a.date) : '—'}</span>
        <div class="desc" style="margin-top:2px;">${escapeHtml(a.description||'(sans description)')}</div>
      </div>
      <span class="amount">${maskEuro(a.amount)}</span>
      <button data-act="delete" title="Supprimer" style="font-size:13px;padding:3px 7px;">🗑</button>
    </div>
  `).join('');
  list.querySelectorAll('[data-act=delete]').forEach(btn=>{
    btn.addEventListener('click',e=>{
      const id=e.target.closest('.advance-row').getAttribute('data-id');
      showConfirm('Supprimer cette avance ?',()=>{
        apt.advances=(apt.advances||[]).filter(a=>a.id!==id);
        saveApartments();renderAdvances();renderCalendar();
      });
    });
  });
}

function previousMonthISO(){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
function monthlyRange(month){const p=String(month||'').split('-').map(Number);if(p.length!==2||!p[0]||!p[1])return null;const start=toISO(p[0],p[1]-1,1);return{start,end:addDaysISO(start,daysInMonth(p[0],p[1]-1)),year:p[0],m:p[1]};}
function monthlyItems(apt,month){const r=monthlyRange(month);if(!r)return{services:[],advances:[]};const billed=new Set((apt.serviceInvoices||[]).flatMap(v=>v.itemKeys||[])),services=[],advances=[];
(apt.globalServices||[]).forEach((v,i)=>{const key='global:'+(v.id||'old-'+i);if(v.date>=r.start&&v.date<r.end&&!billed.has(key))services.push({key,date:v.date,label:v.label||'Service',amount:+v.price||0});});
bookings.filter(b=>b.apartmentId===apt.id).forEach(b=>(b.services||[]).forEach((v,i)=>{const date=b.checkout||b.checkin,key='booking:'+b.id+':'+(v.id||'old-'+i);if(date>=r.start&&date<r.end&&!billed.has(key)&&(+v.price||0)>0)services.push({key,date,label:(v.label||'Service')+' — '+(b.client||'Réservation'),amount:+v.price||0});}));
(apt.advances||[]).forEach((v,i)=>{const key='advance:'+(v.id||'old-'+i);if(v.date>=r.start&&v.date<r.end&&!billed.has(key))advances.push({key,date:v.date,label:v.description||'Avance',amount:+v.amount||0});});return{services,advances};}
function getBillingDotRange(){if(viewMode==='year')return{startISO:toISO(currentYear,0,1),endISO:toISO(currentYear+1,0,1)};const r=getViewRange();return{startISO:r.startISO,endISO:addDaysISO(r.startISO,r.nDays)};}function apartmentBillingStateInRange(apt,range){if(!range)return'none';const inRange=d=>!!d&&d>=range.startISO&&d<range.endISO,billed=new Set((apt.serviceInvoices||[]).flatMap(v=>v.itemKeys||[]));let hasItems=false,hasUnbilled=false;const check=(key,date)=>{if(!inRange(date))return;hasItems=true;if(!billed.has(key))hasUnbilled=true;};(apt.advances||[]).forEach((v,i)=>check('advance:'+(v.id||'old-'+i),v.date));(apt.globalServices||[]).forEach((v,i)=>check('global:'+(v.id||'old-'+i),v.date));bookings.filter(b=>b.apartmentId===apt.id).forEach(b=>(b.services||[]).forEach((v,i)=>{if((+v.price||0)>0)check('booking:'+b.id+':'+(v.id||'old-'+i),b.checkout||b.checkin);}));return!hasItems?'none':hasUnbilled?'unbilled':'billed';}
function renderMonthlyInvoicesPanel(){const apt=apartments.find(a=>a.id===statsApartmentId);if(!apt)return;const monthInput=document.getElementById('serviceInvoiceMonth');if(!monthInput)return;if(!monthInput.value)monthInput.value=previousMonthISO();const month=monthInput.value,x=monthlyItems(apt,month),alreadyGenerated=(apt.serviceInvoices||[]).some(v=>v.month===month),status=document.getElementById('serviceInvoiceMonthStatus');if(status){status.classList.toggle('is-generated',alreadyGenerated);status.setAttribute('aria-label',alreadyGenerated?'Facture déjà générée':'Facture non générée');status.title=alreadyGenerated?'Facture déjà générée':'Facture non générée';}const sum=a=>a.reduce((n,v)=>n+v.amount,0);document.getElementById('monthlyInvoicePreview').innerHTML='Services : '+fmtEuro(sum(x.services))+' ('+x.services.length+')<br>Avances : '+fmtEuro(sum(x.advances))+' ('+x.advances.length+')<br><b>Total : '+fmtEuro(sum(x.services)+sum(x.advances))+'</b>';const hist=(apt.serviceInvoices||[]).slice().sort((a,b)=>(b.month||'').localeCompare(a.month||''));document.getElementById('monthlyInvoicesHistory').innerHTML=hist.length?hist.map((v,i)=>'<div class="advance-row"><span class="desc"><b>'+escapeHtml(v.number)+'</b><br>'+escapeHtml(v.month)+'</span><span class="amount">'+fmtEuro(v.total)+'</span><button data-hist="'+i+'">Voir</button></div>').join(''):'<p>Aucune facture générée.</p>';document.querySelectorAll('#monthlyInvoicesHistory [data-hist]').forEach(btn=>btn.addEventListener('click',()=>{const v=hist[+btn.dataset.hist];if(v&&v.html)openPrintDocument(v.html);}));}
function monthlyInvoiceHtml(apt,month,x,number){const p=getMyProfile(),r=monthlyRange(month),all=[...x.services,...x.advances],total=all.reduce((n,v)=>n+v.amount,0);const rows=a=>a.length?a.map(v=>'<tr><td>'+fmtDateShort(v.date)+'</td><td>'+escapeHtml(v.label)+'</td><td class="right">'+fmtEuro(v.amount)+'</td></tr>').join(''):'<tr><td colspan="3">Aucune opération</td></tr>';const section=(name,a)=>'<h3>'+name+'</h3><table class="doc-table"><thead><tr><th>Date</th><th>Description</th><th class="right">Montant</th></tr></thead><tbody>'+rows(a)+'</tbody><tfoot><tr><td colspan="2">Total '+name.toLowerCase()+'</td><td class="right">'+fmtEuro(a.reduce((n,v)=>n+v.amount,0))+'</td></tr></tfoot></table>';return '<div class="doc-header"><h1>Facture mensuelle — Services et avances</h1><div class="doc-meta">N° '+number+'<br>Émise le '+fmtDateShort(todayISO())+'</div></div><div class="doc-parties"><div class="doc-party"><h3>Prestataire</h3><strong>'+escapeHtml([p.name,p.company].filter(Boolean).join(' — ')||'Conciergerie')+'</strong><span>'+buildPrestatairBlock(p)+'</span></div><div class="doc-party"><h3>Propriétaire</h3><strong>'+escapeHtml(apt.owner||'—')+'</strong><span>'+escapeHtml(apt.ownerAddress||'')+'<br>'+escapeHtml(apt.ownerPhone||'')+'<br>'+escapeHtml(apt.ownerEmail||'')+'</span></div></div><div class="doc-meta-bar"><div>Logement : <span>'+escapeHtml(apt.name)+'</span></div><div>Période : <span>'+MONTH_NAMES[r.m-1]+' '+r.year+'</span></div></div>'+section('Services',x.services)+section('Avances',x.advances)+'<table class="doc-table"><tfoot><tr><td><b>Total à régler</b></td><td class="right"><b>'+fmtEuro(total)+'</b></td></tr></tfoot></table><div class="doc-footer">'+buildLegalMentions(p,todayISO())+'</div>';}
function generateMonthlyServiceInvoice(){const apt=apartments.find(a=>a.id===statsApartmentId);if(!apt)return;const month=document.getElementById('serviceInvoiceMonth').value,x=monthlyItems(apt,month),all=[...x.services,...x.advances];if(!all.length){alert('Aucune opération à facturer pour ce mois.');return;}if((apt.serviceInvoices||[]).some(v=>v.month===month)){alert('Une facture existe déjà pour ce mois. Consulte l’historique.');return;}const number='SAV-'+month.replace('-','')+'-'+String((apt.serviceInvoices||[]).length+1).padStart(3,'0'),html=monthlyInvoiceHtml(apt,month,x,number);if(!apt.serviceInvoices)apt.serviceInvoices=[];apt.serviceInvoices.push({id:generateId(),number,month,issuedAt:todayISO(),total:all.reduce((n,v)=>n+v.amount,0),itemKeys:all.map(v=>v.key),html});saveApartments();renderMonthlyInvoicesPanel();renderCalendar();openPrintDocument(html);}
function getMyProfile(){
  try{
    const raw = window.localStorage.getItem(LS_PREFIX+'myProfile');
    return raw ? JSON.parse(raw) : {};
  }catch(e){ return {}; }
}
function saveMyProfile(profile){
  try{ window.localStorage.setItem(LS_PREFIX+'myProfile', JSON.stringify(profile)); }catch(e){ reportNonFatalError(e); }
}
function openMyProfileModal(){
  const p = getMyProfile();
  document.getElementById('profileName').value = p.name || '';
  document.getElementById('profileCompany').value = p.company || '';
  document.getElementById('profileLegalForm').value = p.legalForm || '';
  document.getElementById('profileAddress').value = p.address || '';
  document.getElementById('profilePhone').value = p.phone || '';
  document.getElementById('profileEmail').value = p.email || '';
  document.getElementById('profileSiret').value = p.siret || '';
  document.getElementById('profileApe').value = p.ape || '';
  document.getElementById('profileTva').value = p.tva || '';
  document.getElementById('profileRcs').value = p.rcs || '';
  document.getElementById('profilePaymentDelay').value = p.paymentDelay || 'À réception';
  document.getElementById('profilePaymentMethod').value = p.paymentMethod || 'Virement bancaire';
  document.getElementById('profileIban').value = p.iban || '';
  document.getElementById('profileTvaStatus').value = p.tvaStatus || 'non';
  document.getElementById('profileTvaRate').value = p.tvaRate || '';
  document.getElementById('profileTvaRateField').style.display = (p.tvaStatus==='oui') ? '' : 'none';
  document.getElementById('profileLegal').value = p.legal || '';
  document.getElementById('profileSavedMsg').style.display = 'none';
  openModal('myProfileBackdrop');
}
function closeMyProfileModal(){
  document.getElementById('myProfileBackdrop').hidden = true;
}

function addAdvance(){
  const apt = apartments.find(a=>a.id===statsApartmentId);
  if(!apt) return;
  const dateISO = frToISO(document.getElementById('newAdvanceDate').value) || todayISO();
  const amount = parseFloat(document.getElementById('newAdvanceAmount').value);
  const description = document.getElementById('newAdvanceDesc').value.trim();
  if(isNaN(amount) || amount<=0){
    document.getElementById('newAdvanceAmount').focus();
    return;
  }
  if(!apt.advances) apt.advances = [];
  apt.advances.push({id: generateId(), date: dateISO, amount, description});
  saveApartments();
  document.getElementById('newAdvanceDate').value = '';
  document.getElementById('newAdvanceAmount').value = '';
  document.getElementById('newAdvanceDesc').value = '';
  renderAdvances();
  renderCalendar();
}

function getGlobalServicesTotal(apt, startISO, endExclISO){
  if(!apt || !apt.globalServices) return 0;
  return apt.globalServices
    .filter(s=> !startISO || (s.date >= startISO && s.date < endExclISO))
    .reduce((sum,s)=> sum + (s.price||0), 0);
}

function renderGlobalServices(){
  const apt = apartments.find(a=>a.id===statsApartmentId);
  if(!apt) return;
  const services = apt.globalServices || [];
  const total = services.reduce((sum,s)=> sum + (s.price||0), 0);
  document.getElementById('servicesGlobalTotal').textContent = maskEuro(Math.round(total*100)/100);
  const list = document.getElementById('servicesGlobalList');
  if(services.length===0){
    list.innerHTML = `<p style="font-size:13px;color:var(--ink-faint);">Aucun service général enregistré pour ce logement.</p>`;
    return;
  }
  const sorted = services.slice().sort((a,b)=> (b.date||'') < (a.date||'') ? -1 : 1);
  list.innerHTML = sorted.map(s=>`
    <div class="advance-row" data-id="${s.id}">
      <span class="date">${s.date ? fmtDateShort(s.date) : '—'}</span>
      <span class="desc">${escapeHtml(s.label||'(sans description)')}</span>
      <span class="amount">${maskEuro(s.price)}</span>
      <button data-act="delete" title="Supprimer">🗑</button>
    </div>
  `).join('');
  list.querySelectorAll('[data-act=delete]').forEach(btn=>{
    btn.addEventListener('click', (e)=>{
      const id = e.target.closest('.advance-row').getAttribute('data-id');
      showConfirm('Supprimer ce service ?', ()=>{
        apt.globalServices = (apt.globalServices||[]).filter(s=>s.id!==id);
        saveApartments();
        renderGlobalServices();
      });
    });
  });
}

function addGlobalService(){
  const apt = apartments.find(a=>a.id===statsApartmentId);
  if(!apt) return;
  const dateISO = frToISO(document.getElementById('newGlobalServiceDate').value) || todayISO();
  const price = parseFloat(document.getElementById('newGlobalServiceAmount').value);
  const label = document.getElementById('newGlobalServiceDesc').value.trim();
  if(isNaN(price) || price<=0){
    document.getElementById('newGlobalServiceAmount').focus();
    return;
  }
  if(!apt.globalServices) apt.globalServices = [];
  apt.globalServices.push({id: generateId(), date: dateISO, price, label});
  saveApartments();
  document.getElementById('newGlobalServiceDate').value = '';
  document.getElementById('newGlobalServiceAmount').value = '';
  document.getElementById('newGlobalServiceDesc').value = '';
  renderGlobalServices();
  renderCalendar();
}

function renderComment(){
  const apt = apartments.find(a=>a.id===statsApartmentId);
  document.getElementById('aptCommentText').value = (apt && apt.comment) || '';
  document.getElementById('commentSavedMsg').style.display = 'none';
}

function saveComment(){
  const apt = apartments.find(a=>a.id===statsApartmentId);
  if(!apt) return;
  apt.comment = document.getElementById('aptCommentText').value;
  saveApartments();
  const msg = document.getElementById('commentSavedMsg');
  msg.style.display = 'block';
  setTimeout(()=>{ msg.style.display = 'none'; }, 2000);
}

function renderApartmentStats(){
  const apt = apartments.find(a=>a.id===statsApartmentId);
  if(!apt){ closeStatsModal(); return; }
  document.getElementById('statsTitle').textContent = apt.name;
  document.getElementById('statsYearLabel').textContent = statsYear;

  const yearStartISO = toISO(statsYear, 0, 1);
  const yearEndExclISO = toISO(statsYear+1, 0, 1);
  const yearBookings = bookings.filter(b=> b.apartmentId===statsApartmentId && b.checkin < yearEndExclISO && b.checkout > yearStartISO);

  const annualFinancials = window.FinancialCalculations.calculatePeriod(yearBookings,statsYear,null);
  let nights = 0, revenue = annualFinancials.revenue, commission = annualFinancials.commission, services = 0, count = 0;
  const bySource = {};
  SOURCES.forEach(s=> bySource[s.key] = {count:0, revenue:0});

  yearBookings.forEach(b=>{
    if(b.status==='annulation' || b.status==='nemeconcerne') return;
    const clipStart = b.checkin < yearStartISO ? yearStartISO : b.checkin;
    const clipEnd = b.checkout > yearEndExclISO ? yearEndExclISO : b.checkout;
    const n = window.FinancialCalculations.overlapNights(b,statsYear,null);
    nights += n;
    count++;
    services += getServicesTotal(b);
    if(['arrhes','paye'].includes(b.status)){
      const bookingYearFinancials = window.FinancialCalculations.calculatePeriod([b],statsYear,null);
      const key = b.source || 'direct';
      if(!bySource[key]) bySource[key] = {count:0, revenue:0};
      bySource[key].count++;
      bySource[key].revenue += bookingYearFinancials.revenue;
    }
  });
  services += getGlobalServicesTotal(apt, yearStartISO, yearEndExclISO);

  const yearDays = ((new Date(Date.UTC(statsYear+1,0,1)) - new Date(Date.UTC(statsYear,0,1))) / 86400000);
  const occRate = yearDays>0 ? Math.round((nights/yearDays)*100) : 0;

  // Détail mois par mois (chaque mois utilise son vrai nombre de jours : 28, 29, 30 ou 31)
  const monthly = [];
  for(let m=0; m<12; m++){
    const mStartISO = toISO(statsYear, m, 1);
    const mDays = daysInMonth(statsYear, m);
    const mEndExclISO = addDaysISO(mStartISO, mDays);
    const periodFinancials = window.FinancialCalculations.calculatePeriod(yearBookings,statsYear,m);
    let mNights=0, mRevenue=periodFinancials.revenue, mCommission=periodFinancials.commission, mServices=0;
    yearBookings.forEach(b=>{
      if(b.status==='annulation' || b.status==='nemeconcerne') return;
      if(b.checkin >= mEndExclISO || b.checkout <= mStartISO) return;
      const clipStart = b.checkin < mStartISO ? mStartISO : b.checkin;
      const clipEnd = b.checkout > mEndExclISO ? mEndExclISO : b.checkout;
      const n = window.FinancialCalculations.overlapNights(b,statsYear,m);
      mNights += n;
      // Le service est rattaché au mois d'arrivée de la réservation (pas proraté sur les nuits)
      if(b.checkin >= mStartISO && b.checkin < mEndExclISO){
        mServices += getServicesTotal(b);
      }
    });
    mServices += getGlobalServicesTotal(apt, mStartISO, mEndExclISO);
    monthly.push({m, days:mDays, nights:mNights, revenue:mRevenue, commission:mCommission, services:mServices});
  }

  const content = document.getElementById('statsContent');
  const totalGagne = commission + services;
  let html = `
    <div class="stats-grid" style="grid-template-columns:1fr;margin-bottom:12px;">
      <div class="card" style="border-color:var(--accent);background:var(--accent-soft);">
        <div class="label">💰 Ce que je gagne au total (commission + services)</div>
        <div class="value" style="color:var(--accent-dark);font-size:26px;">${maskEuro(Math.round(totalGagne*100)/100)}</div>
      </div>
    </div>
    <div class="stats-grid">
      <div class="card"><div class="label">Réservations</div><div class="value">${maskNum(count)}</div></div>
      <div class="card"><div class="label">Nuitées</div><div class="value">${maskNum(nights)}</div></div>
      <div class="card"><div class="label">Taux d'occupation</div><div class="value">${privacyMode?'•••':occRate+'%'}</div></div>
      <div class="card"><div class="label">Revenu total</div><div class="value">${maskEuro(Math.round(revenue))}</div></div>
    </div>
    <div class="stats-grid" style="margin-bottom:12px;">
      <div class="card" style="border-color:var(--accent);">
        <div class="label">Ma commission (${apt.commissionPercent!=null?apt.commissionPercent:20}% par défaut)</div>
        <div class="value" style="color:var(--accent);font-size:20px;">${maskEuro(Math.round(commission*100)/100)}</div>
      </div>
      <div class="card" style="border-color:#9A8C78;">
        <div class="label">Services facturés (réservations + généraux)</div>
        <div class="value" style="color:#9A8C78;font-size:20px;">${maskEuro(Math.round(services*100)/100)}</div>
      </div>
    </div>
    <p style="font-size:12px;color:var(--ink-faint);margin:0 0 6px;">Détail par mois</p>
    <table style="width:100%;font-size:12.5px;margin-bottom:16px;">
      <thead><tr>
        <th style="text-align:left;padding:4px 6px;">Mois</th>
        <th style="text-align:right;padding:4px 6px;">Nuitées</th>
        <th style="text-align:right;padding:4px 6px;">Revenu</th>
        <th style="text-align:right;padding:4px 6px;">Commission</th>
        <th style="text-align:right;padding:4px 6px;">Services</th>
        <th style="text-align:right;padding:4px 6px;">Total gagné</th>
      </tr></thead>
      <tbody>
        ${monthly.map(mo=>`<tr>
          <td style="padding:4px 6px;">${MONTH_NAMES[mo.m].charAt(0).toUpperCase()+MONTH_NAMES[mo.m].slice(1)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;">${maskNum(mo.nights)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;">${maskEuro(Math.round(mo.revenue))}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;color:var(--accent-dark);">${maskEuro(Math.round(mo.commission*100)/100)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;color:#9A8C78;">${maskEuro(Math.round(mo.services*100)/100)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;font-weight:700;color:var(--accent-dark);">${maskEuro(Math.round((mo.commission+mo.services)*100)/100)}</td>
        </tr>`).join('')}      </tbody>
    </table>
    <p style="font-size:12px;color:var(--ink-faint);margin:0 0 6px;">Répartition par origine (réservations confirmées)</p>
  `;
  const sourceRows = SOURCES.filter(s=> bySource[s.key] && bySource[s.key].count>0);
  if(sourceRows.length===0){
    html += `<p style="font-size:13px;color:var(--ink-faint);">Aucune réservation confirmée cette année.</p>`;
  } else {
    sourceRows.forEach(s=>{
      const d = bySource[s.key];
      html += `<div class="stats-source-row"><span><span class="source-dot" style="background:${s.color};box-shadow:none;margin-right:6px;"></span>${s.label} (${maskNum(d.count)})</span><span class="mono">${maskEuro(d.revenue)}</span></div>`;
    });
  }
  html += `
    <div style="margin-top:18px;">
      <button class="btn" id="toggleMonthlyServicesInvoiceBtn" type="button" aria-expanded="false" style="width:100%;text-align:left;padding:12px 14px;font-weight:700;">🧾 Facture mensuelle — Services et avances <span id="monthlyServicesInvoiceToggleIcon" style="float:right;">＋</span></button>
      <div id="monthlyServicesInvoicePanel" hidden class="card" style="margin-top:8px;border:0;box-shadow:none;">
        <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 12px;">Une seule facture regroupe les services et les avances de ce logement pour le mois sélectionné.</p>
        <div class="field service-invoice-month-field"><label for="serviceInvoiceMonth">Choisir le mois à facturer</label><div class="month-input-wrap"><span aria-hidden="true">📅</span><input type="month" id="serviceInvoiceMonth" value="${previousMonthISO()}"><span id="serviceInvoiceMonthStatus" class="service-month-status" aria-label="Facture non générée" title="Facture non générée"></span></div><small>La facture couvre le mois civil complet, du 1er au dernier jour du mois précédent.</small></div>
        <div id="monthlyInvoicePreview" style="margin:10px 0;"></div>
        <button class="btn primary" id="generateMonthlyServiceInvoiceBtn" style="width:100%;margin:4px 0 12px;">Générer la facture mensuelle</button>
        <h3 style="margin:10px 0 6px;">Historique des factures</h3>
        <div id="monthlyInvoicesHistory"></div>
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap;">
      <button class="btn primary" id="ownerMonthlyInvoiceBtn" style="flex:1;">🧾 Facture mensuelle du logement</button>
    </div>`;
if(syncUrl){
  html += `
    <button class="btn" id="ownerLinkBtn" style="width:100%;margin-top:8px;">🔗 Copier le lien à envoyer au propriétaire</button>
    <button class="btn" id="ownerRevokeLinkBtn" style="width:100%;margin-top:8px;background:#a83232;color:white;">🔒 Révoquer le lien propriétaire</button>
  `;
}
  content.innerHTML = html;
  renderMonthlyInvoicesPanel();
  const toggleServicesInvoiceBtn = document.getElementById('toggleMonthlyServicesInvoiceBtn');
  const servicesInvoicePanel = document.getElementById('monthlyServicesInvoicePanel');
  if(toggleServicesInvoiceBtn && servicesInvoicePanel){
    toggleServicesInvoiceBtn.addEventListener('click',()=>{
      const isOpening = servicesInvoicePanel.hidden;
      servicesInvoicePanel.hidden = !isOpening;
      toggleServicesInvoiceBtn.setAttribute('aria-expanded',String(isOpening));
      const icon = document.getElementById('monthlyServicesInvoiceToggleIcon');
      if(icon) icon.textContent = isOpening ? '－' : '＋';
      if(isOpening) renderMonthlyInvoicesPanel();
    });
  }
  const serviceMonth = document.getElementById('serviceInvoiceMonth');
  if(serviceMonth) serviceMonth.addEventListener('change', renderMonthlyInvoicesPanel);
  const generateServiceInvoiceBtn = document.getElementById('generateMonthlyServiceInvoiceBtn');
  if(generateServiceInvoiceBtn) generateServiceInvoiceBtn.addEventListener('click', generateMonthlyServiceInvoice);
  const monthlyBtn = document.getElementById('ownerMonthlyInvoiceBtn');
  if(monthlyBtn) monthlyBtn.addEventListener('click', ()=>{
    const a = apartments.find(x=>x.id===statsApartmentId);
    if(a){
      const month = (new Date().getMonth());
      const year = statsYear;
      openPrintDocument(buildOwnerMonthlyInvoiceHtml(a, year, month));
    }
  });
 
const linkBtn = document.getElementById('ownerLinkBtn');

if(linkBtn) linkBtn.addEventListener('click', async ()=>{
  const a = apartments.find(x=>String(x.id)===String(statsApartmentId));

  if(!a){
    alert('Logement introuvable.');
    return;
  }

  const originalText = linkBtn.textContent;
  linkBtn.disabled = true;
  linkBtn.textContent = 'Création du lien…';

  try{
    const result = await sbRest(
      'POST',
      'rpc/owner_portal_create_link',
      {target_apartment_id:String(a.id)}
    );

    const token = typeof result === 'string' ? result : result?.owner_portal_create_link;

    if(!token || !/^[0-9a-f]{64}$/.test(token)){
      throw new Error('Supabase n’a pas retourné un lien valide.');
    }

    const url = new URL('owner.html', window.location.href);
    url.hash = 'token=' + encodeURIComponent(token);

    try{
      await navigator.clipboard.writeText(url.href);
      alert('Lien propriétaire créé et copié ! Tu peux maintenant l’envoyer au propriétaire.');
    }catch(copyError){
      await askText('Copie ce lien et envoie-le au propriétaire :',url.href);
    }

  }catch(e){
    alert('Impossible de créer le lien : '+(e.message||e));
  }finally{
    linkBtn.disabled = false;
    linkBtn.textContent = originalText;
  }
});

const revokeBtn = document.getElementById('ownerRevokeLinkBtn');

if(revokeBtn) revokeBtn.addEventListener('click', async ()=>{
  const a = apartments.find(x=>String(x.id)===String(statsApartmentId));
  if(!a) return;

  if(!(await askConfirm('Veux-tu vraiment révoquer le lien propriétaire de ce logement ?'))) return;

  revokeBtn.disabled = true;
  revokeBtn.textContent = 'Révocation…';

  try{
    await sbRest('POST','rpc/owner_portal_revoke_link',{
      target_apartment_id:String(a.id)
    });
    alert('Lien propriétaire révoqué. L’ancien lien ne fonctionne plus.');
  }catch(e){
    alert('Impossible de révoquer le lien : '+(e.message||e));
  }finally{
    revokeBtn.disabled = false;
    revokeBtn.textContent = '🔒 Révoquer le lien propriétaire';
  }
});
}

/* ---------------- récap annuel (tous logements) ---------------- */
let annualYear = new Date().getFullYear();

function openMonthlyRecap(){
  renderMonthlyRecap();
  openModal('monthlyRecapBackdrop');
}
function closeMonthlyRecap(){
  document.getElementById('monthlyRecapBackdrop').hidden = true;
}
function renderMonthlyRecap(){
  const mStartISO = toISO(currentYear, currentMonth, 1);
  const mDays = daysInMonth(currentYear, currentMonth);
  const mEndExclISO = addDaysISO(mStartISO, mDays);
  document.getElementById('monthlyRecapTitle').textContent = `Synthèse — ${fmtMonthLabel(currentYear, currentMonth)}`;

  let totalNights=0, totalRevenue=0, totalCommission=0, totalServices=0, totalArrivals=0;
  const byApt = {};
  apartments.forEach(apt=>{
    byApt[apt.id] = {name:apt.name, nights:0, revenue:0, commission:0, services:0};
    const periodFinancials = window.FinancialCalculations.calculatePeriod(bookings.filter(b=>b.apartmentId===apt.id),currentYear,currentMonth);
    byApt[apt.id].revenue = periodFinancials.revenue;
    byApt[apt.id].commission = periodFinancials.commission;
    totalRevenue += periodFinancials.revenue;
    totalCommission += periodFinancials.commission;
  });

  bookings.forEach(b=>{
    if(b.status==='annulation' || b.status==='nemeconcerne') return;
    if(!byApt[b.apartmentId]) return;
    if(b.checkin < mEndExclISO && b.checkout > mStartISO){
      const cs = b.checkin<mStartISO?mStartISO:b.checkin;
      const ce = b.checkout>mEndExclISO?mEndExclISO:b.checkout;
      const n = window.FinancialCalculations.overlapNights(b,currentYear,currentMonth);
      byApt[b.apartmentId].nights += n;
      totalNights += n;
    }
    if(b.checkin>=mStartISO && b.checkin<mEndExclISO){
      totalArrivals++;
      const svc = getServicesTotal(b);
      byApt[b.apartmentId].services += svc;
      totalServices += svc;
    }
  });
  apartments.forEach(apt=>{
    const gs = getGlobalServicesTotal(apt, mStartISO, mEndExclISO);
    byApt[apt.id].services += gs;
    totalServices += gs;
  });

  const capacity = apartments.length * mDays;
  const occRate = capacity>0 ? Math.round((totalNights/capacity)*100) : 0;
  const totalGagne = totalCommission + totalServices;
  const rows = Object.values(byApt).filter(a=> a.nights>0 || a.commission>0 || a.services>0).sort((a,b)=> b.revenue-a.revenue);

  const content = document.getElementById('monthlyRecapContent');
  content.innerHTML = `
    <div class="stats-grid">
      <div class="card"><div class="label">Nuitées occupées</div><div class="value">${maskNum(totalNights)}</div></div>
      <div class="card"><div class="label">Taux d'occupation</div><div class="value">${privacyMode?'•••':occRate+'%'}</div></div>
      <div class="card"><div class="label">Revenu confirmé</div><div class="value">${maskEuro(Math.round(totalRevenue))}</div></div>
      <div class="card"><div class="label">Arrivées</div><div class="value">${maskNum(totalArrivals)}</div></div>
    </div>
    <div class="stats-grid" style="grid-template-columns:1fr;margin-bottom:12px;">
      <div class="card" style="border-color:var(--accent);background:var(--accent-soft);">
        <div class="label">💰 Total gagné ce mois (commission + services)</div>
        <div class="value" style="color:var(--accent-dark);font-size:24px;">${maskEuro(Math.round(totalGagne*100)/100)}</div>
      </div>
    </div>
    <p style="font-size:12px;color:var(--ink-faint);margin:0 0 6px;">Par logement</p>
    <table style="width:100%;font-size:12.5px;">
      <thead><tr>
        <th style="text-align:left;padding:4px 6px;">Logement</th>
        <th style="text-align:right;padding:4px 6px;">Nuitées</th>
        <th style="text-align:right;padding:4px 6px;">Revenu</th>
        <th style="text-align:right;padding:4px 6px;">Commission</th>
        <th style="text-align:right;padding:4px 6px;">Services</th>
      </tr></thead>
      <tbody>
        ${rows.length===0 ? '<tr><td colspan="5" style="padding:10px 6px;color:var(--ink-faint);">Aucune donnée ce mois-ci.</td></tr>' : rows.map(a=>`<tr>
          <td style="padding:4px 6px;">${escapeHtml(a.name)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;">${maskNum(a.nights)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;">${maskEuro(Math.round(a.revenue))}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;color:var(--accent-dark);">${maskEuro(Math.round(a.commission*100)/100)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;color:#9A8C78;">${maskEuro(Math.round(a.services*100)/100)}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  `;
}

function openAdvancesRecap(){
  renderAdvancesRecap();
  openModal('advancesRecapBackdrop');
}
function closeAdvancesRecap(){
  document.getElementById('advancesRecapBackdrop').hidden = true;
}
function renderAdvancesRecap(){
  let grandTotal = 0;
  const rows = apartments.map(apt=>{
    const advances = apt.advances || [];
    const total = advances.reduce((sum,a)=> sum + (a.amount||0), 0);
    grandTotal += total;
    return {apt, advances: advances.slice().sort((a,b)=> (b.date||'') < (a.date||'') ? -1 : 1), total};
  }).filter(r=> r.total > 0);

  document.getElementById('advancesRecapTotal').textContent = maskEuro(Math.round(grandTotal*100)/100);
  const content = document.getElementById('advancesRecapContent');
  if(rows.length===0){
    content.innerHTML = `<p style="font-size:13px;color:var(--ink-faint);">Aucune avance en cours sur aucun logement.</p>`;
    return;
  }
  content.innerHTML = rows.map(r=>`
    <div class="detail-section-title">${escapeHtml(r.apt.name)} — ${escapeHtml(r.apt.owner||'propriétaire non renseigné')}</div>
    ${r.advances.map(a=>`
      <div class="advance-row">
        <span class="date">${a.date ? fmtDateShort(a.date) : '—'}</span>
        <span class="desc">${escapeHtml(a.description||'(sans description)')}</span>
        <span class="amount">${maskEuro(a.amount)}</span>
      </div>
    `).join('')}
    <div class="detail-row"><span class="k">Sous-total ${escapeHtml(r.apt.name)}</span><span class="v">${maskEuro(Math.round(r.total*100)/100)}</span></div>
  `).join('');
}

function openAnnualRecap(){
  annualYear = new Date().getFullYear();
  renderAnnualRecap();
  openModal('annualBackdrop');
}
function closeAnnualRecap(){
  document.getElementById('annualBackdrop').hidden = true;
}

function renderAnnualRecap(){
  document.getElementById('annualYearLabel').textContent = annualYear;
  const yearStartISO = toISO(annualYear, 0, 1);
  const yearEndExclISO = toISO(annualYear+1, 0, 1);

  let totalNights=0, totalRevenue=0, totalCommission=0, totalServices=0, totalCount=0;
  const byApt = {};
  apartments.forEach(a=> byApt[a.id] = {name:a.name, count:0, nights:0, revenue:0, commission:0, services:0});
  const bySource = {};
  SOURCES.forEach(s=> bySource[s.key] = {count:0, revenue:0});

  bookings.forEach(b=>{
    if(b.checkin >= yearEndExclISO || b.checkout <= yearStartISO) return;
    if(b.status==='annulation' || b.status==='nemeconcerne') return;
    const clipStart = b.checkin < yearStartISO ? yearStartISO : b.checkin;
    const clipEnd = b.checkout > yearEndExclISO ? yearEndExclISO : b.checkout;
    const n = window.FinancialCalculations.overlapNights(b,annualYear,null);
    totalNights += n;
    totalCount++;
    if(!byApt[b.apartmentId]){
      const a = apartments.find(x=>x.id===b.apartmentId);
      byApt[b.apartmentId] = {name:a?a.name:'(logement supprimé)', count:0, nights:0, revenue:0, commission:0, services:0};
    }
    byApt[b.apartmentId].count++;
    byApt[b.apartmentId].nights += n;
    const svc = getServicesTotal(b);
    totalServices += svc;
    byApt[b.apartmentId].services += svc;
    if(['arrhes','paye'].includes(b.status)){
      const bookingYearFinancials = window.FinancialCalculations.calculatePeriod([b],annualYear,null);
      totalRevenue += bookingYearFinancials.revenue;
      const c = bookingYearFinancials.commission;
      totalCommission += c;
      byApt[b.apartmentId].revenue += bookingYearFinancials.revenue;
      byApt[b.apartmentId].commission += c;
      const key = b.source || 'direct';
      if(!bySource[key]) bySource[key] = {count:0, revenue:0};
      bySource[key].count++;
      bySource[key].revenue += bookingYearFinancials.revenue;
    }
  });

  apartments.forEach(apt=>{
    if(!byApt[apt.id]) byApt[apt.id] = {name:apt.name, count:0, nights:0, revenue:0, commission:0, services:0};
    const gs = getGlobalServicesTotal(apt, yearStartISO, yearEndExclISO);
    byApt[apt.id].services += gs;
    totalServices += gs;
  });

  const aptRows = Object.values(byApt).filter(a=> a.count>0 || a.services>0).sort((a,b)=> b.revenue-a.revenue);
  const sourceRows = SOURCES.filter(s=> bySource[s.key] && bySource[s.key].count>0);

  const content = document.getElementById('annualContent');
  const totalGagneAll = totalCommission + totalServices;
  content.innerHTML = `
    <div class="stats-grid" style="grid-template-columns:1fr;margin-bottom:12px;">
      <div class="card" style="border-color:var(--accent);background:var(--accent-soft);">
        <div class="label">💰 Ce que je gagne au total (commission + services, tous logements)</div>
        <div class="value" style="color:var(--accent-dark);font-size:26px;">${fmtEuro(Math.round(totalGagneAll*100)/100)}</div>
      </div>
    </div>
    <div class="stats-grid">
      <div class="card"><div class="label">Réservations</div><div class="value">${maskNum(totalCount)}</div></div>
      <div class="card"><div class="label">Nuitées</div><div class="value">${maskNum(totalNights)}</div></div>
      <div class="card"><div class="label">Revenu total</div><div class="value">${maskEuro(Math.round(totalRevenue))}</div></div>
      <div class="card" style="border-color:var(--accent);"><div class="label">Ma commission totale</div><div class="value" style="color:var(--accent);">${maskEuro(Math.round(totalCommission*100)/100)}</div></div>
    </div>
    <div class="stats-grid" style="grid-template-columns:1fr;margin-bottom:16px;">
      <div class="card" style="border-color:#9A8C78;">
        <div class="label">Services facturés (exclusivement, tous logements)</div>
        <div class="value" style="color:#9A8C78;font-size:20px;">${maskEuro(Math.round(totalServices*100)/100)}</div>
      </div>
    </div>
    <p style="font-size:12px;color:var(--ink-faint);margin:0 0 6px;">Par logement</p>
    <table style="width:100%;font-size:12.5px;margin-bottom:16px;">
      <thead><tr>
        <th style="text-align:left;padding:4px 6px;">Logement</th>
        <th style="text-align:right;padding:4px 6px;">Résa.</th>
        <th style="text-align:right;padding:4px 6px;">Nuitées</th>
        <th style="text-align:right;padding:4px 6px;">Revenu</th>
        <th style="text-align:right;padding:4px 6px;">Commission</th>
        <th style="text-align:right;padding:4px 6px;">Services</th>
        <th style="text-align:right;padding:4px 6px;">Total gagné</th>
      </tr></thead>
      <tbody>
        ${aptRows.length===0 ? '<tr><td colspan="7" style="padding:10px 6px;color:var(--ink-faint);">Aucune donnée cette année.</td></tr>' : aptRows.map(a=>`<tr>
          <td style="padding:4px 6px;">${escapeHtml(a.name)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;">${maskNum(a.count)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;">${maskNum(a.nights)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;">${maskEuro(Math.round(a.revenue))}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;color:var(--accent-dark);">${maskEuro(Math.round(a.commission*100)/100)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;color:#9A8C78;">${maskEuro(Math.round(a.services*100)/100)}</td>
          <td class="mono" style="text-align:right;padding:4px 6px;font-weight:700;color:var(--accent-dark);">${maskEuro(Math.round((a.commission+a.services)*100)/100)}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    <p style="font-size:12px;color:var(--ink-faint);margin:0 0 6px;">Répartition par origine</p>
    ${sourceRows.length===0 ? '<p style="font-size:13px;color:var(--ink-faint);">Aucune réservation confirmée cette année.</p>' : sourceRows.map(s=>{
      const d = bySource[s.key];
      return `<div class="stats-source-row"><span><span class="source-dot" style="background:${s.color};box-shadow:none;margin-right:6px;"></span>${s.label} (${maskNum(d.count)})</span><span class="mono">${maskEuro(d.revenue)}</span></div>`;
    }).join('')}
    <button class="btn primary" id="selfFiscalRecapBtn" style="width:100%;margin-top:16px;">🧾 Récap fiscal pour moi (revenus conciergerie ${annualYear})</button>
  `;
  const sfBtn = document.getElementById('selfFiscalRecapBtn');
  if(sfBtn) sfBtn.addEventListener('click', ()=> openPrintDocument(buildSelfFiscalRecapHtml(annualYear)));
}

/* ---------------- apartments modal ---------------- */
function openApartmentsModal(){
  renderApartmentsList();
  document.getElementById('apartmentFormError').style.display = 'none';
  openModal('apartmentsBackdrop');
}
function closeApartmentsModal(){
  document.getElementById('apartmentsBackdrop').hidden = true;
  document.getElementById('newAptName').value = '';
  document.getElementById('newAptOwner').value = '';
  document.getElementById('apartmentFormError').style.display = 'none';
}
function renderApartmentsList(){
  const list = document.getElementById('apartmentsList');
  if(apartments.length===0){
    list.innerHTML = `<p style="color:var(--ink-faint);font-size:13px;">Aucun logement enregistré.</p>`;
    return;
  }
  list.innerHTML = '';
  apartments.forEach((apt,i)=>{
    const item = document.createElement('div');
    item.className = 'apt-list-item';
    item.setAttribute('data-apt-id', apt.id);
    item.innerHTML = `
      <div class="drag-handle" title="Glisser pour réordonner">⠿</div>
      <div class="reorder-btns">
        <button data-act="up" title="Monter" ${i===0?'disabled':''}>▲</button>
        <button data-act="down" title="Descendre" ${i===apartments.length-1?'disabled':''}>▼</button>
      </div>
      <div class="info">
        <div class="n">${escapeHtml(apt.name)}</div>
        <div class="o">${escapeHtml(apt.owner||'—')} · ${escapeHtml(apt.commune||'Commune à renseigner')} · ${apt.bedroomCount!=null?apt.bedroomCount+' ch.':'chambres à renseigner'} · ${apt.maxGuests!=null?apt.maxGuests+' voyageurs':'capacité à renseigner'} · commission ${apt.commissionPercent!=null?apt.commissionPercent:20}% · ménage ${apt.cleaningDurationMinutes ? apt.cleaningDurationMinutes+' min' : 'durée à renseigner'}</div>
      </div>
      <button data-act="edit" title="Modifier">✎</button>
      <button data-act="delete" title="Supprimer">🗑</button>
    `;
    item.querySelector('[data-act=edit]').addEventListener('click', ()=> startEditApartment(item, apt.id));
    item.querySelector('[data-act=delete]').addEventListener('click', ()=> deleteApartment(apt.id));
    const upBtn = item.querySelector('[data-act=up]');
    const downBtn = item.querySelector('[data-act=down]');
    if(upBtn) upBtn.addEventListener('click', ()=> moveApartment(i, -1));
    if(downBtn) downBtn.addEventListener('click', ()=> moveApartment(i, 1));
    item.querySelector('.drag-handle').addEventListener('pointerdown', (e)=> startDragApartment(e, apt.id));
    list.appendChild(item);
  });
}

let dragState = null;

function startDragApartment(e, aptId){
  e.preventDefault();
  const list = document.getElementById('apartmentsList');
  const item = list.querySelector(`[data-apt-id="${aptId}"]`);
  if(!item) return;
  const items = [...list.querySelectorAll('.apt-list-item')];
  dragState = {
    aptId,
    startY: e.clientY,
    itemHeight: item.offsetHeight + 1, // +1px pour la bordure entre lignes
    items,
    fromIndex: items.indexOf(item),
    targetIndex: items.indexOf(item)
  };
  item.classList.add('dragging');
  document.addEventListener('pointermove', onDragApartmentMove);
  document.addEventListener('pointerup', onDragApartmentEnd);
}

function onDragApartmentMove(e){
  if(!dragState) return;
  const list = document.getElementById('apartmentsList');
  const item = list.querySelector(`[data-apt-id="${dragState.aptId}"]`);
  if(!item) return;
  const dy = e.clientY - dragState.startY;
  item.style.transform = `translateY(${dy}px)`;
  item.style.zIndex = 10;
  item.style.position = 'relative';

  // détermine la nouvelle position en comparant avec le centre des autres lignes
  const others = dragState.items.filter(el=>el!==item);
  let newIndex = dragState.fromIndex;
  const itemRect = item.getBoundingClientRect();
  const itemCenter = itemRect.top + itemRect.height/2;
  others.forEach(other=>{
    const r = other.getBoundingClientRect();
    const otherCenter = r.top + r.height/2;
    const otherIndex = dragState.items.indexOf(other);
    if(itemCenter > otherCenter && otherIndex > newIndex){ newIndex = otherIndex; }
    if(itemCenter < otherCenter && otherIndex < newIndex){ newIndex = otherIndex; }
  });
  dragState.targetIndex = newIndex;

  // aperçu en direct : décale les autres lignes pour montrer où le logement se posera
  const h = dragState.itemHeight;
  others.forEach(other=>{
    const otherIndex = dragState.items.indexOf(other);
    let shift = 0;
    if(dragState.fromIndex < newIndex && otherIndex > dragState.fromIndex && otherIndex <= newIndex){
      shift = -h;
    } else if(dragState.fromIndex > newIndex && otherIndex < dragState.fromIndex && otherIndex >= newIndex){
      shift = h;
    }
    other.style.transform = shift ? `translateY(${shift}px)` : '';
    other.style.transition = 'transform 0.15s ease';
  });
}

function onDragApartmentEnd(){
  if(!dragState) return;
  const list = document.getElementById('apartmentsList');
  const items = dragState.items;
  items.forEach(el=>{
    el.style.transform = '';
    el.style.transition = '';
    el.style.zIndex = '';
    el.style.position = '';
    el.classList.remove('dragging');
  });
  document.removeEventListener('pointermove', onDragApartmentMove);
  document.removeEventListener('pointerup', onDragApartmentEnd);

  const from = dragState.fromIndex;
  const to = dragState.targetIndex;
  dragState = null;
  if(to!=null && to!==from){
    const moved = apartments.splice(from,1)[0];
    apartments.splice(to,0,moved);
    saveApartments();
    renderApartmentsList();
    renderAll();
  }
}

function moveApartment(index, dir){
  const target = index + dir;
  if(target<0 || target>=apartments.length) return;
  const tmp = apartments[index];
  apartments[index] = apartments[target];
  apartments[target] = tmp;
  saveApartments();
  renderApartmentsList();
  renderAll();
}

const GUADELOUPE_COMMUNES = [
  "Les Abymes",
  "Anse-Bertrand",
  "Baie-Mahault",
  "Baillif",
  "Basse-Terre",
  "Bouillante",
  "Capesterre-Belle-Eau",
  "Capesterre-de-Marie-Galante",
  "Deshaies",
  "La Désirade",
  "Gourbeyre",
  "Goyave",
  "Grand-Bourg",
  "Le Gosier",
  "Lamentin",
  "Morne-à-l'Eau",
  "Le Moule",
  "Petit-Bourg",
  "Petit-Canal",
  "Pointe-à-Pitre",
  "Pointe-Noire",
  "Port-Louis",
  "Saint-Claude",
  "Saint-François",
  "Saint-Louis",
  "Sainte-Anne",
  "Sainte-Rose",
  "Terre-de-Bas",
  "Terre-de-Haut",
  "Trois-Rivières",
  "Vieux-Fort",
  "Vieux-Habitants"
];
function communeOptionsHtml(selected=''){
  return '<option value="">Choisir une commune</option>'+GUADELOUPE_COMMUNES.map(c=>`<option value="${escapeHtml(c)}" ${selected===c?'selected':''}>${escapeHtml(c)}</option>`).join('');
}

function startEditApartment(item, id){
  const apt = apartments.find(a=>a.id===id);
  if(!apt) return;
  const typeOptions = ['','Studio','T2','T3','T4','T5 et +','Villa','Maison','Autre'];
  item.innerHTML = `
    <div class="apt-edit-row" style="flex-direction:column;align-items:stretch;gap:6px;">
      <div style="display:flex;gap:6px;">
        <input type="text" id="editAptName" value="${escapeHtml(apt.name)}" placeholder="Nom du logement" style="flex:1;">
        <input type="text" id="editAptOwner" value="${escapeHtml(apt.owner||'')}" placeholder="Propriétaire" style="flex:1;">
        <input type="number" id="editAptCommission" value="${apt.commissionPercent!=null?apt.commissionPercent:20}" min="0" max="100" step="0.1" inputmode="decimal" style="max-width:70px;" title="Ma commission (%)">
      </div>
      <div style="display:flex;gap:6px;">
        <select id="editAptType" style="flex:1;">
          ${typeOptions.map(t=>`<option value="${t}" ${apt.propertyType===t?'selected':''}>${t||'Type de logement'}</option>`).join('')}
        </select>
        <select id="editAptCommune" style="flex:1;">${communeOptionsHtml(apt.commune||'')}</select>
      </div>
      <div style="display:flex;gap:6px;">
        <input type="number" id="editAptBedrooms" value="${apt.bedroomCount!=null?escapeHtml(apt.bedroomCount):''}" min="0" step="1" placeholder="Nombre de chambres" style="flex:1;">
        <input type="number" id="editAptMaxGuests" value="${apt.maxGuests!=null?escapeHtml(apt.maxGuests):''}" min="1" step="1" placeholder="Capacité voyageurs" style="flex:1;">
      </div>
      <div style="display:flex;gap:6px;">
        <input type="text" id="editAptPropertyAddress" value="${escapeHtml(apt.propertyAddress||'')}" placeholder="Adresse du logement (facultative)" style="flex:1;">
      </div>
      <div style="display:flex;gap:6px;">
        <input type="tel" id="editAptOwnerPhone" value="${escapeHtml(apt.ownerPhone||'')}" placeholder="Téléphone mobile ou fixe, avec indicatif si international" style="flex:1;">
        <input type="email" id="editAptOwnerEmail" value="${escapeHtml(apt.ownerEmail||'')}" placeholder="Email propriétaire" style="flex:1;">
      </div>
      <div style="display:flex;gap:6px;">
        <input type="text" id="editAptOwnerAddress" value="${escapeHtml(apt.ownerAddress||'')}" placeholder="Adresse du propriétaire" style="flex:1;">
        <input type="number" id="editAptCleaningDuration" value="${apt.cleaningDurationMinutes!=null?escapeHtml(apt.cleaningDurationMinutes):''}" min="1" step="1" placeholder="Durée ménage (min)" style="max-width:170px;">
      </div>
      <div style="display:flex;gap:6px;">
        <label style="flex:1;font-size:11px;color:var(--ink-soft);">Début du contrat<input type="date" id="editAptContractStart" value="${escapeHtml(apt.contractStartDate||'')}" style="display:block;width:100%;margin-top:4px;"></label>
        <label style="flex:1;font-size:11px;color:var(--ink-soft);">Fin du contrat<input type="date" id="editAptContractEnd" value="${escapeHtml(apt.contractEndDate||'')}" style="display:block;width:100%;margin-top:4px;"></label>
      </div>
      <div style="font-size:10.5px;color:var(--ink-faint);">La ligne reste visible pendant tout le mois de début et le mois de fin. Les réservations passées restent conservées.</div>
      <div style="border-top:1px solid var(--line);padding-top:9px;margin-top:5px;">
        <div style="font-size:12px;font-weight:600;color:var(--ink-soft);margin-bottom:6px;">Synchronisation des calendriers iCal (facultatif)</div>
        <input type="url" id="editAptAirbnbIcal" value="${escapeHtml(apt.icalAirbnbUrl||'')}" placeholder="Lien iCal Airbnb (https://…)" autocomplete="off" style="width:100%;margin-bottom:6px;">
        <input type="url" id="editAptBookingIcal" value="${escapeHtml(apt.icalBookingUrl||'')}" placeholder="Lien iCal Booking.com (https://…)" autocomplete="off" style="width:100%;">
        <div style="font-size:11px;color:var(--ink-faint);margin-top:5px;">Ces liens sont confidentiels et ne sont visibles que dans les paramètres de ce logement.</div>
      </div>
    </div>
    <div class="apt-edit-actions">
      <button data-act="save" type="button" title="Enregistrer">✔ Enregistrer</button>
      <button data-act="cancel" type="button" title="Annuler">✕ Annuler</button>
    </div>
  `;
  item.classList.add('apt-editing');
  attachPhoneMask(document.getElementById('editAptOwnerPhone'));
  item.querySelector('[data-act=save]').addEventListener('click', async ()=>{
    const newName = document.getElementById('editAptName').value.trim();
    const newOwner = document.getElementById('editAptOwner').value.trim();
    const newCommission = parseFloat(document.getElementById('editAptCommission').value);
    const cleaningRaw = document.getElementById('editAptCleaningDuration').value.trim();
    const cleaningDuration = cleaningRaw==='' ? null : Number(cleaningRaw);
    const contractStartDate = document.getElementById('editAptContractStart').value || null;
    const contractEndDate = document.getElementById('editAptContractEnd').value || null;
    const bedroomsRaw = document.getElementById('editAptBedrooms').value.trim();
    const bedroomCount = bedroomsRaw==='' ? null : Number(bedroomsRaw);
    const guestsRaw = document.getElementById('editAptMaxGuests').value.trim();
    const maxGuests = guestsRaw==='' ? null : Number(guestsRaw);
    if(!newName){ alert('Indique le nom du logement.'); return; }
    if(bedroomsRaw!=='' && (!Number.isInteger(bedroomCount) || bedroomCount<0)){
      alert('Le nombre de chambres doit être un nombre entier positif ou zéro.');
      document.getElementById('editAptBedrooms').focus();
      return;
    }
    if(guestsRaw!=='' && (!Number.isInteger(maxGuests) || maxGuests<1)){
      alert('La capacité doit être un nombre entier supérieur à zéro.');
      document.getElementById('editAptMaxGuests').focus();
      return;
    }
    if(cleaningRaw!=='' && (!Number.isInteger(cleaningDuration) || cleaningDuration<=0)){
      alert('La durée du ménage doit être un nombre entier de minutes supérieur à zéro.');
      document.getElementById('editAptCleaningDuration').focus();
      return;
    }
    if(contractStartDate&&contractEndDate&&contractEndDate<contractStartDate){
      alert('La fin du contrat doit être postérieure ou égale à son début.');
      document.getElementById('editAptContractEnd').focus();
      return;
    }
    apt.name = newName;
    apt.owner = newOwner;
    apt.commissionPercent = isNaN(newCommission) ? 20 : newCommission;
    apt.propertyType = document.getElementById('editAptType').value;
    apt.commune = document.getElementById('editAptCommune').value;
    apt.bedroomCount = bedroomCount;
    apt.maxGuests = maxGuests;
    apt.ownerPhone = document.getElementById('editAptOwnerPhone').value.trim();
    apt.ownerEmail = document.getElementById('editAptOwnerEmail').value.trim();
    apt.ownerAddress = document.getElementById('editAptOwnerAddress').value.trim();
    apt.propertyAddress = document.getElementById('editAptPropertyAddress').value.trim();
    apt.cleaningDurationMinutes = cleaningDuration;
    apt.contractStartDate = contractStartDate;
    apt.contractEndDate = contractEndDate;
    const airbnbIcal = document.getElementById('editAptAirbnbIcal').value.trim();
    const bookingIcal = document.getElementById('editAptBookingIcal').value.trim();
    for(const [label,value] of [['Airbnb',airbnbIcal],['Booking.com',bookingIcal]]){
      if(value){
        let parsed;
        try{ parsed=new URL(value); }catch(e){ alert('Le lien iCal '+label+' est invalide.'); return; }
        if(parsed.protocol!=='https:'){ alert('Le lien iCal '+label+' doit commencer par https://.'); return; }
      }
    }
    apt.icalAirbnbUrl = airbnbIcal;
    apt.icalBookingUrl = bookingIcal;
    const saveButton=item.querySelector('[data-act=save]');
    saveButton.disabled=true;
    saveButton.textContent='…';
    try{
      const saved=await saveApartments();
      if(!saved){
        alert('La durée est conservée sur cet appareil, mais Supabase n’a pas confirmé la sauvegarde. Vérifie ta connexion puis réessaie.');
        saveButton.disabled=false;
        saveButton.textContent='✔';
        return;
      }
      if(syncUrl){
        const raw=await storageGetRaw('apartments');
        const remote=raw?JSON.parse(raw):[];
        const confirmed=Array.isArray(remote) && remote.some(a=>String(a.id)===String(apt.id) && Number(a.cleaningDurationMinutes||0)===Number(cleaningDuration||0));
        if(!confirmed){
          alert('Supabase n’a pas confirmé la nouvelle durée. Le formulaire reste ouvert pour éviter de perdre ta modification.');
          saveButton.disabled=false;
          saveButton.textContent='✔';
          return;
        }
      }
      renderApartmentsList();
      renderAll();
    }catch(e){
      console.error('Enregistrement durée ménage',e);
      alert('Impossible de confirmer la sauvegarde : '+(e&&e.message?e.message:'erreur inconnue'));
      saveButton.disabled=false;
      saveButton.textContent='✔';
    }
  });
  item.querySelector('[data-act=cancel]').addEventListener('click', renderApartmentsList);
}
async function deleteApartment(id){
  const errEl = document.getElementById('apartmentFormError');
  errEl.style.display = 'none';
  try{
    if(syncUrl){
      await refreshApartmentsFromRemote();
      await refreshBookingsFromRemote();
    }
    const apartment = apartments.find(a=>String(a.id)===String(id));
    if(!apartment){
      errEl.style.display='block';
      errEl.textContent="Ce logement n'existe plus. Actualisez la liste.";
      return;
    }
    const apartmentName=String(apartment.name||'').trim();
    if(!apartmentName){
      errEl.style.display='block';
      errEl.textContent="Impossible de confirmer la suppression : le logement n'a pas de nom.";
      return;
    }
    const linkedBookings=bookings.filter(b=>String(b.apartmentId)===String(id));
    const typedName=await askText(
      'ATTENTION : cette suppression est définitive. Toutes les réservations ('+linkedBookings.length+'), les événements d’agenda, les demandes et la fiche publique associés à « '+apartmentName+' » seront supprimés.\n\nPour confirmer, écrivez exactement le nom du logement :'
    );
    if(typedName===null) return;
    if(typedName.trim().toLocaleLowerCase()!==apartmentName.toLocaleLowerCase()){
      errEl.style.display='block';
      errEl.textContent="Le nom saisi ne correspond pas. Le logement n'a pas été supprimé.";
      return;
    }
    if(syncUrl){
      const result=await sbRest('POST','rpc/delete_apartment_bundle',{target_apartment_id:String(id)});
      if(!result || result.ok!==true) throw new Error("La base de données n'a pas confirmé la suppression complète.");
      const stillPresent=await sbRest('GET','apartments?select=id&user_id=eq.'+encodeURIComponent(activeUserId)+'&id=eq.'+encodeURIComponent(String(id))+'&deleted=eq.false');
      if(Array.isArray(stillPresent) && stillPresent.length){
        throw new Error("Supabase indique encore que ce logement existe. Aucune confirmation de suppression ne sera affichée.");
      }
    }
    const bookingIds=new Set(linkedBookings.map(b=>String(b.id)));
    bookings=bookings.filter(b=>String(b.apartmentId)!==String(id));
    saveBookings();
    const pendingBookings=readPendingOps().filter(op=>{
      const bookingId=String(op && (op.id || (op.booking&&op.booking.id)) || '');
      const opApartmentId=String(op && op.booking && op.booking.apartmentId || '');
      return !bookingIds.has(bookingId) && opApartmentId!==String(id);
    });
    writePendingOps(pendingBookings);
    agendaEvents=agendaEvents.filter(e=>String(e.apartment_id||e.apartmentId||'')!==String(id));
    agendaPendingOps=readAgendaQueue().filter(op=>{
      const event=op && op.event;
      return String(event && (event.apartment_id||event.apartmentId)||'')!==String(id);
    });
    writeAgendaQueue();
    saveAgendaLocal();
    apartments=apartments.filter(a=>String(a.id)!==String(id));
    let saved=await saveApartments();
    if(syncUrl && saved){
      try{
        const remoteRaw=await readRemoteKeyStrict('apartments');
        const remoteRows=remoteRaw.trim()?JSON.parse(remoteRaw):[];
        if(!Array.isArray(remoteRows) || remoteRows.some(a=>String(a && a.id)===String(id))){
          await postSyncPayload({key:'apartments_delete',id:String(id)});
          const verifiedRaw=await readRemoteKeyStrict('apartments');
          const verifiedRows=verifiedRaw.trim()?JSON.parse(verifiedRaw):[];
          saved=Array.isArray(verifiedRows) && !verifiedRows.some(a=>String(a && a.id)===String(id));
        }
      }catch(verifyError){
        saved=false;
        console.error('Vérification distante de suppression',verifyError);
      }
    }
    renderApartmentsList();
    renderAll();
    if(!saved){
      alert('Le logement a été retiré de cette session, mais la synchronisation distante n’a pas confirmé sa disparition. Ne recréez pas le logement : rechargez l’application et vérifiez la connexion.');
    }else{
      alert('Le logement « '+apartmentName+' » et ses données associées ont été supprimés et leur disparition a été vérifiée.');
    }
  }catch(error){
    console.error('Suppression complète du logement',error);
    errEl.style.display='block';
    errEl.textContent='Suppression impossible : '+(error&&error.message?error.message:'erreur inconnue');
  }
}
async function addApartment(){
  const errEl = document.getElementById('apartmentFormError');
  const name = document.getElementById('newAptName').value.trim();
  const owner = document.getElementById('newAptOwner').value.trim();
  const commissionRaw = parseFloat(document.getElementById('newAptCommission').value);
  const commissionPercent = isNaN(commissionRaw) ? 20 : commissionRaw;
  const propertyType = document.getElementById('newAptType').value;
  const commune = document.getElementById('newAptCommune').value;
  const bedroomsRaw = document.getElementById('newAptBedrooms').value.trim();
  const bedroomCount = bedroomsRaw==='' ? null : Number(bedroomsRaw);
  const guestsRaw = document.getElementById('newAptMaxGuests').value.trim();
  const maxGuests = guestsRaw==='' ? null : Number(guestsRaw);
  const ownerPhone = document.getElementById('newAptOwnerPhone').value.trim();
  const ownerEmail = document.getElementById('newAptOwnerEmail').value.trim();
  const ownerAddress = document.getElementById('newAptOwnerAddress').value.trim();
  const propertyAddress = document.getElementById('newAptPropertyAddress').value.trim();
  const cleaningDurationRaw = parseInt(document.getElementById('newAptCleaningDuration').value,10);
  const cleaningDurationMinutes = Number.isInteger(cleaningDurationRaw) && cleaningDurationRaw>0 ? cleaningDurationRaw : null;
  const contractStartDate = document.getElementById('newAptContractStart').value || null;
  const contractEndDate = document.getElementById('newAptContractEnd').value || null;
  if(!name){
    errEl.style.display = 'block';
    errEl.textContent = 'Merci de donner un nom au logement.';
    return;
  }
  if(bedroomsRaw!=='' && (!Number.isInteger(bedroomCount) || bedroomCount<0)){
    errEl.style.display = 'block';
    errEl.textContent = 'Le nombre de chambres doit être un nombre entier positif ou zéro.';
    return;
  }
  if(guestsRaw!=='' && (!Number.isInteger(maxGuests) || maxGuests<1)){
    errEl.style.display = 'block';
    errEl.textContent = 'La capacité doit être un nombre entier supérieur à zéro.';
    return;
  }
  if(contractStartDate&&contractEndDate&&contractEndDate<contractStartDate){
    errEl.style.display='block';errEl.textContent='La fin du contrat doit être postérieure ou égale à son début.';return;
  }
  errEl.style.display = 'none';
  await refreshApartmentsFromRemote();
  apartments.push({id: generateId(), name, owner, commissionPercent, propertyType, commune, bedroomCount, maxGuests, ownerPhone, ownerEmail, ownerAddress, propertyAddress, cleaningDurationMinutes, contractStartDate, contractEndDate, advances: [], globalServices: [], comment: ''});
  await saveApartments();
  document.getElementById('newAptName').value = '';
  document.getElementById('newAptOwner').value = '';
  document.getElementById('newAptCommission').value = '20';
  document.getElementById('newAptType').value = '';
  document.getElementById('newAptCommune').value = '';
  document.getElementById('newAptBedrooms').value = '';
  document.getElementById('newAptMaxGuests').value = '';
  document.getElementById('newAptOwnerPhone').value = '';
  document.getElementById('newAptOwnerEmail').value = '';
  document.getElementById('newAptOwnerAddress').value = '';
  document.getElementById('newAptPropertyAddress').value = '';
  document.getElementById('newAptCleaningDuration').value = '';
  document.getElementById('newAptContractStart').value = '';
  document.getElementById('newAptContractEnd').value = '';
  closeApartmentsModal();
  renderAll();
}

function refreshApartmentSelects(){
  const bkSelect = document.getElementById('bkApartment');
  const filterSelect = document.getElementById('filterApt');
  const bkCurrent = bkSelect.value;
  const filterCurrent = filterSelect.value;
  bkSelect.innerHTML = apartments.map(a=>`<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
  filterSelect.innerHTML = '<option value="">Tous les logements</option>' + apartments.map(a=>`<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
  if(apartments.some(a=>a.id===bkCurrent)) bkSelect.value = bkCurrent;
  if(apartments.some(a=>a.id===filterCurrent)) filterSelect.value = filterCurrent;
}

/* ---------------- booking modal ---------------- */
let selectedStatus = 'option';
let priceEditMode = 'price'; // 'price' (prix/nuit pilote le total) ou 'total' (total pilote le prix/nuit)
let commissionEditMode = 'percent'; // 'percent' (le % pilote le montant) ou 'amount' (le montant pilote le %)
let selectedSource = 'direct';
let currentServices = [];

function defaultServices(){
  return [];
}

function renderServicesRows(){
  const list = document.getElementById('servicesList');
  list.innerHTML = currentServices.map((s,i)=>`
    <div class="service-row" data-i="${i}">
      <input type="text" class="svc-label" data-role="label" value="${escapeHtml(s.label)}" placeholder="Nom du service">
      <input type="number" class="svc-price" data-role="price" min="0" step="0.01" inputmode="decimal" value="${s.price!=null?s.price:''}" placeholder="€">
      <button type="button" data-role="remove" title="Retirer">✕</button>
    </div>
  `).join('');
  list.querySelectorAll('.service-row').forEach(row=>{
    const i = parseInt(row.getAttribute('data-i'));
    row.querySelector('[data-role=label]').addEventListener('input', (e)=>{
      currentServices[i].label = e.target.value;
    });
    row.querySelector('[data-role=price]').addEventListener('input', (e)=>{
      currentServices[i].price = e.target.value === '' ? null : parseFloat(e.target.value);
      updateServicesHint();
    });
    row.querySelector('[data-role=remove]').addEventListener('click', ()=>{
      currentServices.splice(i,1);
      renderServicesRows();
      updateServicesHint();
    });
  });
}

function addServiceRow(){
  currentServices.push({label:'', price:null});
  renderServicesRows();
  const rows = document.querySelectorAll('#servicesList .service-row [data-role=label]');
  if(rows.length) rows[rows.length-1].focus();
}

function updateServicesHint(){
  const total = currentServices.reduce((sum,s)=> sum + (s.price||0), 0);
  const hint = document.getElementById('servicesHint');
  hint.textContent = currentServices.length>0
    ? `Total facturé au propriétaire pour cette réservation : ${fmtEuro(Math.round(total*100)/100)}`
    : "Ajoute un service pour indiquer son tarif — ce montant sera dû par le propriétaire.";
}

function renderStatusOptions(){
  const wrap = document.getElementById('statusSelectWrap');
  wrap.innerHTML = '';
  STATUSES.forEach(s=>{
    const opt = document.createElement('div');
    opt.className = 'status-opt' + (s.key===selectedStatus ? ' selected' : '');
    opt.innerHTML = `<span class="swatch" style="background:${s.key==='nemeconcerne' ? '#B9C2BD' : s.color}"></span>${s.label}`;
    opt.addEventListener('click', ()=>{ selectedStatus = s.key; renderStatusOptions(); });
    wrap.appendChild(opt);
  });
}

function renderSourceOptions(){
  const wrap = document.getElementById('sourceSelectWrap');
  wrap.innerHTML = '';
  SOURCES.forEach(s=>{
    const opt = document.createElement('div');
    opt.className = 'status-opt' + (s.key===selectedSource ? ' selected' : '');
    opt.innerHTML = `<span class="swatch" style="background:${s.color}"></span>${s.label}`;
    opt.addEventListener('click', ()=>{ selectedSource = s.key; renderSourceOptions(); });
    wrap.appendChild(opt);
  });
}

function openNewBookingForCell(apartmentId, dateISO){
  // Le formulaire de réservation prend la place de l'assistant vocal.
  if(typeof closeVoiceChat === 'function') closeVoiceChat();
  editingBookingId = null;
  document.getElementById('bookingModalTitle').textContent = 'Nouvelle réservation';
  document.getElementById('bookingId').value = '';
  refreshApartmentSelects();
  document.getElementById('bkApartment').value = apartmentId;
  document.getElementById('bkClient').value = '';
  document.getElementById('bkPhone').value = '';
  document.getElementById('bkCheckin').value = isoToFR(dateISO);
  document.getElementById('bkCheckout').value = isoToFR(addDaysISO(dateISO, 1));
  document.getElementById('bkAdults').value = 2;
  document.getElementById('bkChildren').value = 0;
  document.getElementById('bkBabies').value = 0;
  updateBabyReminder();
  document.getElementById('bkPricePerNight').value = '';
  document.getElementById('bkTotal').value = '';
  document.getElementById('bkNotes').value = '';
  priceEditMode = 'price';
  commissionEditMode = 'percent';
  const apt0 = apartments.find(a=>a.id===apartmentId);
  document.getElementById('bkCommissionPercent').value = apt0 && apt0.commissionPercent!=null ? apt0.commissionPercent : 20;
  document.getElementById('bkCommissionAmount').value = '';
  document.getElementById('bkTrackDeposit').checked = false;
  document.getElementById('bkDeposit').value = '';
  document.getElementById('depositFields').style.display = 'none';
  document.getElementById('bkTrackTimes').checked = false;
  document.getElementById('bkCheckinTime').value = '';
  document.getElementById('bkCheckoutTime').value = '';
  document.getElementById('timeFields').style.display = 'none';
  document.getElementById('bkTrackFlight').checked = false;
  document.getElementById('bkFlightNumber').value = '';
  document.getElementById('bkFlightTime').value = '';
  document.getElementById('flightFields').style.display = 'none';
  document.getElementById('bkInvoice').checked = false;
  document.getElementById('bkTenantAddress').value = '';
  document.getElementById('invoiceFields').style.display = 'none';
  selectedStatus = 'option';
  renderStatusOptions();
  selectedSource = 'direct';
  renderSourceOptions();
  currentServices = defaultServices();
  renderServicesRows();
  updateServicesHint();
  updateNightsBadge();
  recalcPriceTotal();
  updateBalanceDisplay();
  document.getElementById('bookingFormError').style.display = 'none';
  openModal('modalBackdrop');
}

function openNewBookingBlank(){
  const defaultApt = apartments[0];
  if(!defaultApt){ openApartmentsModal(); return; }
  openNewBookingForCell(defaultApt.id, todayISO());
}

let detailBookingId = null;
let agendaDetailId = null;

function openBookingDetail(id){
  const b = bookings.find(x=>x.id===id);
  if(!b) return;
  agendaDetailId = null;
  detailBookingId = id;
  const apt = apartments.find(a=>a.id===b.apartmentId);
  const st = STATUS_MAP[b.status] || STATUSES[0];
  const src = SOURCE_MAP[b.source] || SOURCE_MAP['direct'];
  const n = nightsBetween(b.checkin,b.checkout);
  document.getElementById('detailTitle').textContent = apt ? apt.name : 'Réservation';
  let html = `
    <div class="detail-center-header">
      <div class="detail-client-name">${escapeHtml(b.client || '(sans nom)')}</div>
      <div class="detail-travelers">
        <span>🧑 ${b.adults||0} adulte${(b.adults||0)>1?'s':''}</span>
        ${b.children ? `<span>🧒 ${b.children} enfant${b.children>1?'s':''}</span>` : ''}
        ${b.babies ? `<span>👶 ${b.babies} bébé${b.babies>1?'s':''}</span>` : ''}
      </div>
    </div>
    <div class="detail-row"><span class="k">Logement</span><span class="v">${escapeHtml(apt?apt.name:'—')}</span></div>
    <div class="detail-row"><span class="k">Propriétaire</span><span class="v">${escapeHtml(apt?apt.owner||'—':'—')}</span></div>
    <div class="detail-row"><span class="k">Téléphone</span><span class="v">${b.phone ? `<a href="tel:${escapeHtml(b.phone.replace(/\s+/g,''))}" class="tel-link">${escapeHtml(b.phone)}</a>` : '—'}</span></div>
    <div class="detail-row"><span class="k">Arrivée</span><span class="v">${fmtDateShort(b.checkin)}${b.checkinTime?' à '+escapeHtml(b.checkinTime):''}</span></div>
    ${b.flightNumber || b.flightTime ? `<div class="detail-row"><span class="k">✈️ Vol</span><span class="v">${b.flightNumber?escapeHtml(b.flightNumber):''}${b.flightTime?' — arrivée prévue '+escapeHtml(b.flightTime):''}</span></div>` : ''}
    <div class="detail-row"><span class="k">Départ</span><span class="v">${fmtDateShort(b.checkout)}${b.checkoutTime?' à '+escapeHtml(b.checkoutTime):''}</span></div>
    <div class="detail-row"><span class="k">Nuits</span><span class="v">${n}</span></div>
    <div class="detail-row"><span class="k">Statut</span><span class="v"><span class="status-pill" style="background:${st.key==='nemeconcerne'?'#9AA6A0':st.color}">${st.label}</span></span></div>
    <div class="detail-row"><span class="k">Origine</span><span class="v"><span class="status-pill" style="background:${src.color}">${src.label}</span></span></div>
    <div class="detail-row"><span class="k">Total</span><span class="v">${fmtEuro(b.total)}</span></div>
  `;
  if(b.trackDeposit){
    const solde = (b.total||0) - (b.depositAmount||0);
    html += `<div class="detail-row"><span class="k">Acompte reçu</span><span class="v">${fmtEuro(b.depositAmount)}</span></div>`;
    html += `<div class="detail-row"><span class="k">Solde restant</span><span class="v">${fmtEuro(solde)}</span></div>`;
  }
  html += `<div class="detail-row"><span class="k">Ma commission</span><span class="v" style="color:var(--accent-dark);">${fmtEuro(getCommissionAmount(b))}</span></div>`;
  if(b.services && b.services.length){
    html += `<div class="detail-section-title">Services facturés au propriétaire</div>`;
    b.services.forEach(s=>{
      html += `<div class="detail-row"><span class="k">${escapeHtml(s.label||'(service)')}</span><span class="v">${fmtEuro(s.price)}</span></div>`;
    });
  }
  if(b.notes){
    html += `<div class="detail-section-title">Notes</div><div style="font-size:13px;color:var(--ink);white-space:pre-wrap;">${escapeHtml(b.notes)}</div>`;
  }
  if(b.history && b.history.length){
    html += `<div class="detail-section-title">Historique des modifications</div>`;
    b.history.slice().reverse().forEach(h=>{
      const d = new Date(h.date);
      const dateStr = isNaN(d) ? '' : d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
      const fromLabel = STATUS_MAP[h.from] ? STATUS_MAP[h.from].label : (h.from||'—');
      const toLabel = STATUS_MAP[h.to] ? STATUS_MAP[h.to].label : (h.to||'—');
      html += `<div style="font-size:12px;color:var(--ink-faint);padding:4px 0;border-bottom:1px solid var(--line-soft);">${dateStr} — ${escapeHtml(fromLabel)} → <strong style="color:var(--ink);">${escapeHtml(toLabel)}</strong></div>`;
    });
  }
  document.getElementById('detailContent').innerHTML = html;
  const invoiceButton=document.createElement('button');
  invoiceButton.type='button';invoiceButton.className='btn primary';invoiceButton.textContent='🧾 Générer la facture';
  invoiceButton.style.marginTop='14px';invoiceButton.addEventListener('click',()=>generateInvoiceFromBooking(id));
  document.getElementById('detailContent').appendChild(invoiceButton);
  openModal('detailBackdrop');
}
function ensureBookingWhatsAppWorkflow(b){
  if(!b || !b.checkin)return false;
  const today=toISO(new Date().getFullYear(),new Date().getMonth(),new Date().getDate());
  if(b.checkin<=today && !b.whatsappWorkflow)return false;
  const workflow=b.whatsappWorkflow||{activatedAt:null,welcomeSentAt:null,steps:{}};
  workflow.steps=workflow.steps||{};
  let changed=!b.whatsappWorkflow;
  // Toujours créer l'étape de bienvenue si elle manque, même si une ancienne étape
  // "reminder" existe déjà. Ne jamais écraser un message déjà confirmé comme envoyé.
  if(!workflow.welcomeSentAt && (!workflow.steps.welcome || !workflow.steps.welcome.sentAt)){
    const welcome=workflow.steps.welcome||{};
    const dueDate=addDaysISO(b.checkin,-3);
    if(welcome.dueDate!==dueDate){welcome.dueDate=dueDate;changed=true;}
    if(!welcome.template){welcome.template='1';changed=true;}
    if(!Object.prototype.hasOwnProperty.call(welcome,'sentAt')){welcome.sentAt=null;changed=true;}
    if(!Object.prototype.hasOwnProperty.call(welcome,'promptedDate')){welcome.promptedDate=null;changed=true;}
    workflow.steps.welcome=welcome;
  }
  // Le rappel J-3 est créé dès que le suivi existe, puis reste en attente du bienvenue confirmé.
  if(!workflow.steps.reminder || !workflow.steps.reminder.sentAt){
    const reminder=workflow.steps.reminder||{};
    const dueDate=addDaysISO(b.checkin,-3);
    if(reminder.dueDate!==dueDate){reminder.dueDate=dueDate;changed=true;}
    if(!reminder.template){reminder.template='2';changed=true;}
    if(!Object.prototype.hasOwnProperty.call(reminder,'sentAt')){reminder.sentAt=null;changed=true;}
    if(!Object.prototype.hasOwnProperty.call(reminder,'promptedDate')){reminder.promptedDate=null;changed=true;}
    workflow.steps.reminder=reminder;
  }
  if(!b.whatsappWorkflow || b.whatsappWorkflow!==workflow){b.whatsappWorkflow=workflow;changed=true;}
  if(changed)saveBookingWhatsAppWorkflow(b,workflow);
  return true;
}
function activateBookingWhatsAppWorkflow(b){
  if(!b)return false;
  const now=new Date().toISOString();
  const workflow=b.whatsappWorkflow||{activatedAt:null,welcomeSentAt:null,steps:{}};
  workflow.activatedAt=workflow.activatedAt||now;
  workflow.welcomeSentAt=now;
  workflow.steps=workflow.steps||{};
  workflow.steps.welcome=Object.assign({},workflow.steps.welcome||{template:'1'}, {dueDate:addDaysISO(b.checkin,-3),template:'1',sentAt:now});
  workflow.steps.reminder=Object.assign({},workflow.steps.reminder||{}, {dueDate:addDaysISO(b.checkin,-3),template:'2',sentAt:workflow.steps.reminder?.sentAt||null,promptedDate:workflow.steps.reminder?.promptedDate||null});
  workflow.steps.afterStay=workflow.steps.afterStay||{dueDate:addDaysISO(b.checkout,1),template:'3',sentAt:null,promptedDate:null};
  workflow.steps.afterStay.dueDate=addDaysISO(b.checkout,1);
  saveBookingWhatsAppWorkflow(b,workflow);
  return true;
}

function showWhatsAppChoiceModal(onChoose){
  const backdrop=document.getElementById('whatsappChoiceBackdrop');
  if(!backdrop)return;
  const close=()=>{
    backdrop.hidden=true;
    backdrop.querySelectorAll('[data-wa-choice]').forEach(btn=>btn.onclick=null);
    const cancel=document.getElementById('whatsappChoiceCancel');
    if(cancel)cancel.onclick=null;
  };
  backdrop.hidden=false;
  backdrop.querySelectorAll('[data-wa-choice]').forEach(btn=>{
    btn.onclick=()=>{
      const choice=btn.getAttribute('data-wa-choice');
      close();
      onChoose(choice);
    };
  });
  document.getElementById('whatsappChoiceCancel').onclick=close;
}

let _returnToMainAfterWhatsApp=false;
let _leftSiteForWhatsApp=false;
let _pendingWhatsAppSend=null;
function confirmWhatsAppMessageSent(){
  const pending=_pendingWhatsAppSend;
  _pendingWhatsAppSend=null;
  if(!pending)return;
  const booking=bookings.find(x=>String(x.id)===String(pending.bookingId));
  if(!booking)return;
  if(pending.choice==='1'){
    activateBookingWhatsAppWorkflow(booking);
    return;
  }
  const key=pending.choice==='2'?'reminder':pending.choice==='3'?'afterStay':null;
  const step=key && booking.whatsappWorkflow && booking.whatsappWorkflow.steps && booking.whatsappWorkflow.steps[key];
  if(step && !step.sentAt){
    step.sentAt=new Date().toISOString();
    saveBookingWhatsAppWorkflow(booking,booking.whatsappWorkflow);
  }
}
function returnToMainAfterWhatsApp(){
  if(!_returnToMainAfterWhatsApp || !_leftSiteForWhatsApp)return;
  _returnToMainAfterWhatsApp=false;
  _leftSiteForWhatsApp=false;
  document.querySelectorAll('.modal-backdrop').forEach(el=>{el.hidden=true;});
  const drawer=document.getElementById('drawerBackdrop');
  if(drawer)drawer.hidden=true;
  const viewMenu=document.getElementById('viewSelectMenu');
  if(viewMenu)viewMenu.hidden=true;
  detailBookingId=null;
  agendaDetailId=null;
  if(_pendingWhatsAppSend){
    showConfirm("As-tu bien envoyé ce message dans WhatsApp ?\n\nLe suivi et les prochains messages ne seront activés que si tu confirmes l’envoi.",confirmWhatsAppMessageSent);
    const noBtn=document.getElementById('confirmNoBtn');
    if(noBtn)noBtn.onclick=()=>{
      _pendingWhatsAppSend=null;
      document.getElementById('confirmBackdrop').hidden=true;
      document.getElementById('confirmYesBtn').onclick=null;
      noBtn.onclick=null;
    };
  }
}
window.addEventListener('blur',()=>{
  if(_returnToMainAfterWhatsApp)_leftSiteForWhatsApp=true;
});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden' && _returnToMainAfterWhatsApp)_leftSiteForWhatsApp=true;
  if(document.visibilityState==='visible')returnToMainAfterWhatsApp();
});
window.addEventListener('focus',returnToMainAfterWhatsApp);

async function prepareBookingWhatsApp(choiceOverride){
  // Un clic DOM transmet un événement : il ne doit jamais être interprété comme un choix.
  if(choiceOverride && typeof choiceOverride==='object') choiceOverride=undefined;
  const b = bookings.find(x=>String(x.id)===String(detailBookingId));
  if(!b) return;
  // Demande l'autorisation depuis le geste utilisateur pour permettre les alertes ordinateur.
  if('Notification' in window && Notification.permission==='default'){
    try{await Notification.requestPermission();}catch(e){ reportNonFatalError(e); }
  }
  let phone = String(b.phone||'').replace(/[^0-9]/g,'');
  if(phone.startsWith('00')) phone = phone.slice(2);
  if(phone.length===10 && /^(0690|0691|0590|0591)/.test(phone)) phone = '590'+phone.slice(1);
  if(phone.length < 8){
    alert("Aucun numéro de téléphone valide n'est enregistré pour ce client. Ajoute son numéro dans la réservation.");
    return;
  }
  const apt = apartments.find(a=>a.id===b.apartmentId);
  const name = String(b.client||'').trim();
  const lodging = apt && String(apt.name||'').trim();
  const arrivalDate = b.checkin ? fmtDateShort(b.checkin) : '';
  const departureDate = b.checkout ? fmtDateShort(b.checkout) : '';
  const arrival = arrivalDate+(b.checkinTime ? ' à '+b.checkinTime : '');
  const departure = departureDate+(b.checkoutTime ? ' à '+b.checkoutTime : '');
  const flightNumber = String(b.flightNumber||'').trim();
  const flightTime = String(b.flightTime||'').trim();
  if(choiceOverride === undefined || choiceOverride === null){
    showWhatsAppChoiceModal(choice=>prepareBookingWhatsApp(choice));
    return;
  }
  const enteredChoice = String(choiceOverride).trim();
  // Compatibilité avec les anciens programmes où le remerciement portait le numéro 4.
  const choice = enteredChoice === '4' ? '3' : enteredChoice;
  let reviewLink = '';
  let reviewWindow = null;
  if(choice === '3'){
    // Ouvre une fenêtre immédiatement au clic pour éviter le blocage des popups après l'appel réseau.
    reviewWindow = window.open('about:blank', '_blank');
    try{
      const accessToken = await sbToken();
      const response = await fetch(SB_URL+'/functions/v1/issue-guest-review',{
        method:'POST',
        headers:{'apikey':SB_KEY,'Authorization':'Bearer '+accessToken,'Content-Type':'application/json'},
        body:JSON.stringify({booking_id:String(b.id)})
      });
      const result = await response.json().catch(()=>({}));
      if(!response.ok || !result.url) throw new Error(result.error || "Lien de notation indisponible.");
      reviewLink = result.url;
    }catch(error){
      if(reviewWindow)reviewWindow.close();
      alert("Impossible de créer le lien de notation : "+(error.message||"réessaie plus tard."));
      return;
    }
  }
  // Construire les emojis à l'exécution évite toute altération de caractères dans les sources/caches.
  // Emojis construits explicitement en UTF-16 (paires de substituts) pour
  // garantir leur conservation dans le texte transmis à WhatsApp.
  const E={
    smile:String.fromCharCode(0xD83D,0xDE0A),
    home:String.fromCharCode(0xD83C,0xDFE1),
    calendar:String.fromCharCode(0xD83D,0xDDD3,0xFE0F),
    plane:String.fromCharCode(0x2708,0xFE0F),
    suitcase:String.fromCharCode(0xD83E,0xDDF3),
    sun:String.fromCharCode(0x2600,0xFE0F),
    palm:String.fromCharCode(0xD83C,0xDF34),
    star:String.fromCharCode(0x2B50),
    pointer:String.fromCharCode(0xD83D,0xDC49),
    flower:String.fromCharCode(0xD83C,0xDF3A)
  };
  const templates = {
    "1": [
      'Bonjour'+(name ? ' '+name : '')+' '+E.smile,
      '',
      'Toute l’équipe est ravie de vous accueillir prochainement !',
      'Pour préparer votre arrivée en toute tranquillité, voici le récapitulatif de votre séjour :',
      '',
      ...(lodging ? [E.home+'  Votre logement', lodging, ''] : []),
      ...((arrival || departure) ? [
        E.calendar+'  Votre séjour',
        ...(arrival ? ['Arrivée : '+arrival] : []),
        ...(departure ? ['Départ : '+departure] : []),
        ''
      ] : []),
      ...((flightNumber || flightTime) ? [
        E.plane+'  Votre voyage',
        ...(flightNumber ? ['Vol : '+flightNumber+(flightTime ? ' — arrivée prévue à '+flightTime : '')] : flightTime ? ['Heure d’arrivée : '+flightTime] : []),
        ''
      ] : []),
      'Si vous avez la moindre question ou besoin d’un renseignement, écrivez-nous : nous serons heureux de vous aider.',
      '',
      'Nous vous souhaitons un excellent voyage et avons hâte de vous accueillir ! '+E.palm,
      'À très bientôt !'
    ],
    "2": [
      'Bonjour'+(name ? ' '+name : '')+' '+E.smile,
      '',
      'Votre séjour approche à grands pas !'+(lodging ? ' Nous avons hâte de vous accueillir à '+lodging+'.' : ''),
      ...((arrival || departure) ? [
        '',
        'Petit rappel pour organiser votre arrivée sereinement :',
        '',
        ...(arrival ? [E.calendar+'  Arrivée : '+arrival] : []),
        ...(departure ? [E.suitcase+'  Départ : '+departure] : [])
      ] : []),
      '',
      'Si vous avez une question ou si vous avez besoin d’une précision avant votre venue, n’hésitez surtout pas à nous écrire.',
      '',
      'Nous vous souhaitons une belle préparation de voyage et vous disons à très bientôt ! '+E.sun
    ],
    "3": [
      'Bonjour'+(name ? ' '+name : '')+' '+E.smile,
      '',
      'Nous espérons que votre séjour s’est bien passé. Merci pour votre confiance !',
      '',
      'Votre avis nous ferait très plaisir '+E.star,
      E.pointer+' Donnez-nous votre note ici :',
      reviewLink,
      '',
      'Au plaisir de vous accueillir à nouveau ! '+E.palm
    ]
  };
  if(!templates[choice]){
    alert("Choix invalide. Saisis 0, 1, 2 ou 3.");
    return;
  }
  const message = templates[choice].filter(line=>line!==null&&line!==undefined).join('\n');
  // Ne jamais ouvrir WhatsApp avec un texte déjà corrompu.
  if(message.includes(String.fromCodePoint(0xFFFD))){
    alert("Le message contient un caractère d’encodage invalide. Rien n’a été envoyé. Recharge l’application puis réessaie.");
    return;
  }
  // Lien universel WhatsApp : sur mobile, il propose d'ouvrir l'application installée ;
  // sur ordinateur, WhatsApp peut ouvrir WhatsApp Web.
  // encodeURIComponent préserve correctement les accents et les emojis.
  const encodedMessage=encodeURIComponent(String(message).normalize('NFC'));
  // Contrôle final du texte encodé : aucun caractère de remplacement ne doit partir.
  if(encodedMessage.toUpperCase().includes('%EF%BF%BD')){
    alert("Les emojis n’ont pas été correctement encodés. Aucun message n’a été préparé. Recharge l’application puis réessaie.");
    if(reviewWindow)reviewWindow.close();
    return;
  }
  // Sur ordinateur, ouvrir WhatsApp Web directement évite le passage par le
  // protocole wa.me -> application de bureau, qui peut mal décoder les emojis.
  // Sur mobile, conserver le lien universel qui ouvre l'application WhatsApp classique.
  const isMobileDevice=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent||'');
  const url = isMobileDevice
    ? 'https://wa.me/'+phone+'?text='+encodedMessage
    : 'https://web.whatsapp.com/send?phone='+phone+'&text='+encodedMessage;
  // Prépare le message dans WhatsApp sans considérer son ouverture comme un envoi.
  _pendingWhatsAppSend={bookingId:b.id,choice};
  _returnToMainAfterWhatsApp=true;
  _leftSiteForWhatsApp=false;
  if(reviewWindow){ reviewWindow.location.href=url; }
  else { window.open(url,'_blank','noopener,noreferrer'); }
}

function saveBookingWhatsAppWorkflow(booking,workflow){
  if(!booking)return;
  booking.whatsappWorkflow=workflow;
  saveBookings();
  if(syncUrl){queueBookingUpsert(booking);setSyncStatus('syncing');}
}
let _whatsappSchedulePromptOpen=false;
function showWhatsAppScheduleNotification(message,onPrepare,onLater){
  const previous=document.getElementById('whatsappScheduleNotification');
  if(previous)previous.remove();
  const toast=document.createElement('div');
  toast.id='whatsappScheduleNotification';
  toast.style.cssText='position:fixed;right:18px;top:18px;z-index:10070;width:min(340px,calc(100vw - 36px));background:#fff;color:#243044;border:1px solid #dce3ec;border-radius:12px;box-shadow:0 8px 28px rgba(15,23,42,.18);padding:14px;font:13px/1.45 system-ui,sans-serif;';
  const title=document.createElement('div');
  title.textContent='Rappel WhatsApp';
  title.style.cssText='font-weight:700;font-size:14px;margin-bottom:5px;';
  const body=document.createElement('div');
  body.textContent=message;
  body.style.cssText='margin-bottom:11px;color:#526071;';
  const actions=document.createElement('div');
  actions.style.cssText='display:flex;align-items:center;justify-content:flex-end;gap:8px;';
  const later=document.createElement('button');
  later.type='button';later.textContent='Plus tard';
  later.style.cssText='border:1px solid #d5dce5;background:#fff;color:#445064;border-radius:8px;padding:7px 10px;cursor:pointer;';
  later.onclick=()=>{if(typeof onLater==='function')onLater();toast.remove();_whatsappSchedulePromptOpen=false;};
  const prepare=document.createElement('button');
  prepare.type='button';prepare.textContent='Préparer';
  prepare.style.cssText='border:0;background:#2563eb;color:#fff;border-radius:8px;padding:7px 12px;font-weight:600;cursor:pointer;';
  prepare.onclick=()=>{if(typeof onLater==='function')onLater();toast.remove();_whatsappSchedulePromptOpen=false;onPrepare();};
  actions.append(later,prepare);
  toast.append(title,body,actions);
  document.body.appendChild(toast);
}
function notifyWhatsAppScheduleOnDesktop(message,booking,key,today){
  if(!('Notification' in window) || Notification.permission!=='granted')return;
  try{
    const notification=new Notification('Planning Conciergerie · WhatsApp',{
      body:message,
      tag:'whatsapp-'+String(booking.id)+'-'+key+'-'+today,
      icon:'./favicon.ico',
      renotify:false
    });
    notification.onclick=()=>{try{window.focus();notification.close();}catch(e){ reportNonFatalError(e); }};
  }catch(e){/* Le rappel intégré reste disponible si les notifications système sont bloquées. */}
}
function checkWhatsAppSchedules(){
  const app=document.getElementById('app');
  if(!app || app.classList.contains('app-access-hidden') || _whatsappSchedulePromptOpen)return;
  const now=new Date();
  const today=toISO(now.getFullYear(),now.getMonth(),now.getDate());
  for(const booking of bookings){
    if(!booking || !booking.checkin)continue;
    if(['annulation','nemeconcerne','indisponible'].includes(booking.status))continue;
    // Répare aussi les anciens suivis incomplets, pas seulement les réservations sans workflow.
    ensureBookingWhatsAppWorkflow(booking);
    const steps=booking.whatsappWorkflow&&booking.whatsappWorkflow.steps;
    if(!steps)continue;
    // Les rappels automatiques ne démarrent qu'après confirmation de l'envoi du message de bienvenue.
    // Les anciens rappels "reminder" restent disponibles en préparation manuelle, jamais en déclenchement automatique.
    for(const key of ['reminder','afterStay']){
      const step=steps[key];
      // En WhatsApp classique, le suivi démarre uniquement après confirmation du bienvenue.
      if(!booking.whatsappWorkflow.welcomeSentAt && !steps.welcome?.sentAt)continue;
      if(!step||step.sentAt||!step.dueDate||step.dueDate>today||step.promptedDate===today)continue;
      if(key==='welcome' && booking.checkin<=today)continue;
      const markPromptHandled=()=>{
        step.promptedDate=today;
        saveBookingWhatsAppWorkflow(booking,booking.whatsappWorkflow);
      };
      const labels={reminder:"Rappel 3 jours avant l’arrivée",afterStay:"Remerciements et demande d’avis (1 jour après le départ)"};
      const notificationMessage="Message à envoyer pour "+(booking.client||'ce client')+" : "+labels[key]+".";
      notifyWhatsAppScheduleOnDesktop(notificationMessage,booking,key,today);
      _whatsappSchedulePromptOpen=true;
      showWhatsAppScheduleNotification(notificationMessage+" Ouvre WhatsApp pour vérifier et envoyer le message.",()=>{
        detailBookingId=booking.id;
        prepareBookingWhatsApp(step.template);
      },markPromptHandled);
      return;
    }
  }
}
function startWhatsAppScheduleMonitor(){
  if(window._whatsappScheduleMonitorStarted)return;
  window._whatsappScheduleMonitorStarted=true;
  setTimeout(checkWhatsAppSchedules,2500);
  setInterval(checkWhatsAppSchedules,60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkWhatsAppSchedules();});
}

function closeDetailModal(){
  document.getElementById('detailBackdrop').hidden = true;
  detailBookingId = null;
  agendaDetailId = null;
}

function openEditBooking(id){
  // Le formulaire de modification prend la place de l'assistant vocal.
  if(typeof closeVoiceChat === 'function') closeVoiceChat();
  const b = bookings.find(x=>x.id===id);
  if(!b) return;
  editingBookingId = id;
  document.getElementById('bookingModalTitle').textContent = 'Modifier la réservation';
  document.getElementById('bookingId').value = id;
  refreshApartmentSelects();
  document.getElementById('bkApartment').value = b.apartmentId;
  document.getElementById('bkClient').value = b.client||'';
  document.getElementById('bkPhone').value = b.phone||'';
  document.getElementById('bkCheckin').value = isoToFR(b.checkin);
  document.getElementById('bkCheckout').value = isoToFR(b.checkout);
  document.getElementById('bkAdults').value = b.adults||0;
  document.getElementById('bkChildren').value = b.children||0;
  document.getElementById('bkBabies').value = b.babies||0;
  updateBabyReminder();
  document.getElementById('bkPricePerNight').value = b.pricePerNight||'';
  document.getElementById('bkTotal').value = b.total||'';
  document.getElementById('bkNotes').value = b.notes||'';
  priceEditMode = b.priceMode || ((b.total!=null) ? 'total' : 'price');
  commissionEditMode = FinancialCalculations.getCommissionMode(b) || 'percent';
  const apt1 = apartments.find(a=>a.id===b.apartmentId);
  document.getElementById('bkCommissionPercent').value = b.commissionPercent!=null ? b.commissionPercent : (apt1 && apt1.commissionPercent!=null ? apt1.commissionPercent : 20);
  document.getElementById('bkCommissionAmount').value = b.commissionAmount!=null ? b.commissionAmount : '';
  document.getElementById('bkTrackDeposit').checked = !!b.trackDeposit;
  document.getElementById('bkDeposit').value = b.depositAmount!=null ? b.depositAmount : '';
  document.getElementById('depositFields').style.display = b.trackDeposit ? 'flex' : 'none';
  document.getElementById('bkTrackTimes').checked = !!(b.checkinTime || b.checkoutTime);
  document.getElementById('bkCheckinTime').value = b.checkinTime || '';
  document.getElementById('bkCheckoutTime').value = b.checkoutTime || '';
  document.getElementById('timeFields').style.display = (b.checkinTime || b.checkoutTime) ? 'flex' : 'none';
  document.getElementById('bkTrackFlight').checked = !!(b.flightNumber || b.flightTime);
  document.getElementById('bkFlightNumber').value = b.flightNumber || '';
  document.getElementById('bkFlightTime').value = b.flightTime || '';
  document.getElementById('flightFields').style.display = (b.flightNumber || b.flightTime) ? 'flex' : 'none';
  document.getElementById('bkInvoice').checked = !!b.invoice;
  document.getElementById('bkTenantAddress').value = b.tenantAddress || '';
  document.getElementById('invoiceFields').style.display = b.invoice ? '' : 'none';
  selectedStatus = b.status || 'option';
  renderStatusOptions();
  selectedSource = b.source || 'direct';
  renderSourceOptions();
  currentServices = (b.services && b.services.length) ? JSON.parse(JSON.stringify(b.services)) : defaultServices();
  renderServicesRows();
  updateServicesHint();
  updateNightsBadge();
  recalcPriceTotal();
  updateBalanceDisplay();
  document.getElementById('bookingFormError').style.display = 'none';
  openModal('modalBackdrop');
}

let _lastModalCloseAt = 0;
function recentlyClosedModal(){ return Date.now() - _lastModalCloseAt < 450; }
function closeBookingModal(){
  _lastModalCloseAt = Date.now();
  document.getElementById('modalBackdrop').hidden = true;
  editingBookingId = null;
}

function updateBabyReminder(){
  const babies = parseInt(document.getElementById('bkBabies').value)||0;
  document.getElementById('babyReminder').style.display = babies>0 ? 'flex' : 'none';
}

/* ---------------- suivi de vol (AeroDataBox via RapidAPI, optionnel) ---------------- */
function getFlightApiKey(){
  try{ return window.localStorage.getItem(LS_PREFIX+'flightApiKey') || ''; }catch(e){ return ''; }
}
function saveFlightApiKey(key){
  try{ window.localStorage.setItem(LS_PREFIX+'flightApiKey', key); }catch(e){ reportNonFatalError(e); }
}

async function fetchFlightArrivalTime(flightNumber){
  const apiKey = getFlightApiKey();
  if(!apiKey) return {ok:false, reason:'no-key'};
  try{
    const res = await fetch(`https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(flightNumber)}`, {
      headers: {
        'X-RapidAPI-Key': apiKey,
        'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com'
      }
    });
    if(!res.ok) return {ok:false, reason:'http-'+res.status};
    const data = await res.json();
    const flight = Array.isArray(data) ? data[0] : data;
    const arrival = flight && flight.arrival;
    const timeStr = arrival && (arrival.revisedTime?.local || arrival.scheduledTime?.local);
    if(!timeStr) return {ok:false, reason:'no-time'};
    const match = timeStr.match(/(\d{2}):(\d{2})/);
    if(!match) return {ok:false, reason:'bad-format'};
    return {ok:true, time:`${match[1]}:${match[2]}`};
  }catch(e){
    return {ok:false, reason:'network'};
  }
}

async function checkFlightStatus(){
  const flightNumber = document.getElementById('bkFlightNumber').value.trim().toUpperCase();
  const statusEl = document.getElementById('flightStatus');
  statusEl.style.display = 'block';
  if(!flightNumber){
    statusEl.textContent = "Renseigne d'abord un numéro de vol.";
    return;
  }
  if(!getFlightApiKey()){
    statusEl.textContent = "Aucune clé de suivi de vol configurée — ouvre Synchro pour en ajouter une (optionnel). Saisie manuelle possible en attendant.";
    return;
  }
  statusEl.textContent = 'Vérification automatique du vol en cours…';
  const result = await fetchFlightArrivalTime(flightNumber);
  if(!result.ok){
    const messages = {
      'http-404': "❌ Vol introuvable. Vérifie le numéro ou saisis l'heure manuellement.",
      'no-time': "❌ Heure d'arrivée non disponible pour ce vol. Saisie manuelle possible.",
      'bad-format': "❌ Format d'heure inattendu reçu du service.",
      'network': "❌ Impossible de contacter le service de suivi de vol pour le moment."
    };
    statusEl.textContent = messages[result.reason] || `❌ Service indisponible (${result.reason}). Saisie manuelle possible.`;
    return;
  }
  document.getElementById('bkFlightTime').value = result.time;
  statusEl.textContent = `✅ Heure mise à jour automatiquement (${result.time}).`;
}

let flightAutoUpdateTimer = null;
async function autoUpdateFlightTimes(){
  if(!getFlightApiKey()) return;
  const todayIso = todayISO();
  const tomorrowIso = addDaysISO(todayIso, 1);
  const targets = bookings.filter(b=>
    (b.checkin===todayIso || b.checkin===tomorrowIso) &&
    b.flightNumber &&
    !['annulation','nemeconcerne'].includes(b.status)
  );
  const updates = {};
  for(const b of targets){
    const result = await fetchFlightArrivalTime(b.flightNumber);
    if(result.ok && result.time !== b.flightTime){
      updates[b.id] = result.time;
    }
  }
  if(Object.keys(updates).length>0){
    await refreshBookingsFromRemote();
    let changed = false;
    for(const b of bookings){
      if(Object.prototype.hasOwnProperty.call(updates, b.id) && b.flightTime !== updates[b.id]){
        b.flightTime = updates[b.id];
        changed = true;
      }
    }
    if(changed){
      await saveBookings();
      renderTodayPanel();
      if(!document.getElementById('detailBackdrop').hidden) openBookingDetail(detailBookingId);
    }
  }
}
function startFlightAutoUpdate(){
  if(flightAutoUpdateTimer) clearInterval(flightAutoUpdateTimer);
  flightAutoUpdateTimer = setInterval(autoUpdateFlightTimes, 300000); // toutes les 5 minutes
  autoUpdateFlightTimes();
}

function updateNightsBadge(){
  const ci = frToISO(document.getElementById('bkCheckin').value);
  const co = frToISO(document.getElementById('bkCheckout').value);
  const badge = document.getElementById('nightsBadge');
  if(ci && co && co > ci){
    const n = nightsBetween(ci,co);
    badge.textContent = `${n} nuit${n>1?'s':''}`;
  } else {
    badge.textContent = 'Dates au format jj/mm/aaaa, départ après arrivée';
  }
}

function recalcPriceTotal(){
  const ci = frToISO(document.getElementById('bkCheckin').value);
  const co = frToISO(document.getElementById('bkCheckout').value);
  if(!ci || !co || co<=ci) return;
  const n = nightsBetween(ci,co);
  if(n<=0) return;
  const priceEl = document.getElementById('bkPricePerNight');
  const totalEl = document.getElementById('bkTotal');
  if(priceEditMode==='price'){
    const price = parseFloat(priceEl.value);
    if(!isNaN(price)) totalEl.value = (n*price).toFixed(2);
  } else {
    const total = parseFloat(totalEl.value);
    if(!isNaN(total)) priceEl.value = (total/n).toFixed(2);
  }
  recalcCommission();
}

function recalcCommission(){
  const total = parseFloat(document.getElementById('bkTotal').value);
  const percentEl = document.getElementById('bkCommissionPercent');
  const amountEl = document.getElementById('bkCommissionAmount');
  if(isNaN(total)){ updateCommissionHint(); return; }
  if(commissionEditMode==='percent'){
    const percent = parseFloat(percentEl.value);
    if(!isNaN(percent)) amountEl.value = (total*percent/100).toFixed(2);
  } else {
    const amount = FinancialCalculations.parseDecimal(amountEl.value);
    if(!isNaN(amount) && total>0) percentEl.value = Math.round((amount/total)*1000)/10;
  }
  updateCommissionHint();
}

function updateCommissionHint(){
  const total = parseFloat(document.getElementById('bkTotal').value);
  const percent = parseFloat(document.getElementById('bkCommissionPercent').value);
  const hint = document.getElementById('commissionHint');
  if(!isNaN(total) && total>0 && commissionEditMode==='amount'){
    const amount=FinancialCalculations.parseDecimal(document.getElementById('bkCommissionAmount').value);
    hint.textContent = !isNaN(amount) ? `${fmtEuro(amount)} saisis${!isNaN(percent)?' ('+percent+'% du total)':''} — montant personnalisé` : 'Saisis directement ta commission en euros.';
  } else if(!isNaN(total) && !isNaN(percent) && total>0){
    hint.textContent = `${percent}% de ${fmtEuro(total)} = ${fmtEuro(Math.round(total*percent)/100)} — calcul automatique`;
  } else {
    hint.textContent = "Tu peux modifier le pourcentage ou saisir directement ta commission en euros.";
  }
}

function updateBalanceDisplay(){
  const total = parseFloat(document.getElementById('bkTotal').value);
  const deposit = parseFloat(document.getElementById('bkDeposit').value);
  const display = document.getElementById('bkBalanceDisplay');
  if(!isNaN(total)){
    const d = isNaN(deposit) ? 0 : deposit;
    display.value = fmtEuro(Math.round((total-d)*100)/100);
  } else {
    display.value = '';
  }
}

function findOverlaps(apartmentId, checkin, checkout, excludeId){
  const blocking = ['indisponible','option','arrhes','paye'];
  return bookings.filter(b=>
    String(b.id)!==String(excludeId) &&
    String(b.apartmentId)===String(apartmentId) &&
    blocking.includes(b.status) &&
    b.checkin < checkout && checkin < b.checkout
  );
}

const BLOCKING_STATUSES = ['indisponible','option','arrhes','paye'];
function saveBooking(){
  try{
    const apartmentId = document.getElementById('bkApartment').value;
    const ci = frToISO(document.getElementById('bkCheckin').value);
    const co = frToISO(document.getElementById('bkCheckout').value);
    if(apartmentId && ci && co && co > ci && BLOCKING_STATUSES.includes(selectedStatus)){
      const clash = bookings.filter(b=> String(b.id)!==String(editingBookingId) && String(b.apartmentId)===String(apartmentId)
        && BLOCKING_STATUSES.includes(b.status) && b.checkin < co && b.checkout > ci);
      if(clash.length){
        const lines = clash.map(b=>'• '+(b.client||'(sans nom)')+' : '+fmtDateShort(b.checkin)+' → '+fmtDateShort(b.checkout)).join('\n');
        showConfirm('⚠️ Double réservation : ces dates chevauchent une réservation existante pour ce logement.\n\n'+lines+'\n\nEnregistrer quand même ?', saveBookingCore);
        return;
      }
    }
  }catch(e){ console.error(e); }
  saveBookingCore();
}
function saveBookingCore(){
  const errEl = document.getElementById('bookingFormError');
  const apartmentId = document.getElementById('bkApartment').value;
  const client = document.getElementById('bkClient').value.trim();
  const phone = document.getElementById('bkPhone').value.trim();
  const checkinRaw = document.getElementById('bkCheckin').value;
  const checkoutRaw = document.getElementById('bkCheckout').value;
  const checkin = frToISO(checkinRaw);
  const checkout = frToISO(checkoutRaw);
  const adults = parseInt(document.getElementById('bkAdults').value)||0;
  const children = parseInt(document.getElementById('bkChildren').value)||0;
  const babies = parseInt(document.getElementById('bkBabies').value)||0;
  const pricePerNight = document.getElementById('bkPricePerNight').value === '' ? null : parseFloat(document.getElementById('bkPricePerNight').value);
  const total = document.getElementById('bkTotal').value === '' ? null : parseFloat(document.getElementById('bkTotal').value);
  const commissionPercent = document.getElementById('bkCommissionPercent').value === '' ? null : parseFloat(document.getElementById('bkCommissionPercent').value);
  const commissionAmount = FinancialCalculations.parseDecimal(document.getElementById('bkCommissionAmount').value);
  const trackDeposit = document.getElementById('bkTrackDeposit').checked;
  const depositAmount = (!trackDeposit || document.getElementById('bkDeposit').value === '') ? null : parseFloat(document.getElementById('bkDeposit').value);
  const trackTimes = document.getElementById('bkTrackTimes').checked;
  const checkinTime = trackTimes ? (document.getElementById('bkCheckinTime').value || null) : null;
  const checkoutTime = trackTimes ? (document.getElementById('bkCheckoutTime').value || null) : null;
  const trackFlight = document.getElementById('bkTrackFlight').checked;
  const flightNumber = trackFlight ? (document.getElementById('bkFlightNumber').value.trim().toUpperCase() || null) : null;
  const flightTime = trackFlight ? (document.getElementById('bkFlightTime').value || null) : null;
  const invoice = document.getElementById('bkInvoice').checked;
  const tenantAddress = invoice ? document.getElementById('bkTenantAddress').value.trim() : '';
  const notes = document.getElementById('bkNotes').value.trim();

  if(checkinRaw && !checkin){
  errEl.style.display = 'block';
  errEl.textContent = "La date d'arrivée est invalide. Format attendu : jj/mm/aaaa.";
  return;
}
if(checkoutRaw && !checkout){
  errEl.style.display = 'block';
  errEl.textContent = "La date de départ est invalide. Format attendu : jj/mm/aaaa.";
  return;
}
if(checkin && checkout && checkout <= checkin){
  errEl.style.display = 'block';
  errEl.textContent = "La date de départ doit être après la date d'arrivée.";
  return;
}
  errEl.style.display = 'none';

  const previousBooking=editingBookingId ? bookings.find(b=>String(b.id)===String(editingBookingId)) : null;
  const data = { ...(previousBooking ? {icalManaged:previousBooking.icalManaged, icalProvider:previousBooking.icalProvider, icalEventUid:previousBooking.icalEventUid, icalFeedKey:previousBooking.icalFeedKey, manualStatusOverride:previousBooking.manualStatusOverride===true || (previousBooking.icalManaged===true && previousBooking.status!==selectedStatus)} : {}), apartmentId, client, phone, checkin, checkout, checkinTime, checkoutTime, flightNumber, flightTime, status:selectedStatus, source:selectedSource, adults, children, babies, pricePerNight, total, priceMode:priceEditMode, commissionMode:commissionEditMode, commissionPercent, commissionAmount, trackDeposit, depositAmount, invoice, tenantAddress, services: currentServices.filter(s=>s.label.trim()!=='' || (s.price!=null && !isNaN(s.price))), notes, whatsappWorkflow:previousBooking ? (previousBooking.whatsappWorkflow||null) : null};

  const blockingStatuses = ['indisponible','option','arrhes','paye'];
  if(apartmentId && checkin && checkout && blockingStatuses.includes(selectedStatus)){
    const overlaps = findOverlaps(apartmentId, checkin, checkout, editingBookingId);
    if(overlaps.length>0){
      const apt = apartments.find(a=>a.id===apartmentId);
      const names = overlaps.map(o=>`${o.client||'(sans nom)'} (${fmtDateShort(o.checkin)} → ${fmtDateShort(o.checkout)})`).join(', ');
      showConfirm(`⚠️ Attention : "${apt?apt.name:'ce logement'}" a déjà une réservation qui chevauche ces dates : ${names}. Enregistrer quand même ?`, ()=> finalizeSaveBooking(data));
      return;
    }
  }
  finalizeSaveBooking(data);
}

function finalizeSaveBooking(data){
  let savedBooking=null;
  if(editingBookingId){
    const idx=bookings.findIndex(b=>b.id===editingBookingId);
    if(idx>-1){
      const old=bookings[idx];
      const history=Array.isArray(old.history)?old.history.slice():[];
      if(old.status!==data.status) history.push({date:new Date().toISOString(),from:old.status,to:data.status});
      data.services=(data.services||[]).map(v=>Object.assign({},v,{id:v.id||generateId()}));
      savedBooking=Object.assign({id:editingBookingId},data,{history});
      bookings[idx]=savedBooking;
    }else{
      savedBooking=Object.assign({id:editingBookingId},data,{history:[]}); bookings.push(savedBooking);
    }
  }else{
    data.services=(data.services||[]).map(v=>Object.assign({},v,{id:v.id||generateId()}));
    savedBooking=Object.assign({id:generateId()},data,{history:[]});
    bookings.push(savedBooking);
  }
  ensureBookingWhatsAppWorkflow(savedBooking);
  if(savedBooking.whatsappWorkflow && savedBooking.whatsappWorkflow.steps){
    const steps=savedBooking.whatsappWorkflow.steps;
    if(steps.welcome && !steps.welcome.sentAt) steps.welcome.dueDate=addDaysISO(data.checkin,-3);
    if(steps.reminder && !steps.reminder.sentAt) steps.reminder.dueDate=addDaysISO(data.checkin,-3);
    if(steps.afterStay && !steps.afterStay.sentAt) steps.afterStay.dueDate=addDaysISO(data.checkout,1);
  }
  saveBookings();
  if(syncUrl){ queueBookingUpsert(savedBooking); setSyncStatus('syncing'); }
  closeBookingModal();
  requestAnimationFrame(()=>{renderAll();checkWhatsAppSchedules();});
}

function deleteBooking(){
  if(!editingBookingId) return;
  showConfirm('Supprimer cette réservation ?', ()=>{
    const id=editingBookingId;
    bookings=bookings.filter(b=>b.id!==id);
    saveBookings();
    closeBookingModal();
    requestAnimationFrame(()=>renderAll());
    if(syncUrl){
      queueBookingDelete(id);
      setSyncStatus('syncing');
      flushPendingSync();
    }
  });
}

/* ---------------- list panel ---------------- */
function renderList(){
  const tbody = document.getElementById('bookingsTbody');
  const filterApt = document.getElementById('filterApt').value;
  const filterStatus = document.getElementById('filterStatus').value;
  const filterSource = document.getElementById('filterSource').value;
  const search = document.getElementById('filterSearch').value.trim().toLowerCase();

  let rows = bookings.slice().sort((a,b)=> a.checkin < b.checkin ? 1 : -1);
  if(filterApt) rows = rows.filter(b=>b.apartmentId===filterApt);
  if(filterStatus) rows = rows.filter(b=>b.status===filterStatus);
  if(filterSource) rows = rows.filter(b=>(b.source||'direct')===filterSource);
  if(search) rows = rows.filter(b=>(b.client||'').toLowerCase().includes(search));

  if(rows.length===0){
    tbody.innerHTML = `<tr class="empty-row"><td colspan="12">Aucune réservation ne correspond.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(b=>{
    const apt = apartments.find(a=>a.id===b.apartmentId);
    const st = STATUS_MAP[b.status] || STATUSES[0];
    const src = SOURCE_MAP[b.source] || SOURCE_MAP['direct'];
    const n = nightsBetween(b.checkin,b.checkout);
    const solde = b.trackDeposit ? (b.total||0) - (b.depositAmount||0) : null;
    return `<tr data-id="${b.id}">
      <td>${escapeHtml(apt?apt.name:'—')}</td>
      <td>${escapeHtml(apt?apt.owner||'—':'—')}</td>
      <td>${escapeHtml(b.client||'—')}</td>
      <td>${b.phone ? `<a href="tel:${escapeHtml(b.phone.replace(/\s+/g,''))}" class="tel-link">${escapeHtml(b.phone)}</a>` : '—'}</td>
      <td class="mono">${fmtDateShort(b.checkin)}</td>
      <td class="mono">${fmtDateShort(b.checkout)}</td>
      <td class="mono">${n}</td>
      <td><span class="status-pill" style="background:${st.key==='nemeconcerne'?'#9AA6A0':st.color}">${st.label}</span></td>
      <td><span class="status-pill" style="background:${src.color}">${src.label}</span></td>
      <td class="mono">${b.adults||0}A / ${b.children||0}E${b.babies?' / '+b.babies+'B':''}</td>
      <td class="mono">${fmtEuro(b.total)}</td>
      <td class="mono">${b.trackDeposit ? fmtEuro(b.depositAmount) : '—'}</td>
      <td class="mono">${b.trackDeposit ? fmtEuro(solde) : '—'}</td>
      <td class="mono">${fmtEuro(getCommissionAmount(b))}</td>
      <td class="row-actions">
        <button data-act="view" title="Voir le détail">👁</button>
        <button data-act="delete" title="Supprimer">🗑</button>
      </td>
    </tr>`;
  }).join('');

  tbody.querySelectorAll('tr').forEach(tr=>{
    const id = tr.getAttribute('data-id');
    const viewBtn = tr.querySelector('[data-act=view]');
    const delBtn = tr.querySelector('[data-act=delete]');
    if(viewBtn) viewBtn.addEventListener('click', ()=> openBookingDetail(id));
    if(delBtn) delBtn.addEventListener('click', ()=>{
      showConfirm('Supprimer cette réservation ?', ()=>{
        bookings=bookings.filter(b=>b.id!==id);
        saveBookings();
        renderAll();
        if(syncUrl){
          queueBookingDelete(id);
          setSyncStatus('syncing');
          flushPendingSync();
        }
      });
    });
  });
}

function exportCsv(){
  const filterApt = document.getElementById('filterApt').value;
  const filterStatus = document.getElementById('filterStatus').value;
  const filterSource = document.getElementById('filterSource').value;
  const search = document.getElementById('filterSearch').value.trim().toLowerCase();
  let rows = bookings.slice().sort((a,b)=> a.checkin < b.checkin ? -1 : 1);
  if(filterApt) rows = rows.filter(b=>b.apartmentId===filterApt);
  if(filterStatus) rows = rows.filter(b=>b.status===filterStatus);
  if(filterSource) rows = rows.filter(b=>(b.source||'direct')===filterSource);
  if(search) rows = rows.filter(b=>(b.client||'').toLowerCase().includes(search));

  const header = ['Logement','Proprietaire','Client','Arrivee','Depart','Nuits','Statut','Origine','Adultes','Enfants','Prix par nuit','Total','Ma commission','Notes'];
  const lines = [header.join(';')];
  rows.forEach(b=>{
    const apt = apartments.find(a=>a.id===b.apartmentId);
    const st = STATUS_MAP[b.status]||STATUSES[0];
    const src = SOURCE_MAP[b.source]||SOURCE_MAP['direct'];
    const n = nightsBetween(b.checkin,b.checkout);
    const line = [
      apt?apt.name:'', apt?apt.owner||'':'', b.client||'', fmtDateShort(b.checkin), fmtDateShort(b.checkout),
      n, st.label, src.label, b.adults||0, b.children||0, b.pricePerNight||'', b.total||'', getCommissionAmount(b)||'', (b.notes||'').replace(/;/g,',').replace(/\n/g,' ')
    ];
    lines.push(line.join(';'));
  });
  const blob = new Blob(['\uFEFF'+lines.join('\n')], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `reservations_${todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------------- sauvegarde / restauration complète ---------------- */
function openBackupModal(){
  document.getElementById('backupFormError').style.display = 'none';
  document.getElementById('restoreFileInput').value = '';
  runMonthlyBackupAutomatically();
  refreshMonthlyBackupStatus();

  // Calcul de la taille utilisée
  try{
    let totalBytes=0, storedKeys=0;
    for(let i=0;i<window.localStorage.length;i++){
      const key=window.localStorage.key(i);
      if(key && key.startsWith(LS_PREFIX)){
        const shortKey=key.slice(LS_PREFIX.length);
        if(!/token|password|secret|session|flightApiKey/i.test(shortKey)){
          totalBytes+=(window.localStorage.getItem(key)||'').length;
          storedKeys++;
        }
      }
    }
    const totalKb = Math.round(totalBytes / 1024 * 10) / 10;
    const totalMb = Math.round(totalBytes / (1024*1024) * 100) / 100;
    const pct = Math.round((totalBytes / (5 * 1024 * 1024)) * 100);
    const color = pct < 50 ? 'var(--st-paye)' : pct < 80 ? '#E8A33D' : 'var(--st-annulation)';
    const emoji = pct < 50 ? '🟢' : pct < 80 ? '🟡' : '🔴';
    const nbBk = bookings.length, nbApt = apartments.length;
    const storageEl = document.getElementById('storageIndicator');
    if(storageEl){
      storageEl.innerHTML = `
        <div style="font-size:13px;margin-bottom:10px;">
          ${emoji} <strong>${totalKb < 1024 ? totalKb+' Ko' : totalMb+' Mo'}</strong> utilisés sur ~5 Mo
          <span style="color:var(--ink-faint);font-size:11.5px;"> — ${pct}% de la capacité locale</span>
        </div>
        <div style="background:#eee;border-radius:4px;height:6px;margin-bottom:10px;">
          <div style="background:${color};width:${Math.min(pct,100)}%;height:6px;border-radius:4px;transition:width 0.3s;"></div>
        </div>
        <div style="font-size:12px;color:var(--ink-soft);">
          ${nbApt} logement${nbApt>1?'s':''} · ${nbBk} réservation${nbBk>1?'s':''} enregistrée${nbBk>1?'s':''} · ${storedKeys} éléments de données locaux
          ${pct > 80 ? '<br><span style="color:var(--st-annulation);font-weight:600;">⚠️ Stockage local presque plein — vérifie la synchronisation de ton compte ou exporte une sauvegarde.</span>' : ''}
        </div>`;
    }
  }catch(e){ reportNonFatalError(e); }

  openModal('backupBackdrop');
}
function closeBackupModal(){
  document.getElementById('backupBackdrop').hidden = true;
}
/* ---------------- document imprimable générique (factures, récaps fiscaux) ---------------- */
function openPrintDocument(bodyHtml){
  const panel = document.getElementById('printPanel');
  panel.innerHTML = `
    <div class="doc-print-btn-wrap">
      <button class="btn" id="closePrintDocBtn">← Retour</button>
      <button class="btn primary" id="doPrintBtn">🖨️ Imprimer / Enregistrer en PDF</button>
    </div>
    ${bodyHtml}
  `;
  document.body.classList.add('printing-doc');
  document.getElementById('closePrintDocBtn').addEventListener('click', closePrintDocument);
  document.getElementById('doPrintBtn').addEventListener('click', ()=> window.print());
  window.scrollTo(0,0);
}
function closePrintDocument(){
  document.body.classList.remove('printing-doc');
  document.getElementById('printPanel').innerHTML = '';
}

function collectBackupStorage(){
  const data = {};
  const excluded = ['flightApiKey']; // Ne jamais exporter les clés d'accès sensibles.
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key || !key.startsWith(LS_PREFIX)) continue;
      const shortKey=key.slice(LS_PREFIX.length);
      if(excluded.includes(shortKey) || /token|password|secret|session|pending.*ops|syncLastError/i.test(shortKey)) continue;
      const value=localStorage.getItem(key);
      if(value!==null) data[shortKey]=value;
    }
  }catch(e){ console.warn('Lecture du stockage local incomplète.',e); }
  // Capturer les données en mémoire, même si leur dernier enregistrement local est récent.
  data.apartments=JSON.stringify(apartments||[]);
  data.bookings=JSON.stringify(bookings||[]);
  if(typeof agendaEvents!=='undefined') data.agendaEvents=JSON.stringify(agendaEvents||[]);
  if(typeof agendaColorOverrides!=='undefined') data.agendaColors=JSON.stringify(agendaColorOverrides||{});
  return data;
}
function buildBackupPayload(){
  const storage=collectBackupStorage();
  let parsed={};
  Object.keys(storage).forEach(k=>{ try{ parsed[k]=JSON.parse(storage[k]); }catch(e){ parsed[k]=storage[k]; } });
  return {
    type:'planning-conciergerie-backup',
    version:3,
    accountId:activeUserId || null,
    exportedAt:new Date().toISOString(),
    app:'Planning Conciergerie',
    counts:{apartments:apartments.length,bookings:bookings.length,agendaEvents:(typeof agendaEvents!=='undefined'&&Array.isArray(agendaEvents))?agendaEvents.length:0,storageKeys:Object.keys(storage).length},
    apartments:apartments,
    bookings:bookings,
    agendaEvents:(typeof agendaEvents!=='undefined'&&Array.isArray(agendaEvents))?agendaEvents:[],
    storage:parsed
  };
}
function downloadBackupFile(){
  const payload=buildBackupPayload();
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=`sauvegarde-conciergerie_${todayISO()}.json`;
  a.style.display='none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // L'URL reste disponible un court instant pour laisser le navigateur démarrer le téléchargement.
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  return payload;
}
function exportBackup(){
  try{
    const payload=downloadBackupFile();
    const status=document.getElementById('monthlyBackupStatus');
    if(status) status.textContent=`Téléchargement demandé : ${payload.counts.apartments} logement(s), ${payload.counts.bookings} réservation(s), ${payload.counts.agendaEvents} événement(s) d’agenda et ${payload.counts.storageKeys} éléments de stockage. Vérifie que le fichier apparaît bien dans tes téléchargements.`;
  }catch(err){
    const errEl=document.getElementById('backupFormError');
    if(errEl){errEl.style.display='block';errEl.textContent='La préparation de la sauvegarde a échoué : '+(err.message||err);}
  }
}
function monthKeyNow(){ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; }
function refreshMonthlyBackupStatus(){
  const el=document.getElementById('monthlyBackupStatus');
  if(!el) return;
  let confirmed='';
  try{confirmed=localStorage.getItem(LS_PREFIX+'monthlyBackupConfirmedAt')||'';}catch(e){ reportNonFatalError(e); }
  const current=monthKeyNow();
  const done=confirmed.slice(0,7)===current;
  const displayDate=done && /^\d{4}-\d{2}-\d{2}$/.test(confirmed)
    ? confirmed.split('-').reverse().join('/')
    : confirmed;
  el.innerHTML=done
    ? `✅ Téléchargement de la sauvegarde mensuelle déclenché le <strong>${displayDate}</strong>.`
    : `⏳ La sauvegarde mensuelle sera déclenchée automatiquement à l'ouverture de cette rubrique.`;
}
function runMonthlyBackupAutomatically(){
  const current=monthKeyNow();
  let previous='';
  try{previous=localStorage.getItem(LS_PREFIX+'monthlyBackupConfirmedAt')||'';}catch(e){ reportNonFatalError(e); }
  if(previous.slice(0,7)===current) return;
  try{
    downloadBackupFile();
    // On mémorise le déclenchement du téléchargement, pas la conservation réelle du fichier.
    localStorage.setItem(LS_PREFIX+'monthlyBackupConfirmedAt',todayISO());
  }catch(err){
    const errEl=document.getElementById('backupFormError');
    if(errEl){errEl.style.display='block';errEl.textContent='La sauvegarde mensuelle a échoué : '+(err.message||err);}
  }
}
function restoreBackup(){
  const errEl=document.getElementById('backupFormError');
  const fileInput=document.getElementById('restoreFileInput');  const file=fileInput.files&&fileInput.files[0];
  const fail=msg=>{errEl.style.display='block';errEl.textContent=msg;};
  if(!file){fail('Choisis un fichier de sauvegarde (.json) à restaurer.');return;}
  const reader=new FileReader();
  reader.onload=e=>{
    let parsed;
    try{parsed=JSON.parse(e.target.result);}catch(err){fail("Ce fichier n'est pas une sauvegarde valide (JSON illisible).");return;}
    if(!parsed||parsed.type!=='planning-conciergerie-backup'||!Array.isArray(parsed.apartments)||!Array.isArray(parsed.bookings)){
      fail("Ce fichier ne semble pas être une sauvegarde compatible de Planning Conciergerie.");return;
    }
    // Les sauvegardes récentes sont liées au compte qui les a créées.
    if(Number(parsed.version)>=3 && (parsed.accountId||null)!==(activeUserId||null)){
      fail("Cette sauvegarde appartient à un autre compte. Connecte-toi au compte qui l'a créée pour la restaurer.");return;
    }
    const storage=(parsed.storage&&typeof parsed.storage==='object'&&!Array.isArray(parsed.storage))?parsed.storage:{};
    const invalidKey=Object.keys(storage).find(key=>!/^[a-zA-Z0-9_-]{1,80}$/.test(key) || /token|password|secret|session|flightApiKey|pending.*ops/i.test(key));
    if(invalidKey){
      fail("La sauvegarde contient une entrée de stockage non autorisée. Aucune donnée n'a été modifiée.");return;
    }
    if(parsed.agendaEvents!==undefined&&!Array.isArray(parsed.agendaEvents)){
      fail("La liste des événements de l'agenda est invalide. Aucune donnée n'a été modifiée.");return;
    }
    errEl.style.display='none';
    const eventCount=Array.isArray(parsed.agendaEvents)?parsed.agendaEvents.length:(Array.isArray(storage.agendaEvents)?storage.agendaEvents.length:0);
    showConfirm(`Restaurer cette sauvegarde (${parsed.apartments.length} logement(s), ${parsed.bookings.length} réservation(s), ${eventCount} événement(s) d’agenda) ? Les données locales correspondantes seront remplacées. Les identifiants de connexion et clés secrètes ne seront pas restaurés.`,async()=>{
      let restoreWarnings=[];
      try{
        // Les clés de session, d'authentification et les secrets actuels sont volontairement préservés.
        const protectedPattern=/token|password|secret|session|flightApiKey/i;
        // Une sauvegarde v2 est complète : retirer les anciennes clés métier absentes du fichier.
        if(Number(parsed.version)>=2){
          const keysToRemove=[];
          for(let i=0;i<localStorage.length;i++){
            const key=localStorage.key(i);
            if(key&&key.startsWith(LS_PREFIX)&&!protectedPattern.test(key.slice(LS_PREFIX.length))) keysToRemove.push(key);
          }
          keysToRemove.forEach(key=>{try{localStorage.removeItem(key);}catch(e){ reportNonFatalError(e); }});
        }
        Object.keys(storage).forEach(key=>{
          if(protectedPattern.test(key)) return;
          const fullKey=LS_PREFIX+key;
          const value=storage[key];
          try{localStorage.setItem(fullKey,typeof value==='string'?value:JSON.stringify(value));}catch(e){console.warn('Clé non restaurée :',key,e);}
        });
        apartments=parsed.apartments;
        bookings=parsed.bookings;
        localStorage.setItem(LS_PREFIX+'apartments',JSON.stringify(apartments));
        localStorage.setItem(LS_PREFIX+'bookings',JSON.stringify(bookings));
        if(typeof agendaEvents!=='undefined'&&Array.isArray(parsed.agendaEvents)){
          agendaEvents=parsed.agendaEvents;
          if(typeof saveAgendaLocal==='function') saveAgendaLocal();
          // Les anciennes opérations en attente ne doivent pas rejouer des modifications périmées.
          if(typeof agendaPendingOps!=='undefined') agendaPendingOps=[];
          if(typeof writeAgendaQueue==='function') writeAgendaQueue();
        }
        try{localStorage.removeItem(LS_PREFIX+'pendingBookingOps');}catch(e){ reportNonFatalError(e); }
        if(typeof agendaColorOverrides!=='undefined'&&storage.agendaColors){
          agendaColorOverrides=typeof storage.agendaColors==='string'?JSON.parse(storage.agendaColors):storage.agendaColors;
        }
        _lastRestoreTimestamp=Date.now();
        closeBackupModal();
        renderAll();
        if(typeof renderAgenda==='function') renderAgenda();
        if(typeof renderCalendar==='function') renderCalendar();
        if(syncUrl){
          // Les réservations/logements sont synchronisés par le mécanisme existant.
          await initialSyncLocalToRemote(JSON.parse(JSON.stringify(apartments)),JSON.parse(JSON.stringify(bookings)),true);
          // Les événements restaurés sont ajoutés/mis à jour sans supprimer ceux qui existent déjà à distance.
          if(Array.isArray(agendaEvents)&&agendaEvents.length){
            try{
              await sbRest('POST','agenda_events?on_conflict=id',agendaEvents,{'Prefer':'resolution=merge-duplicates,return=minimal'});
            }catch(syncErr){
              restoreWarnings.push('Les événements de l’agenda sont restaurés sur cet appareil, mais leur synchronisation Supabase a échoué.');
              console.warn('Synchronisation agenda après restauration impossible.',syncErr);
            }
          }
          if(typeof saveAgendaColors==='function'){
            const colorsOk=await saveAgendaColors();
            if(!colorsOk) restoreWarnings.push('Les couleurs de l’agenda restent locales et n’ont pas été confirmées sur Supabase.');
          }
        }else startAutoRefresh();
        alert('Restauration locale terminée.'+(restoreWarnings.length?'\n\nPoints à vérifier :\n• '+restoreWarnings.join('\n• '):'')+'\n\nVérifie les données et la synchronisation avant de poursuivre.');
      }catch(restoreErr){
        fail('La restauration a rencontré une erreur : '+(restoreErr.message||restoreErr));
      }
    });
  };
  reader.readAsText(file);
}

/* ---------------- events ---------------- */
async function openGuestReviewsManager(){
  let modal=document.getElementById('guestReviewsManager');
  if(!modal){
    modal=document.createElement('div');modal.id='guestReviewsManager';
    modal.style.cssText='position:fixed;inset:0;z-index:12010;background:rgba(15,23,42,.58);display:flex;align-items:center;justify-content:center;padding:14px;';
    modal.innerHTML='<section style="width:min(760px,100%);max-height:90vh;overflow:auto;background:#fff;color:#243044;border-radius:16px;padding:20px;box-shadow:0 20px 60px #0004"><header style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 style="margin:0;font-size:20px">⭐ Avis des voyageurs</h2><button type="button" id="closeGuestReviews" class="btn">Fermer</button></header><p style="font-size:13px;color:#66736d">Les nouveaux avis sont enregistrés en attente de validation. Publie uniquement les avis que tu souhaites afficher sur ton site.</p><div id="guestReviewsContent">Chargement des avis…</div></section>';
    document.body.appendChild(modal);
    modal.querySelector('#closeGuestReviews').onclick=()=>modal.remove();
    modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
  }
  modal.style.display='flex';
  const area=modal.querySelector('#guestReviewsContent');
  area.textContent='Chargement des avis…';
  try{
    const rows=await sbRest('GET','guest_reviews?select=id,listing_id,rating,comment,display_name,is_published,created_at&order=created_at.desc');
    if(!rows.length){area.innerHTML='<p style="padding:18px;text-align:center;color:#718078">Aucun avis reçu pour le moment.</p>';return;}
    const listingNames=new Map();
    (await sbRest('GET','public_listings?select=id,title,apartment_id')).forEach(x=>listingNames.set(String(x.id),x.title||'Logement'));
    const avg=rows.reduce((n,r)=>n+Number(r.rating||0),0)/rows.length;
    const published=rows.filter(r=>r.is_published).length;
    area.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0"><div style="background:#f3f6f3;padding:10px 14px;border-radius:10px"><strong>'+avg.toFixed(1).replace('.',',')+'/5</strong><div style="font-size:12px;color:#66736d">Moyenne · '+rows.length+' avis</div></div><div style="background:#f3f6f3;padding:10px 14px;border-radius:10px"><strong>'+published+' / '+rows.length+'</strong><div style="font-size:12px;color:#66736d">Avis publiés</div></div></div>'+
      rows.map(r=>'<article style="border:1px solid #e1e8e3;border-radius:12px;padding:13px;margin:10px 0"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><strong>'+escapeHtml(listingNames.get(String(r.listing_id))||'Logement')+'</strong><span style="color:#b8892e">'+('★'.repeat(Number(r.rating))+'☆'.repeat(5-Number(r.rating)))+' '+Number(r.rating)+'/5</span></div><p style="margin:8px 0;color:#43534b;white-space:pre-wrap">'+escapeHtml(r.comment||'Aucun commentaire')+'</p><div style="font-size:12px;color:#7a867f">'+escapeHtml(r.display_name||'Voyageur')+' · '+new Date(r.created_at).toLocaleDateString('fr-FR')+' · '+(r.is_published?'Publié':'En attente de validation')+'</div><div style="display:flex;gap:8px;margin-top:10px"><button type="button" data-review-id="'+escapeHtml(r.id)+'" data-review-publish="'+(!r.is_published)+'" style="border:0;border-radius:8px;padding:9px 12px;background:'+(r.is_published?'#f8e9e7':'#e5f3e9')+';color:'+(r.is_published?'#9a3028':'#21663b')+';font-weight:700">'+(r.is_published?'Masquer l’avis':'Publier l’avis')+'</button></div></article>').join('');
    area.querySelectorAll('[data-review-id]').forEach(btn=>btn.addEventListener('click',async()=>{
      btn.disabled=true;
      try{
        await sbRest('PATCH','guest_reviews?id=eq.'+encodeURIComponent(btn.dataset.reviewId),{is_published:btn.dataset.reviewPublish==='true',updated_at:new Date().toISOString()},{'Prefer':'return=minimal'});
        await openGuestReviewsManager();
      }catch(error){btn.disabled=false;alert('Impossible de modifier cet avis : '+(error.message||error));}
    }));
  }catch(error){area.textContent='Impossible de charger les avis : '+(error.message||error);}
}

async function openWhatsAppSettings(){
  let modal=document.getElementById('whatsappSettingsModal');
  if(!modal){
    modal=document.createElement('div');modal.id='whatsappSettingsModal';
    modal.style.cssText='position:fixed;inset:0;z-index:12000;background:rgba(15,23,42,.58);display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML="<section style=\"width:min(620px,100%);max-height:90vh;overflow:auto;background:#fff;color:#243044;border-radius:18px;padding:22px;box-shadow:0 20px 60px #0004;font:14px/1.5 system-ui,sans-serif\"><div style=\"display:flex;justify-content:space-between;align-items:center;gap:12px\"><h2 style=\"margin:0;font-size:21px\">💬 WhatsApp et automatisations</h2><button id=\"closeWhatsAppSettings\" type=\"button\" aria-label=\"Fermer\" style=\"border:0;background:#eef2f5;border-radius:9px;padding:8px 12px\">✕</button></div><p style=\"color:#5d6877\">Choisissez le mode adapté à votre compte. Le mode classique fonctionne avec WhatsApp installé sur votre téléphone.</p><div style=\"border:1px solid #dce5e1;border-radius:12px;padding:14px;margin:14px 0;background:#f7faf8\"><strong>WhatsApp classique</strong><p style=\"margin:6px 0 0\">Messages préparés dans WhatsApp, envoi manuel. Les avis clients seront recueillis par un lien sécurisé et enregistrés dans Planning Conciergerie.</p><span style=\"display:inline-block;margin-top:8px;padding:4px 9px;border-radius:20px;background:#e4f3e9;color:#216b43;font-size:12px;font-weight:700\">Disponible</span></div><div style=\"border:1px solid #dce5e1;border-radius:12px;padding:14px;margin:14px 0\"><div style=\"display:flex;align-items:center;justify-content:space-between;gap:8px\"><strong>WhatsApp Business Cloud API</strong><span id=\"waCloudStatus\" style=\"font-size:12px;color:#946200;background:#fff4d8;padding:4px 9px;border-radius:20px\">Non connecté</span></div><p style=\"margin:6px 0 12px;color:#5d6877\">Pour les comptes ayant activé la plateforme WhatsApp Cloud API de Meta. L’application WhatsApp Business seule ne suffit pas.</p><label style=\"display:block;margin:10px 0 4px;font-weight:600\" for=\"waCloudPhoneId\">Phone Number ID</label><input id=\"waCloudPhoneId\" autocomplete=\"off\" placeholder=\"Identifiant du numéro Meta\" style=\"box-sizing:border-box;width:100%;padding:10px;border:1px solid #cbd5df;border-radius:8px\"><label style=\"display:block;margin:10px 0 4px;font-weight:600\" for=\"waCloudWabaId\">WhatsApp Business Account ID</label><input id=\"waCloudWabaId\" autocomplete=\"off\" placeholder=\"Identifiant du compte WhatsApp Business\" style=\"box-sizing:border-box;width:100%;padding:10px;border:1px solid #cbd5df;border-radius:8px\"><label style=\"display:block;margin:10px 0 4px;font-weight:600\" for=\"waCloudAppId\">Meta App ID (facultatif)</label><input id=\"waCloudAppId\" autocomplete=\"off\" placeholder=\"Identifiant de l’application Meta\" style=\"box-sizing:border-box;width:100%;padding:10px;border:1px solid #cbd5df;border-radius:8px\"><p style=\"font-size:12px;color:#7a5b18;background:#fff8e8;border-radius:8px;padding:10px;margin:12px 0 0\">Ces champs enregistrent les identifiants de référence, mais ne connectent pas encore l’API. Le jeton d’accès et le secret Meta ne doivent jamais être saisis ici : ils seront stockés côté serveur. Les envois et la réception resteront désactivés jusqu’à la configuration et au test du webhook.</p></div><div style=\"display:flex;justify-content:flex-end;gap:8px;margin-top:16px\"><button id=\"saveWhatsAppSettings\" type=\"button\" style=\"border:0;background:#256b58;color:white;padding:10px 16px;border-radius:9px;font-weight:700\">Enregistrer</button></div><div id=\"whatsappSettingsFeedback\" role=\"status\" style=\"margin-top:8px;color:#276749\"></div></section>";
    document.body.appendChild(modal);
    modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
    modal.querySelector('#closeWhatsAppSettings').onclick=()=>modal.remove();
    modal.querySelector('#saveWhatsAppSettings').onclick=async()=>{
      const config={phone_number_id:modal.querySelector('#waCloudPhoneId').value.trim(),waba_id:modal.querySelector('#waCloudWabaId').value.trim(),meta_app_id:modal.querySelector('#waCloudAppId').value.trim(),connection_status:'not_connected'};
      try{
        if(syncUrl && accountApproved) await sbSetSetting('whatsapp_cloud_config',config);
        else localStorage.setItem('whatsapp_cloud_config',JSON.stringify(config));
        modal.querySelector('#whatsappSettingsFeedback').textContent='Identifiants enregistrés. La connexion API reste désactivée tant que la configuration serveur n’est pas terminée.';
      }catch(err){modal.querySelector('#whatsappSettingsFeedback').textContent='Enregistrement impossible : '+(err.message||err);}
    };
  }
  const feedback=modal.querySelector('#whatsappSettingsFeedback');
  try{
    let config={};
    if(syncUrl && accountApproved){const settings=await sbGetSettings();config=settings.whatsapp_cloud_config||{};}
    else{try{config=JSON.parse(localStorage.getItem('whatsapp_cloud_config')||'{}');}catch(e){ reportNonFatalError(e); }}
    modal.querySelector('#waCloudPhoneId').value=config.phone_number_id||'';
    modal.querySelector('#waCloudWabaId').value=config.waba_id||'';
    modal.querySelector('#waCloudAppId').value=config.meta_app_id||'';
    const configured=!!(config.phone_number_id&&config.waba_id);
    const status=modal.querySelector('#waCloudStatus');
    status.textContent=configured?'Identifiants enregistrés · API non connectée':'Non connecté';
  }catch(e){feedback.textContent='Impossible de charger les paramètres : '+(e.message||e);}
  modal.style.display='flex';
}
function bindEvents(){
  bindCalendarSwipe();
  // Un défilement récent suspend l'actualisation qui reconstruirait le calendrier.
  window.addEventListener('scroll', noteCalendarUserScroll, {passive:true});
  window.addEventListener('wheel', markPlanningScrollIntent, {passive:true});
  window.addEventListener('touchstart', markPlanningScrollIntent, {passive:true});
  window.addEventListener('keydown', e=>{
    if(['PageUp','PageDown','Home','End','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) markPlanningScrollIntent();
  });
  const planningScroll = document.getElementById('calendarScroll');
  if(planningScroll){
    planningScroll.addEventListener('scroll', noteCalendarUserScroll, {passive:true});
    planningScroll.addEventListener('pointerdown', markPlanningScrollIntent, {passive:true});
  }
  document.getElementById('voiceCommandBtn').addEventListener('click', startVoiceCommand);
  document.getElementById('whatsappSettingsBtn').addEventListener('click',openWhatsAppSettings);
  document.getElementById('ownerSiteRequestBtn').addEventListener('click',requestOwnerSiteCreation);
  document.getElementById('ownerSiteAccessBtn').addEventListener('click',openOwnerSiteSpace);
  document.getElementById('ownerSiteShareBtn').addEventListener('click',shareOwnerPublicSite);
  document.getElementById('closeOwnerSiteShareBtn').addEventListener('click',closeOwnerSiteShare);
  document.getElementById('ownerSiteShareBackdrop').addEventListener('click',e=>{if(e.target.id==='ownerSiteShareBackdrop')closeOwnerSiteShare();});
  document.getElementById('copyOwnerSiteLinkBtn').addEventListener('click',copyOwnerSiteLink);
  document.getElementById('ownerSiteWhatsAppBtn').addEventListener('click',shareOwnerSiteWhatsApp);
  document.getElementById('ownerSiteEmailBtn').addEventListener('click',shareOwnerSiteEmail);
  document.getElementById('ownerSiteNativeShareBtn').addEventListener('click',shareOwnerSiteNative);
  document.getElementById('ownerSitePreviewBtn').addEventListener('click',()=>window.open(ownerPublicSiteUrl(),'_blank','noopener'));
  document.getElementById('siteBookingNotificationsBtn').addEventListener('click',openSiteBookingRequests);
  document.getElementById('closeSiteBookingRequestsBtn').addEventListener('click',()=>{document.getElementById('siteBookingRequestsBackdrop').hidden=true;});
  document.getElementById('siteBookingRequestsBackdrop').addEventListener('click',e=>{if(e.target.id==='siteBookingRequestsBackdrop')e.currentTarget.hidden=true;});
  document.getElementById('prevMonth').addEventListener('click', goToPrevPeriod);
  document.getElementById('nextMonth').addEventListener('click', goToNextPeriod);
  document.getElementById('todayBtn').addEventListener('click', ()=>{
    const now = new Date();
    currentYear = now.getFullYear(); currentMonth = now.getMonth();
    currentWeekStartISO = mondayOf(todayISO());
    renderCalendar(); renderSummary();
    centerOnToday();
  });

  const viewLabels = {month:'Mois', week:'Semaine', year:'Année'};
  const viewLabelsShort = {month:'Mois', week:'Sem.', year:'Année'};
  function currentViewLabel(mode){
    return (window.innerWidth <= 480 ? viewLabelsShort : viewLabels)[mode];
  }
  function setViewMode(mode){
    if(viewMode===mode){ document.getElementById('viewSelectMenu').hidden = true; return; }
    if(viewMode==='week' && mode!=='week' && currentWeekStartISO){
      const p = parseISO(currentWeekStartISO);
      currentYear = p.y; currentMonth = p.m;
    }
    viewMode = mode;
    if(mode==='week') currentWeekStartISO = mondayOf(todayISO());
    document.getElementById('viewSelectBtn').textContent = currentViewLabel(mode);
    document.querySelectorAll('#viewSelectMenu button').forEach(b=> b.classList.toggle('active', b.getAttribute('data-view')===mode));
    document.getElementById('viewSelectMenu').hidden = true;
    renderCalendar(); renderSummary();
  }
  window.setViewMode = setViewMode; // utilisé par renderYearView pour sauter au mois cliqué
  function updateTodayBtnLabel(){
    document.getElementById('todayBtn').textContent = window.innerWidth <= 480 ? "Auj." : "Aujourd'hui";
  }
  updateTodayBtnLabel();
  window.addEventListener('resize', ()=>{
    document.getElementById('viewSelectBtn').textContent = currentViewLabel(viewMode);
    updateTodayBtnLabel();
  });

  document.getElementById('viewSelectBtn').addEventListener('click', (e)=>{
    e.stopPropagation();
    document.getElementById('viewSelectMenu').hidden = !document.getElementById('viewSelectMenu').hidden;
  });
  document.querySelectorAll('#viewSelectMenu button').forEach(btn=>{
    btn.addEventListener('click', ()=> setViewMode(btn.getAttribute('data-view')));
  });
  document.addEventListener('click', (e)=>{
    if(!document.getElementById('viewSelect').contains(e.target)) document.getElementById('viewSelectMenu').hidden = true;
  });

  document.getElementById('menuBtn').addEventListener('click', openDrawer);
  document.getElementById('closeDrawerXBtn').addEventListener('click', closeDrawer);
  document.getElementById('drawerBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='drawerBackdrop') closeDrawer(); });

  document.getElementById('manageApartmentsBtn').addEventListener('click', openApartmentsModal);
  document.getElementById('closeApartmentsXBtn').addEventListener('click', closeApartmentsModal);
  document.getElementById('addApartmentBtn').addEventListener('click', addApartment);

  document.getElementById('addBookingBtn').addEventListener('click', openNewBookingBlank);
  document.getElementById('cancelBookingBtn').addEventListener('click', closeBookingModal);
  document.getElementById('closeBookingXBtn').addEventListener('click', closeBookingModal);
  document.getElementById('saveBookingBtn').addEventListener('click', ()=>{
    const btn = document.getElementById('saveBookingBtn');
    if(btn.dataset.busy === '1') return;
    btn.dataset.busy = '1';
    const original = btn.textContent;
    btn.textContent = 'Enregistrement…';
    try{ saveBooking(); }finally{
      // Le traitement réseau est désormais en arrière-plan ; on rend le bouton très vite.
      setTimeout(()=>{ btn.dataset.busy='0'; btn.textContent=original; }, 120);
    }
  });
  document.getElementById('deleteBookingBtn').addEventListener('click', deleteBooking);
  attachDateMask(document.getElementById('bkCheckin'));
  attachDateMask(document.getElementById('bkCheckout'));
  attachPhoneMask(document.getElementById('bkPhone'));
  attachPhoneMask(document.getElementById('newAptOwnerPhone'));
  attachPhoneMask(document.getElementById('profilePhone'));
  document.querySelectorAll('.date-picker-btn').forEach(btn=>{
    btn.addEventListener('click', (e)=>{
      e.stopPropagation();
      toggleMiniCalendar(btn.getAttribute('data-target'));
    });
  });
  document.addEventListener('click', (e)=>{
    if(miniCalOpenFor && !e.target.closest('.mini-calendar') && !e.target.closest('.date-picker-btn')){
      closeAllMiniCalendars();
    }
  });
  document.getElementById('bkBabies').addEventListener('input', updateBabyReminder);
  document.getElementById('bkCheckin').addEventListener('input', ()=>{ updateNightsBadge(); recalcPriceTotal(); });
  document.getElementById('bkCheckout').addEventListener('input', ()=>{ updateNightsBadge(); recalcPriceTotal(); });
  document.getElementById('bkPricePerNight').addEventListener('input', ()=>{ priceEditMode = 'price'; recalcPriceTotal(); });
  document.getElementById('bkTotal').addEventListener('input', ()=>{ priceEditMode = 'total'; recalcPriceTotal(); updateBalanceDisplay(); });
  document.getElementById('addServiceRowBtn').addEventListener('click', addServiceRow);
  document.getElementById('bkCommissionPercent').addEventListener('input', ()=>{ commissionEditMode = 'percent'; recalcCommission(); });
  document.getElementById('bkCommissionAmount').addEventListener('input', ()=>{ commissionEditMode = 'amount'; recalcCommission(); });
  document.getElementById('bkTrackDeposit').addEventListener('change', (e)=>{
    document.getElementById('depositFields').style.display = e.target.checked ? 'flex' : 'none';
    updateBalanceDisplay();
  });
  document.getElementById('bkDeposit').addEventListener('input', updateBalanceDisplay);
  document.getElementById('bkTrackTimes').addEventListener('change', (e)=>{
    document.getElementById('timeFields').style.display = e.target.checked ? 'flex' : 'none';
  });
  document.getElementById('bkTrackFlight').addEventListener('change', (e)=>{
    document.getElementById('flightFields').style.display = e.target.checked ? 'flex' : 'none';
    document.getElementById('flightStatus').style.display = 'none';
    if(e.target.checked && document.getElementById('bkFlightNumber').value.trim()) checkFlightStatus();
  });
  let flightCheckDebounce = null;
  document.getElementById('bkFlightNumber').addEventListener('input', ()=>{
    clearTimeout(flightCheckDebounce);
    const val = document.getElementById('bkFlightNumber').value.trim();
    if(!val) return;
    flightCheckDebounce = setTimeout(checkFlightStatus, 900);
  });
  document.getElementById('bkFlightNumber').addEventListener('blur', ()=>{
    clearTimeout(flightCheckDebounce);
    if(document.getElementById('bkFlightNumber').value.trim()) checkFlightStatus();
  });
  document.getElementById('saveFlightApiKeyBtn').addEventListener('click', ()=>{
    const key = document.getElementById('flightApiKeyInput').value.trim();
    saveFlightApiKey(key);
    document.getElementById('flightApiKeyStatus').textContent = key ? '✅ Clé enregistrée.' : 'Clé retirée — le suivi automatique est désactivé.';
    startFlightAutoUpdate();
  });
  document.getElementById('bkInvoice').addEventListener('change', (e)=>{
    document.getElementById('invoiceFields').style.display = e.target.checked ? '' : 'none';
  });
  document.getElementById('generateInvoiceBtn').addEventListener('click', ()=>{
    const btn = document.getElementById('generateInvoiceBtn');
    if(btn.dataset.busy === '1') return;
    btn.dataset.busy='1';
    const original=btn.textContent;
    btn.textContent='Génération…';
    try{ generateInvoiceFromForm(); }finally{
      setTimeout(()=>{ btn.dataset.busy='0'; btn.textContent=original; }, 500);
    }
  });
  document.getElementById('bkApartment').addEventListener('change', ()=>{
    if(editingBookingId) return; // ne pas écraser une commission déjà personnalisée en édition
    const apt = apartments.find(a=>a.id===document.getElementById('bkApartment').value);
    document.getElementById('bkCommissionPercent').value = apt && apt.commissionPercent!=null ? apt.commissionPercent : 20;
    commissionEditMode = 'percent';
    recalcCommission();
  });

  document.getElementById('toggleListBtn').addEventListener('click', ()=>{
    const panel = document.getElementById('listPanel');
    panel.hidden = !panel.hidden;
    document.getElementById('toggleListBtn').textContent = panel.hidden
      ? '▸ Afficher la liste complète des réservations'
      : '▾ Masquer la liste complète des réservations';
    if(!panel.hidden) renderList();
  });
  document.getElementById('filterApt').addEventListener('change', renderList);
  document.getElementById('filterStatus').addEventListener('change', renderList);
  document.getElementById('filterSource').addEventListener('change', renderList);
  document.getElementById('filterSearch').addEventListener('input', renderList);
  document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);

  document.getElementById('printBtn').addEventListener('click', ()=>{ closeDrawer(); window.print(); });

  document.getElementById('backupBtn').addEventListener('click', ()=>{ closeDrawer(); openBackupModal(); });
  document.getElementById('closeBackupXBtn').addEventListener('click', closeBackupModal);
  document.getElementById('exportBackupBtn').addEventListener('click', exportBackup);

  document.getElementById('restoreBackupBtn').addEventListener('click', restoreBackup);
  document.getElementById('backupBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='backupBackdrop') closeBackupModal(); });

  document.getElementById('syncBtn').addEventListener('click', ()=>{ closeDrawer(); openSyncModal(); });
  document.getElementById('closeSyncXBtn').addEventListener('click', closeSyncModal);
  document.getElementById('testSyncBtn').addEventListener('click', testSyncUrl);
  document.getElementById('saveSyncBtn').addEventListener('click', saveSyncUrl);
  document.getElementById('disableSyncBtn').addEventListener('click', ()=>{
    showConfirm('Désactiver la synchronisation ? Les données resteront enregistrées sur cet appareil.', disableSync);
  });
  document.getElementById('forceRefreshLink').addEventListener('click', async ()=>{
    await loadData();
    schedulePendingSync();
    renderAll();
    document.getElementById('syncStatusLine').textContent = '✅ Actualisé à l\'instant.';
  });
  setSyncStatus(syncUrl ? 'ok' : 'off');
  if(syncUrl) setTimeout(flushPendingSync, 250);

  document.getElementById('closeDetailXBtn').addEventListener('click', closeDetailModal);
  document.getElementById('detailWhatsAppBtn').addEventListener('click', ()=>prepareBookingWhatsApp());
 document.getElementById('detailEditBtn').addEventListener('click', ()=>{
  if(agendaDetailId){
    const id = agendaDetailId;
    agendaDetailId = null;
    closeDetailModal();
    editAgendaEvent(id);
    return;
  }

  const id = detailBookingId;
  closeDetailModal();
  if(id) openEditBooking(id);
});
document.getElementById('detailDeleteBtn').addEventListener('click', ()=>{
  if(agendaDetailId){
    const id = agendaDetailId;
    showConfirm('Supprimer ce rendez-vous ?', async ()=>{
      await deleteAgendaEvent(id);
      agendaDetailId = null;
      closeDetailModal();
      renderAgenda();
      renderCalendar();
    });
    return;
  }

  const id = detailBookingId;
  if(!id) return;
  showConfirm('Supprimer cette réservation ?', ()=>{
    bookings = bookings.filter(b=>b.id!==id);
    saveBookings();
    closeDetailModal();
    renderAll();
    if(syncUrl){
      queueBookingDelete(id);
      setSyncStatus('syncing');
      flushPendingSync();
    }
  });
});
  document.getElementById('detailBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='detailBackdrop') closeDetailModal(); });

  document.getElementById('closeStatsXBtn').addEventListener('click', closeStatsModal);
  document.getElementById('statsPrevYear').addEventListener('click', ()=>{ statsYear--; renderApartmentStats(); });
  document.getElementById('statsNextYear').addEventListener('click', ()=>{ statsYear++; renderApartmentStats(); });
  document.getElementById('tabStatsBtn').addEventListener('click', ()=> switchStatsTab('stats'));
  document.getElementById('tabAdvancesBtn').addEventListener('click', ()=> switchStatsTab('advances'));
  document.getElementById('tabServicesGlobalBtn').addEventListener('click', ()=> switchStatsTab('servicesGlobal'));
  document.getElementById('tabCommentBtn').addEventListener('click', ()=> switchStatsTab('comment'));
  
  document.getElementById('addAdvanceBtn').addEventListener('click', addAdvance);
  document.getElementById('addGlobalServiceBtn').addEventListener('click', addGlobalService);
  document.getElementById('saveCommentBtn').addEventListener('click', saveComment);
  attachDateMask(document.getElementById('newAdvanceDate'));
  attachDateMask(document.getElementById('newGlobalServiceDate'));
  // Boutons calendrier sur toutes les dates hors modal réservation (ajoutés dynamiquement)
  document.addEventListener('click', (e)=>{
    const btn = e.target.closest('.date-picker-btn[data-target]');
    if(!btn) return;
    const targetId = btn.getAttribute('data-target');
    if(targetId === 'bkCheckin' || targetId === 'bkCheckout') return; // déjà géré
    e.stopPropagation();
    toggleMiniCalendar(targetId);
  });
  document.getElementById('drawerEyeBtn').addEventListener('click', togglePrivacyMode);
  document.getElementById('statsEyeBtn').addEventListener('click', togglePrivacyMode);
  document.getElementById('annualEyeBtn').addEventListener('click', togglePrivacyMode);

  document.getElementById('guestReviewsBtn').addEventListener('click',openGuestReviewsManager);
  document.getElementById('annualRecapBtn').addEventListener('click', ()=>{ closeDrawer(); openAnnualRecap(); });
  document.getElementById('myProfileBtn').addEventListener('click', ()=>{ closeDrawer(); openMyProfileModal(); });
  document.getElementById('closeMyProfileXBtn').addEventListener('click', closeMyProfileModal);
  document.getElementById('myProfileBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='myProfileBackdrop') closeMyProfileModal(); });
  document.getElementById('profileTvaStatus').addEventListener('change', (e)=>{
    document.getElementById('profileTvaRateField').style.display = e.target.value==='oui' ? '' : 'none';
  });
  attachPhoneMask(document.getElementById('profilePhone'));
  document.getElementById('saveMyProfileBtn').addEventListener('click', ()=>{
    const profile = {
      name: document.getElementById('profileName').value.trim(),
      company: document.getElementById('profileCompany').value.trim(),
      legalForm: document.getElementById('profileLegalForm').value,
      address: document.getElementById('profileAddress').value.trim(),
      phone: document.getElementById('profilePhone').value.trim(),
      email: document.getElementById('profileEmail').value.trim(),
      siret: document.getElementById('profileSiret').value.trim(),
      ape: document.getElementById('profileApe').value.trim(),
      tva: document.getElementById('profileTva').value.trim(),
      rcs: document.getElementById('profileRcs').value.trim(),
      paymentDelay: document.getElementById('profilePaymentDelay').value,
      paymentMethod: document.getElementById('profilePaymentMethod').value,
      iban: document.getElementById('profileIban').value.trim(),
      tvaStatus: document.getElementById('profileTvaStatus').value,
      tvaRate: document.getElementById('profileTvaRate').value.trim(),
      legal: document.getElementById('profileLegal').value.trim(),
    };
    saveMyProfile(profile);
    const msg = document.getElementById('profileSavedMsg');
    msg.style.display = 'block';
    setTimeout(()=> msg.style.display='none', 2000);
  });
  document.getElementById('closeMonthlyRecapXBtn').addEventListener('click', closeMonthlyRecap);
  document.getElementById('monthlyRecapEyeBtn').addEventListener('click', togglePrivacyMode);
  document.getElementById('monthlyRecapBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='monthlyRecapBackdrop') closeMonthlyRecap(); });
  document.getElementById('closeAdvancesRecapXBtn').addEventListener('click', closeAdvancesRecap);
  document.getElementById('advancesRecapEyeBtn').addEventListener('click', togglePrivacyMode);
  document.getElementById('advancesRecapBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='advancesRecapBackdrop') closeAdvancesRecap(); });
  document.getElementById('closeAnnualXBtn').addEventListener('click', closeAnnualRecap);
  document.getElementById('annualPrevYear').addEventListener('click', ()=>{ annualYear--; renderAnnualRecap(); });
  document.getElementById('annualNextYear').addEventListener('click', ()=>{ annualYear++; renderAnnualRecap(); });

  // status filter options populate
  const filterStatus = document.getElementById('filterStatus');
  filterStatus.innerHTML = '<option value="">Tous les statuts</option>' + STATUSES.map(s=>`<option value="${s.key}">${s.label}</option>`).join('');
  const filterSource = document.getElementById('filterSource');
  filterSource.innerHTML = '<option value="">Toutes les origines</option>' + SOURCES.map(s=>`<option value="${s.key}">${s.label}</option>`).join('');

  // close modals on backdrop click / escape
  document.getElementById('modalBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='modalBackdrop') closeBookingModal(); });
  document.getElementById('apartmentsBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='apartmentsBackdrop') closeApartmentsModal(); });
  document.getElementById('syncBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='syncBackdrop') closeSyncModal(); });
  document.getElementById('statsBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='statsBackdrop') closeStatsModal(); });
  document.getElementById('annualBackdrop').addEventListener('click', (e)=>{ if(e.target.id==='annualBackdrop') closeAnnualRecap(); });
  document.addEventListener('keydown', (e)=>{
    if(e.key==='Escape'){ closeBookingModal(); closeApartmentsModal(); closeSyncModal(); closeStatsModal(); closeAnnualRecap(); closeAdvancesRecap(); closeMonthlyRecap(); closeMyProfileModal(); closeBackupModal(); closeDrawer(); closeDetailModal(); closeAllMiniCalendars(); }
  });
}
// ===== AGENDA : données et synchronisation =====
let agendaEvents = [];
let agendaPendingOps = [];

// Calculer les clés à chaque accès : LS_PREFIX change lors d'un changement de compte.
function agendaStorageKey(){ return LS_PREFIX + 'agendaEvents'; }
function agendaQueueKey(){ return LS_PREFIX + 'agendaPendingOps'; }
const AGENDA_COLOR_DEFAULTS = {personnel:'#8064A2',menage:'#26966D',maintenance:'#D17A27',proprietaire:'#3478B8',administratif:'#777777'};
const AGENDA_CATEGORY_LABELS = {personnel:'Personnel',menage:'Ménage',maintenance:'Maintenance',proprietaire:'Propriétaire',administratif:'Administratif'};
let agendaColorOverrides = {};
function getAgendaColors(){ return Object.assign({}, AGENDA_COLOR_DEFAULTS, agendaColorOverrides); }
function agendaTextColor(hex){
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex||''));
  if(!m) return '#fff';
  const n = parseInt(m[1],16), r=(n>>16)&255, g=(n>>8)&255, b=n&255;
  return (0.299*r + 0.587*g + 0.114*b) > 170 ? '#1d1d1d' : '#fff';
}
function readAgendaColorsLocal(){
  try{ agendaColorOverrides = JSON.parse(localStorage.getItem(LS_PREFIX+'agendaColors')||'{}') || {}; }
  catch(e){ agendaColorOverrides = {}; }
}
async function loadAgendaColors(){
  readAgendaColorsLocal();
  let dirty = false;
  try{ dirty = localStorage.getItem(LS_PREFIX+'agendaColorsDirty') === '1'; }catch(e){ reportNonFatalError(e); }
  if(dirty){ saveAgendaColors(); return; } // une modification locale n'a pas encore été envoyée
  try{
    const d = await sbCall({action:'get', key:'agendaColors'});
    if(d && d.ok && d.value){
      const v = JSON.parse(d.value);
      if(v && typeof v === 'object'){
        agendaColorOverrides = v;
        try{ localStorage.setItem(LS_PREFIX+'agendaColors', JSON.stringify(v)); }catch(e){ reportNonFatalError(e); }
      }
    }
  }catch(e){ console.warn('Couleurs de l’agenda : lecture impossible.', e); }
}
async function saveAgendaColors(){
  try{
    localStorage.setItem(LS_PREFIX+'agendaColors', JSON.stringify(agendaColorOverrides));
    localStorage.setItem(LS_PREFIX+'agendaColorsDirty', '1');
  }catch(e){ reportNonFatalError(e); }
  try{
    const d = await sbCall({action:'set_key', key:'agendaColors', value:JSON.stringify(agendaColorOverrides)});
    if(d && d.ok){ try{ localStorage.removeItem(LS_PREFIX+'agendaColorsDirty'); }catch(e){ reportNonFatalError(e); } return true; }
  }catch(e){ reportNonFatalError(e); }
  return false;
}
async function commitAgendaColors(){
  const st = document.getElementById('agendaColorsStatus');
  if(st) st.textContent = 'Enregistrement…';
  renderCalendar(); renderAgenda();
  const ok = await saveAgendaColors();
  if(st) st.textContent = ok ? '✅ Couleurs enregistrées.' : '⚠️ Gardées sur cet appareil, envoi à Supabase en attente.';
}
function renderAgendaColorEditor(){
  const grid = document.getElementById('agendaColorsGrid');
  if(!grid) return;
  const colors = getAgendaColors();
  grid.innerHTML = '';
  Object.keys(AGENDA_COLOR_DEFAULTS).forEach(cat=>{
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:10px;margin:8px 0;';
    const input = document.createElement('input');
    input.type = 'color'; input.value = colors[cat];
    input.style.cssText = 'width:48px;height:40px;padding:0;border:1px solid var(--line);border-radius:6px;background:none;flex:0 0 auto;';
    input.setAttribute('aria-label','Couleur '+AGENDA_CATEGORY_LABELS[cat]);
    const label = document.createElement('span'); label.style.flex = '1'; label.textContent = AGENDA_CATEGORY_LABELS[cat];
    const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'btn'; reset.textContent = 'Défaut';
    input.addEventListener('input',()=>{ agendaColorOverrides[cat] = input.value; renderCalendar(); });
    input.addEventListener('change',()=>{ agendaColorOverrides[cat] = input.value; commitAgendaColors(); });
    reset.addEventListener('click',()=>{ delete agendaColorOverrides[cat]; input.value = AGENDA_COLOR_DEFAULTS[cat]; commitAgendaColors(); });
    row.append(input,label,reset);
    grid.appendChild(row);
  });
}

function readAgendaLocal(){
  try {
    return JSON.parse(localStorage.getItem(agendaStorageKey()) || '[]');
  } catch(e) {
    return [];
  }
}

function saveAgendaLocal(){
  try {
    localStorage.setItem(agendaStorageKey(), JSON.stringify(agendaEvents));
  } catch(e){ reportNonFatalError(e); }
}

function readAgendaQueue(){
  try {
    return JSON.parse(localStorage.getItem(agendaQueueKey()) || '[]');
  } catch(e) {
    return [];
  }
}

function writeAgendaQueue(){
  try {
    if(agendaPendingOps.length){
      localStorage.setItem(agendaQueueKey(), JSON.stringify(agendaPendingOps));
    } else {
      localStorage.removeItem(agendaQueueKey());
    }
  } catch(e){ reportNonFatalError(e); }
}

async function loadAgendaEvents(){
  agendaEvents = readAgendaLocal();

  try {
    const rows = await sbRest(
      'GET',
      'agenda_events?select=*&order=start_at.asc'
    );

    if(Array.isArray(rows)){
      // Le distant sert de base, mais les opérations locales non envoyées
      // restent prioritaires tant qu'elles sont présentes dans la file.
      const merged = new Map(rows.filter(e=>e && e.id).map(e=>[String(e.id),e]));
      const pending = readAgendaQueue();
      pending.forEach(op=>{
        const id = String(op && op.id || '');
        if(!id) return;
        if(op.type === 'delete'){
          merged.delete(id);
        } else if(op.type === 'upsert' && op.event){
          merged.set(id,op.event);
        }
      });
      agendaEvents = Array.from(merged.values()).sort((a,b)=>
        String(a.start_at||'').localeCompare(String(b.start_at||''))
      );
      saveAgendaLocal();
    }
  } catch(e) {
    console.warn('Agenda disponible hors ligne.', e);
  }

  return agendaEvents;
}

let agendaSyncInProgress = false;

async function saveAgendaEvent(event){
  const item = Object.assign({}, event);
  if(!item.id) item.id = crypto.randomUUID();

  const index = agendaEvents.findIndex(e => e.id === item.id);
  if(index >= 0) agendaEvents[index] = item;
  else agendaEvents.push(item);

  saveAgendaLocal();

  // Mettre en file avant l'envoi : une coupure ou une modification concurrente
  // ne peut ainsi faire disparaître la dernière version enregistrée.
  agendaPendingOps = agendaPendingOps.filter(op => op.id !== item.id);
  agendaPendingOps.push({opId:crypto.randomUUID(),type:'upsert',id:item.id,event:item});
  writeAgendaQueue();
  await syncAgendaPending(false);

  return item;
}

async function deleteAgendaEvent(id){
  agendaEvents = agendaEvents.filter(e => e.id !== id);
  saveAgendaLocal();

  agendaPendingOps = agendaPendingOps.filter(op => op.id !== id);
  agendaPendingOps.push({opId:crypto.randomUUID(),type:'delete',id:id});
  writeAgendaQueue();
  await syncAgendaPending(false);
}

async function syncAgendaPending(refreshRemote=true){
  if(agendaSyncInProgress) return;
  agendaSyncInProgress = true;
  let syncFailed = false;
  try {
    const queue = readAgendaQueue();
    for(const op of queue){
      try {
        if(op.type === 'upsert'){
          const exists = await sbRest(
            'GET',
            'agenda_events?id=eq.' + encodeURIComponent(op.id) + '&select=id'
          );

          if(Array.isArray(exists) && exists.length){
            await sbRest('PATCH', 'agenda_events?id=eq.' + encodeURIComponent(op.id), op.event);
          } else {
            await sbRest('POST', 'agenda_events', op.event);
          }
        } else if(op.type === 'delete'){
          await sbRest('DELETE', 'agenda_events?id=eq.' + encodeURIComponent(op.id));
        }

        // Ne retirer que cette version précise : une modification plus récente
        // du même rendez-vous reste dans la file pour le prochain passage.
        const latestQueue = readAgendaQueue();
        agendaPendingOps = latestQueue.filter(item => {
          if(op.opId) return item.opId !== op.opId;
          return JSON.stringify(item) !== JSON.stringify(op);
        });
        writeAgendaQueue();
      } catch(e) {
        console.warn('Synchronisation agenda reportée.', e);
        syncFailed = true;
        break;
      }
    }
  } finally {
    agendaSyncInProgress = false;
  }

  if(refreshRemote) await loadAgendaEvents();
  // Une nouvelle modification peut avoir été ajoutée pendant l'envoi du lot.
  // On relance uniquement après un lot réussi pour éviter une boucle en cas de panne réseau.
  if(!syncFailed && readAgendaQueue().length){
    setTimeout(()=>syncAgendaPending(false),150);
  }
}
// ===== COMMANDES DE L'AGENDA =====
let editingAgendaId = null;

function updateAgendaCleaningFields(){
  const isCleaning=document.getElementById('agendaCategory').value==='menage';
  const endDateField=document.getElementById('agendaEndDateField');
  const endTimeField=document.getElementById('agendaEndTimeField');
  const hint=document.getElementById('agendaCleaningEndHint');
  if(endDateField) endDateField.hidden=isCleaning;
  if(endTimeField) endTimeField.hidden=isCleaning;
  if(!hint) return;
  hint.style.display=isCleaning?'block':'none';
  if(!isCleaning){hint.textContent='';return;}
  const apt=apartments.find(a=>a.id===document.getElementById('agendaApartment').value);
  const minutes=apt && Number(apt.cleaningDurationMinutes);
  if(!apt){hint.textContent='Choisis le logement pour calculer automatiquement la fin du ménage.';return;}
  if(!Number.isInteger(minutes)||minutes<=0){hint.textContent='La durée du ménage n’est pas renseignée pour ce logement. Ajoute-la dans les paramètres du logement.';return;}
  const date=document.getElementById('agendaStartDate').value;
  const time=document.getElementById('agendaStartTime').value;
  const m=date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(!m||!time){hint.textContent='Indique la date et l’heure de début pour calculer la fin ('+minutes+' min).';return;}
  const start=new Date(Number(m[3]),Number(m[2])-1,Number(m[1]),Number(time.slice(0,2)),Number(time.slice(3,5)));
  const end=new Date(start.getTime()+minutes*60000);
  hint.textContent='Fin prévue automatiquement : '+end.toLocaleDateString('fr-FR')+' à '+end.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})+' ('+minutes+' min)';
}

function agendaDateValue(value){
  const d = value ? new Date(value) : new Date();
  const pad = n => String(n).padStart(2,'0');
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+
    'T'+pad(d.getHours())+':'+pad(d.getMinutes());
}

function renderAgenda(){
  const list = document.getElementById('agendaEventsList');
  if(!list) return;

  const now = new Date();

  const sorted = [...agendaEvents]
    .filter(ev => ev.start_at && new Date(ev.start_at) >= now)
    .sort((a,b)=>new Date(a.start_at)-new Date(b.start_at));

  if(!sorted.length){
    list.innerHTML = `
      <div style="text-align:center;padding:30px 15px;color:var(--ink-faint);">
        <div style="font-size:32px;margin-bottom:10px;">📅</div>
        <strong>Aucun rendez-vous à venir</strong>
        <p>Ajoutez votre prochain rendez-vous.</p>
      </div>`;
    return;
  }

  const categories = getAgendaColors();

  list.innerHTML = sorted.map(ev=>{
    const apt = apartments.find(a=>a.id===ev.apartment_id);
    const start = new Date(ev.start_at);
    const date = start.toLocaleDateString('fr-FR',{
      weekday:'long',day:'numeric',month:'long',year:'numeric'
    });
    const heure = start.toLocaleTimeString('fr-FR',{
      hour:'2-digit',minute:'2-digit'
    });
    const couleur = categories[ev.category] || '#8064A2';

    return `
      <div style="background:var(--surface,#fff);border:1px solid var(--line);border-radius:12px;padding:15px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <strong style="font-size:15px;">${escapeHtml(ev.title||'Sans titre')}</strong>
          <span style="background:${couleur};color:white;border-radius:20px;padding:4px 10px;font-size:11px;">
            ${escapeHtml(ev.category||'Personnel')}
          </span>
        </div>
        <div style="margin-top:10px;font-size:13px;color:var(--ink);">
          📅 ${escapeHtml(date)} à ${heure}
        </div>
        <div style="margin-top:6px;font-size:13px;color:var(--ink-faint);">
          🏠 ${escapeHtml(apt?apt.name:'Aucun logement')}
        </div>
        ${ev.description ? `<div style="margin-top:10px;font-size:13px;white-space:pre-wrap;">${escapeHtml(ev.description)}</div>` : ''}
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button class="btn" data-agenda-edit="${escapeHtml(ev.id)}">✎ Modifier</button>
          <button class="btn danger" data-agenda-delete="${escapeHtml(ev.id)}">Supprimer</button>
        </div>
      </div>`;
  }).join('');

  list.querySelectorAll('[data-agenda-edit]').forEach(btn=>{
    btn.addEventListener('click',()=>editAgendaEvent(btn.dataset.agendaEdit));
  });

  list.querySelectorAll('[data-agenda-delete]').forEach(btn=>{
    btn.addEventListener('click',async()=>{
      if(await askConfirm('Supprimer ce rendez-vous ?')){
        await deleteAgendaEvent(btn.dataset.agendaDelete);
        renderAgenda();
        renderCalendar();
      }
    });
  });
}

function openAgendaDetail(id){
  // L'affichage d'un détail Agenda ferme aussi l'assistant vocal.
  if(typeof closeVoiceChat === 'function') closeVoiceChat();
  const ev = agendaEvents.find(e=>e.id===id);
  if(!ev) return;

  agendaDetailId = id;
  detailBookingId = null;

  const apt = apartments.find(a=>a.id===ev.apartment_id);
  const start = new Date(ev.start_at);
  const end = ev.end_at ? new Date(ev.end_at) : null;

  const date = start.toLocaleDateString('fr-FR',{
    weekday:'long',day:'numeric',month:'long',year:'numeric'
  });

  const heure = start.toLocaleTimeString('fr-FR',{
    hour:'2-digit',minute:'2-digit'
  });

  const fin = end ? end.toLocaleTimeString('fr-FR',{
    hour:'2-digit',minute:'2-digit'
  }) : '';

  document.getElementById('detailTitle').textContent = 'Rendez-vous';

  document.getElementById('detailContent').innerHTML = `
    <div class="detail-center-header">
      <div class="detail-client-name">${escapeHtml(ev.title||'Rendez-vous')}</div>
      <div class="detail-travelers">📅 ${escapeHtml(date)}</div>
    </div>
    <div class="detail-row"><span class="k">Début</span><span class="v">${heure}</span></div>
    ${fin ? `<div class="detail-row"><span class="k">Fin</span><span class="v">${fin}</span></div>` : ''}
    <div class="detail-row"><span class="k">Catégorie</span><span class="v">${escapeHtml(ev.category||'Personnel')}</span></div>
    <div class="detail-row"><span class="k">Logement</span><span class="v">${escapeHtml(apt?apt.name:'Aucun logement')}</span></div>
    <div class="detail-row"><span class="k">Lieu</span><span class="v">${escapeHtml(ev.location||'—')}</span></div>
    <div class="detail-section-title">Description</div>
    <div style="white-space:pre-wrap;font-size:14px;">${escapeHtml(ev.description||'Aucune description')}</div>
  `;

  openModal('detailBackdrop');
}
function openNewAgendaForDate(iso){
  document.getElementById('agendaBtn').click();
  const p = iso.split('-');
  document.getElementById('agendaStartDate').value = p[2]+'/'+p[1]+'/'+p[0];
}
function editAgendaEvent(id){
  // L'édition d'un événement Agenda ne doit pas laisser le vocal ouvert.
  if(typeof closeVoiceChat === 'function') closeVoiceChat();
  const ev = agendaEvents.find(e=>e.id===id);
  if(!ev) return;
  const apartmentSelect=document.getElementById('agendaApartment');
  apartmentSelect.innerHTML='<option value="">Aucun logement</option>'+apartments.map(a=>`<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)}</option>`).join('');
  document.getElementById('agendaPanel').hidden = false;
document.getElementById('agendaAddBtn').hidden = true;
document.getElementById('agendaEventsList').hidden = true;
  editingAgendaId = id;
  document.getElementById('agendaTitle').value = ev.title||'';
  document.getElementById('agendaDescription').value = ev.description||'';
 const startValue = agendaDateValue(ev.start_at);
const startParts = startValue.slice(0,10).split('-');
document.getElementById('agendaStartDate').value = `${startParts[2]}/${startParts[1]}/${startParts[0]}`;
document.getElementById('agendaStartTime').value = startValue.slice(11,16);

const endValue = ev.end_at ? agendaDateValue(ev.end_at) : '';
if(endValue){
  const endParts = endValue.slice(0,10).split('-');
  document.getElementById('agendaEndDate').value = `${endParts[2]}/${endParts[1]}/${endParts[0]}`;
  document.getElementById('agendaEndTime').value = endValue.slice(11,16);
}else{
  document.getElementById('agendaEndDate').value = '';
  document.getElementById('agendaEndTime').value = '';
}
  document.getElementById('agendaCategory').value = ev.category||'personnel';
  document.getElementById('agendaApartment').value = ev.apartment_id||'';
  document.getElementById('agendaForm').hidden = false;
  updateAgendaCleaningFields();
}

function initAgenda(){
  agendaPendingOps = readAgendaQueue();

  const apartmentSelect = document.getElementById('agendaApartment');
  apartmentSelect.innerHTML = '<option value="">Aucun logement</option>' +
    apartments.map(a=>`<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)}</option>`).join('');

  readAgendaColorsLocal();
  renderAgendaColorEditor();
  const panel = document.getElementById('agendaPanel');
 panel.hidden = true;

document.getElementById('agendaBtn').addEventListener('click',()=>{
  // L'ouverture de l'Agenda ferme complètement l'assistant vocal.
  if(typeof closeVoiceChat === 'function') closeVoiceChat();
  panel.hidden = false;

  document.getElementById('agendaAddBtn').hidden = true;
  document.getElementById('agendaEventsList').hidden = true;

  document.getElementById('agendaAddBtn').click();
});

document.getElementById('agendaCloseBtn').addEventListener('click',()=>{
  _lastModalCloseAt = Date.now();
  panel.hidden = true;
});

panel.addEventListener('click',(e)=>{
  if(e.target === panel) panel.hidden = true;
});

  document.getElementById('agendaAddBtn').addEventListener('click',()=>{
    const apartmentSelect=document.getElementById('agendaApartment');
    apartmentSelect.innerHTML='<option value="">Aucun logement</option>'+apartments.map(a=>`<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)}</option>`).join('');
    editingAgendaId = null;
    document.getElementById('agendaTitle').value = '';
    document.getElementById('agendaDescription').value = '';
    const now = agendaDateValue(new Date());
const [year, month, day] = now.slice(0,10).split('-');
document.getElementById('agendaStartDate').value = `${day}/${month}/${year}`;
document.getElementById('agendaStartTime').value = now.slice(11,16);
    document.getElementById('agendaEndDate').value = '';
document.getElementById('agendaEndTime').value = '';
    document.getElementById('agendaCategory').value = 'personnel';
    document.getElementById('agendaApartment').value = '';
    document.getElementById('agendaForm').hidden = false;
    updateAgendaCleaningFields();
  });

  document.getElementById('agendaCategory').addEventListener('change',updateAgendaCleaningFields);
  document.getElementById('agendaApartment').addEventListener('change',updateAgendaCleaningFields);
  document.getElementById('agendaStartDate').addEventListener('input',updateAgendaCleaningFields);
  document.getElementById('agendaStartTime').addEventListener('input',updateAgendaCleaningFields);

  document.getElementById('agendaCancelBtn').addEventListener('click',()=>{
    // Annuler ferme aussi le panneau : sinon une fenêtre vide restait ouverte.
    _lastModalCloseAt = Date.now();
    document.getElementById('agendaForm').hidden = true;
    editingAgendaId = null;
    panel.hidden = true;
  });

  document.getElementById('agendaSaveBtn').addEventListener('click',async()=>{
    const title = document.getElementById('agendaTitle').value.trim();
    const startDate = document.getElementById('agendaStartDate').value;
const startTime = document.getElementById('agendaStartTime').value;
const endDate = document.getElementById('agendaEndDate').value;
const endTime = document.getElementById('agendaEndTime').value;

const toDateTime = (date, time) => {
  if(!date || !time) return '';
  const m = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(!m) return '';
  return `${m[3]}-${m[2]}-${m[1]}T${time}`;
};

const start = toDateTime(startDate, startTime);
let end = toDateTime(endDate, endTime);
    const category=document.getElementById('agendaCategory').value;
    const apartmentId=document.getElementById('agendaApartment').value || null;
    let finalTitle=title;

    if(!start){
      alert('Indique une date et une heure de début.');
      return;
    }
    if(category==='menage'){
      if(!apartmentId){alert('Choisis le logement pour ce ménage.');return;}
      const apt=apartments.find(a=>a.id===apartmentId);
      const minutes=apt && Number(apt.cleaningDurationMinutes);
      if(!Number.isInteger(minutes)||minutes<=0){alert('La durée du ménage n’est pas renseignée pour ce logement. Ouvre Logements, modifie ce logement et indique sa durée en minutes.');return;}
      const startDateObj=new Date(start);
      if(Number.isNaN(startDateObj.getTime())){alert('La date et l’heure de début ne sont pas valides.');return;}
      end=new Date(startDateObj.getTime()+minutes*60000).toISOString();
      if(!finalTitle) finalTitle='Ménage — '+apt.name;
    }else if(!title){
      alert('Indique un titre pour ce rendez-vous.');
      return;
    }
    if(end && new Date(end)<new Date(start)){
      alert('La date de fin doit être après la date de début.');
      return;
    }

    const event = {      id: editingAgendaId || crypto.randomUUID(),
      title:finalTitle,
      description: document.getElementById('agendaDescription').value.trim(),
      category,
      start_at: new Date(start).toISOString(),
      end_at: end ? new Date(end).toISOString() : null,
      apartment_id: apartmentId,
      all_day: false,
      updated_at: new Date().toISOString()
    };

    const btn = document.getElementById('agendaSaveBtn');
    btn.disabled = true;
    try{
      await saveAgendaEvent(event);
document.getElementById('agendaForm').hidden = true;
editingAgendaId = null;
document.getElementById('agendaPanel').hidden = true;
renderCalendar();
    }catch(e){
      alert('Impossible d’enregistrer le rendez-vous : '+e.message);
    }finally{
      btn.disabled = false;
    }
  });

  window.addEventListener('online',()=>{ if(accountApproved) syncAgendaPending(false); });
  // En ligne : l'agenda est chargé par sbAfterLogin, une fois le compte vérifié.
  if(!navigator.onLine) loadAgendaEvents().then(renderAgenda);
}  
init();
initAgenda();

})();
