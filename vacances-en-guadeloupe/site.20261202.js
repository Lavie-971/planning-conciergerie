
const SB_URL='https://pezxvjollptmwmadykfk.supabase.co';
const SB_KEY='sb_publishable_18iXDJZ_uUphC2DeZA60wQ__cZTIiC_';
const BASE_URL='https://lavie-971.github.io/planning-conciergerie/vacances-en-guadeloupe/';
const BOOKING_API=SB_URL+'/functions/v1/public-booking-requests';
// Cloudflare Turnstile public site key. Fill after creating the free widget in Cloudflare.
const TURNSTILE_SITE_KEY='';
const $=id=>document.getElementById(id);
// Initialisation prioritaire de l’espace propriétaire : ne dépend pas du routeur exécuté en fin de fichier.
if(/^#admin(?:\/|$)/i.test(location.hash||'')||new URLSearchParams(location.search).get('espace')==='proprietaire'){
 const publicRoot=$('publicApp'),adminRoot=$('adminApp');
 if(publicRoot)publicRoot.style.display='none';
 if(adminRoot)adminRoot.style.display='block';
 // Ne pas afficher le formulaire avant la vérification de la session : le routeur affichera
 // soit l'espace propriétaire, soit le formulaire de connexion une fois la restauration terminée.
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function cleanEditorMarkup(html){const template=document.createElement('template');template.innerHTML=String(html??'');template.content.querySelectorAll('.custom-drag-handle,.custom-delete-handle,.custom-resize-handle').forEach(node=>node.remove());const parents=[template.content,...template.content.querySelectorAll('*')];parents.forEach(parent=>{let node=parent.lastChild;while(node&&node.nodeType===3&&!node.nodeValue.trim())node=node.previousSibling;while(node&&node.nodeType===1&&node.tagName==='SPAN'&&!node.children.length&&/^[✥✕×]$/.test(node.textContent.trim())){const previous=node.previousSibling;node.remove();node=previous;while(node&&node.nodeType===3&&!node.nodeValue.trim())node=node.previousSibling;}});return template.innerHTML;}
const PLANNING_SESSION_KEY='conciergerie_sb_session';
const PLANNING_URL='https://lavie-971.github.io/planning-conciergerie/';
let ownerAccessMessage='';
 let session=null,currentSite=null,currentUser=null,currentProfile=null,activePreviewSite=null,bookingDatesAvailable=false,bookingAvailabilityRanges=[];
let ownerRestorePromise=null,ownerSessionReady=false;
let siteImageUrlCache={};
function restoreOwnerSession(){
 if(ownerRestorePromise)return ownerRestorePromise;
 ownerRestorePromise=(async()=>{
  ownerAccessMessage='';
  try{
   const raw=localStorage.getItem(PLANNING_SESSION_KEY);
   if(!raw){session=null;currentUser=null;currentProfile=null;currentSite=null;return;}
   let saved=JSON.parse(raw);
   if(!saved?.user?.id||!saved?.refresh_token)throw new Error('Session Planning introuvable ou invalide.');
   if(Number(saved.expires_at||0)<=Math.floor(Date.now()/1000)+60){
    const rr=await fetch(SB_URL+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:saved.refresh_token})});
    const renewed=await rr.json();
    if(!rr.ok||!renewed.access_token)throw new Error('Votre session Planning a expiré. Reconnectez-vous à Planning Conciergerie.');
    saved={access_token:renewed.access_token,refresh_token:renewed.refresh_token||saved.refresh_token,expires_at:renewed.expires_at||(Math.floor(Date.now()/1000)+(renewed.expires_in||3600)),user:{id:renewed.user?.id||saved.user.id,email:renewed.user?.email||saved.user.email}};
    localStorage.setItem(PLANNING_SESSION_KEY,JSON.stringify(saved));
   }
   session=saved;currentUser=saved.user;
   const profiles=await api('user_profiles?select=role,status,full_name&user_id=eq.'+encodeURIComponent(currentUser.id));
   const profile=profiles[0];
   if(!profile||profile.status!=='approved'){
    currentProfile=null;currentSite=null;
    ownerAccessMessage='Votre compte Planning Conciergerie ne dispose pas encore de l’autorisation nécessaire pour gérer un site.';
    return;
   }
   currentProfile=profile;
   const sites=await api('public_owner_sites?select=*&user_id=eq.'+encodeURIComponent(currentUser.id));
   currentSite=sites[0]||null;
   if(!currentSite)ownerAccessMessage='Aucun espace propriétaire n’est encore associé à ce compte Planning Conciergerie.';
  }catch(e){
   session=null;currentUser=null;currentProfile=null;currentSite=null;
   ownerAccessMessage=String(e?.message||'Impossible de vérifier votre connexion Planning Conciergerie.');
  }
 })();
 return ownerRestorePromise.finally(()=>{ownerRestorePromise=null;});
}
let bookingCalendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1),bookingCalendarLoading=false,bookingRules={min_notice_days:0,min_nights:1,max_nights:null,contract_end_date:null};
async function api(path,method='GET',body=null){
 const headers={'apikey':SB_KEY,'Content-Type':'application/json'};
 if(session?.access_token)headers.Authorization='Bearer '+session.access_token;
 const r=await fetch(SB_URL+'/rest/v1/'+path,{method,headers,body:body?JSON.stringify(body):undefined});
 const txt=await r.text();if(!r.ok)throw new Error('Erreur '+r.status+' : '+txt.slice(0,180));return txt?JSON.parse(txt):null;
}
function siteImageCacheStorageKey(siteSlug,preview){
  return 'planning_site_images_v2:'+String(siteSlug||'')+':'+(preview?(currentUser?.id||'owner'):'public');
}
function siteImageCacheStorage(preview){
  // Public signed URLs can be reused across tabs until expiry; private preview stays session-scoped.
  return preview?sessionStorage:localStorage;
}
let sitePhotoOptimizationPromise=null;
async function autoOptimizeExistingSitePhotos(){
 const siteSlug=currentSite?.site_slug,userId=currentUser?.id,accessToken=session?.access_token;
 if(!siteSlug||!userId||!accessToken)return;
 const marker='planning_site_photo_optimization_done:'+userId+':'+siteSlug;
 try{if(sessionStorage.getItem(marker)==='1')return;}catch(_){}
 if(sitePhotoOptimizationPromise)return sitePhotoOptimizationPromise;
 sitePhotoOptimizationPromise=(async()=>{
  let processed=[],done=false;
  try{
   while(!done){
    const response=await fetch(SB_URL+'/functions/v1/resolve-site-images',{
     method:'POST',
     headers:{apikey:SB_KEY,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
     body:JSON.stringify({site_slug:siteSlug,preview:true,optimize_existing:true,processed_paths:processed})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'Échec de l’optimisation automatique des photos.');
    processed=data.processed_paths||processed;
    done=data.done===true;
    if(!done)await new Promise(resolve=>setTimeout(resolve,300));
   }
   try{
    sessionStorage.removeItem(siteImageCacheStorageKey(siteSlug,true));
    sessionStorage.setItem(marker,'1');
   }catch(_){}
  }catch(error){
   // L’espace propriétaire reste utilisable : une prochaine ouverture relancera l’optimisation.
   console.warn('Optimisation automatique des photos interrompue :',error);
  }finally{
   sitePhotoOptimizationPromise=null;
  }
 })();
 return sitePhotoOptimizationPromise;
}
function persistSiteImageCache(siteSlug=currentSlug(),preview=new URLSearchParams(location.search).get('preview')==='1',expiresIn=3600){
  try{
    siteImageCacheStorage(preview).setItem(siteImageCacheStorageKey(siteSlug,preview),JSON.stringify({
      expiresAt:Date.now()+Math.max(60,Number(expiresIn)||3600)*1000-5*60*1000,
      images:siteImageUrlCache
    }));
  }catch(_){}
}
async function refreshSiteImageUrls(siteSlug,preview=false){
  const cacheKey=siteImageCacheStorageKey(siteSlug,preview);
  try{
    const saved=JSON.parse(siteImageCacheStorage(preview).getItem(cacheKey)||'null');
    if(saved&&saved.expiresAt>Date.now()&&saved.images&&typeof saved.images==='object'){
      siteImageUrlCache=saved.images;
      return;
    }
  }catch(_){}
  const headers={'apikey':SB_KEY,'Content-Type':'application/json'};
  if(preview&&session?.access_token)headers.Authorization='Bearer '+session.access_token;
  const response=await fetch(SB_URL+'/functions/v1/resolve-site-images',{method:'POST',headers,body:JSON.stringify({site_slug:siteSlug,preview})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(payload.error||'Impossible de charger les photos sécurisées.');
  siteImageUrlCache=payload.images||{};
  persistSiteImageCache(siteSlug,preview,payload.expires_in||3600);
}
function applyListingPhotoCrop(img,crop){const frame=img.parentElement;if(!frame||!img.naturalWidth||!img.naturalHeight)return;const w=frame.clientWidth,h=frame.clientHeight;if(!w||!h)return;const contain=Math.min(w/img.naturalWidth,h/img.naturalHeight),cover=Math.max(w/img.naturalWidth,h/img.naturalHeight),factor=(cover/contain)*Number(crop.z??1),x=Number(crop.x??50),y=Number(crop.y??50);img.style.objectFit='contain';img.style.objectPosition='50% 50%';img.style.transform='translate('+((50-x)*(factor-1))+'%, '+((50-y)*(factor-1))+'%) scale('+factor+')';}
function siteImageUrl(ref){
 const value=String(ref||'');
 if(value.startsWith('private:'))return siteImageUrlCache[value]||'';
 return value;
}
async function createOwnerSignedImage(path){
 const response=await fetch(SB_URL+'/storage/v1/object/sign/site-images-private/'+path.split('/').map(encodeURIComponent).join('/'),{
  method:'POST',headers:{apikey:SB_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600})
 });
 const data=await response.json().catch(()=>({}));
 if(!response.ok||!data.signedURL)throw new Error('Impossible de préparer l’aperçu privé de cette photo.');
 const url=data.signedURL.startsWith('http')?data.signedURL:SB_URL+'/storage/v1'+(data.signedURL.startsWith('/')?data.signedURL:'/'+data.signedURL);
 siteImageUrlCache['private:'+path]=url;
 // Invalider le cache persistant : après embellissement, l'ancienne liste de photos signées ne contient pas ce nouveau fichier.
 try{siteImageCacheStorage(new URLSearchParams(location.search).get('preview')==='1').removeItem(siteImageCacheStorageKey(currentSlug(),new URLSearchParams(location.search).get('preview')==='1'));}catch(_){}
 return url;
}
async function patchSiteTexts(site,patch,removeKeys=[]){
 if(!site?.site_slug||!currentUser?.id)throw new Error('Site ou session propriétaire introuvable.');
 const saved=await api('rpc/merge_owner_site_texts','POST',{p_site_slug:site.site_slug,p_patch:patch||{},p_remove_keys:removeKeys});
 if(!saved||typeof saved!=='object')throw new Error('La base n’a pas confirmé la sauvegarde des personnalisations.');
 site.site_texts=saved;if(currentSite?.site_slug===site.site_slug)currentSite.site_texts=saved;if(activePreviewSite?.site_slug===site.site_slug)activePreviewSite.site_texts=saved;return saved;
}
function currentSlug(){return new URLSearchParams(location.search).get('site')||'vacances-en-guadeloupe'}
function originalElementKey(el){
 if(el.dataset.siteEditKey)return 'text:'+el.dataset.siteEditKey;
 if(el.dataset.previewPhoto)return 'photo:'+el.dataset.previewPhoto;
 return '';
}
async function saveOriginalElementLayout(el,layout){
 const site=activePreviewSite;if(!site||!currentUser?.id)return;
 const key=originalElementKey(el);if(!key)return;
 await patchSiteTexts(site,{element_layouts:{[key]:layout}});
}
function applyOriginalElementLayout(el){
 const key=originalElementKey(el),layout=activePreviewSite?.site_texts?.element_layouts?.[key];if(!layout)return;
 el.style.translate=(Number(layout.x)||0)+'px '+(Number(layout.y)||0)+'px';
 if(Number(layout.width)>0)el.style.width=layout.width+'px';
 if(Number(layout.height)>0)el.style.height=layout.height+'px';
}
function addOriginalElementHandles(el){
 if(!el||el.hasAttribute('data-site-edit-key')||el.hasAttribute('data-site-symbol-key')||!originalElementKey(el)||el.querySelector(':scope > .custom-drag-handle'))return;
 const make=(cls,title,symbol)=>{const x=document.createElement('span');x.className=cls;x.contentEditable='false';x.title=title;x.textContent=symbol;el.appendChild(x);return x;};
 const drag=make('custom-drag-handle','Déplacer le bloc','✥');
 const del=make('custom-delete-handle','Supprimer ce bloc','✕');
 const resize=make('custom-resize-handle','Redimensionner le bloc','');
 drag.addEventListener('pointerdown',e=>{
  e.preventDefault();e.stopPropagation();
  const r=el.getBoundingClientRect(),sx=e.clientX,sy=e.clientY;
  const old=activePreviewSite?.site_texts?.element_layouts?.[originalElementKey(el)]||{};
  const x=Number(old.x)||0,y=Number(old.y)||0;
  const move=ev=>{el.style.translate=(x+ev.clientX-sx)+'px '+(y+ev.clientY-sy)+'px';};
  const up=async()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);try{await saveOriginalElementLayout(el,{...old,x:parseFloat(el.style.translate.split(' ')[0])||0,y:parseFloat(el.style.translate.split(' ')[1])||0});}catch(err){alert('Impossible d’enregistrer le déplacement : '+err.message);}};
  document.addEventListener('pointermove',move);document.addEventListener('pointerup',up,{once:true});document.addEventListener('pointercancel',up,{once:true});
 });
 resize.addEventListener('pointerdown',e=>{
  e.preventDefault();e.stopPropagation();
  const r=el.getBoundingClientRect(),sx=e.clientX,sy=e.clientY,sw=r.width,sh=r.height;
  const old=activePreviewSite?.site_texts?.element_layouts?.[originalElementKey(el)]||{};
  const move=ev=>{el.style.width=Math.max(60,sw+ev.clientX-sx)+'px';el.style.height=Math.max(35,sh+ev.clientY-sy)+'px';};
  const up=async()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);try{await saveOriginalElementLayout(el,{...old,width:parseFloat(el.style.width),height:parseFloat(el.style.height)});}catch(err){alert('Impossible d’enregistrer les dimensions : '+err.message);}};
  document.addEventListener('pointermove',move);document.addEventListener('pointerup',up,{once:true});document.addEventListener('pointercancel',up,{once:true});
 });
 del.addEventListener('pointerdown',e=>e.stopPropagation());
 del.addEventListener('click',async e=>{
  e.preventDefault();e.stopPropagation();if(!confirm('Supprimer cet élément de la page ?'))return;
  try{const site=activePreviewSite;
   const key=el.dataset.siteEditKey?el.dataset.siteEditKey:(el.dataset.previewPhoto==='hero'?'hero_photo':'presentation_photo');
   await patchSiteTexts(site,{[key+'_hidden']:true});el.style.display='none';
  }catch(err){alert('Impossible de supprimer cet élément : '+err.message);}
 });
 const ar=el.parentElement?.getBoundingClientRect();if(ar&&el.getBoundingClientRect().top-ar.top<30){drag.classList.add('handles-in');del.classList.add('handles-in');}
}
function closeOriginalElementHandles(){
 document.querySelectorAll('[data-site-edit-key],[data-site-symbol-key],[data-preview-photo]').forEach(node=>{
  node.classList.remove('custom-block-selected');
  node.querySelectorAll(':scope > .custom-drag-handle,:scope > .custom-delete-handle,:scope > .custom-resize-handle').forEach(handle=>{
   if(node.hasAttribute('data-site-edit-key')||node.hasAttribute('data-site-symbol-key'))handle.remove();
   else{handle.style.display='';handle.style.visibility='';handle.style.opacity='';handle.style.pointerEvents='';}
  });
 });
}
function showOriginalElementHandles(el){
 closeOriginalElementHandles();
 if(!el||el.hasAttribute('data-site-edit-key')||el.hasAttribute('data-site-symbol-key'))return;
 addOriginalElementHandles(el);
 el.classList.add('custom-block-selected');
}

const originalHandlesStyle=document.createElement('style');
originalHandlesStyle.textContent='.custom-drag-handle,.custom-delete-handle,.custom-resize-handle{position:absolute;z-index:25;width:30px;height:28px;display:none;align-items:center;justify-content:center;font:700 15px Arial,sans-serif;touch-action:none;user-select:none}.custom-drag-handle,.custom-delete-handle{top:0}.custom-drag-handle{left:0;background:#d5a64c;color:#173f36;cursor:grab;border-radius:8px 0 0 8px}.custom-delete-handle{right:0;background:#b83a3a;color:#fff;cursor:pointer;border-radius:0 8px 8px 0}.custom-resize-handle{right:0;bottom:0;background:#2878b8;color:#fff;cursor:nwse-resize;border-radius:7px 0 0 0}.custom-resize-handle::after{content:"↘";display:block;color:#fff;font:700 18px/1 Arial,sans-serif;line-height:1;pointer-events:none}body.private-preview-editing [data-site-edit-key],body.private-preview-editing [data-preview-photo]{position:relative}body.private-preview-editing [data-site-edit-key]:hover>.custom-drag-handle,body.private-preview-editing [data-site-edit-key]:hover>.custom-delete-handle,body.private-preview-editing [data-site-edit-key]:hover>.custom-resize-handle,body.private-preview-editing [data-preview-photo]:hover>.custom-drag-handle,body.private-preview-editing [data-preview-photo]:hover>.custom-delete-handle,body.private-preview-editing [data-preview-photo]:hover>.custom-resize-handle,body.private-preview-editing [data-site-edit-key].custom-block-selected>.custom-drag-handle,body.private-preview-editing [data-site-edit-key].custom-block-selected>.custom-delete-handle,body.private-preview-editing [data-site-edit-key].custom-block-selected>.custom-resize-handle,body.private-preview-editing [data-preview-photo].custom-block-selected>.custom-drag-handle,body.private-preview-editing [data-preview-photo].custom-block-selected>.custom-delete-handle,body.private-preview-editing [data-preview-photo].custom-block-selected>.custom-resize-handle{display:flex}';
document.head.appendChild(originalHandlesStyle);

function enableIndividualTextEditing(site){
 if(document.body.dataset.previewModuleHoverReady!=='1'){
  document.body.dataset.previewModuleHoverReady='1';
  let hoveredModule=null,selectedModule=null;
  const moduleFor=target=>{const editable=target.closest('[data-site-edit-key],[data-site-symbol-key],[data-preview-photo]');if(!editable)return null;if(editable.hasAttribute('data-preview-photo'))return editable.dataset.previewPhoto==='hero'?editable:editable.closest('.experience')||editable;return editable;};
  document.addEventListener('pointerover',e=>{const next=moduleFor(e.target);if(!next||next===hoveredModule||next.contains(e.relatedTarget))return;hoveredModule?.classList.remove('preview-module-hover');hoveredModule=next;if(hoveredModule!==selectedModule)hoveredModule.classList.add('preview-module-hover');});
  document.addEventListener('pointerout',e=>{if(!hoveredModule||hoveredModule.contains(e.relatedTarget))return;if(hoveredModule!==selectedModule)hoveredModule.classList.remove('preview-module-hover');hoveredModule=null;});
  document.addEventListener('click',e=>{if(e.target.closest('#originalElementHandles'))return;if(e.target.closest('#individualTextToolbar,#previewPhotoPicker,#previewReturnOwner,.preview-edit-dialog'))return;const next=moduleFor(e.target);if(selectedModule&&selectedModule!==next)selectedModule.classList.remove('preview-module-selected');selectedModule=next;if(selectedModule){selectedModule.classList.add('preview-module-selected');selectedModule.classList.remove('preview-module-hover');const editable=e.target.closest('[data-site-edit-key],[data-preview-photo]');if(editable?.hasAttribute('data-preview-photo'))showOriginalElementHandles(editable);else closeOriginalElementHandles();}else{closeOriginalElementHandles();}},{capture:true});
 }
 const fields={navListings:['nav_listings','Menu — Nos logements'],navDestination:['nav_destination','Menu — La Guadeloupe'],navContact:['nav_contact','Menu — Nous contacter'],heroEyebrow:['hero_eyebrow','Accueil — petit titre'],heroTitle:['hero_title','Accueil — grand titre'],heroText:['hero_text','Accueil — texte'],heroCta:['hero_cta','Accueil — bouton principal'],heroSecondaryCta:['hero_secondary_cta','Accueil — bouton secondaire'],introEyebrow:['intro_eyebrow','Présentation — petit titre'],introTitle:['intro_title','Présentation — titre'],introText:['intro_text','Présentation — texte'],catalogEyebrow:['catalog_eyebrow','Logements — petit titre'],catalogTitle:['catalog_title','Logements — titre'],catalogText:['catalog_text','Logements — texte'],destinationEyebrow:['destination_eyebrow','Destination — petit titre'],destinationTitle:['destination_title','Destination — titre'],destinationText:['destination_text','Destination — texte'],destinationText2:['destination_text2','Destination — second texte'],perk1:['perk1','Destination — avantage 1'],perk2:['perk2','Destination — avantage 2'],perk3:['perk3','Destination — avantage 3'],perk4:['perk4','Destination — avantage 4'],contactEyebrow:['contact_eyebrow','Contact — petit titre'],contactTitle:['contact_title','Contact — titre'],contactText:['contact_text','Contact — texte'],contactLink:['contact_link','Contact — bouton et lien'],footerTagline:['footer_tagline','Pied de page']};
 document.body.classList.add('private-preview-editing');
 // Fermer aussi l’éditeur des anciens textes/boutons lorsqu’on clique réellement hors de la zone.
 if(document.body.dataset.individualEditorOutsideReady!=='1'){
  document.body.dataset.individualEditorOutsideReady='1';
  const outsideTarget=e=>e.target instanceof Element?e.target:(e.target?.parentElement||null);
  const closeIndividualOutside=e=>{
   const target=outsideTarget(e);if(!target)return;
   if(target.closest('#individualTextToolbar,#previewPhotoPicker,#previewReturnOwner,#originalElementHandles,.preview-edit-dialog'))return;
   const edit=individualTextEdit;
   if(edit&&!edit.element.contains(target)&&!edit.finishing){
    edit.finishing=true;
    Promise.resolve(edit.finish(true)).finally(()=>{if(individualTextEdit===edit)edit.finishing=false;});
   }
   if(!edit){
    document.querySelectorAll('.preview-module-selected').forEach(el=>el.classList.remove('preview-module-selected'));
    document.querySelectorAll('.preview-module-hover').forEach(el=>el.classList.remove('preview-module-hover'));
    closeOriginalElementHandles();
   }
  };
  window.addEventListener('pointerdown',closeIndividualOutside,true);
  window.addEventListener('click',closeIndividualOutside,true);
 }
 Object.entries(fields).forEach(([id,v])=>{const el=$(id);if(el){el.dataset.siteEditKey=v[0];el.dataset.siteEditLabel=v[1];el.title='Cliquer pour modifier ce texte';}});
 document.querySelectorAll('[data-site-edit-key]').forEach(applyOriginalElementLayout);
}
let individualTextEdit=null;
function applySiteTextCommand(command,value,rangeOverride,rootOverride){
 const selection=window.getSelection();
 const range=rangeOverride&&rangeOverride.cloneRange?rangeOverride.cloneRange():(selection&&selection.rangeCount?selection.getRangeAt(0).cloneRange():null);
 let root=rootOverride;
 if(!root&&range){let node=range.commonAncestorContainer;root=node.nodeType===1?node:node.parentElement;root=root?.closest?.('[contenteditable="true"]');}
 if(command==='styleWithCSS'||command==='defaultParagraphSeparator')return true;
 if(!range||!root||!root.contains(range.commonAncestorContainer))return false;
 const select=r=>{if(selection){selection.removeAllRanges();selection.addRange(r);}};
 const block=()=>{let n=range.commonAncestorContainer.nodeType===1?range.commonAncestorContainer:range.commonAncestorContainer.parentElement;while(n&&n!==root&&!/^(P|DIV|H1|H2|H3|H4|LI|BLOCKQUOTE)$/.test(n.tagName))n=n.parentElement;return n&&n!==root?n:root;};
 const wrap=(tag,styles={},attrs={})=>{const el=document.createElement(tag);Object.entries(styles).forEach(([k,v])=>el.style[k]=v);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));if(range.collapsed){el.textContent='\u200b';range.insertNode(el);const next=document.createRange();next.setStart(el.firstChild,1);next.collapse(true);select(next);return;}el.appendChild(range.extractContents());range.insertNode(el);const next=document.createRange();next.selectNodeContents(el);select(next);};
 if(/^justify(Left|Center|Right|Full)$/.test(command)){block().style.textAlign=({justifyLeft:'left',justifyCenter:'center',justifyRight:'right',justifyFull:'justify'})[command];return true;}
 if(command==='createLink'){const href=String(value||'').trim();if(!/^(https?:\/\/|mailto:|tel:|#)/i.test(href))return false;wrap('a',{}, {href,...(/^https?:/i.test(href)?{target:'_blank',rel:'noopener noreferrer'}:{})});return true;}
 if(command==='bold'){wrap('strong');return true;}if(command==='italic'){wrap('em');return true;}if(command==='underline'){wrap('u');return true;}
 if(command==='fontSize'){wrap('span',{fontSize:String(value||'16px')});return true;}
 if(command==='fontName'){wrap('span',{fontFamily:String(value||'Arial')});return true;}
 if(command==='foreColor'){const c=String(value||'');if(!/^#[0-9a-f]{3,8}$/i.test(c))return false;wrap('span',{color:c});return true;}
 return false;
}
function individualTextToolbar(){
 let bar=$('individualTextToolbar');if(bar)return bar;
 bar=document.createElement('div');bar.id='individualTextToolbar';bar.className='cit-bar';bar.hidden=true;
 bar.style.position='fixed';bar.style.zIndex='10050';
 bar.innerHTML='<button type="button" data-inline-command="bold" title="Gras"><b>G</b></button><button type="button" data-inline-command="italic" title="Italique"><i>I</i></button><button type="button" data-inline-command="underline" title="Souligné"><u>S</u></button><select data-inline-font-size title="Taille du texte">'+[12,14,16,18,20,24,28,32,40,48].map(n=>'<option value="'+n+'px"'+(n===16?' selected':'')+'>'+n+' px</option>').join('')+'</select><select data-inline-font title="Police">'+['Arial','Georgia','Verdana','Tahoma','Times New Roman','Courier New'].map(f=>'<option value="'+f+'" style="font-family:'+f+',serif">'+f+'</option>').join('')+'</select><label class="cit-color" title="Couleur du texte">Couleur <input type="color" data-inline-color value="#173f36"></label><select data-inline-align title="Alignement du texte"><option value="Left">Aligné à gauche</option><option value="Center">Centré</option><option value="Right">Aligné à droite</option></select><button type="button" data-text-link title="Transformer le texte sélectionné en lien">🔗 Lien</button><span class="cit-sep"></span><button type="button" data-inline-delete class="danger" title="Supprimer ce bloc">Supprimer</button><button type="button" data-inline-save class="save">Enregistrer</button><span data-inline-status hidden></span><input type="hidden" data-it-href>';
 document.body.appendChild(bar);
 let savedRange=null;
 const capture=()=>{const s=getSelection();if(s&&s.rangeCount&&individualTextEdit?.element.contains(s.anchorNode))savedRange=s.getRangeAt(0).cloneRange();};
 const restore=()=>{const el=individualTextEdit?.element;if(!el)return null;el.focus();const s=getSelection();s.removeAllRanges();if(savedRange&&el.contains(savedRange.commonAncestorContainer))s.addRange(savedRange);else{const r=document.createRange();r.selectNodeContents(el);s.addRange(r);}return s.rangeCount?s.getRangeAt(0):null;};
 const apply=(prop,val)=>{const range=restore();if(!range)return;const span=document.createElement('span');span.style[prop]=val;try{if(range.collapsed){span.textContent='\u200b';range.insertNode(span);const nr=document.createRange();nr.setStart(span.firstChild,1);nr.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(nr);savedRange=nr.cloneRange();}else{span.appendChild(range.extractContents());range.insertNode(span);const s=getSelection();s.removeAllRanges();const nr=document.createRange();nr.selectNodeContents(span);s.addRange(nr);savedRange=nr.cloneRange();}}catch(err){console.warn(err);}};
 bar.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault();});
 bar.addEventListener('pointerdown',e=>{if(e.target.closest('select,input'))capture();},true);
 bar.addEventListener('click',e=>{
  const cmd=e.target.closest('[data-inline-command]')?.dataset.inlineCommand;
  if(cmd){restore();applySiteTextCommand(cmd,undefined,savedRange,individualTextEdit?.element);capture();return;}
  if(e.target.closest('[data-text-link]')){
   let u=(prompt('Adresse du lien (https://…, mailto:, tel:)')||'').trim();if(!u)return;
   if(/^www\./i.test(u))u='https://'+u;
   if(!/^(https?:\/\/|mailto:|tel:|#)/i.test(u)){alert('Adresse de lien invalide.');return;}
   bar.querySelector('[data-it-href]').value=u;restore();applySiteTextCommand('createLink',u,savedRange,individualTextEdit?.element);capture();return;
  }
  if(e.target.closest('[data-inline-save]'))individualTextEdit?.finish(true);
  if(e.target.closest('[data-inline-delete]'))individualTextEdit?.remove();
  if(e.target.closest('[data-it-change-photo]')){const picker=$('previewPhotoPicker');if(picker){picker.dataset.target=bar.dataset.photoTarget||'';picker.click();}}
 });
 bar.addEventListener('change',e=>{
  if(!individualTextEdit)return;
  if(e.target.matches('[data-inline-font-size]'))apply('fontSize',e.target.value);
  if(e.target.matches('[data-inline-font]')){apply('fontFamily',e.target.value);e.target.style.fontFamily='"'+e.target.value+'"';}
  if(e.target.matches('[data-inline-color]'))apply('color',e.target.value);
  if(e.target.matches('[data-inline-align]'))individualTextEdit.element.style.textAlign=e.target.value.toLowerCase();
 });
 return bar;
}

function openIndividualTextEditor(key,label,element){
 const site=activePreviewSite;if(!site||element.isContentEditable||individualTextEdit)return;
 const hidden=!!site.site_texts?.[key+'_hidden'];
 const fontSelect=individualTextToolbar().querySelector('[data-inline-font]');
 if(fontSelect){const current=getComputedStyle(element).fontFamily.split(',')[0].replace(/["']/g,'').trim();const match=['Arial','Georgia','Verdana','Tahoma','Times New Roman','Courier New'].find(f=>f.toLowerCase()===current.toLowerCase());if(match){fontSelect.value=match;fontSelect.style.fontFamily='"'+match+'"';}}
 const originalHtml=hidden?'':cleanEditorMarkup(element.innerHTML),originalText=hidden?'':element.textContent.trim();
 const originalHref=element.matches('a')?element.getAttribute('href')||'':'';
 const module=element.closest('.hero,.intro,.listings,.experience,.contact,footer,header')||element;
 module.classList.add('preview-module-highlight');
 if(hidden)element.innerHTML='';
 element.contentEditable='true';element.setAttribute('role','textbox');element.setAttribute('aria-label','Modifier '+label);
 element.classList.add('preview-text-edit-active');
 element.style.outline='3px solid #2878b8';element.style.outlineOffset='5px';element.style.background='#fff8e9';element.style.color='#173f36';
 const bar=individualTextToolbar();
 const hrefControl=bar.querySelector('[data-it-href]');if(hrefControl)hrefControl.value=originalHref;
 bar.querySelectorAll('[data-inline-command],[data-inline-font-size],[data-inline-font],[data-inline-color],.cit-color,[data-inline-align],[data-text-link],[data-inline-delete],[data-inline-save]').forEach(el=>{el.hidden=false;el.style.display='';});const photoChange=bar.querySelector('[data-it-change-photo]');if(photoChange)photoChange.hidden=true;bar.dataset.photoTarget='';
 bar.hidden=false;bar.style.display='flex';bar.style.visibility='visible';bar.style.opacity='1';bar.style.top='0px';bar.style.left='50%';bar.style.transform='translateX(-50%)';
 const close=()=>{individualTextEdit=null;bar.hidden=true;bar.style.display='none';bar.style.visibility='hidden';bar.style.opacity='0';element.contentEditable='false';element.removeAttribute('role');element.classList.remove('preview-text-edit-active');element.style.outline='';element.style.outlineOffset='';element.style.background='';element.style.color='';module.classList.remove('preview-module-highlight');};
 const finish=async save=>{
  if(!individualTextEdit||individualTextEdit.element!==element)return;
  if(!save){close();element.innerHTML=hidden?'':originalHtml;if(element.matches('a'))element.setAttribute('href',originalHref);return;}
  const cleanHtml=cleanEditorMarkup(element.innerHTML),cleanTemplate=document.createElement('template');cleanTemplate.innerHTML=cleanHtml;const html=sanitizeCustomTextHtml(cleanHtml),next=cleanTemplate.content.textContent.trim();
  if(!next){close();element.innerHTML=hidden?'':originalHtml;return;}
  if(next===originalText&&html===sanitizeCustomTextHtml(originalHtml)&&!hidden){close();element.innerHTML=originalHtml;return;}
  // Fermer immédiatement la barre et le contour ; l’enregistrement continue ensuite.
  close();
  element.style.opacity='.55';
  try{
   const patch={[key]:next,[key+'_html']:html,[key+'_hidden']:false};let removeKeys=[];
    if(element.matches('a')){const nextHref=bar.querySelector('[data-it-href]')?.value.trim()||'';if(nextHref&&!/^(https?:\/\/|mailto:|tel:|#)/i.test(nextHref))throw new Error('Adresse de lien invalide. Utilisez https://, mailto:, tel ou #section.');if(nextHref)patch[key+'_url']=nextHref;else removeKeys=[key+'_url'];element.setAttribute('href',nextHref||originalHref);}
   const savedTexts=await patchSiteTexts(site,patch,removeKeys);
    element.innerHTML=html;if(element.matches('a'))element.setAttribute('href',savedTexts[key+'_url']||originalHref);element.title='Texte enregistré — cliquer pour modifier';
  }catch(err){element.innerHTML=originalHtml;if(element.matches('a'))element.setAttribute('href',originalHref);alert('Impossible d’enregistrer ce texte : '+err.message);}
  finally{element.style.opacity='';}
 };
 const remove=async()=>{
  if(!individualTextEdit||individualTextEdit.element!==element)return;
  if(!confirm('Supprimer définitivement ce texte de la page ?'))return;
  element.style.opacity='.55';
  try{
    await patchSiteTexts(site,{[key+'_hidden']:true},[key,key+'_html']);close();element.textContent='';element.removeAttribute('title');element.style.opacity='';
  }catch(err){element.innerHTML=originalHtml;close();element.style.opacity='';alert('Impossible de supprimer ce texte : '+err.message);}
 };
 individualTextEdit={element,finish,remove};
 element.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();finish(false);}else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();finish(true);}});
 element.focus();const range=document.createRange();range.selectNodeContents(element);range.collapse(false);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
}

function showOriginalPhotoToolbar(photo){
 const bar=individualTextToolbar();bar.dataset.photoTarget=photo.dataset.previewPhoto||'';
 bar.querySelectorAll('[data-inline-command],[data-inline-font-size],[data-inline-font],[data-inline-color],[data-inline-align],[data-text-link],[data-inline-delete],[data-inline-save],[data-it-href],.cit-color').forEach(el=>{el.hidden=true;el.style.display='none';});
 let change=bar.querySelector('[data-it-change-photo]');
 if(!change){change=document.createElement('button');change.type='button';change.dataset.itChangePhoto='1';change.textContent='🖼 Changer la photo';bar.insertBefore(change,bar.querySelector('.cit-sep'));}
 change.hidden=false;bar.hidden=false;bar.style.display='flex';bar.style.visibility='visible';bar.style.opacity='1';bar.style.top='0px';bar.style.left='50%';bar.style.transform='translateX(-50%)';
}
function enablePreviewPhotoEditing(site){
 if(new URLSearchParams(location.search).get('preview')!=='1')return;
 document.body.classList.add('private-preview-editing');
 const hero=$('heroTitle')?.closest('.hero'),presentation=document.querySelector('.experience-img');
 if(hero){hero.dataset.previewPhoto='hero';hero.removeAttribute('title');}
 if(presentation){presentation.dataset.previewPhoto='presentation';presentation.title='Cliquer pour changer la photo de présentation';}
 [hero,presentation].filter(Boolean).forEach(el=>{applyOriginalElementLayout(el);if(site.site_texts?.[(el.dataset.previewPhoto==='hero'?'hero_photo':'presentation_photo')+'_hidden'])el.style.display='none';});
 let back=$('previewReturnOwner');
 if(!back){back=document.createElement('button');back.id='previewReturnOwner';back.type='button';back.className='preview-return-owner';back.textContent='← Retour à mon espace propriétaire';document.body.appendChild(back);}
 let picker=$('previewPhotoPicker');
 if(!picker){picker=document.createElement('input');picker.type='file';picker.accept='image/jpeg,image/png,image/webp,image/gif';picker.id='previewPhotoPicker';picker.hidden=true;document.body.appendChild(picker);}
 picker.onchange=async()=>{
  const file=picker.files?.[0];if(!file)return;
  const target=picker.dataset.target;picker.disabled=true;
  const module=target==='hero'?$('heroTitle')?.closest('.hero'):document.querySelector('.experience');
  module?.classList.add('preview-module-highlight');
  try{
   const url=await uploadSiteImage(file),displayUrl=siteImageUrl(url);
   if(target==='hero'){
    await api('public_owner_sites?user_id=eq.'+encodeURIComponent(currentUser.id),'PATCH',{hero_photo_url:url,updated_at:new Date().toISOString()});
    const saved=await api('public_owner_sites?select=hero_photo_url&user_id=eq.'+encodeURIComponent(currentUser.id)+'&site_slug=eq.'+encodeURIComponent(site.site_slug));
    if(!saved[0]?.hero_photo_url||saved[0].hero_photo_url!==url)throw new Error('La photo a été envoyée, mais son enregistrement dans le site n’a pas été confirmé. Réessayez.');
    site.hero_photo_url=url;
    const heroEl=$('heroTitle')?.closest('.hero');
    if(heroEl&&displayUrl)heroEl.style.backgroundImage='linear-gradient(90deg,rgba(9,39,34,.72),rgba(9,39,34,.28) 62%,rgba(9,39,34,.1)),url('+JSON.stringify(displayUrl)+')';
   }else if(target==='presentation'){
     const savedTexts=await patchSiteTexts(site,{presentation_photo_url:url});
     if(savedTexts?.presentation_photo_url!==url)throw new Error('La photo a été envoyée, mais son enregistrement dans le site n’a pas été confirmé. Réessayez.');
    const el=document.querySelector('.experience-img');
    if(el&&displayUrl)el.style.backgroundImage='url('+JSON.stringify(displayUrl)+')';
   }else throw new Error('Zone de photo non reconnue.');
   showPreviewPhotoNotice('Photo enregistrée. Elle restera sur votre site après actualisation.');
  }catch(err){alert('Impossible de modifier la photo : '+err.message);}
  finally{module?.classList.remove('preview-module-highlight');picker.value='';picker.disabled=false;picker.dataset.target='';}
 };
}
function setSiteIdentity(site){
 const t=site.site_texts||{};
 $('siteBrand').textContent=site.site_name;$('footerBrand').textContent=site.site_name;
 const put=(id,key,fallback)=>{const el=$(id);if(el){if(t[key+'_hidden']){el.style.display='';el.textContent='';}else{el.style.display='';const html=t[key+'_html'];if(html)el.innerHTML=sanitizeCustomTextHtml(cleanEditorMarkup(html));else el.textContent=t[key]||fallback;}}};
 put('navListings','nav_listings','Nos logements');put('navDestination','nav_destination','La Guadeloupe');put('navContact','nav_contact','Nous contacter');put('heroCta','hero_cta','Découvrir nos logements →');put('heroSecondaryCta','hero_secondary_cta','Explorer la destination');put('perk1','perk1','Plages paradisiaques');put('perk2','perk2','Saveurs créoles');put('perk3','perk3','Nature préservée');put('perk4','perk4','Accueil chaleureux');
 const perks=$('destinationPerks');
 if(perks){
  perks.querySelectorAll('[data-site-symbol-key]').forEach(el=>{const key=el.dataset.siteSymbolKey;if(t[key+'_hidden'])el.style.display='none';else{el.style.display='';el.textContent=t[key]||'✦';}});
  perks.querySelectorAll('[data-site-symbol-key^="destination_symbol_extra_"]').forEach(el=>el.closest('.perk')?.remove());
  Object.keys(t).filter(k=>k.startsWith('destination_symbol_extra_')&&!k.endsWith('_hidden')&&!t[k+'_hidden']).sort((a,b)=>Number(a.slice(25))-Number(b.slice(25))).forEach(key=>{
   const item=document.createElement('div');item.className='perk';
   const symbol=document.createElement('i');symbol.dataset.siteSymbolKey=key;symbol.dataset.siteSymbolLabel='Symbole destination';symbol.title='Cliquer pour modifier ce symbole';symbol.textContent=t[key]||'✦';item.appendChild(symbol);perks.appendChild(item);
  });
 }
 put('heroEyebrow','hero_eyebrow','Votre parenthèse au soleil');
 if(t.hero_title_hidden){$('heroTitle').style.display='';$('heroTitle').textContent='';}else{$('heroTitle').style.display='';if(t.hero_title_html)$('heroTitle').innerHTML=sanitizeCustomTextHtml(cleanEditorMarkup(t.hero_title_html));else $('heroTitle').textContent=t.hero_title||site.site_name+' — '+(site.tagline||'comme chez vous');}
 put('heroText','hero_text',site.description||'Posez vos valises, respirez les alizés et découvrez la Guadeloupe à votre rythme.');
 put('introEyebrow','intro_eyebrow','Bienvenue chez vous');put('introTitle','intro_title','Des séjours qui ont le goût des vacances');
 put('introText','intro_text','Des hébergements sélectionnés avec soin pour profiter pleinement de la douceur de vivre guadeloupéenne. En couple, en famille ou entre amis, trouvez votre petit coin de paradis.');
 put('catalogEyebrow','catalog_eyebrow','Nos adresses');put('catalogTitle','catalog_title','Les logements de '+site.site_name);put('catalogText','catalog_text','Découvrez nos hébergements et choisissez votre prochaine escale.');
 put('destinationEyebrow','destination_eyebrow',"L'île papillon vous attend");put('destinationTitle','destination_title','Un concentré de nature, de soleil et de liberté');
 put('destinationText','destination_text','Plages de sable blond ou noir, lagons turquoise, forêt tropicale, marchés colorés et cuisine créole… La Guadeloupe offre mille façons de vivre des vacances inoubliables.');
 put('destinationText2','destination_text2','Installez-vous dans votre logement et partez explorer les trésors de l\'archipel, à votre rythme.');
 put('contactEyebrow','contact_eyebrow','Parlons de vos vacances');put('contactTitle','contact_title','Votre prochaine escapade commence ici');
 put('contactText','contact_text','Une question sur un logement ou envie de préparer votre séjour ? Contactez-nous, nous serons ravis de vous accompagner.');
 const contactLink=$('contactLink');if(contactLink&&t.contact_link_url)contactLink.href=t.contact_link_url;
 put('footerTagline','footer_tagline','Des vacances au rythme des îles.');
 $('siteTagline').textContent=site.tagline||'Votre séjour en Guadeloupe';
 put('catalogTitle','catalog_title','Les logements de '+site.site_name);
 if(site.hero_photo_url){const heroUrl=siteImageUrl(site.hero_photo_url);if(heroUrl)$('heroTitle').closest('.hero').style.backgroundImage='linear-gradient(90deg,rgba(9,39,34,.72),rgba(9,39,34,.28) 62%,rgba(9,39,34,.1)),url("'+heroUrl.replace(/["\\]/g,'')+'")';}
 const presentationPhoto=t.presentation_photo_url;
 if(presentationPhoto){const el=document.querySelector('.experience-img'),photoUrl=siteImageUrl(presentationPhoto);if(el&&photoUrl)el.style.backgroundImage='url("'+photoUrl.replace(/["\\]/g,'')+'")';}
 if(new URLSearchParams(location.search).get('preview')==='1')enablePreviewPhotoEditing(site);
 // Ne jamais afficher les coordonnées en clair : uniquement des boutons d’action.
 $('contactLink').hidden=true;
 const contactButtons=[];
 const phoneDigits=String(site.contact_phone||'').replace(/[^+0-9]/g,'');
 const whatsappDigits=String(site.whatsapp||'').replace(/\D/g,'');
 if(whatsappDigits)contactButtons.push('<a class="btn" href="https://wa.me/'+whatsappDigits+'" target="_blank" rel="noopener noreferrer" style="display:inline-flex;margin:6px 8px 6px 0">WhatsApp <span>→</span></a>');
 if(site.contact_email)contactButtons.push('<a class="btn" href="mailto:'+encodeURIComponent(String(site.contact_email).trim())+'" style="display:inline-flex;margin:6px 8px 6px 0">Envoyer un e-mail <span>→</span></a>');
 if(phoneDigits)contactButtons.push('<a class="btn" href="tel:'+phoneDigits+'" style="display:inline-flex;margin:6px 8px 6px 0">Appeler <span>→</span></a>');
 $('contactDetails').innerHTML=contactButtons.join('')||'Les moyens de contact ne sont pas encore renseignés.';
 if(new URLSearchParams(location.search).get('preview')==='1')enableIndividualTextEditing(site);
}

function updateSiteSeo(site,rows,detailId){
 const slug=String(site?.site_slug||currentSlug()),canonical=new URL(BASE_URL);
 canonical.searchParams.set('site',slug);
 if(detailId)canonical.searchParams.set('logement',String(detailId));
 const selected=detailId?(rows||[]).find(x=>String(x.id)===String(detailId)):null;
 const title=selected?(selected.title+' — '+site.site_name):((site.site_name||'Vacances en Guadeloupe')+' — Locations saisonnières en Guadeloupe');
 const description=String(selected?.summary||selected?.description||site?.description||'Découvrez nos locations saisonnières en Guadeloupe.').replace(/\s+/g,' ').slice(0,300);
 const photo=selected?.photo_urls?.[0]||(rows||[]).find(x=>x.photo_urls?.[0])?.photo_urls?.[0]||site?.hero_photo_url;
 const image=photo?siteImageUrl(photo):'https://lavie-971.github.io/planning-conciergerie/icon-512.png';
 document.title=title;
 const desc=document.querySelector('meta[name="description"]');if(desc)desc.content=description;
 const setMeta=(key,value)=>{let el=document.querySelector('meta[property="'+key+'"]');if(!el){el=document.createElement('meta');el.setAttribute('property',key);document.head.appendChild(el);}el.content=value||'';};
 setMeta('og:title',title);setMeta('og:description',description);setMeta('og:url',canonical.href);setMeta('og:image',image);setMeta('og:image:alt',title);
 let link=document.querySelector('link[rel="canonical"]');if(!link){link=document.createElement('link');link.rel='canonical';document.head.appendChild(link);}link.href=canonical.href;
 const items=selected?[selected]:(rows||[]);
 const graph=items.map(item=>({
  '@type':'VacationRental',name:item.title,description:item.description||item.summary||undefined,
  image:(item.photo_urls||[]).slice(0,8).map(siteImageUrl).filter(Boolean),identifier:item.id,
  address:item.location?{'@type':'PostalAddress',addressLocality:item.location,addressRegion:'Guadeloupe',addressCountry:'GP'}:undefined,
  occupancy:item.max_guests?{'@type':'QuantitativeValue',maxValue:Number(item.max_guests),unitText:'personnes'}:undefined,
  numberOfBedrooms:item.bedroom_count?Number(item.bedroom_count):undefined,
  offers:item.price_from?{'@type':'Offer',price:Number(item.price_from),priceCurrency:item.currency||'EUR'}:undefined
 }));
 const data={'@context':'https://schema.org','@graph':[{'@type':'WebSite',name:site.site_name||'Vacances en Guadeloupe',url:canonical.href},...graph]};
 let ld=document.getElementById('siteStructuredData');if(!ld){ld=document.createElement('script');ld.type='application/ld+json';ld.id='siteStructuredData';document.head.appendChild(ld);}ld.textContent=JSON.stringify(data);
}

async function loadPublic(){
 document.documentElement.classList.remove('public-ready');
 try{
  const params=new URLSearchParams(location.search),slug=currentSlug(),preview=params.get('preview')==='1';
  $('publicApp').classList.remove('detail-mode');$('listingDetailContent').innerHTML='';document.title='Vacances en Guadeloupe';
  if(preview&&(!session?.access_token||!currentUser?.id)){ $('listingCards').innerHTML='<div class="empty"><h3>Aperçu privé</h3><p>Connectez-vous puis ouvrez l’aperçu depuis votre espace propriétaire.</p><a class="details" href="#admin">Retour à la connexion</a></div>';return; }
  // Mode public : site, photos signées et logements sont indépendants -> lancés ensemble (avant : en cascade).
  const earlyDetailId=new URLSearchParams(location.search).get('logement');
  const earlyListingFields=earlyDetailId?'id,title,summary,description,location,property_type,max_guests,bedroom_count,bathroom_count,price_from,price_to,min_notice_days,min_nights,max_nights,contract_end_date,currency,photo_urls,photo_crop,amenities':'id,title,summary,description,location,property_type,max_guests,bedroom_count,price_from,price_to,photo_urls,photo_crop,amenities';
  const earlyImages=preview?null:refreshSiteImageUrls(slug,false);
  const earlyListings=preview?null:api('public_listings_public?select='+earlyListingFields+'&site_slug=eq.'+encodeURIComponent(slug)+'&order=display_order.asc');
  if(earlyImages)earlyImages.catch(()=>{});
  if(earlyListings)earlyListings.catch(()=>{});
  const sites=await api((preview?'public_owner_sites':'public_owner_sites_public')+'?select=site_slug,site_name,tagline,description,site_texts,hero_photo_url,contact_email,contact_phone,whatsapp'+(preview?'&user_id=eq.'+encodeURIComponent(currentUser.id):'')+'&site_slug=eq.'+encodeURIComponent(slug));
  if(!sites.length){$('listingCards').innerHTML='<div class="empty"><div class="symbol">🌴</div><h3>Ce site n’est pas disponible</h3><p>Le propriétaire n’a pas activé son site personnel ou le lien a changé.</p></div>';$('listingCount').textContent='';return}
  const site=sites[0];if(preview&&site.site_slug!==currentSite?.site_slug)throw new Error('Aperçu non autorisé pour ce site.');
  if(preview)await refreshSiteImageUrls(slug,true);else await earlyImages;
  if(preview){const refreshedSite=await api('public_owner_sites?select=*&user_id=eq.'+encodeURIComponent(currentUser.id)+'&site_slug=eq.'+encodeURIComponent(slug));if(refreshedSite[0])Object.assign(site,refreshedSite[0]);}
  const detailId=new URLSearchParams(location.search).get('logement');
  const listingFields=preview?'id,apartment_id,title,summary,description,location,property_type,max_guests,bedroom_count,bathroom_count,price_from,price_to,min_notice_days,min_nights,max_nights,currency,photo_urls,photo_crop,amenities':detailId?'id,title,summary,description,location,property_type,max_guests,bedroom_count,bathroom_count,price_from,price_to,min_notice_days,min_nights,max_nights,contract_end_date,currency,photo_urls,photo_crop,amenities':'id,title,summary,description,location,property_type,max_guests,bedroom_count,price_from,price_to,photo_urls,photo_crop,amenities';
  let rows=!preview?await earlyListings:await api((preview?'public_listings':'public_listings_public')+'?select='+listingFields+(preview?'&user_id=eq.'+encodeURIComponent(currentUser.id):'')+'&site_slug=eq.'+encodeURIComponent(slug)+'&order=display_order.asc');
  if(preview){
   const activeApartments=await api('apartments?select=id,data&user_id=eq.'+encodeURIComponent(currentUser.id)+'&deleted=eq.false');
   const guadeloupeToday=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guadeloupe'}).format(new Date());
   const activeApartmentIds=new Set(activeApartments.filter(a=>!a.data?.contractEndDate||String(a.data.contractEndDate)>=guadeloupeToday).map(a=>String(a.id)));
   rows=rows.filter(row=>activeApartmentIds.has(String(row.apartment_id||'')));
  }
  rows.forEach(row=>{row.photo_urls=(row.photo_urls||[]).flatMap(photo=>String(photo||'').split(/\\n|\n/).map(value=>value.trim()).filter(Boolean));});
  setSiteIdentity(site);
  if(preview){currentSite=site;activePreviewSite=site;}
  renderCustomSiteBlocks(site);
  // Installer l’édition des blocs dès leur rendu, indépendamment du chargement des logements.
  if(preview)installCustomExistingBlockEditor();
  const reviewFields=detailId?'listing_id,rating,comment,display_name,created_at':'listing_id,rating';
  const reviewRows=rows.length?await api('public_guest_reviews?select='+reviewFields+'&listing_id=in.('+rows.map(row=>encodeURIComponent(row.id)).join(',')+')'):[];
  const reviewsFor=id=>reviewRows.filter(r=>r.listing_id===id);
  const reviewSummary=id=>{const list=reviewsFor(id);if(!list.length)return '';const avg=list.reduce((n,r)=>n+Number(r.rating||0),0)/list.length;return '<div class="guest-review-summary" aria-label="Note moyenne '+avg.toFixed(1).replace('.',',')+' sur 5">★ '.repeat(0)+'<span class="stars">'+('★'.repeat(Math.round(avg))+'☆'.repeat(5-Math.round(avg)))+'</span><strong>'+avg.toFixed(1).replace('.',',')+'/5</strong><span>('+list.length+' avis)</span></div>';};
  if(preview){const banner=$('previewBanner');if(banner)banner.remove();}
  $('listingCount').textContent=rows.length?rows.length+' logement'+(rows.length>1?'s':'')+' à découvrir':'';
  if(preview){enablePrivatePreviewEditing(site,rows);installCustomInsertPencil();installCustomCanvasSelection();}
  if(!rows.length){$('listingCards').innerHTML='<div class="empty"><div class="symbol">🌴</div><h3>Nos logements arrivent bientôt</h3><p>Ce propriétaire prépare actuellement la présentation de ses hébergements. Revenez bientôt !</p></div>';return}
  $('listingCards').innerHTML=rows.map(x=>{
   const photo=(x.photo_urls||[])[0],photoUrl=siteImageUrl(photo),crop=x.photo_crop?.[0]||{},image=photoUrl?'<img class="zoomable-photo listing-card-photo" style="object-position:50% 50%;object-fit:'+(Number(crop.z??1)<1?'contain':'cover')+';transform:'+(Number(crop.z??1)<1?'scale('+(crop.z??1)+')':'translate('+((50-(crop.x??50))*((crop.z??1)-1))+'%, '+((50-(crop.y??50))*((crop.z??1)-1))+'%) scale('+(crop.z??1)+')')+'" src="'+esc(photoUrl)+'" alt="'+esc(x.title)+'" loading="lazy" decoding="async" data-hide-on-error="1">':'';
   const features=[x.max_guests?'<span>♙ '+x.max_guests+' voyageurs</span>':'',x.bedroom_count?'<span>▣ '+x.bedroom_count+' chambre'+(x.bedroom_count>1?'s':'')+'</span>':''].filter(Boolean).join('');
   const price=x.price_from?'<span class="price">À partir de <strong>'+Number(x.price_from).toLocaleString('fr-FR')+' €</strong>'+(x.price_to&&Number(x.price_to)>=Number(x.price_from)?' jusqu’à <strong>'+Number(x.price_to).toLocaleString('fr-FR')+' €</strong>':'')+' / nuit</span>':'<span class="price">Tarif sur demande</span>';
   return '<article class="listing"><div class="listing-photo">'+image+(preview?'<button type="button" class="preview-edit-trigger" data-edit-preview-listing="'+esc(x.id)+'">✎ Modifier</button>':'')+'<span class="photo-tag">Séjour en Guadeloupe</span></div><div class="listing-body"><div class="listing-location">⌖ '+esc(x.location||'Guadeloupe')+'</div><h3>'+esc(x.title)+'</h3>'+reviewSummary(x.id)+'<p>'+esc(x.summary||'Un hébergement confortable pour profiter pleinement de votre séjour.')+'</p><div class="features">'+features+'</div><div class="listing-bottom">'+price+'<a class="details" data-open-listing="'+esc(x.id)+'" href="'+BASE_URL+'?site='+encodeURIComponent(slug)+(preview?'&preview=1':'')+'&logement='+encodeURIComponent(x.id)+'">Découvrir le logement</a><button class="details" type="button" data-book-listing="'+esc(x.id)+'" data-book-title="'+esc(x.title)+'">Réserver</button></div></div></article>';
  }).join('');
  $('listingCards').querySelectorAll('img[data-hide-on-error]').forEach(img=>img.addEventListener('error',()=>{img.style.display='none';},{once:true}));
  // Filtres du catalogue : les résultats sont filtrés localement, sans nouvelle requête réseau.
  if(!detailId){
   const searchBox=$('listingSearch'),cardsHost=$('listingCards');
   if(searchBox&&cardsHost){
    const toggleFilters=$('toggleListingFilters');
    if(toggleFilters){toggleFilters.addEventListener('click',()=>{const opening=searchBox.hidden;searchBox.hidden=!opening;toggleFilters.setAttribute('aria-expanded',String(opening));toggleFilters.textContent=opening?'− Masquer les filtres':'＋ Afficher les filtres';});}
    searchBox.hidden=true;
    const loc=$('filterLocation'),typ=$('filterType'),keyword=$('filterKeyword'),guests=$('filterGuests'),beds=$('filterBedrooms'),priceMax=$('filterPrice'),amenity=$('filterAmenity'),result=$('listingSearchResult');
    const fillOptions=(select,values,label)=>{const current=select.value;select.innerHTML='<option value="">'+label+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');if(values.includes(current))select.value=current;};
    fillOptions(loc,[...new Set(rows.map(x=>String(x.location||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr')),'Toutes les destinations');
    fillOptions(typ,[...new Set(rows.map(x=>String(x.property_type||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr')),'Tous les types');
    const applyFilters=()=>{
     const q=keyword.value.trim().toLocaleLowerCase('fr'),destination=loc.value.toLocaleLowerCase('fr'),kind=typ.value.toLocaleLowerCase('fr'),minGuests=Number(guests.value)||0,minBeds=Number(beds.value)||0,maxPrice=Number(priceMax.value)||0,amen=amenity.value.trim().toLocaleLowerCase('fr');
     let shown=0;
     [...cardsHost.children].forEach((card,index)=>{
      const x=rows[index];if(!x)return;
      const hay=[x.title,x.location,x.property_type,x.summary,x.description,...(x.amenities||[])].join(' ').toLocaleLowerCase('fr');
      const nightly=Number(x.price_from)||0,amenities=(x.amenities||[]).join(' ').toLocaleLowerCase('fr');
      const ok=(!q||hay.includes(q))&&(!destination||String(x.location||'').toLocaleLowerCase('fr')===destination)&&(!kind||String(x.property_type||'').toLocaleLowerCase('fr')===kind)&&(!minGuests||Number(x.max_guests||0)>=minGuests)&&(!minBeds||Number(x.bedroom_count||0)>=minBeds)&&(!maxPrice||(!nightly?false:nightly<=maxPrice))&&(!amen||amenities.includes(amen));
      card.hidden=!ok;if(ok)shown++;
     });
     result.textContent=shown+' logement'+(shown>1?'s':'')+' correspondant'+(shown>1?'s':'')+' à votre recherche';
     let empty=cardsHost.querySelector('.listing-filter-empty');
     if(!shown){if(!empty){empty=document.createElement('div');empty.className='empty listing-filter-empty';empty.innerHTML='<div class="symbol">⌕</div><h3>Aucun logement trouvé</h3><p>Modifiez ou effacez certains filtres pour élargir votre recherche.</p>';cardsHost.appendChild(empty);}empty.hidden=false;}else if(empty)empty.hidden=true;
    };
    [keyword,loc,typ,guests,beds,priceMax,amenity].forEach(el=>el.addEventListener(el.tagName==='INPUT'?'input':'change',applyFilters));
    $('resetListingFilters')?.addEventListener('click',()=>{[keyword,loc,typ,guests,beds,priceMax,amenity].forEach(el=>el.value='');applyFilters();});
    applyFilters();
   }
  }else if($('listingSearch'))$('listingSearch').hidden=true;
  if(detailId){
   const item=rows.find(x=>x.id===detailId);
   if(item){
    $('publicApp').classList.add('detail-mode');
    const photos=(item.photo_urls||[]).filter(Boolean);
    const heroPhoto=siteImageUrl(photos[0]||''),heroCrop=item.photo_crop?.[0]||{};
    const galleryPhotos=photos.slice(1).map((p,i)=>({url:siteImageUrl(p),crop:item.photo_crop?.[i+1]||{}})).filter(p=>p.url);
    const amenities=(item.amenities||[]).map(a=>'<span>'+esc(a)+'</span>').join('');
    const facts=[item.max_guests?item.max_guests+' voyageurs':'',item.bedroom_count?item.bedroom_count+' chambre(s)':'',item.bathroom_count?item.bathroom_count+' salle(s) de bain':''].filter(Boolean);
    const price=item.price_from?'<div class="detail-price">À partir de <strong>'+Number(item.price_from).toLocaleString('fr-FR')+' €</strong>'+(item.price_to&&Number(item.price_to)>=Number(item.price_from)?' jusqu’à <strong>'+Number(item.price_to).toLocaleString('fr-FR')+' €</strong>':'')+' / nuit</div>':'<div class="detail-price">Tarif sur demande</div>';
    $('listingDetailContent').innerHTML=(preview?'<button type="button" class="btn preview-edit-trigger" data-edit-preview-listing="'+esc(item.id)+'">Modifier ce logement</button>':'')+'<a class="detail-back" data-back-listings href="'+BASE_URL+'?site='+encodeURIComponent(slug)+(preview?'&preview=1':'')+'">← Retour à tous les logements</a><div class="detail-grid"><div><div class="detail-photo-frame"><img class="detail-main-photo zoomable-photo" data-photo-crop data-crop-x="'+Number(heroCrop.x??50)+'" data-crop-y="'+Number(heroCrop.y??50)+'" data-crop-z="'+Number(heroCrop.z??1)+'" style="object-fit:contain" src="'+esc(heroPhoto)+'" alt="'+esc(item.title)+'" loading="eager" fetchpriority="high" decoding="async"></div>'+(galleryPhotos.length?'<div class="detail-thumbs">'+galleryPhotos.map((p,i)=>'<div class="detail-thumb-frame"><img class="zoomable-photo" data-photo-crop data-crop-x="'+Number(p.crop.x??50)+'" data-crop-y="'+Number(p.crop.y??50)+'" data-crop-z="'+Number(p.crop.z??1)+'" style="object-fit:contain" src="'+esc(p.url)+'" alt="'+esc(item.title)+' — photo '+(i+2)+'" loading="lazy" decoding="async"></div>').join('')+'</div>':'')+'</div><div><div class="detail-location">⌖ '+esc(item.location||'Guadeloupe')+'</div><h1>'+esc(item.title)+'</h1><p class="detail-summary">'+esc(item.summary||'Découvrez ce logement en Guadeloupe.')+'</p><div class="detail-facts">'+facts.map(f=>'<span>'+esc(f)+'</span>').join('')+'</div>'+price+'<div class="detail-description">'+(item.description||item.summary||'').split(/\\n\\s*\\n/).map(p=>p.trim()).filter(Boolean).map(p=>'<p>'+esc(p).replace(/\\n/g,'<br>')+'</p>').join('')+'</div>'+(amenities?'<h3>Équipements et services</h3><div class="detail-amenities">'+amenities+'</div>':'')+'<div class="detail-booking"><h2>Choisissez vos dates</h2><p>Consultez le calendrier des disponibilités et sélectionnez votre arrivée et votre départ. Les réservations confirmées sont bloquées ; les demandes en attente restent sélectionnables.</p><button class="btn" type="button" id="detailBookButton">Voir le calendrier et réserver →</button></div></div></div>';
    $('listingDetailContent').querySelectorAll('img[data-photo-crop]').forEach(img=>{const crop={x:img.dataset.cropX,y:img.dataset.cropY,z:img.dataset.cropZ};const apply=()=>applyListingPhotoCrop(img,crop);if(img.complete)apply();else img.addEventListener('load',apply,{once:true});});
    const itemReviews=reviewsFor(item.id);
    const reviewHtml=itemReviews.length?'<section class="guest-reviews"><h2>Avis des voyageurs</h2><div class="guest-review-average"><strong>'+ (itemReviews.reduce((n,r)=>n+Number(r.rating||0),0)/itemReviews.length).toFixed(1).replace('.',',') +'/5</strong><span class="stars">'+('★'.repeat(Math.round(itemReviews.reduce((n,r)=>n+Number(r.rating||0),0)/itemReviews.length))+'☆'.repeat(5-Math.round(itemReviews.reduce((n,r)=>n+Number(r.rating||0),0)/itemReviews.length)))+'</span><span>'+itemReviews.length+' avis</span></div>'+itemReviews.map(r=>'<article class="guest-review"><div><span class="stars">'+('★'.repeat(Number(r.rating))+'☆'.repeat(5-Number(r.rating)))+'</span><strong>'+esc(r.display_name||'Voyageur')+'</strong></div><p>'+esc(r.comment||'')+'</p></article>').join('')+'</section>':'<section class="guest-reviews"><h2>Avis des voyageurs</h2><p>Les premiers avis seront bientôt disponibles.</p></section>';
    $('listingDetailContent').insertAdjacentHTML('beforeend',reviewHtml);
    $('detailBookButton').addEventListener('click',()=>openBooking(item.id,item.title));
    $('catalogTitle').textContent=item.title;
    updateSiteSeo(site,[item],item.id);
   }
  }
  document.querySelectorAll('[data-open-listing],[data-back-listings]').forEach(link=>link.addEventListener('click',e=>{e.preventDefault();const u=new URL(link.href);history.pushState({},'',u.pathname+u.search);loadPublic();window.scrollTo({top:0,behavior:'smooth'});}));
  document.querySelectorAll('[data-book-listing]').forEach(btn=>btn.addEventListener('click',()=>openBooking(btn.dataset.bookListing,btn.dataset.bookTitle)));
  if(preview)document.querySelectorAll('[data-edit-preview-listing]').forEach(btn=>btn.addEventListener('click',()=>openPreviewListingEditor(rows.find(x=>x.id===btn.dataset.editPreviewListing))));
 }catch(e){console.error('Chargement du site indisponible',e);$('listingCards').innerHTML='<div class="empty"><h3>Chargement temporairement indisponible</h3><p>'+esc(e?.message||'Erreur inconnue')+'</p><button type="button" class="btn" id="retryPublicLoad">Réessayer</button></div>';$('retryPublicLoad')?.addEventListener('click',loadPublic)}
 finally{document.documentElement.classList.add('public-ready');}
}


/* Le logo du site public ramène toujours à la page d'accueil, même depuis une fiche logement. */
document.addEventListener('click',e=>{
 const brand=e.target.closest('#publicApp header .brand');
 if(!brand)return;
 e.preventDefault();
 e.stopImmediatePropagation();
 const url=new URL(location.href);
 url.searchParams.delete('logement');
 url.hash='';
 history.pushState({},'',url.pathname+url.search);
 $('publicApp').classList.remove('detail-mode');
 loadPublic().then(()=>window.scrollTo({top:0,left:0,behavior:'smooth'}));
},true);

const PREVIEW_AMENITIES=['Wi-Fi','Climatisation','Piscine','Piscine privée','Jacuzzi','Vue mer','Accès plage','Parking','Cuisine équipée','Lave-linge','Lave-vaisselle','Télévision','Terrasse','Balcon','Jardin','Barbecue','Lit bébé','Chaise haute','Draps fournis','Serviettes fournies','Sèche-cheveux','Cafetière','Four','Micro-ondes','Réfrigérateur','Congélateur','Animaux acceptés','Logement non-fumeur','Bureau','Espace de travail','Transfert aéroport'];
function previewModal(content){
 let modal=$('previewEditModal');if(!modal){modal=document.createElement('div');modal.id='previewEditModal';modal.className='preview-edit-modal';document.body.appendChild(modal);}
 modal.innerHTML='<div class="preview-edit-dialog"><button type="button" class="preview-edit-close" aria-label="Fermer">×</button>'+content+'</div>';modal.hidden=false;
 modal.querySelector('.preview-edit-close').onclick=()=>modal.hidden=true;
 modal.onclick=e=>{if(e.target===modal)modal.hidden=true};return modal;
}
function buildAmenityChoices(selected=[]){return '<div class="preview-amenities">'+PREVIEW_AMENITIES.map(a=>'<label><input type="checkbox" data-preview-amenity value="'+esc(a)+'" '+(selected.includes(a)?'checked':'')+'> '+esc(a)+'</label>').join('')+'</div>';}
function suggestListingSummary(item){const place=item.location||'Guadeloupe',type=item.property_type||'hébergement',capacity=item.max_guests?'pour '+item.max_guests+' voyageurs':'pour vos vacances',a=item.amenities||[],extra=a.some(x=>/piscine/i.test(x))?' avec piscine':a.some(x=>/mer|plage/i.test(x))?' près du bord de mer':a.some(x=>/terrasse|jardin/i.test(x))?' avec espace extérieur':'';return ['Votre séjour en Guadeloupe : un '+type.toLowerCase()+' accueillant à '+place+extra+'.','Une parenthèse de détente à '+place+', dans un '+type.toLowerCase()+' '+capacity+'.','Posez vos valises à '+place+' et profitez d’un séjour confortable en Guadeloupe.'];}
function suggestListingText(item){
 const type=item.property_type||'hébergement',place=item.location||'Guadeloupe',guests=item.max_guests?item.max_guests+' voyageurs':'vos vacances',beds=item.bedroom_count?item.bedroom_count+' chambre'+(item.bedroom_count>1?'s':''):'un espace confortable';
 const a=item.amenities||[],has=k=>a.some(x=>x.toLowerCase().includes(k));
 const perks=[has('piscine')?'profiter de la piscine':null,has('plage')||has('mer')?'rejoindre facilement le bord de mer':null,has('climatisation')?'retrouver la fraîcheur après vos journées au soleil':null,has('terrasse')||has('jardin')?'savourer les moments de détente en extérieur':null,has('wi-fi')||has('wifi')?'rester connecté pendant votre séjour':null].filter(Boolean);
 return [
 'Installez-vous dans ce '+type.toLowerCase()+' situé à '+place+', idéal pour '+guests+'. Avec '+beds+', il offre un cadre agréable pour découvrir la Guadeloupe à votre rythme.'+(perks.length?' Vous pourrez notamment '+perks.join(', ')+'.':''),
 'Cap sur '+place+' ! Ce '+type.toLowerCase()+' accueille jusqu’à '+(item.max_guests||'plusieurs')+' voyageurs et constitue un point de départ pratique pour profiter de l’île. '+(a.length?'Vous apprécierez notamment : '+a.join(', ').toLowerCase()+'.':'Un hébergement à personnaliser selon vos envies.'),
 'Posez vos valises à '+place+' dans un logement pensé pour des vacances simples et confortables. '+(item.bedroom_count?item.bedroom_count+' chambre(s) pour ':'Un espace pour ')+(item.max_guests||'vos')+' voyageurs, avec tout le nécessaire pour profiter de votre séjour.'
 ];
}
function enablePrivatePreviewEditing(site,rows){
 activePreviewSite=site;currentSite=site;
 const banner=$('previewBanner');if(banner)banner.remove();
 const oldButton=$('previewSiteEditorButton');if(oldButton)oldButton.remove();
 enablePreviewPhotoEditing(site);
}
function openPreviewListingEditor(item){
 if(!item)return;const suggestions=suggestListingText(item);
 const modal=previewModal('<h2>Modifier '+esc(item.title)+'</h2><p>Personnalisez la fiche de ce logement. Vos changements seront enregistrés et visibles immédiatement dans l’aperçu privé.</p><form id="previewListingEditForm" data-id="'+esc(item.id)+'"><div class="formgrid">'+
  '<div class="field full form-section-heading"><h4>01 · Informations du logement</h4><p>Les informations essentielles affichées aux voyageurs.</p></div>'+field('Nom du logement','title',item.title)+field('Commune / secteur','location',item.location)+field('Type de logement','property_type',item.property_type)+field('Voyageurs maximum','max_guests',item.max_guests,'number')+field('Nombre de chambres','bedroom_count',item.bedroom_count,'number')+field('Nombre de salles de bain','bathroom_count',item.bathroom_count,'number')+field('Prix à partir de (€ / nuit)','price_from',item.price_from,'number')+field('Prix maximum (€ / nuit)','price_to',item.price_to,'number')+'<div class="field full form-section-heading"><h4>Conditions de réservation</h4><p>Ces règles s’appliquent à chaque demande sur ce logement.</p></div>'+field('Réserver au minimum X jours avant l’arrivée','min_notice_days',item.min_notice_days??0,'number')+field('Nombre minimum de nuits','min_nights',item.min_nights??1,'number')+field('Nombre maximum de nuits (0 = sans limite)','max_nights',item.max_nights??0,'number')+
  '<div class="field full form-section-heading"><h4>02 · Textes de présentation</h4><p>Présentez votre hébergement avec des textes accueillants et précis.</p></div><div class="field full"><label>Phrase de présentation</label><input name="summary" value="'+esc(item.summary||'')+'" placeholder="Une phrase courte qui donne envie de découvrir le logement"><div class="suggestion-list"><strong>Choisir une suggestion</strong>'+suggestListingSummary(item).map((v,i)=>'<button type="button" data-use-summary="'+i+'">Proposition '+(i+1)+'</button>').join('')+'</div></div><div class="field full description-editor-field"><label>Description détaillée</label><textarea name="description" placeholder="Décrivez les espaces, l’ambiance et les points forts du logement…">'+esc(item.description||'')+'</textarea><div class="suggestion-list"><strong>Suggestions adaptées à ce logement</strong>'+suggestions.map((v,i)=>'<button type="button" data-use-suggestion="'+i+'">Utiliser la proposition '+(i+1)+'</button>').join('')+'</div></div>'+
  '<div class="field full form-section-heading"><h4>03 · Photos du logement</h4><p>Ajoutez plusieurs photos pour mettre en valeur les pièces et les espaces extérieurs.</p></div>'+imagePickerMarkup('photo_urls','Galerie de photos',(item.photo_urls||[]).join('\n'),true,item.photo_crop||{})+
  '<div class="field full form-section-heading"><h4>04 · Équipements et services</h4><p>Cochez les prestations réellement disponibles dans le logement.</p></div><div class="field full"><label>Équipements disponibles</label>'+buildAmenityChoices(item.amenities||[])+'<label>Autres équipements ou services</label><input name="custom_amenities" value="'+esc((item.amenities||[]).filter(a=>!PREVIEW_AMENITIES.includes(a)).join(', '))+'" placeholder="Ex. Plancha, douche extérieure, coffre-fort"></div></div><div class="admin-actions"><button class="btn" type="submit">Enregistrer les modifications</button><span class="status" id="previewListingEditStatus" aria-live="polite"></span></div></form>');
 setupImageEditors();
 modal.querySelectorAll('[data-use-suggestion]').forEach(btn=>btn.addEventListener('click',()=>{modal.querySelector('[name="description"]').value=suggestions[Number(btn.dataset.useSuggestion)];}));
 const summaries=suggestListingSummary(item);modal.querySelectorAll('[data-use-summary]').forEach(btn=>btn.addEventListener('click',()=>{modal.querySelector('[name="summary"]').value=summaries[Number(btn.dataset.useSummary)];}));
 modal.querySelector('#previewListingEditForm').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget,data=new FormData(form),st=$('previewListingEditStatus'),value=k=>String(data.get(k)||'').trim();
  const amenities=[...modal.querySelectorAll('[data-preview-amenity]:checked')].map(x=>x.value).concat(value('custom_amenities').split(',').map(x=>x.trim()).filter(Boolean));
  const payload={title:value('title'),location:value('location'),property_type:value('property_type'),max_guests:value('max_guests')?Number(value('max_guests')):null,bedroom_count:value('bedroom_count')?Number(value('bedroom_count')):null,bathroom_count:value('bathroom_count')?Number(value('bathroom_count')):null,price_from:value('price_from')?Number(value('price_from')):null,price_to:value('price_to')?Number(value('price_to')):null,min_notice_days:Math.max(0,Number(value('min_notice_days')||0)),min_nights:Math.max(1,Number(value('min_nights')||1)),max_nights:Math.max(0,Number(value('max_nights')||0))||null,summary:value('summary'),description:value('description'),photo_urls:value('photo_urls').split(/\\n|\r?\n/).map(x=>x.trim()).filter(Boolean),photo_crop:(()=>{try{return JSON.parse(value('photo_crop')||'{}')}catch(_){return {}}})(),amenities,updated_at:new Date().toISOString()};
  st.textContent='Enregistrement…';try{await api('public_listings?id=eq.'+encodeURIComponent(item.id)+'&user_id=eq.'+encodeURIComponent(currentUser.id),'PATCH',payload);modal.hidden=true;await loadPublic();}catch(err){st.textContent='Erreur : '+err.message;}
 });
}

function showAdmin(){document.documentElement.classList.add('owner-entry');document.documentElement.classList.remove('owner-workspace-ready');$('publicApp').style.display='none';$('adminApp').style.display='none'}
// L’accès propriétaire passe exclusivement par la session Planning. Ne jamais afficher de formulaire de connexion local.
function renderLogin(){document.documentElement.classList.add('owner-entry');document.documentElement.classList.add('owner-workspace-ready');$('publicApp').style.display='none';$('adminApp').style.display='block';$('adminContent').innerHTML='<div class="admin-card"><h3>Connexion à Planning Conciergerie nécessaire</h3><p>'+esc(ownerAccessMessage||'La session Planning Conciergerie n’a pas été retrouvée sur ce site.')+'</p><p>Ouvrez Planning Conciergerie, connectez-vous à votre compte, puis revenez dans votre espace site.</p><a class="details" href="'+PLANNING_URL+'">← Retour à Planning Conciergerie</a></div>';}
function field(label,name,value,type='text'){return '<div class="field"><label>'+label+'</label><input name="'+name+'" type="'+type+'" value="'+esc(value??'')+'" '+(type==='number'?'min="0" step="1"':'')+'></div>'}
function imagePickerMarkup(name,label,value,multiple,crop){
 const input=multiple
  ?'<textarea name="'+name+'" placeholder="Une image par ligne, ou collez directement vos photos…">'+esc(value||'')+'</textarea>'
  :'<input name="'+name+'" type="url" value="'+esc(value||'')+'" placeholder="Collez une image ici ou ajoutez une URL">';
 return '<div class="field full image-field"><label>'+label+(multiple?' — plusieurs photos possibles':'')+'</label><div class="image-editor" data-image-editor data-multiple="'+(multiple?'true':'false')+'">'+input+
  (name==='photo_urls'?'<input type="hidden" name="photo_crop" value="'+esc(JSON.stringify(crop||{}))+'">':'')+
  '<div class="image-dropzone" tabindex="0" data-image-dropzone><strong>＋ '+(multiple?'Ajouter plusieurs photos':'Ajouter une photo')+'</strong><span>'+(multiple?'Sélectionnez plusieurs fichiers en une fois, collez plusieurs images avec Ctrl + V ou glissez-déposez vos photos.':'Collez une image avec Ctrl + V, glissez-déposez-la ou choisissez un fichier.')+'</span><button type="button" class="image-choose" data-image-choose>'+(multiple?'Choisir des photos':'Choisir une photo')+'</button><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" '+(multiple?'multiple':'')+' hidden data-image-files></div>'+
  '<div class="image-preview-list" data-image-preview-list></div><small>'+(multiple?'Vous pouvez ajouter les photos en plusieurs fois.':'')+' Formats JPG, PNG, WEBP ou GIF · 8 Mo maximum par image.</small></div></div>';
}
async function gentlyEnhanceSiteImage(ref){
 const url=siteImageUrl(ref);if(!url)throw new Error('Photo non accessible.');
 const img=new Image();img.crossOrigin='anonymous';img.decoding='async';
 await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Impossible de lire cette photo.'));img.src=url;});
 if(!img.naturalWidth||!img.naturalHeight)throw new Error('Cette photo est vide ou illisible.');
 // Analyse miniature pour adapter l'exposition à chaque photo, plutôt que d'appliquer
 // le même éclaircissement à toutes les pièces et à toutes les lumières.
 const sample=document.createElement('canvas'),sw=64,sh=Math.max(1,Math.round(64*img.naturalHeight/img.naturalWidth));
 sample.width=sw;sample.height=Math.min(64,sh);
 const sampleCtx=sample.getContext('2d',{willReadFrequently:true});if(!sampleCtx)throw new Error('Analyse de la photo impossible.');
 sampleCtx.drawImage(img,0,0,sample.width,sample.height);
 const sampleData=sampleCtx.getImageData(0,0,sample.width,sample.height).data;
 let luminance=0,weight=0;
 for(let i=0;i<sampleData.length;i+=4){if(sampleData[i+3]<16)continue;luminance+=(0.2126*sampleData[i]+0.7152*sampleData[i+1]+0.0722*sampleData[i+2])/255;weight++;}
 const average=weight?luminance/weight:0.5;
 // Correction douce : éclaircit davantage une photo sombre, mais presque pas une photo déjà claire.
 const exposure=Math.max(0.96,Math.min(1.13,0.49/Math.max(0.12,average)));
 const scale=Math.min(1,3000/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Retouche non disponible.');
 ctx.drawImage(img,0,0,canvas.width,canvas.height);
 let frame;try{frame=ctx.getImageData(0,0,canvas.width,canvas.height);}catch(_){throw new Error('Cette photo ne peut pas être retouchée depuis son emplacement.');}
 const data=frame.data,contrast=1.035,saturation=1.055;
 for(let i=0;i<data.length;i+=4){
  if(data[i+3]===0)continue;
  let rr=data[i]*exposure,gg=data[i+1]*exposure,bb=data[i+2]*exposure;
  // Récupération légère des ombres et protection des hautes lumières.
  const y=(0.2126*rr+0.7152*gg+0.0722*bb)/255;
  const lift=7*Math.pow(1-Math.min(1,y),2);
  rr+=lift;gg+=lift;bb+=lift;
  rr=(rr-127.5)*contrast+127.5;gg=(gg-127.5)*contrast+127.5;bb=(bb-127.5)*contrast+127.5;
  const gray=0.2126*rr+0.7152*gg+0.0722*bb;
  data[i]=Math.max(0,Math.min(255,gray+(rr-gray)*saturation));
  data[i+1]=Math.max(0,Math.min(255,gray+(gg-gray)*saturation));
  data[i+2]=Math.max(0,Math.min(255,gray+(bb-gray)*saturation));
 }
 ctx.putImageData(frame,0,0);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.94));if(!blob)throw new Error('Export impossible.');
 return new File([blob],'photo-amelioree.jpg',{type:'image/jpeg'});
}
async function optimizeSiteImage(file){
 // Les GIF sont conservés tels quels pour préserver leur animation.
 if(file.type==='image/gif')return file;
 const objectUrl=URL.createObjectURL(file);
 try{
  const image=new Image();image.decoding='async';image.src=objectUrl;
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Impossible de lire cette image.'));});
  const scale=Math.min(1,1920/Math.max(image.naturalWidth,image.naturalHeight));
  // Une image déjà aux bonnes dimensions et légère n'est pas recompressée.
  if(scale===1&&file.size<=350*1024)return file;
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const context=canvas.getContext('2d');if(!context)return file;
  context.drawImage(image,0,0,canvas.width,canvas.height);
  // Même les WebP trop lourdes sont réencodées à la qualité standard de 82 %.
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.82));
  // Ne jamais remplacer une image par un fichier plus lourd ou une conversion ratée.
  if(!blob||blob.size>=file.size)return file;
  return new File([blob],file.name.replace(/\.[^.]+$/,'.webp'),{type:'image/webp',lastModified:Date.now()});
 }finally{URL.revokeObjectURL(objectUrl);}
}
async function uploadSiteImage(file){
 if(!file||!file.type?.startsWith('image/'))throw new Error('Choisissez un fichier image.');
 if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))throw new Error('Format accepté : JPG, PNG, WEBP ou GIF.');
 if(file.size>8*1024*1024)throw new Error('Chaque image doit faire 8 Mo maximum.');
 if(!session?.access_token||!currentUser?.id)throw new Error('Connectez-vous pour ajouter une image.');
 const optimized=await optimizeSiteImage(file);
 const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'})[optimized.type];
 const path=currentUser.id+'/'+Date.now()+'-'+crypto.randomUUID()+'.'+ext;
 const response=await fetch(SB_URL+'/storage/v1/object/site-images-private/'+path.split('/').map(encodeURIComponent).join('/'),{
  method:'POST',headers:{apikey:SB_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':optimized.type,'Cache-Control':'max-age=3600','x-upsert':'false'},body:optimized
 });
 if(!response.ok){const message=await response.text();throw new Error('Envoi impossible : '+message.slice(0,180));}
 await createOwnerSignedImage(path);
 return 'private:'+path;
}
function setupImageEditors(){
 document.querySelectorAll('[data-image-editor]').forEach(editor=>{
  if(editor.dataset.ready==='1')return;editor.dataset.ready='1';
  const field=editor.querySelector('[name="photo_urls"]')||editor.querySelector('[name]'),cropField=editor.querySelector('[name="photo_crop"]'),zone=editor.querySelector('[data-image-dropzone]'),picker=editor.querySelector('[data-image-files]'),choose=editor.querySelector('[data-image-choose]'),previews=editor.querySelector('[data-image-preview-list]');
  const values=()=>editor.dataset.multiple==='true'?field.value.split(/\\n|\r?\n/).map(x=>x.trim()).filter(Boolean):[field.value.trim()].filter(Boolean);
  const setValues=next=>{const previous=values(),previousCrops=crops(),mapped={};next.forEach((url,i)=>{const oldIndex=previous.indexOf(url);if(oldIndex>=0&&previousCrops[oldIndex])mapped[i]=previousCrops[oldIndex];});if(cropField)cropField.value=JSON.stringify(mapped);field.value=editor.dataset.multiple==='true'?next.join('\n'):(next[0]||'');field.dispatchEvent(new Event('input',{bubbles:true}));};
  const crops=()=>{try{return JSON.parse(cropField?.value||'{}')||{};}catch(_){return {};}};
  const cropTransform=(c,img,frame)=>{const z=Number(c.z??1),x=Number(c.x??50),y=Number(c.y??50),w=frame?.clientWidth||1,h=frame?.clientHeight||1,nw=img?.naturalWidth||w,nh=img?.naturalHeight||h,contain=Math.min(w/nw,h/nh),cover=Math.max(w/nw,h/nh),factor=(cover/contain)*z;return 'translate('+((50-x)*(factor-1))+'%, '+((50-y)*(factor-1))+'%) scale('+factor+')';};
  const applyEditorCrop=(img,c)=>{const frame=img.parentElement;if(!frame||!img.naturalWidth||!img.naturalHeight)return;img.style.objectFit='contain';img.style.transform=cropTransform(c,img,frame);};
  const setCrop=(index,axis,value)=>{const all=crops();all[index]={...(all[index]||{}),[axis]:Number(value)};if(cropField)cropField.value=JSON.stringify(all);const img=previews.querySelector('[data-photo-card="'+index+'"] img');if(img)applyEditorCrop(img,all[index]);};
   const openPhotoCrop=index=>{
   const url=values()[index];if(!url)return;
   const all=crops(),initial={x:Number(all[index]?.x??50),y:Number(all[index]?.y??50),z:Number(all[index]?.z??1)};
   const overlay=document.createElement('div');overlay.className='photo-crop-overlay';
   overlay.innerHTML='<section class="photo-crop-dialog" role="dialog" aria-modal="true" aria-label="Recadrer la photo"><header><strong>Recadrer la photo</strong><button type="button" data-crop-close aria-label="Fermer">×</button></header><p>Faites glisser la photo pour choisir le cadrage, puis ajustez le zoom.</p><div class="photo-crop-viewport"><img draggable="false" src="'+esc(siteImageUrl(url))+'" alt="Aperçu du recadrage" loading="lazy" decoding="async"></div><label class="photo-crop-zoom">Zoom <input type="range" min="0.1" max="3" step="0.01" value="'+initial.z+'"><span>'+initial.z.toFixed(1)+'×</span></label><footer><button type="button" data-crop-reset>Réinitialiser</button><button type="button" data-crop-save>Valider</button></footer></section>';
   document.body.appendChild(overlay);const viewport=overlay.querySelector('.photo-crop-viewport'),img=viewport.querySelector('img'),zoom=overlay.querySelector('input[type=range]'),zoomLabel=overlay.querySelector('.photo-crop-zoom span');
   let crop={...initial},pointer=null,lastX=0,lastY=0;
   const scaleFactor=()=>{const r=viewport.getBoundingClientRect(),nw=img.naturalWidth||r.width,nh=img.naturalHeight||r.height,contain=Math.min(r.width/nw,r.height/nh),cover=Math.max(r.width/nw,r.height/nh);return (cover/contain)*crop.z;};
   const paint=()=>{img.style.objectPosition='50% 50%';img.style.objectFit='contain';img.style.transform=cropTransform(crop,img,viewport);zoom.value=crop.z;zoomLabel.textContent=crop.z.toFixed(2)+'×';img.style.cursor=pointer===null?'grab':'grabbing';};
   img.addEventListener('load',paint);
   const close=()=>overlay.remove();
   img.addEventListener('pointerdown',e=>{pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;img.setPointerCapture(pointer);e.preventDefault();});
   img.addEventListener('pointermove',e=>{if(pointer!==e.pointerId)return;const rect=viewport.getBoundingClientRect(),pan=scaleFactor()-1;if(pan>0){crop.x=Math.max(0,Math.min(100,crop.x-(e.clientX-lastX)/rect.width*100/pan));crop.y=Math.max(0,Math.min(100,crop.y-(e.clientY-lastY)/rect.height*100/pan));}lastX=e.clientX;lastY=e.clientY;paint();});
   const stop=e=>{if(pointer===e.pointerId)pointer=null;};img.addEventListener('pointerup',stop);img.addEventListener('pointercancel',stop);
   zoom.addEventListener('input',()=>{crop.z=Number(zoom.value);paint();});
   overlay.querySelector('[data-crop-reset]').addEventListener('click',()=>{crop={x:50,y:50,z:1};paint();});
   overlay.querySelector('[data-crop-save]').addEventListener('click',()=>{const current=crops();current[index]=crop;if(cropField)cropField.value=JSON.stringify(current);const card=previews.querySelector('[data-photo-card="'+index+'"] img');if(card)applyEditorCrop(card,crop);close();});
   overlay.querySelector('[data-crop-close]').addEventListener('click',close);overlay.addEventListener('click',e=>{if(e.target===overlay)close();});paint();
  };
  const openPhotoActions=index=>{
    const overlay=document.createElement('div');overlay.className='photo-crop-overlay';
    overlay.innerHTML='<section class="photo-crop-dialog" role="dialog" aria-modal="true" aria-label="Modifier la photo"><header><strong>Modifier la photo</strong><button type="button" data-edit-close aria-label="Fermer">×</button></header><p>Choisissez ce que vous souhaitez faire sur cette photo.</p><div class="photo-edit-actions"><button type="button" data-edit-crop>✂ Recadrer</button><button type="button" data-edit-enhance>☀ Embellir</button><button type="button" data-edit-reset>↺ Réinitialiser le cadrage</button></div></section>';
    document.body.appendChild(overlay);const close=()=>overlay.remove();
    overlay.querySelector('[data-edit-close]').addEventListener('click',close);overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
    overlay.querySelector('[data-edit-crop]').addEventListener('click',()=>{close();openPhotoCrop(index);});
    overlay.querySelector('[data-edit-reset]').addEventListener('click',()=>{const current=crops();delete current[index];if(cropField)cropField.value=JSON.stringify(current);render();close();});
    overlay.querySelector('[data-edit-enhance]').addEventListener('click',async e=>{const btn=e.currentTarget,next=values();btn.disabled=true;btn.textContent='Traitement…';try{const file=await gentlyEnhanceSiteImage(next[index]),replacement=await uploadSiteImage(file);next[index]=replacement;setValues(next);render();close();}catch(err){btn.disabled=false;btn.textContent='Réessayer';overlay.querySelector('p').textContent='Amélioration impossible : '+err.message;}});
   };
  const render=()=>{const list=values();previews.innerHTML=list.map((url,i)=>'<div class="image-preview" draggable="true" data-photo-card="'+i+'" title="Glissez cette photo pour changer sa place"><div class="image-preview-photo"><img style="object-position:50% 50%;object-fit:contain;transform:scale(1)" src="'+esc(siteImageUrl(url))+'" alt="Aperçu de la photo" loading="lazy" decoding="async"></div><button type="button" data-remove-image="'+esc(url)+'" aria-label="Supprimer cette photo" title="Supprimer">×</button><div class="photo-cover">'+(i===0?'★ Photo principale':'Photo '+(i+1))+'</div><div class="photo-tools"><button type="button" class="photo-crop-open" data-photo-edit="'+i+'">✎ Modifier</button></div></div>').join('');
    previews.querySelectorAll('[data-photo-card] img').forEach(img=>{const crop=crops()[Number(img.closest('[data-photo-card]').dataset.photoCard)]||{};const apply=()=>applyEditorCrop(img,crop);if(img.complete)apply();else img.addEventListener('load',apply,{once:true});});
    previews.querySelectorAll('[data-photo-card]').forEach(card=>{
     card.addEventListener('dragstart',e=>{card.classList.add('photo-dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',card.dataset.photoCard);});
     card.addEventListener('dragend',()=>{previews.querySelectorAll('.photo-dragging,.photo-drop-target').forEach(el=>el.classList.remove('photo-dragging','photo-drop-target'));});
     card.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='move';card.classList.add('photo-drop-target');});
     card.addEventListener('dragleave',()=>card.classList.remove('photo-drop-target'));
     card.addEventListener('drop',e=>{e.preventDefault();const from=Number(e.dataTransfer.getData('text/plain')),to=Number(card.dataset.photoCard),next=values();if(!Number.isInteger(from)||from<0||from>=next.length||from===to)return;const [moved]=next.splice(from,1);next.splice(to,0,moved);setValues(next);render();});
    });
    previews.querySelectorAll('[data-photo-edit]').forEach(btn=>btn.addEventListener('click',()=>openPhotoActions(Number(btn.dataset.photoEdit))));
   previews.querySelectorAll('[data-crop-axis]').forEach(input=>input.addEventListener('input',()=>setCrop(Number(input.dataset.cropIndex),input.dataset.cropAxis,input.value)));
   // Sur téléphone : appui long directement sur la photo, puis glisser.
   // La zone de l'image seule désactive le geste de défilement pendant le déplacement ;
   // le reste de la carte conserve le défilement normal de la page.
   previews.querySelectorAll('[data-photo-card] img').forEach(img=>{
    img.style.touchAction='none';
    img.style.cursor='grab';
    let holdTimer=null,dragPointer=null,dragStarted=false,sourceCard=null,dragGhost=null;
    const clearTouchDrag=()=>{
     if(holdTimer){clearTimeout(holdTimer);holdTimer=null;}
     previews.querySelectorAll('.photo-dragging,.photo-drop-target').forEach(el=>el.classList.remove('photo-dragging','photo-drop-target'));
     if(dragGhost){dragGhost.remove();dragGhost=null;}
     dragPointer=null;dragStarted=false;sourceCard=null;
    };
    img.addEventListener('pointerdown',e=>{
     if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
     if(e.button!==undefined&&e.button!==0)return;
     sourceCard=img.closest('[data-photo-card]');dragPointer=e.pointerId;
     holdTimer=setTimeout(()=>{
      if(!sourceCard)return;
      dragStarted=true;sourceCard.classList.add('photo-dragging');
      dragGhost=img.cloneNode(true);dragGhost.className='photo-drag-ghost';document.body.appendChild(dragGhost);
      const rect=img.getBoundingClientRect();dragGhost.style.left=(rect.left+rect.width/2)+'px';dragGhost.style.top=(rect.top+rect.height/2)+'px';
      try{img.setPointerCapture(e.pointerId);}catch(_){}
     },320);
    });
    img.addEventListener('pointermove',e=>{
     if(dragPointer!==e.pointerId)return;
     if(!dragStarted&&holdTimer){if(Math.abs(e.movementX)+Math.abs(e.movementY)>12){clearTimeout(holdTimer);holdTimer=null;}return;}
     if(!dragStarted)return;
     e.preventDefault();
     if(dragGhost){dragGhost.style.left=e.clientX+'px';dragGhost.style.top=e.clientY+'px';}
     previews.querySelectorAll('.photo-drop-target').forEach(el=>el.classList.remove('photo-drop-target'));
     const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-photo-card]');
     if(target&&target!==sourceCard)target.classList.add('photo-drop-target');
    });
    const finishTouchDrag=e=>{
     if(dragPointer!==e.pointerId)return;
     if(holdTimer){clearTimeout(holdTimer);holdTimer=null;}
     if(dragStarted&&sourceCard){
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-photo-card]');
      const from=Number(sourceCard.dataset.photoCard),to=target?Number(target.dataset.photoCard):-1,next=values();
      if(Number.isInteger(from)&&Number.isInteger(to)&&from>=0&&to>=0&&from<next.length&&to<next.length&&from!==to){
       const [moved]=next.splice(from,1);next.splice(to,0,moved);setValues(next);render();
      }
     }
     clearTouchDrag();
    };
    img.addEventListener('pointerup',finishTouchDrag);
    img.addEventListener('pointercancel',clearTouchDrag);
    img.addEventListener('lostpointercapture',()=>{if(dragStarted)clearTouchDrag();});
   });
   previews.querySelectorAll('[data-remove-image]').forEach(btn=>btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const url=btn.dataset.removeImage,overlay=document.createElement('div');overlay.className='photo-delete-confirm-overlay';overlay.innerHTML='<div class="photo-delete-confirm-box" role="dialog" aria-modal="true" aria-labelledby="photoDeleteTitle"><h3 id="photoDeleteTitle">Supprimer cette photo ?</h3><p>Cette photo sera retirée de la sélection.</p><div class="photo-delete-confirm-actions"><button type="button" data-cancel-delete>Annuler</button><button type="button" data-confirm-delete>Supprimer</button></div></div>';const close=()=>overlay.remove();overlay.addEventListener('click',ev=>{if(ev.target===overlay)close();});overlay.querySelector('[data-cancel-delete]').addEventListener('click',close);overlay.querySelector('[data-confirm-delete]').addEventListener('click',()=>{setValues(values().filter(x=>x!==url));close();render();});document.body.appendChild(overlay);overlay.querySelector('[data-cancel-delete]').focus();}));

  };
  const addFiles=async files=>{const list=[...files].filter(f=>f.type?.startsWith('image/'));if(!list.length)return;zone.classList.add('uploading');zone.querySelector('span').textContent='Envoi des photos…';choose.disabled=true;
   try{const urls=[];for(const file of list)urls.push(await uploadSiteImage(file));const next=editor.dataset.multiple==='true'?[...values(),...urls]:[urls[0]];field.value=editor.dataset.multiple==='true'?next.join('\n'):next[0];render();zone.querySelector('span').textContent='Photo ajoutée. Vous pouvez en ajouter d’autres.';}
   catch(err){zone.querySelector('span').textContent=err.message;}
   finally{zone.classList.remove('uploading');choose.disabled=false;picker.value='';}
  };
  choose.addEventListener('click',()=>picker.click());zone.addEventListener('click',e=>{if(!e.target.closest('button'))picker.click();});
  picker.addEventListener('change',()=>addFiles(picker.files));
  zone.addEventListener('dragover',e=>{e.preventDefault();zone.classList.add('dragover');});
  zone.addEventListener('dragleave',()=>zone.classList.remove('dragover'));
  zone.addEventListener('drop',e=>{e.preventDefault();zone.classList.remove('dragover');addFiles(e.dataTransfer.files);});
  editor.addEventListener('paste',e=>{const files=[...(e.clipboardData?.items||[])].filter(i=>i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);if(files.length){e.preventDefault();addFiles(files);}});
  field.addEventListener('input',render);render();
 });
}

function safeCustomBlockUrl(raw){
 const value=String(raw||'').trim();if(!value)return '';
 const normalized=/^www\./i.test(value)?'https://'+value:value;
 if(/^#[A-Za-z][A-Za-z0-9_-]*$/.test(normalized))return normalized;
 if(/^(https?:\/\/|mailto:|tel:)/i.test(normalized)){
  try{const parsed=new URL(normalized,location.href);if(['http:','https:','mailto:','tel:'].includes(parsed.protocol))return normalized;}catch(_){}
 }
 throw new Error('Lien invalide : utilisez une adresse https://, http://, mailto: ou tel:.');
}
function renderCustomSiteBlocks(site){
 const host=$('customSiteBlocks');if(!host)return;
 const blocks=Array.isArray(site?.site_texts?.custom_blocks)?site.site_texts.custom_blocks:[];
 const privatePreview=new URLSearchParams(location.search).get('preview')==='1';
 blocks.forEach(block=>{if(block&&!block.id)block.id=crypto.randomUUID();});
 document.querySelectorAll('.custom-site-blocks-placement,.custom-site-block-canvas').forEach(el=>el.remove());host.innerHTML='';
 const targets={hero:'.hero',intro:'.intro',listings:'.listings',destination:'.experience',contact:'.contact',footer:'footer'},groups=new Map();
 blocks.forEach(block=>{const title=String(block.title||'').trim(),body=String(block.text||'').trim(),image=siteImageUrl(block.image_url||''),href=safeCustomBlockUrl(block.link_url||''),p=block.placement||{},htmlText=String(block.text_html||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|&#8203;/gi,' ').trim();if(!title&&!body&&!image&&!href&&!htmlText&&!(privatePreview&&p.mode==='canvas'))return;const target=targets[p.target]?p.target:'intro';if(p.mode==='canvas'){const anchor=document.querySelector(targets[target]);if(!anchor)return;anchor.style.position='relative';const box=document.createElement('article');box.className='custom-site-block custom-site-block-canvas';box.dataset.customCanvasId=block.id;box.style.left=Math.max(0,Math.min(100,Number(p.x)||0))+'%';box.style.top=(!privatePreview&&target==='contact'&&href&&!title&&!body&&!image&&!htmlText)?'calc(100% - '+(Math.max(60,Math.min(1600,Number(p.height)||180))/2+65)+'px)':Math.max(0,Math.min(100,Number(p.y)||0))+'%';box.style.width=Math.max(10,Math.min(100,Number(p.width)||40))+'%';box.style.height=Math.max(60,Math.min(1600,Number(p.height)||180))+'px';box.style.position='absolute';box.style.boxSizing='border-box';box.style.margin='0';box.style.zIndex='4';box.style.overflow=privatePreview?'auto':'visible';const imageHtml=image?'<img class="custom-site-block-image" src="'+esc(image)+'" alt="Image ajoutée" loading="lazy">':'';const hasText=!!(String(block.text_html||'').trim()||body);const textHtml=(hasText||privatePreview)?'<div class="custom-site-block-copy custom-block-editable-text" data-custom-text="'+esc(block.id)+'"'+(privatePreview?' contenteditable="true"':'')+' data-placeholder="Cliquez ici pour écrire votre texte">'+(block.text_html?sanitizeCustomTextHtml(block.text_html):(body?'<p>'+esc(body).replace(/\n/g,'<br>')+'</p>':'<p><br></p>'))+'</div>':'';const linkHtml=href?'<div class="custom-site-block-copy"><a class="custom-site-block-link" href="'+esc(href)+'"'+(/^https?:\/\//i.test(href)?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(block.link_label||href)+' →</a></div>':'';box.innerHTML=imageHtml+textHtml+linkHtml;anchor.appendChild(box);if(document.body.classList.contains('custom-inline-editing'))customInlineAttachInteractions();return;}const position=p.position==='before'?'before':'after',key=target+':'+position;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({block,title,body,image,href});});
 groups.forEach((items,key)=>{const [target,position]=key.split(':'),anchor=document.querySelector(targets[target]);if(!anchor)return;const wrapper=document.createElement('section');wrapper.className='custom-site-blocks custom-site-blocks-placement';wrapper.innerHTML=items.map(({block,title,body,image,href})=>{const imageHtml=image?'<img class="custom-site-block-image" src="'+esc(image)+'" alt="'+esc(title||'Illustration')+'" loading="lazy">':'';const textHtml=body.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('');const copy=title||body||href?'<div class="custom-site-block-copy">'+(title?'<h2>'+esc(title)+'</h2>':'')+textHtml+(href?'<a class="custom-site-block-link" href="'+esc(href)+'"'+(/^https?:\/\//i.test(href)?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(block.link_label||'En savoir plus')+' →</a>':'')+'</div>':'';return '<article class="custom-site-block" data-custom-block-id="'+esc(block.id||'')+'">' + imageHtml+copy+'</article>';}).join('');anchor.insertAdjacentElement(position==='before'?'beforebegin':'afterend',wrapper);});
 // En aperçu privé, chaque bloc reçoit aussi son propre gestionnaire de clic.
 // Cela évite de dépendre uniquement de la délégation globale d’événements.
 if(new URLSearchParams(location.search).get('preview')==='1'){
  host.querySelectorAll('[data-custom-block-id],.custom-site-block-canvas').forEach(element=>{
   if(element.dataset.directEditReady==='1')return;
   element.dataset.directEditReady='1';
   element.style.cursor='pointer';
   element.addEventListener('click',event=>{
    if(document.body.classList.contains('custom-inline-editing'))return;
    const id=element.dataset.customCanvasId||element.dataset.customBlockId;
    if(!id)return;
    event.preventDefault();event.stopPropagation();
    openExistingCustomBlockInEditor(id,element);
   },true);
  });
 }
 const editing=document.body.classList.contains('custom-inline-editing');
 host.querySelectorAll('.custom-site-block-canvas').forEach(box=>{const txt=box.querySelector('[data-custom-text]');if(txt&&!editing)txt.removeAttribute('contenteditable');box.classList.toggle('custom-image-only',!!box.querySelector('.custom-site-block-image')&&(!txt||!txt.textContent.trim()));});
}
let customCanvasSelecting=false,customCanvasStart=null,customCanvasOverlay=null,customCanvasSelectionHandled=false;
function openExistingCustomBlockInEditor(id,element){
 if(!currentSite||!id)return;
 if(!currentSite.site_texts)currentSite.site_texts={};
 if(!Array.isArray(currentSite.site_texts.custom_blocks))currentSite.site_texts.custom_blocks=[];
 currentSite.site_texts.custom_blocks.forEach(block=>{if(block&&!block.id)block.id=crypto.randomUUID();});
 const source=currentSite.site_texts.custom_blocks.find(block=>String(block.id)===String(id));
 if(!source){showPreviewPhotoNotice('Cette case n’a pas pu être identifiée. Rechargez l’aperçu puis réessayez.');return;}
 const rect=element?.getBoundingClientRect?.()||null;
 openCustomBlocksManager();
 const editable=customInlineEditor.blocks.find(block=>String(block.id)===String(id));
 if(!editable){showPreviewPhotoNotice('Impossible de charger cette case dans l’éditeur.');return;}
 customInlineEditor.selectedId=id;
 if(editable.placement?.mode!=='canvas')customInlineConvertLegacyBlockToCanvas(id,null,rect);
 else{customInlineRender();customInlineFocusText(id);customInlineUpdateSelectionUI();}
}
function installCustomExistingBlockEditor(){
 if(document.body.dataset.customExistingBlockEditorReady==='1')return;
 document.body.dataset.customExistingBlockEditorReady='1';
 document.addEventListener('click',e=>{
  if(new URLSearchParams(location.search).get('preview')!=='1'||document.body.classList.contains('custom-inline-editing'))return;
  const target=e.target instanceof Element?e.target:null;if(!target)return;
  const canvas=target.closest('.custom-site-block-canvas');
  const legacy=canvas?null:target.closest('[data-custom-block-id]:not(.custom-site-block-canvas)');
  const blockElement=canvas||legacy;if(!blockElement)return;
  const id=canvas?canvas.dataset.customCanvasId:legacy.dataset.customBlockId;if(!id)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  openExistingCustomBlockInEditor(id,blockElement);
 },true);
}
function installCustomInsertPencil(){installCustomExistingBlockEditor();if(new URLSearchParams(location.search).get('preview')!=='1'||$('customInsertPencil'))return;const b=document.createElement('button');b.type='button';b.id='customInsertPencil';b.className='custom-insert-pencil';b.title='Dessiner un rectangle sur la page';b.setAttribute('aria-label','Dessiner un rectangle sur la page');b.textContent='＋';b.addEventListener('click',()=>{customCanvasSelecting=!customCanvasSelecting;b.textContent=customCanvasSelecting?'✕':'＋';b.title=customCanvasSelecting?'Annuler la sélection':'Dessiner un rectangle sur la page';document.body.classList.toggle('custom-canvas-selecting',customCanvasSelecting);if(customCanvasSelecting)showPreviewPhotoNotice('Cliquez-glissez sur la page pour dessiner votre rectangle.');else{customCanvasOverlay?.remove();customCanvasOverlay=null;}});document.body.appendChild(b);}
function customCanvasTarget(el){const targets=[['hero','.hero'],['intro','.intro'],['listings','.listings'],['destination','.experience'],['contact','.contact'],['footer','footer']];for(const [key,selector] of targets){const anchor=document.querySelector(selector);if(anchor&&(anchor===el||anchor.contains(el)))return {key,anchor};}return null;}
function installCustomCanvasSelection(){
 if(document.body.dataset.canvasSelectionReady==='1')return;
 document.body.dataset.canvasSelectionReady='1';
 const stopDrawing=()=>{customCanvasStart=null;customCanvasOverlay?.remove();customCanvasOverlay=null;};
 document.addEventListener('pointerdown',e=>{
  if(!customCanvasSelecting||e.button!==0)return;
  const target=e.target instanceof Element?e.target:null;if(!target||target.closest('#customInsertPencil,.preview-modal,.preview-notice'))return;
  const found=customCanvasTarget(target);if(!found)return;
  e.preventDefault();
  customCanvasStart={x:e.clientX,y:e.clientY,target:found.key,pointerId:e.pointerId};try{if(e.target.setPointerCapture)e.target.setPointerCapture(e.pointerId);}catch(_){}
  customCanvasOverlay=document.createElement('div');customCanvasOverlay.className='custom-canvas-drawing';document.body.appendChild(customCanvasOverlay);
  Object.assign(customCanvasOverlay.style,{left:e.clientX+'px',top:e.clientY+'px',width:'1px',height:'1px'});
 },true);
 document.addEventListener('pointermove',e=>{
  if(!customCanvasStart||!customCanvasOverlay)return;
  if(e.cancelable)e.preventDefault();
  const x=Math.min(customCanvasStart.x,e.clientX),y=Math.min(customCanvasStart.y,e.clientY),w=Math.abs(e.clientX-customCanvasStart.x),h=Math.abs(e.clientY-customCanvasStart.y);
  Object.assign(customCanvasOverlay.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
 },true);
 document.addEventListener('pointerup',e=>{
  if(!customCanvasStart||e.pointerId!==customCanvasStart.pointerId)return;
  if(e.cancelable)e.preventDefault();
  const start=customCanvasStart,w=Math.abs(e.clientX-start.x),h=Math.abs(e.clientY-start.y);stopDrawing();
  if(w<35||h<35){showPreviewPhotoNotice('Rectangle trop petit. Cliquez-glissez sur une zone de la page pour créer un bloc.');return;}
  const selectors={hero:'.hero',intro:'.intro',listings:'.listings',destination:'.experience',contact:'.contact',footer:'footer'};
  const anchor=document.querySelector(selectors[start.target]);if(!anchor){showPreviewPhotoNotice('Impossible de trouver cette zone de la page.');return;}
  const r=anchor.getBoundingClientRect(),left=Math.min(start.x,e.clientX),top=Math.min(start.y,e.clientY);
  const block={id:crypto.randomUUID(),type:'mixed',title:'',text:'',text_html:'<p><br></p>',image_url:'',link_url:'',link_label:'En savoir plus',placement:{mode:'canvas',target:start.target,x:Math.max(0,Math.min(100,(left-r.left)/Math.max(1,r.width)*100)),y:Math.max(0,Math.min(100,(top-r.top)/Math.max(1,r.height)*100)),width:Math.max(10,Math.min(100,w/Math.max(1,r.width)*100)),height:Math.max(60,h)}};
  customCanvasSelecting=false;document.body.classList.remove('custom-canvas-selecting');
  document.body.dataset.customSkipSelectionClear='1';
  const pencil=$('customInsertPencil');if(pencil){pencil.textContent='＋';pencil.title='Dessiner un rectangle sur la page';}
  openCustomBlocksManager(block);
 },true);
 document.addEventListener('pointercancel',()=>{if(customCanvasStart)stopDrawing();},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&customCanvasSelecting){customCanvasSelecting=false;stopDrawing();document.body.classList.remove('custom-canvas-selecting');const pencil=$('customInsertPencil');if(pencil)pencil.textContent='＋';}});
}
function openCustomBlocksPreviewEditor(){customCanvasSelecting=true;document.body.classList.add('custom-canvas-selecting');showPreviewPhotoNotice('Cliquez-glissez sur la page pour dessiner votre rectangle.');}

let customInlineEditor={blocks:[],status:null,selectedId:null,dirty:false};
function sanitizeCustomTextHtml(value){
 const doc=new DOMParser().parseFromString(String(value||''),'text/html');
 const allowed=new Set(['P','BR','B','STRONG','I','EM','U','S','STRIKE','UL','OL','LI','SPAN','H2','H3','H4','BLOCKQUOTE','A','DIV','FONT']);
 const fonts=new Set(['Arial','Georgia','Verdana','Tahoma','Times New Roman','Courier New']);
 const color=v=>/^#[0-9a-f]{3,8}$/i.test(String(v||'').trim())?String(v).trim().toLowerCase():'';
 const clean=node=>Array.from(node.childNodes).map(n=>{
  if(n.nodeType===3)return esc(n.nodeValue||'');if(n.nodeType!==1)return '';
  const tag=n.tagName;if(['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH'].includes(tag))return '';
  if(!allowed.has(tag))return clean(n);if(tag==='BR')return '<br>';
  const styles=[],s=n.style||{},c=color(s.color||n.getAttribute('color'));if(c)styles.push('color:'+c);
  const size=String(s.fontSize||'').trim().match(/^(\d{1,2})px$/i);if(size&&+size[1]>=8&&+size[1]<=80)styles.push('font-size:'+Number(size[1])+'px');
  const family=String(s.fontFamily||n.getAttribute('face')||'').replace(/["']/g,'').split(',')[0].trim();if(fonts.has(family))styles.push('font-family:'+family);
  const align=String(s.textAlign||'').toLowerCase();if(/^(left|center|right|justify)$/.test(align))styles.push('text-align:'+align);
  const weight=String(s.fontWeight||'').toLowerCase();if(weight==='bold'||weight==='bolder'||Number(weight)>=600)styles.push('font-weight:700');
  if(s.fontStyle==='italic'||s.fontStyle==='oblique')styles.push('font-style:italic');
  const dec=String(s.textDecorationLine||s.textDecoration||'').toLowerCase(),decorations=[];if(dec.includes('underline'))decorations.push('underline');if(dec.includes('line-through'))decorations.push('line-through');if(decorations.length)styles.push('text-decoration:'+decorations.join(' '));
  const name=tag==='DIV'?'p':tag==='STRIKE'?'s':tag==='FONT'?'span':tag.toLowerCase();let attrs='';
  if(tag==='A'){const href=String(n.getAttribute('href')||'').trim();if(!/^(https?:\/\/|mailto:|tel:)/i.test(href))return clean(n);attrs=' href="'+esc(href)+'"'+(/^https?:/i.test(href)?' target="_blank" rel="noopener noreferrer"':'');}
  if(tag==='FONT'){const fc=color(n.getAttribute('color'));if(fc&&!styles.some(x=>x.startsWith('color:')))styles.push('color:'+fc);const ff=String(n.getAttribute('face')||'').trim();if(fonts.has(ff)&&!styles.some(x=>x.startsWith('font-family:')))styles.push('font-family:'+ff);const z={'1':10,'2':13,'3':16,'4':18,'5':24,'6':32,'7':48}[n.getAttribute('size')];if(z&&!styles.some(x=>x.startsWith('font-size:')))styles.push('font-size:'+z+'px');}
  const inner=clean(n);if(!inner&&/^(span|b|strong|i|em|u|s|a)$/.test(name))return '';
  return '<'+name+attrs+(styles.length?' style="'+styles.join(';')+'"':'')+'>'+inner+'</'+name+'>';
 }).join('');return clean(doc.body);
}
function customInlineToolbar(){
 let bar=$('customInlineToolbar');if(bar)return bar;
 bar=document.createElement('div');bar.id='customInlineToolbar';bar.className='custom-inline-toolbar';
 bar.innerHTML='<strong>Édition du site</strong><button type="button" data-inline-command="bold" title="Gras"><b>G</b></button><button type="button" data-inline-command="italic" title="Italique"><i>I</i></button><button type="button" data-inline-command="underline" title="Souligné"><u>U</u></button><select data-inline-font-size title="Taille du texte"><option value="12px">12</option><option value="14px">14</option><option value="16px" selected>16</option><option value="18px">18</option><option value="20px">20</option><option value="24px">24</option><option value="28px">28</option><option value="32px">32</option><option value="40px">40</option><option value="48px">48</option></select><select data-inline-font title="Police"><option value="Arial" style="font-family:Arial,sans-serif">Arial</option><option value="Georgia" style="font-family:Georgia,serif">Georgia</option><option value="Verdana" style="font-family:Verdana,sans-serif">Verdana</option><option value="Tahoma" style="font-family:Tahoma,sans-serif">Tahoma</option><option value="Times New Roman" style="font-family:Times New Roman,serif">Times New Roman</option><option value="Courier New" style="font-family:Courier New,monospace">Courier New</option></select><input type="color" data-inline-color title="Couleur du texte" value="#173f36"><button type="button" data-inline-align="left" title="Aligner à gauche" aria-label="Aligner à gauche"><svg aria-hidden="true" viewBox="0 0 20 16" width="20" height="16" xmlns="http://www.w3.org/2000/svg" style="display:block"><path d="M1 2H17 M1 6H13 M1 10H17 M1 14H11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button><button type="button" data-inline-align="center" title="Centrer" aria-label="Centrer"><svg aria-hidden="true" viewBox="0 0 20 16" width="20" height="16" xmlns="http://www.w3.org/2000/svg" style="display:block"><path d="M3 2H17 M1 6H19 M3 10H17 M5 14H15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button><button type="button" data-inline-align="right" title="Aligner à droite" aria-label="Aligner à droite"><svg aria-hidden="true" viewBox="0 0 20 16" width="20" height="16" xmlns="http://www.w3.org/2000/svg" style="display:block"><path d="M3 2H19 M7 6H19 M3 10H19 M9 14H19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button><button type="button" data-inline-delete title="Supprimer le bloc sélectionné">Supprimer le bloc</button><button type="button" data-inline-save class="save">Enregistrer</button><button type="button" data-inline-exit title="Quitter l’édition">✕</button><span data-inline-status></span>';
 document.body.appendChild(bar);
 bar.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault();});
 bar.addEventListener('click',e=>{
  const cmd=e.target.closest('[data-inline-command]')?.dataset.inlineCommand;if(cmd){applySiteTextCommand(cmd);customInlineMarkDirty();return;}
  const align=e.target.closest('[data-inline-align]')?.dataset.inlineAlign;if(align){applySiteTextCommand('justify'+align);customInlineMarkDirty();return;}
  const add=e.target.closest('[data-inline-add]')?.dataset.inlineAdd;if(add){customInlineAdd(add);return;}
  if(e.target.closest('[data-inline-delete]')){customInlineDeleteSelected();return;}
  if(e.target.closest('[data-inline-save]'))customInlineSave();
  if(e.target.closest('[data-inline-exit]'))customInlineExit();
 });
 bar.addEventListener('change',e=>{
  const target=customInlineSelectedText();
  if(!target)return;
  if(e.target.matches('[data-inline-font-size]')){applySiteTextCommand('fontSize',e.target.value);customInlineMarkDirty();}
  if(e.target.matches('[data-inline-font]')){applySiteTextCommand('fontName',e.target.value);customInlineMarkDirty();}
  if(e.target.matches('[data-inline-color]')){applySiteTextCommand('foreColor',e.target.value);customInlineMarkDirty();}
 });
 return bar;
}
function customInlineSelectedText(){return customInlineEditor.selectedId?document.querySelector('[data-custom-text="'+CSS.escape(customInlineEditor.selectedId)+'"]'):null;}
function customInlineMarkDirty(){customInlineEditor.dirty=true;const el=$('customInlineToolbar')?.querySelector('[data-inline-status]');if(el)el.textContent='Modifications non enregistrées';}
function customInlineSyncFromPage(){
 document.querySelectorAll('.custom-site-block-canvas').forEach(box=>{
  const id=box.dataset.customCanvasId,b=customInlineEditor.blocks.find(x=>x.id===id);if(!b)return;
  const rect=box.getBoundingClientRect(),anchor=box.parentElement,anchorRect=anchor.getBoundingClientRect();
  const innerLeft=anchorRect.left+anchor.clientLeft,innerTop=anchorRect.top+anchor.clientTop;
  const anchorWidth=Math.max(1,anchor.clientWidth),anchorHeight=Math.max(1,anchor.clientHeight);
  b.placement={...(b.placement||{}),mode:'canvas',
   x:Math.max(0,Math.min(100,(rect.left-innerLeft)/anchorWidth*100)),
   y:Math.max(0,Math.min(100,(rect.top-innerTop)/anchorHeight*100)),
   width:Math.max(10,Math.min(100,rect.width/anchorWidth*100)),
   height:Math.max(60,Math.min(1600,rect.height))};
  const txt=box.querySelector('[data-custom-text]');if(txt){b.text_html=sanitizeCustomTextHtml(txt.innerHTML);b.text=txt.innerText.trim();}
 });
}
function customInlineConvertLegacyBlockToCanvas(id,element,rectOverride=null){
 const block=customInlineEditor.blocks.find(item=>String(item.id)===String(id));if(!block)return;
 const placement=block.placement||{},target=['hero','intro','listings','destination','contact','footer'].includes(placement.target)?placement.target:'intro';
 const selectors={hero:'.hero',intro:'.intro',listings:'.listings',destination:'.experience',contact:'.contact',footer:'footer'};
 const anchor=document.querySelector(selectors[target]);if(!anchor)return;
 const blockRect=rectOverride||(element&&element.getBoundingClientRect());if(!blockRect)return;
 const anchorRect=anchor.getBoundingClientRect();
 const title=String(block.title||'').trim(),body=String(block.text||'').trim();
 const content=block.text_html?sanitizeCustomTextHtml(block.text_html):[
  title?'<h2>'+esc(title)+'</h2>':'',
  ...body.split(/\n\s*\n/).map(part=>part.trim()).filter(Boolean).map(part=>'<p>'+esc(part).replace(/\n/g,'<br>')+'</p>')
 ].join('');
 block.text_html=content||'<p><br></p>';
 block.placement={mode:'canvas',target,x:Math.max(0,Math.min(90,(blockRect.left-(anchorRect.left+anchor.clientLeft))/Math.max(1,anchor.clientWidth)*100)),y:placement.position==='before'?0:Math.max(0,Math.min(95,(blockRect.top-(anchorRect.top+anchor.clientTop))/Math.max(1,anchor.clientHeight)*100)),width:Math.max(10,Math.min(100,blockRect.width/Math.max(1,anchor.clientWidth)*100)),height:Math.max(60,Math.min(1600,blockRect.height))};
 block.type='mixed';customInlineEditor.selectedId=block.id;customInlineEditor.dirty=true;customInlineRender();customInlineFocusText(block.id);customInlineMarkDirty();
 const status=$('customInlineToolbar')?.querySelector('[data-inline-status]');if(status)status.textContent='Bloc converti en éditeur complet — Enregistrez pour conserver les modifications.';
}
function customInlineInstallPersistentSelection(){
 if(document.body.dataset.customPersistentSelectionReady==='1')return;
 document.body.dataset.customPersistentSelectionReady='1';
 const targetOf=e=>e.target instanceof Element?e.target:(e.target?.parentElement||null);
 const isOutside=e=>{
  const target=targetOf(e);
  return !!target&&!target.closest('#customInlineToolbar')&&!target.closest('.custom-site-block-canvas,[data-custom-block-id]');
 };
 let saving=false;
 const clearSelection=e=>{
  // Pendant le dessin d'un nouveau bloc, ne pas lancer la désélection ni une sauvegarde
  // de l'ancien bloc : leur réponse asynchrone pourrait effacer la nouvelle sélection.
  if(customCanvasSelecting||document.body.classList.contains('custom-canvas-selecting'))return;
  if(e.type==='click'&&document.body.dataset.customSkipSelectionClear==='1'){
   delete document.body.dataset.customSkipSelectionClear;
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
   return;
  }
  if(!document.body.classList.contains('custom-inline-editing')||!isOutside(e)||customInlineEditor.selectedId==null)return;
  // Retirer d'abord la sélection visuelle. L'enregistrement ne doit jamais bloquer
  // la fermeture de la barre si la requête réseau est lente ou échoue.
  const hadChanges=!!customInlineEditor.dirty;
  customInlineEditor.selectedId=null;
  customInlineUpdateSelectionUI();
  if(hadChanges&&!saving){
   saving=true;
   document.body.dataset.customSelectionSaving='1';
   Promise.resolve(customInlineSave()).catch(err=>{
    const status=$('customInlineToolbar')?.querySelector('[data-inline-status]');
    if(status)status.textContent='Enregistrement impossible : '+(err?.message||'réessayez');
   }).finally(()=>{
    saving=false;
    document.body.dataset.customSelectionSaving='0';
    // Ne jamais effacer une sélection créée entre-temps (ex. le bloc que l'on vient
    // de dessiner pendant que la sauvegarde précédente se terminait).
    customInlineUpdateSelectionUI();
   });
  }
 };
 const selectBox=(e,stop)=>{
  if(!document.body.classList.contains('custom-inline-editing'))return;
  const target=targetOf(e);if(!target||target.closest('#customInlineToolbar'))return;
  // Les poignées des anciennes cases doivent recevoir leur pointer/click sans conversion préalable.
  if(target.closest('.custom-delete-handle,.custom-drag-handle,.custom-resize-handle'))return;
  const box=target.closest('.custom-site-block-canvas,[data-custom-block-id]');if(!box)return;
  const id=box.dataset.customCanvasId||box.dataset.customBlockId;if(!id)return;
  if(!box.classList.contains('custom-site-block-canvas')){
   if(stop){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();customInlineConvertLegacyBlockToCanvas(id,box);}
   return;
  }
  customInlineEditor.selectedId=String(id);
  customInlineUpdateSelectionUI();
  // Laisser les clics atteindre les poignées : leur propre gestionnaire
  // doit pouvoir déplacer ou supprimer le bloc.
  if(target.closest('.custom-delete-handle,.custom-drag-handle,.custom-resize-handle'))return;
  const text=target.closest('[data-custom-text]');
  if(text){
   // Dans la zone de texte, conserver le comportement natif du navigateur :
   // preventDefault() sur pointer/click empêchait le curseur et la saisie.
   text.contentEditable='true';
   if(e.type==='pointerdown')return;
   if(e.type==='click')return;
  }
  if(stop){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();}
 };
 // Le pointerdown sert uniquement à repérer une case. La désélection et la sauvegarde
 // ne se font qu'au clic extérieur terminé : éviter un rerendu pendant la séquence du clic.
 window.addEventListener('pointerdown',e=>{selectBox(e,false);},true);
 window.addEventListener('click',e=>{clearSelection(e);selectBox(e,true);},true);
}
function customInlineAttachInteractions(){
 customInlineInstallPersistentSelection();
 // La sélection reste active et encadrée même après un clic ailleurs dans la page.
 // Elle ne change que lorsqu'une autre case est sélectionnée ou que l'éditeur est fermé.
 document.querySelectorAll('.custom-site-block-canvas,[data-custom-block-id]').forEach(box=>{
  if(box.dataset.inlineReady==='1')return;box.dataset.inlineReady='1';
  // La sélection est centralisée en capture pour toutes les cases, anciennes et nouvelles.
  if(!box.classList.contains('custom-site-block-canvas'))return;
  // Un clic sur la case sert uniquement à la sélectionner. Le déplacement est réservé à sa poignée ✥ dans editeur-blocs-fix.js.
  const handle=document.createElement('span');handle.className='custom-resize-handle';handle.title='Tirer pour redimensionner';box.appendChild(handle);
  handle.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();const x=e.clientX,y=e.clientY,w=box.offsetWidth,h=box.offsetHeight;handle.setPointerCapture(e.pointerId);const move=ev=>{box.style.width=Math.max(80,w+ev.clientX-x)+'px';box.style.height=Math.max(60,h+ev.clientY-y)+'px';customInlineMarkDirty();};const up=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',up);customInlineSyncFromPage();};handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',up);});
 });
 document.querySelectorAll('[data-custom-text]').forEach(el=>{el.contentEditable='true';el.addEventListener('input',()=>{const b=customInlineEditor.blocks.find(x=>x.id===el.dataset.customText);if(b){const raw=el.innerText.trim();const match=raw.match(/^(https?:\/\/[^\s]+|www\.[^\s]+)$/i);if(match){b.link_url=safeCustomBlockUrl(match[1]);b.link_label=match[1];}else if(!raw)b.link_url='';}customInlineMarkDirty();});});
 document.querySelectorAll('.custom-site-block-canvas').forEach(box=>{
  if(box.dataset.autoMediaReady==='1')return;box.dataset.autoMediaReady='1';
  const accept=async file=>{if(!file||!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)){showPreviewPhotoNotice('Déposez une image JPG, PNG, WEBP ou GIF.');return;}const b=customInlineEditor.blocks.find(x=>x.id===box.dataset.customCanvasId);if(!b)return;try{b.image_url=await uploadSiteImage(file);b.type='mixed';const probe=new Image();await new Promise((resolve,reject)=>{probe.onload=resolve;probe.onerror=()=>reject(new Error('Dimensions de l’image indisponibles.'));probe.src=siteImageUrl(b.image_url);});const placement=b.placement||{},anchor=box.parentElement,anchorWidth=Math.max(1,anchor?.clientWidth||box.parentElement?.getBoundingClientRect().width||box.offsetWidth),outerWidth=Math.max(80,anchorWidth*(Math.max(10,Math.min(100,Number(placement.width)||40))/100)),innerWidth=Math.max(40,outerWidth-30),imageHeight=innerWidth*(probe.naturalHeight/Math.max(1,probe.naturalWidth)),text=String(b.text_html||b.text||'').replace(/<[^>]*>/g,' ').trim(),textHeight=text?Math.max(48,Math.ceil(text.length/35)*22):0;b.placement={...placement,height:Math.max(60,Math.min(1600,Math.ceil(imageHeight+30+textHeight)))};customInlineRender();customInlineEditor.selectedId=b.id;customInlineMarkDirty();}catch(err){showPreviewPhotoNotice(err.message||'Impossible de charger cette image.');}};
  box.addEventListener('dragover',e=>{e.preventDefault();box.classList.add('custom-block-drop-target');});
  box.addEventListener('dragleave',()=>box.classList.remove('custom-block-drop-target'));
  box.addEventListener('drop',e=>{e.preventDefault();box.classList.remove('custom-block-drop-target');accept(e.dataTransfer?.files?.[0]);});
  box.addEventListener('paste',e=>{const file=Array.from(e.clipboardData?.items||[]).find(x=>x.type.startsWith('image/'))?.getAsFile();if(file){e.preventDefault();accept(file);}});
 });
}
function customInlineFocusText(id){
 const editor=document.querySelector('[data-custom-text="'+CSS.escape(id)+'"]');if(!editor)return;
 editor.contentEditable='true';editor.focus({preventScroll:true});
 const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);
 const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
}
function customInlineAdd(){
 const selected=customInlineEditor.blocks.find(b=>b.id===customInlineEditor.selectedId);
 const block={id:crypto.randomUUID(),type:'mixed',title:'',text:'',text_html:'<p><br></p>',image_url:'',link_url:'',link_label:'Ouvrir le lien',placement:{...(selected?.placement||{}),mode:'canvas',target:selected?.placement?.target||'intro',x:selected?.placement?.x??5,y:selected?.placement?.y??5,width:selected?.placement?.width??40,height:selected?.placement?.height??180}};
 customInlineEditor.blocks.push(block);customInlineEditor.selectedId=block.id;customInlineRender();customInlineFocusText(block.id);customInlineMarkDirty();
}
async function customInlineDeleteSelected(){
 const id=customInlineEditor.selectedId;
 if(!id){const status=$('customInlineToolbar')?.querySelector('[data-inline-status]');if(status)status.textContent='Sélectionnez d’abord un bloc à supprimer.';return;}
 const block=customInlineEditor.blocks.find(b=>b.id===id);if(!block)return;
 if(!confirm('Supprimer définitivement ce bloc du site ?'))return;
 customInlineEditor.blocks=customInlineEditor.blocks.filter(b=>b.id!==id);
 customInlineEditor.selectedId=null;customInlineEditor.dirty=true;customInlineRender();
 const status=$('customInlineToolbar')?.querySelector('[data-inline-status]');if(status)status.textContent='Suppression en cours…';
 await customInlineSave();
}
function customInlineUpdateSelectionUI(){
 if(document.body.classList.contains('custom-inline-editing')&&!$('customInlineToolbar'))customInlineToolbar();
 const bar=$('customInlineToolbar');
 const selectedId=customInlineEditor.selectedId==null?'':String(customInlineEditor.selectedId);
 if(bar){const visible=!!selectedId;bar.hidden=!visible;bar.style.display=visible?'flex':'none';bar.style.visibility=visible?'visible':'hidden';bar.style.opacity=visible?'1':'0';}
 document.querySelectorAll('.custom-site-block-canvas,[data-custom-block-id]').forEach(box=>{
  const id=String(box.dataset.customCanvasId||box.dataset.customBlockId||'');
  const selected=!!selectedId&&id===selectedId;
  box.classList.toggle('custom-block-selected',selected);
  if(selected){
   box.setAttribute('data-custom-selected','true');
   box.style.setProperty('outline','3px solid #d5a64c','important');
   box.style.setProperty('outline-offset','3px','important');
   box.style.setProperty('box-shadow','0 0 0 5px #d5a64c88','important');
   box.style.setProperty('border-radius','4px','important');
   // Conserver position:absolute du bloc : le passer en relative le déplace dans le flux
   // de la page au moment même où on le sélectionne.
   box.style.setProperty('z-index','20','important');
  }else{
   box.removeAttribute('data-custom-selected');
   ['outline','outline-offset','box-shadow','border-radius','z-index'].forEach(property=>box.style.removeProperty(property));box.style.setProperty('outline','none','important');box.style.setProperty('box-shadow','none','important');
  }
 });
}
function customInlineRender(){
 renderCustomSiteBlocks({...currentSite,site_texts:{...(currentSite?.site_texts||{}),custom_blocks:customInlineEditor.blocks}});
 customInlineAttachInteractions();
 // Garantir les poignées sur les blocs historiques comme sur les nouveaux canvas.
 window.customInlineEnsureHandles?.();
 document.querySelectorAll('.custom-site-block-canvas').forEach(box=>{
  const b=customInlineEditor.blocks.find(x=>x.id===box.dataset.customCanvasId);if(!b)return;
  const editor=box.querySelector('[data-custom-text]'),raw=String(editor?.innerText||'').trim();
  const link=box.querySelector('.custom-site-block-link');
  const hasImage=!!b.image_url,hasText=!!raw,linkOnly=!!b.link_url&&!hasImage&&!hasText&&!!link;
  box.style.boxSizing='border-box';box.style.maxWidth='calc(100% - '+Math.max(0,parseFloat(box.style.left)||0)+'%)';
  if(hasImage){
   box.style.height='auto';
   box.style.overflow='visible';
   if(editor)editor.style.display='';
  }else if(linkOnly){
   if(editor)editor.style.display='none';
   box.style.width='fit-content';
   box.style.height='auto';
   box.style.minWidth='0';
   box.style.maxWidth='calc(100% - '+Math.max(0,parseFloat(box.style.left)||0)+'%)';
   box.style.overflow='visible';
  }else{
   if(editor)editor.style.display='';
   box.style.height=Math.max(60,Number(b.placement?.height)||180)+'px';
   box.style.overflow='auto';
  }
 });
 customInlineUpdateSelectionUI();
}
async function customInlineSave(){
 try{customInlineSyncFromPage();const cleaned=customInlineEditor.blocks.map(b=>{const originalPlacement=b.placement&&typeof b.placement==='object'?b.placement:{};const isCanvas=originalPlacement.mode==='canvas';const placement=isCanvas?{...originalPlacement,mode:'canvas',target:['hero','intro','listings','destination','contact','footer'].includes(originalPlacement.target)?originalPlacement.target:'intro',x:Math.max(0,Math.min(100,Number(originalPlacement.x)||0)),y:Math.max(0,Math.min(100,Number(originalPlacement.y)||0)),width:Math.max(10,Math.min(100,Number(originalPlacement.width)||40)),height:Math.max(60,Math.min(1600,Number(originalPlacement.height)||180))}:{...originalPlacement};return {...b,placement,type:'mixed',text:String(b.text||'').trim(),text_html:sanitizeCustomTextHtml(b.text_html||''),image_url:b.image_url||'',link_url:safeCustomBlockUrl(b.link_url||''),link_label:String(b.link_label||b.link_url||'Ouvrir le lien').trim()||'Ouvrir le lien'};});
  
  const mergedTexts=await patchSiteTexts(currentSite,{custom_blocks:cleaned});
  const saved=[{site_texts:mergedTexts}];
  const stable=value=>JSON.stringify(value,(key,val)=>val&&typeof val==='object'&&!Array.isArray(val)?Object.keys(val).sort().reduce((out,k)=>(out[k]=val[k],out),{}):val);
  if(!saved[0]||stable(saved[0].site_texts?.custom_blocks||[])!==stable(cleaned))throw new Error('La base n’a pas renvoyé les blocs enregistrés. Vérifiez les droits de modification du site.');
  currentSite.site_texts=saved[0].site_texts;if(activePreviewSite)activePreviewSite.site_texts=saved[0].site_texts;customInlineEditor.blocks=cleaned;customInlineEditor.dirty=false;const status=$('customInlineToolbar')?.querySelector('[data-inline-status]');if(status)status.textContent='Enregistré ✓';customInlineRender();return true;
 }catch(err){const status=$('customInlineToolbar')?.querySelector('[data-inline-status]');if(status)status.textContent='Erreur : '+err.message;return false;}
}
function customInlineExit(){if(customInlineEditor.dirty&&!confirm('Des modifications ne sont pas enregistrées. Quitter sans les conserver ?'))return;$('customInlineToolbar')?.remove();document.body.classList.remove('custom-inline-editing');customInlineEditor={blocks:[],status:null,selectedId:null,dirty:false};renderCustomSiteBlocks(currentSite);}
function openCustomBlocksManager(initialBlock){
 // Capturer les positions des anciennes cases avant que le rendu de l'éditeur
 // ne reconstruise la page. Elles seront toutes converties au format canvas.
 const legacyRects=new Map();
 document.querySelectorAll('[data-custom-block-id]:not(.custom-site-block-canvas)').forEach(el=>{
  const id=String(el.dataset.customBlockId||'');if(id&&el.getBoundingClientRect)legacyRects.set(id,el.getBoundingClientRect());
 });
 customInlineEditor.blocks=Array.isArray(currentSite?.site_texts?.custom_blocks)?JSON.parse(JSON.stringify(currentSite.site_texts.custom_blocks)):[];
 customInlineEditor.blocks=customInlineEditor.blocks.map(b=>({...b,id:b.id||crypto.randomUUID(),type:'mixed'}));
 if(initialBlock){initialBlock.type='mixed';customInlineEditor.blocks.push(initialBlock);customInlineEditor.selectedId=String(initialBlock.id);customInlineEditor.dirty=true;}
 // Convertir chaque ancienne case en bloc canvas avant d'afficher les poignées.
 const targets={hero:'.hero',intro:'.intro',listings:'.listings',destination:'.experience',contact:'.contact',footer:'footer'};
 customInlineEditor.blocks.forEach(block=>{
  const placement=block.placement||{};
  if(placement.mode==='canvas')return;
  const rect=legacyRects.get(String(block.id));if(!rect)return;
  const target=targets[placement.target]?placement.target:'intro';
  const anchor=document.querySelector(targets[target]);if(!anchor)return;
  const ar=anchor.getBoundingClientRect(),aw=Math.max(1,anchor.clientWidth);
  const title=String(block.title||'').trim(),body=String(block.text||'').trim();
  if(!block.text_html){
   block.text_html=[title?'<h2>'+esc(title)+'</h2>':'',...body.split(/\n\s*\n/).map(part=>part.trim()).filter(Boolean).map(part=>'<p>'+esc(part).replace(/\n/g,'<br>')+'</p>')].join('')||'<p><br></p>';
  }
  block.placement={mode:'canvas',target,
   x:Math.max(0,Math.min(90,(rect.left-(ar.left+anchor.clientLeft))/aw*100)),
   y:placement.position==='before'?0:Math.max(0,Math.min(95,(rect.top-(ar.top+anchor.clientTop))/Math.max(1,anchor.clientHeight)*100)),
   width:Math.max(10,Math.min(100,rect.width/aw*100)),
   height:Math.max(60,Math.min(1600,rect.height))};
 });
 document.body.classList.add('custom-inline-editing');customInlineToolbar();customInlineRender();
 if(initialBlock){
  // Réappliquer la sélection après le rendu pour rendre le cadre et la barre visibles.
  customInlineEditor.selectedId=String(initialBlock.id);
  customInlineUpdateSelectionUI();
  requestAnimationFrame(()=>customInlineFocusText(initialBlock.id));
  customInlineMarkDirty();
 }
}
function setupCustomBlocksManager(initialBlock=null){openCustomBlocksManager(initialBlock);}

async function renderManager(profile){
 // Nettoyer immédiatement les éléments propres à l’aperçu privé en revenant dans l’espace propriétaire.
 document.body.classList.remove('private-preview-editing');
 $('previewReturnOwner')?.remove();
 $('previewPhotoPicker')?.remove();
 $('previewPhotoNotice')?.remove();
 $('customInsertPencil')?.remove();
 currentProfile=profile;
 $('adminContent').innerHTML='<div class="admin-card"><h3>Chargement…</h3><p>Récupération de vos paramètres et logements.</p></div>';
 try{
  const sites=await api('public_owner_sites?select=*&user_id=eq.'+encodeURIComponent(currentUser.id));currentSite=sites[0];
  // Optimiser automatiquement les anciennes photos en arrière-plan, sans bloquer l’espace propriétaire.
  void autoOptimizeExistingSitePhotos();
  // Synchroniser les logements du Planning vers les fiches du site sans écraser les fiches déjà complétées.
  const apartmentRows=await api('apartments?select=id,data,deleted&user_id=eq.'+encodeURIComponent(currentUser.id)+'&deleted=eq.false');
  const existingRows=await api('public_listings?select=apartment_id&user_id=eq.'+encodeURIComponent(currentUser.id));
  const linkedApartments=new Set(existingRows.map(x=>String(x.apartment_id||'')));
  const missingListings=apartmentRows.filter(a=>!linkedApartments.has(String(a.id))).map(a=>{
   const d=a.data||{};
   return {user_id:currentUser.id,apartment_id:a.id,site_slug:currentSite.site_slug,title:d.name||'Logement sans nom',location:d.commune||'',property_type:d.propertyType||'',max_guests:Number.isFinite(Number(d.maxGuests))&&d.maxGuests!==null?Number(d.maxGuests):null,bedroom_count:Number.isFinite(Number(d.bedroomCount))&&d.bedroomCount!==null?Number(d.bedroomCount):null,display_order:Number.isFinite(Number(d.sortOrder))?Number(d.sortOrder):0,is_published:false};
  });
  if(missingListings.length)await api('public_listings','POST',missingListings);
  const allListingRows=await api('public_listings?select=*&user_id=eq.'+encodeURIComponent(currentUser.id)+'&order=display_order.asc');
  const activeApartmentIds=new Set(apartmentRows.map(a=>String(a.id)));
  const rows=allListingRows.filter(row=>activeApartmentIds.has(String(row.apartment_id||'')));
  const siteUrl=currentSite.site_slug==='vacances-en-guadeloupe'?BASE_URL:BASE_URL+'?site='+encodeURIComponent(currentSite.site_slug);
  const creationAccepted=profile?.role==='admin'||currentSite.site_review_status==='approved'||(currentSite.site_review_status==='draft'&&String(currentSite.site_review_note||'').includes('Création acceptée par l’administrateur'));
  const canManagePublication=creationAccepted;
  $('adminContent').innerHTML=
  '<div class="admin-card"><h3>Mon site personnel</h3><p>Créez une vitrine accueillante pour vos voyageurs. Renseignez les informations, ajoutez une belle photo et prévisualisez le résultat avant toute publication.</p><form id="siteForm"><div class="formgrid">'+
  '<div class="field full form-section-heading"><h4>Identité de votre site</h4><p>Le nom, l’adresse et la phrase qui accueilleront vos visiteurs.</p></div>'+
  field('Nom du site','site_name',currentSite.site_name)+field('Adresse personnalisée (slug)','site_slug',currentSite.site_slug)+
  field('Accroche','tagline',currentSite.tagline)+
  '<div class="field full form-section-heading"><h4>Vos coordonnées</h4><p>Les voyageurs pourront vous contacter directement avec ces informations.</p></div>'+
  field('E-mail de contact','contact_email',currentSite.contact_email,'email')+
  field('Téléphone','contact_phone',currentSite.contact_phone,'tel')+field('WhatsApp (indicatif + numéro, chiffres uniquement)','whatsapp',currentSite.whatsapp)+field('Nom de domaine personnalisé (facultatif, uniquement en cas d’achat)','domain_requested',currentSite.domain_requested||'')+'<div class="field full"><p style="margin:0">À renseigner uniquement si vous souhaitez acheter votre propre nom de domaine (ex. www.monsite.fr). Cet achat est à votre charge. Sinon, laissez ce champ vide : votre site restera accessible gratuitement à l’adresse fournie par la plateforme.</p><p style="margin:8px 0 0">État du domaine : '+esc(currentSite.domain_status||'aucune demande')+'. La saisie ne rend pas encore le domaine accessible : une configuration DNS et hébergement sera nécessaire.</p></div>'+
  '</div><div class="admin-actions"><button class="btn" type="submit">Enregistrer mon site</button><span class="status" id="siteStatus" aria-live="polite"></span></div></form>'+ 
  (canManagePublication?'<div class="field full" style="margin-top:16px"><label>Publication de votre site</label><p id="publicationState" style="margin:6px 0 10px">'+(currentSite.site_enabled?'Votre site est en ligne et visible publiquement.':'Votre site est en pause et invisible des voyageurs.')+'</p><button class="btn" id="toggleSitePublication" type="button">'+(currentSite.site_enabled?'Mettre mon site en pause':'Mettre mon site en ligne')+'</button><span class="status" id="publicationStatus" aria-live="polite"></span></div>':'<div class="field full" style="margin-top:16px"><label>État de la demande</label><p style="margin:0;color:#8a5a22">'+(currentSite.site_review_status==='pending'?'Votre demande de création est en attente de validation par l’administrateur.':currentSite.site_review_status==='rejected'?'Votre demande de création a été refusée.':'La création de votre espace doit être acceptée par l’administrateur avant sa mise en ligne.')+'</p></div>')+
  '<p style="margin-top:16px">Adresse de votre site : <a class="details" target="_blank" rel="noopener" href="'+esc(siteUrl)+'">'+esc(siteUrl)+'</a></p><button class="btn" id="previewSiteBtn" type="button" style="margin:8px 8px 8px 0">Aperçu privé du site</button><button class="btn" id="logoutBtn" type="button" style="background:#e9eee9">Se déconnecter</button></div>'+
  '<div class="admin-card"><h3>Choisir les logements à afficher</h3><p>Cochez uniquement les logements de votre Planning Conciergerie que vous souhaitez présenter aux voyageurs. Vous pouvez modifier cette sélection à tout moment.</p><div class="property-selection">'+
  (rows.length?rows.map(x=>'<label class="checkline property-choice"><input type="checkbox" data-publish-toggle="'+esc(x.id)+'" '+(x.is_published?'checked':'')+'> <span><strong>'+esc(x.title||'Logement sans nom')+'</strong><small>'+esc(x.location||'Commune à préciser')+' · '+esc(x.property_type||'Type non précisé')+'</small></span><em class="status">'+(x.is_published?'Visible sur le site':'Non affiché')+'</em></label>').join(''):'<p>Aucun logement disponible dans votre compte Planning Conciergerie.</p>')+
  '</div></div>'+
    '';
  decorateManagerWorkspace(profile);
  setupImageEditors();
  $('logoutBtn').addEventListener('click',()=>{session=null;currentUser=null;currentSite=null;currentProfile=null;localStorage.removeItem(PLANNING_SESSION_KEY);renderLogin()});
  $('previewSiteBtn').addEventListener('click',async e=>{e.preventDefault();e.stopPropagation();if(!session?.access_token||!currentUser?.id){renderLogin();return;}const button=$('previewSiteBtn');button.disabled=true;try{const sites=await api('public_owner_sites?select=*&user_id=eq.'+encodeURIComponent(currentUser.id));if(!sites.length)throw new Error('Aucun site propriétaire trouvé.');currentSite=sites[0];const u=new URL(location.href);u.hash='';u.searchParams.delete('espace');u.searchParams.set('site',currentSite.site_slug||'vacances-en-guadeloupe');u.searchParams.set('preview','1');history.pushState({view:'private-preview'},'',u.pathname+u.search);document.documentElement.classList.remove('owner-entry');document.documentElement.classList.remove('owner-workspace-ready');$('adminApp').style.display='none';$('publicApp').style.display='block';await loadPublic();}catch(err){button.disabled=false;const note=document.createElement('p');note.className='admin-note';note.textContent='Impossible d’ouvrir l’aperçu : '+err.message;button.insertAdjacentElement('afterend',note);}});
  $('siteForm').addEventListener('submit',saveSite);
  $('siteTextsForm')?.addEventListener('submit',saveSiteTexts);
  const publicationButton=$('toggleSitePublication');
  publicationButton?.addEventListener('click',async()=>{
   const next=!currentSite.site_enabled,st=$('publicationStatus');
   if(!confirm(next?'Mettre votre site en ligne publiquement ?':'Mettre votre site en pause ? Il ne sera plus visible des voyageurs.'))return;
   publicationButton.disabled=true;st.textContent='Mise à jour…';
   try{
    await api('public_owner_sites?user_id=eq.'+encodeURIComponent(currentUser.id),'PATCH',{site_enabled:next,updated_at:new Date().toISOString()});
    currentSite.site_enabled=next;
    $('publicationState').textContent=next?'Votre site est en ligne et visible publiquement.':'Votre site est en pause et invisible des voyageurs.';
    publicationButton.textContent=next?'Mettre mon site en pause':'Mettre mon site en ligne';
    st.textContent=next?'Site publié ✓':'Site mis en pause ✓';
   }catch(err){st.textContent='Impossible de modifier la publication : '+err.message;}
   finally{publicationButton.disabled=false;}
  });

  document.querySelectorAll('.listingForm').forEach(form=>form.addEventListener('submit',saveListing));
  document.querySelectorAll('[data-review-delete]').forEach(btn=>btn.addEventListener('click',async()=>{if(!confirm('Supprimer définitivement cet avis ?'))return;btn.disabled=true;try{await api('guest_reviews?id=eq.'+encodeURIComponent(btn.dataset.reviewDelete)+'&user_id=eq.'+encodeURIComponent(currentUser.id),'DELETE');await renderManager(currentProfile);}catch(err){alert('Impossible de supprimer cet avis : '+err.message);btn.disabled=false;}}));
  document.querySelectorAll('[data-publish-toggle]').forEach(toggle=>toggle.addEventListener('change',async()=>{
   const id=toggle.dataset.publishToggle,choice=toggle.closest('.property-choice'),status=choice?.querySelector('.status');
   toggle.disabled=true;if(status)status.textContent='Enregistrement…';
   try{
    await api('public_listings?id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(currentUser.id),'PATCH',{is_published:toggle.checked,updated_at:new Date().toISOString()});
    if(status)status.textContent=toggle.checked?'Visible sur le site':'Non affiché';
   }catch(err){toggle.checked=!toggle.checked;if(status)status.textContent='Erreur : '+err.message;}
   finally{toggle.disabled=false;}
  }));
 }catch(e){$('adminContent').innerHTML='<div class="admin-card"><h3>Impossible de charger votre espace</h3><p>'+esc(e.message)+'</p></div>'}finally{document.documentElement.classList.add('owner-workspace-ready');}
}

function decorateManagerWorkspace(profile){
 const host=$('adminContent');if(!host)return;
 host.classList.add('manager-workspace');
 const cards=[...host.children].filter(el=>el.classList.contains('admin-card'));
 const ids=['site-settings','booking-requests','listing-selection','listing-intro'];
 cards.forEach((el,i)=>{if(i<ids.length)el.id=ids[i];else el.id='listing-edit-'+i;});
 const hero=document.createElement('section');hero.className='manager-hero';
 hero.innerHTML='<div class="eyebrow">Vacances en Guadeloupe · Espace privé</div><h1>Personnalisez votre site de vacances</h1><p>Gérez votre présentation, choisissez les logements à mettre en avant et suivez les demandes de réservation depuis un seul espace.</p>'+
 (profile?.role==='admin'?'<button type="button" class="manager-return" id="backToPlatformAdmin">Ouvrir l’administration des sites</button>':'');
 host.prepend(hero);
 const nav=document.createElement('nav');nav.className='manager-nav';
 nav.innerHTML='<a href="#site-settings">Mon site</a><a href="#listing-selection">Mes logements</a><a href="#listing-intro">Fiches logements</a><a href="#booking-requests">Réservations</a>';
 hero.after(nav);
 if(profile?.role==='admin')$('backToPlatformAdmin')?.addEventListener('click',()=>renderPlatformAdmin(profile));
}

async function saveSiteTexts(e){
 e.preventDefault();const form=e.currentTarget,st=$('siteTextsStatus'),data=new FormData(form),texts={};
 for(const [key,value] of data.entries())texts[key]=String(value||'').trim();
 st.textContent='Enregistrement…';
 try{await patchSiteTexts(currentSite,texts);setSiteIdentity(currentSite);st.textContent='Textes enregistrés ✓';}
 catch(err){st.textContent='Erreur : '+err.message;}
}
async function saveSite(e){
 e.preventDefault();const form=e.currentTarget,st=$('siteStatus'),d=new FormData(form),v=n=>String(d.get(n)||'').trim();
 const slug=v('site_slug').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 if(!slug){st.textContent='Choisissez une adresse valide.';return}
 const payload={site_name:v('site_name')||'Mon site de vacances',site_slug:slug,tagline:v('tagline'),contact_email:v('contact_email'),contact_phone:v('contact_phone'),whatsapp:v('whatsapp'),domain_requested:v('domain_requested'),updated_at:new Date().toISOString()};
 if(currentProfile?.role==='admin')payload.site_enabled=!!form.querySelector('[name=site_enabled]')?.checked;
 st.textContent='Enregistrement…';
 try{
  await api('public_owner_sites?user_id=eq.'+encodeURIComponent(currentUser.id),'PATCH',payload);
  currentSite={...currentSite,...payload};st.textContent='Paramètres enregistrés ✓';
  const url=slug==='vacances-en-guadeloupe'?BASE_URL:BASE_URL+'?site='+encodeURIComponent(slug);
  const link=form.parentElement.querySelector('a.details');link.href=url;link.textContent=url;
 }catch(err){st.textContent=err.message}
}
async function saveListing(e){
 e.preventDefault();const form=e.currentTarget,st=form.querySelector('.status'),data=new FormData(form),value=n=>String(data.get(n)||'').trim();
 const payload={title:value('title'),location:value('location'),property_type:value('property_type'),max_guests:value('max_guests')?Number(value('max_guests')):null,bedroom_count:value('bedroom_count')?Number(value('bedroom_count')):null,bathroom_count:value('bathroom_count')?Number(value('bathroom_count')):null,price_from:value('price_from')?Number(value('price_from')):null,summary:value('summary'),description:value('description'),photo_urls:value('photo_urls').split(/\\n|\r?\n/).map(x=>x.trim()).filter(Boolean),photo_crop:(()=>{try{return JSON.parse(value('photo_crop')||'{}')}catch(_){return {}}})(),amenities:[...form.querySelectorAll('[data-preview-amenity]:checked')].map(x=>x.value).concat(value('custom_amenities').split(',').map(x=>x.trim()).filter(Boolean)),updated_at:new Date().toISOString()};
 st.textContent='Enregistrement…';
 try{await api('public_listings?id=eq.'+encodeURIComponent(form.dataset.id)+'&user_id=eq.'+encodeURIComponent(currentUser.id),'PATCH',payload);st.textContent='Enregistré ✓';}
 catch(err){st.textContent=err.message}
}


async function renderPlatformAdmin(profile){
 currentProfile=profile;
 $('adminContent').innerHTML='<div class="admin-card"><h3>Administration de la plateforme</h3><p>Chargement des sites et demandes de validation…</p></div>';
 try{
  const [sites,profiles,listings]=await Promise.all([
   api('public_owner_sites?select=*&order=created_at.desc'),
   api('user_profiles?select=user_id,email,full_name,role,status'),
   api('public_listings?select=id,user_id,site_slug,title,is_published')
  ]);
  const byUser=new Map(profiles.map(p=>[p.user_id,p]));
  const grouped=new Map();
  listings.forEach(l=>{const k=l.user_id+'|'+l.site_slug;if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(l);});
  const pending=sites.filter(x=>x.user_id!==currentUser.id&&x.site_review_status==='pending'&&!x.site_enabled).length;
  const active=sites.filter(x=>x.site_enabled).length;
  $('adminContent').innerHTML=
   '<div class="admin-card"><h3>Administration des sites propriétaires</h3><p>Tu valides la création initiale des espaces. Une fois la création acceptée, le gérant choisit lui-même de publier son site ou de le mettre en pause. Tu peux toujours suspendre un site si nécessaire. La validation d’un domaine reste distincte.</p><div class="platform-summary"><div class="platform-stat"><strong>'+sites.length+'</strong><span>Sites enregistrés</span></div><div class="platform-stat"><strong>'+pending+'</strong><span>En attente de validation</span></div><div class="platform-stat"><strong>'+active+'</strong><span>Sites actuellement publiés</span></div></div><button class="btn" id="adminRefresh" type="button">Actualiser la liste</button><button class="btn" id="adminPersonalSite" type="button" style="margin-left:8px;background:#285f50">Gérer mon site personnel</button><button class="btn" id="adminLogout" type="button" style="margin-left:8px;background:#e9eee9">Se déconnecter</button></div>'+
   '<div class="admin-card"><h3>Sites et demandes</h3><p>Vérifie les coordonnées, le contenu et les logements avant d’autoriser la publication. Les domaines demandés sont listés séparément.</p>'+
   (sites.length?sites.map(site=>{
    const p=byUser.get(site.user_id)||{},key=site.user_id+'|'+site.site_slug,ls=grouped.get(key)||[];
    const isOwnAdminSite=site.user_id===currentUser.id&&profile?.role==='admin';
    const review=isOwnAdminSite?'Espace administrateur — validation non requise':site.site_enabled?'En ligne':site.site_review_status==='pending'?'Création à valider':site.site_review_status==='rejected'?'Refusé':site.site_review_status==='draft'?'Création acceptée — en attente de publication':'Brouillon';
    const owner=esc(p.full_name||p.email||site.user_id);
    const approve=isOwnAdminSite||site.site_enabled||site.site_review_status==='draft'?'':'<button class="approve" data-site-action="approve" data-site-id="'+esc(site.id)+'">Accepter la création</button>';
    const reject=isOwnAdminSite||site.site_enabled?'':'<button class="reject" data-site-action="reject" data-site-id="'+esc(site.id)+'">Refuser la demande</button>';
    const disable=site.site_enabled?'<button class="neutral" data-site-action="disable" data-site-id="'+esc(site.id)+'">Dépublier le site</button>':'';
    const domainActions=site.domain_requested?
     '<div class="platform-domain"><input data-domain-input="'+esc(site.id)+'" value="'+esc(site.domain_requested)+'" aria-label="Domaine personnalisé"><button class="neutral" data-domain-action="dns" data-site-id="'+esc(site.id)+'">Enregistrer / DNS à configurer</button>'+'<span class="platform-tag wait">Configuration technique nécessaire</span>'+'<button class="reject" data-domain-action="reject" data-site-id="'+esc(site.id)+'">Refuser le domaine</button></div>'
     :'<p>Aucune demande de domaine personnalisé.</p>';
    return '<article class="platform-site"><div class="platform-site-head"><div><h3>'+esc(site.site_name||'Site sans nom')+'</h3><p>Propriétaire : '+owner+' · '+esc(p.role||'')+' · compte '+esc(p.status||'inconnu')+'</p><p>Slug : '+esc(site.site_slug)+' · '+ls.length+' logement(s), '+ls.filter(x=>x.is_published).length+' publié(s)</p><p>Contact : '+esc(site.contact_email||'non renseigné')+' · '+esc(site.contact_phone||'non renseigné')+'</p><p>Domaine : '+esc(site.domain_requested||'non demandé')+' · '+esc(site.domain_status||'none')+'</p></div><span class="platform-tag '+(site.site_enabled?'active':site.site_review_status==='pending'?'wait':'')+'">'+review+'</span></div><p>Présentation : '+esc(site.description||'Non renseignée')+'</p><div class="platform-actions">'+approve+reject+disable+'</div>'+domainActions+'</article>';
   }).join(''):'<p>Aucun site enregistré.</p>')+'</div>';
  $('adminRefresh').addEventListener('click',()=>renderPlatformAdmin(profile));
  $('adminPersonalSite')?.addEventListener('click',()=>renderManager(profile));
  $('adminLogout').addEventListener('click',()=>{session=null;currentUser=null;currentSite=null;currentProfile=null;renderLogin()});
  document.querySelectorAll('[data-site-action]').forEach(btn=>btn.addEventListener('click',async()=>{
   const id=btn.dataset.siteId,action=btn.dataset.siteAction;
   if(action==='approve'&&!confirm('Accepter la création de cet espace ? Le gérant pourra ensuite publier son site lui-même quand il le souhaitera.'))return;
   if(action==='reject'&&!confirm('Refuser la demande de publication de ce site ?'))return;
   if(action==='disable'&&!confirm('Dépublier ce site ? Il ne sera plus accessible publiquement.'))return;
   btn.disabled=true;
   try{
    const patch=action==='approve'?{site_enabled:false,site_review_status:'draft',site_review_note:'Création acceptée par l’administrateur',updated_at:new Date().toISOString()}:
     action==='reject'?{site_enabled:false,site_review_status:'rejected',site_review_note:'Demande refusée par l’administrateur',updated_at:new Date().toISOString()}:
     {site_enabled:false,updated_at:new Date().toISOString()};
    await api('public_owner_sites?id=eq.'+encodeURIComponent(id),'PATCH',patch);
    await renderPlatformAdmin(profile);
   }catch(e){alert(e.message);btn.disabled=false;}
  }));
  document.querySelectorAll('[data-domain-action]').forEach(btn=>btn.addEventListener('click',async()=>{
   const id=btn.dataset.siteId,action=btn.dataset.domainAction;
   const domainInput=document.querySelector('[data-domain-input="'+id+'"]');
   const domain=(domainInput?.value||'').trim().toLowerCase().replace(/^https?:\/\//,'').replace(/\/$/,'');
   if(!domain||!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)){alert('Saisis un nom de domaine valide, sans https:// ni chemin.');return;}
   if(action==='reject'&&!confirm('Refuser cette demande de domaine ?'))return;
   btn.disabled=true;
   try{
    const patch=action==='dns'?{domain_requested:domain,custom_domain:'',domain_status:'dns_pending',domain_note:'Configuration DNS et hébergement non réalisée'}:
     {domain_status:'rejected',domain_note:'Demande de domaine refusée par l’administrateur'};
    await api('public_owner_sites?id=eq.'+encodeURIComponent(id),'PATCH',patch);
    await renderPlatformAdmin(profile);
   }catch(e){alert(e.message);btn.disabled=false;}
  }));
 }catch(e){
  $('adminContent').innerHTML='<div class="admin-card"><h3>Erreur de chargement</h3><p>'+esc(e.message)+'</p><button class="btn" id="adminRetry">Réessayer</button></div>';
  $('adminRetry')?.addEventListener('click',()=>renderPlatformAdmin(profile));
 }
}

async function bookingService(payload,token=''){
 const headers={'apikey':SB_KEY,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const r=await fetch(BOOKING_API,{method:'POST',headers,body:JSON.stringify(payload)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok||data.error)throw new Error(data.error||'Une erreur est survenue.');
 return data;
}
function isoLocalDate(date){return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');}
function dateFromIso(value){const [y,m,d]=value.split('-').map(Number);return new Date(y,m-1,d);}
function addDays(date,n){const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());d.setDate(d.getDate()+n);return d;}
function rangeForDay(value){return bookingAvailabilityRanges.find(r=>value>=r.start&&value<r.end);}
function bookingRangeForDay(value){return bookingAvailabilityRanges.find(r=>r.kind==='booking'&&value>=r.start&&value<r.end);}
function pendingRangeForDay(value){return bookingAvailabilityRanges.find(r=>r.kind==='request'&&value>=r.start&&value<r.end);}
function shortGapRangeForDay(value){
 const minNights=Math.max(1,Number(bookingRules.min_nights)||1);
 const bookings=bookingAvailabilityRanges.filter(r=>r.kind==='booking').slice().sort((a,b)=>a.start.localeCompare(b.start));
 for(let i=0;i<bookings.length-1;i++){
  const previous=bookings[i],next=bookings[i+1];
  const gapNights=bookingNights(previous.end,next.start);
  if(gapNights>=0&&gapNights<minNights&&value>=previous.end&&value<next.start)return {start:previous.end,end:next.start,kind:'short-gap'};
 }
 return null;
}
function dayIsBlocked(value){return !!bookingRangeForDay(value)||!!shortGapRangeForDay(value);}
function firstFeasibleCheckin(){
 const start=dateFromIso(bookingEarliestCheckin());
 const minNights=Math.max(1,Number(bookingRules.min_nights)||1);
 const bookings=bookingAvailabilityRanges.filter(r=>r.kind==='booking').slice().sort((a,b)=>a.start.localeCompare(b.start));
 for(let offset=0;offset<=365;offset++){
  const candidate=addDays(start,offset),checkin=isoLocalDate(candidate),checkout=isoLocalDate(addDays(candidate,minNights));
   if(bookingRules.contract_end_date&&(checkin>=bookingRules.contract_end_date||checkout>bookingRules.contract_end_date))continue;
   const clash=bookings.find(r=>checkin<r.end&&checkout>r.start);
   if(!clash)return checkin;
 }
 return null;
}
function dayCanBeCheckout(value){return !!bookingCheckinValue()&&value>bookingCheckinValue()&&bookingAvailabilityRanges.some(r=>r.kind==='booking'&&(value===r.start||value===r.end));}
function bookingCheckinValue(){return $('bookingCheckin').value;}
function bookingEarliestCheckin(){const d=dateFromIso(isoLocalDate(new Date()));d.setDate(d.getDate()+Math.max(0,Number(bookingRules.min_notice_days)||0));return isoLocalDate(d);}
function bookingNights(checkin,checkout){return Math.round((dateFromIso(checkout)-dateFromIso(checkin))/86400000);}
function renderBookingCalendar(){
 const today=isoLocalDate(new Date()),month=bookingCalendarMonth,first=new Date(month.getFullYear(),month.getMonth(),1),last=new Date(month.getFullYear(),month.getMonth()+1,0),contractEnd=bookingRules.contract_end_date||'';
 $('calendarMonth').textContent=month.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
 $('calendarPrev').disabled=month.getFullYear()===new Date().getFullYear()&&month.getMonth()===new Date().getMonth();
 $('calendarNext').disabled=month>=new Date(new Date().getFullYear(),new Date().getMonth()+12,1)||!!(contractEnd&&month>=new Date(dateFromIso(contractEnd).getFullYear(),dateFromIso(contractEnd).getMonth(),1));
 const offset=(first.getDay()+6)%7;let html='';
 for(let i=0;i<offset;i++)html+='<span class="calendar-empty"></span>';
 for(let day=1;day<=last.getDate();day++){
  const date=new Date(month.getFullYear(),month.getMonth(),day),value=isoLocalDate(date),range=bookingRangeForDay(value),shortGap=shortGapRangeForDay(value),pending=pendingRangeForDay(value),blocked=!!range||!!shortGap,checkin=bookingCheckinValue(),checkout=$('bookingCheckout').value;
  const isStart=value===checkin,isEnd=value===checkout,inRange=!!(checkin&&checkout&&value>checkin&&value<checkout);
  const past=value<today,tooSoon=value<bookingEarliestCheckin(),checkoutAllowed=dayCanBeCheckout(value),afterContract=!!(contractEnd&&(value>contractEnd||(value===contractEnd&&!bookingCheckinValue()))),disabled=bookingCalendarLoading||past||tooSoon||afterContract||(blocked&&!checkoutAllowed);
  const state=past||afterContract?'past':blocked?'booked':pending?'pending':'available';
  const cls=['calendar-day',state,isStart||isEnd?'selected':'',inRange?'in-range':'',isStart?'range-start':'',isEnd?'range-end':''].filter(Boolean).join(' ');
  let dayStyle=(past||tooSoon||afterContract)?'background:#e5e7eb!important;background-color:#e5e7eb!important;background-image:none!important;color:#9ca3af!important;text-decoration:none!important;-webkit-text-decoration:none!important;box-shadow:none!important;cursor:not-allowed!important;':blocked?'background:#f3caca!important;background-color:#f3caca!important;background-image:none!important;color:#8f2020!important;text-decoration:none!important;-webkit-text-decoration:none!important;box-shadow:none!important;':pending?'background:#ffe6b8!important;background-color:#ffe6b8!important;background-image:none!important;color:#82520d!important;text-decoration:none!important;-webkit-text-decoration:none!important;box-shadow:none!important;':'background:#dff0e4!important;background-color:#dff0e4!important;background-image:none!important;color:#205f3b!important;text-decoration:none!important;-webkit-text-decoration:none!important;box-shadow:none!important;';
  // Les dates passées restent grisées et non sélectionnables, même si elles apparaissent dans une période réservée.
  if(!past&&(isStart||isEnd))dayStyle+='background:#e6b85c!important;background-color:#e6b85c!important;color:#33250c!important;outline:3px solid #a87920!important;outline-offset:-3px;font-weight:900!important;';
  else if(!past&&inRange)dayStyle+='background:#fff0bd!important;background-color:#fff0bd!important;color:#75551a!important;box-shadow:inset 0 0 0 2px #e6c979!important;';
  html+='<button type="button" class="'+cls+'" style="'+dayStyle+'" data-calendar-date="'+value+'" '+(disabled?'disabled':'')+' aria-label="'+value+(past?' date passée':range?' réservée':shortGap?' intervalle trop court pour le séjour minimum':pending?' demande en attente, sélectionnable':' disponible')+'">'+day+'</button>';
 }
 $('bookingCalendarDays').innerHTML=html;
 $('bookingCalendarDays').querySelectorAll('[data-calendar-date]').forEach(btn=>btn.addEventListener('click',()=>selectBookingCalendarDate(btn.dataset.calendarDate)));
}
function selectBookingCalendarDate(value){
 const checkin=$('bookingCheckin'),checkout=$('bookingCheckout');
 if(!checkin.value||checkout.value||value<=checkin.value){
  if(value<bookingEarliestCheckin()){$('calendarHint').textContent='Réservation à effectuer au moins '+bookingRules.min_notice_days+' jour(s) avant l’arrivée.';return;}
  if(bookingRules.contract_end_date&&value>=bookingRules.contract_end_date){$('calendarHint').textContent='Le contrat de gestion ne permet pas une arrivée à cette date.';return;}
   if(dayIsBlocked(value))return;
  checkin.value=value;checkout.value='';
  $('calendarHint').textContent='Arrivée sélectionnée. Choisissez maintenant votre départ.';
 }else{
  if(bookingRules.contract_end_date&&value>bookingRules.contract_end_date){$('calendarHint').textContent='Le séjour doit se terminer au plus tard le '+bookingRules.contract_end_date+'.';return;}
   const nights=bookingNights(checkin.value,value);if(nights<bookingRules.min_nights){$('calendarHint').textContent='Séjour minimum : '+bookingRules.min_nights+' nuit(s).';return;}if(bookingRules.max_nights&&nights>bookingRules.max_nights){$('calendarHint').textContent='Séjour maximum : '+bookingRules.max_nights+' nuit(s).';return;}
  const clash=bookingAvailabilityRanges.some(r=>r.kind==='booking'&&checkin.value<r.end&&value>r.start);
  if(clash){$('calendarHint').textContent='Cette période chevauche une indisponibilité. Choisissez un autre jour de départ.';return;}
  checkout.value=value;
  $('calendarHint').textContent='Séjour sélectionné. Vérification des disponibilités…';
 }
 renderBookingCalendar();refreshBookingAvailability();
}
async function openBooking(id,title){
 bookingRules={min_notice_days:0,min_nights:1,max_nights:null,contract_end_date:null};
 try{const preview=new URLSearchParams(location.search).get('preview')==='1';const path=preview?'public_listings?select=min_notice_days,min_nights,max_nights,apartment_id&id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(currentUser.id):'public_listings_public?select=min_notice_days,min_nights,max_nights,contract_end_date&id=eq.'+encodeURIComponent(id);const rows=await api(path);if(rows[0]){let contractEnd=rows[0].contract_end_date||null;if(preview&&rows[0].apartment_id){const apartments=await api('apartments?select=data&id=eq.'+encodeURIComponent(rows[0].apartment_id)+'&user_id=eq.'+encodeURIComponent(currentUser.id));contractEnd=apartments[0]?.data?.contractEndDate||null;}bookingRules={min_notice_days:Number(rows[0].min_notice_days)||0,min_nights:Math.max(1,Number(rows[0].min_nights)||1),max_nights:rows[0].max_nights?Number(rows[0].max_nights):null,contract_end_date:contractEnd};}}catch(e){console.warn('Conditions de réservation indisponibles',e);}
 const form=$('bookingForm');form.reset();form.querySelectorAll('input,textarea,button').forEach(el=>el.disabled=false);
 $('bookingListingId').value=id;
 $('bookingModalTitle').textContent='Demander une réservation — '+title;
 const today=new Date();bookingCalendarMonth=new Date(today.getFullYear(),today.getMonth(),1);
 $('bookingCheckin').min=isoLocalDate(today);$('bookingCheckout').min=isoLocalDate(today);
 $('bookingAvailability').textContent='Chargement du calendrier des disponibilités…';
 $('calendarHint').textContent='Sélectionnez d’abord votre jour d’arrivée, puis votre jour de départ.';
 $('bookingResult').textContent='';$('bookingSubmit').disabled=true;
 bookingDatesAvailable=false;bookingAvailabilityRanges=[];bookingCalendarLoading=true;
 $('bookingModal').style.display='flex';renderBookingCalendar();loadBookingTurnstile();
 try{
  const from=isoLocalDate(today),to=isoLocalDate(new Date(today.getFullYear()+1,today.getMonth(),today.getDate()));
  const result=await bookingService({action:'availability',listing_id:id,from,to},new URLSearchParams(location.search).get('preview')==='1'?session?.access_token||'':'');
  if($('bookingListingId').value!==id)return;
  bookingAvailabilityRanges=result.ranges||[];bookingCalendarLoading=false;
  const nextCheckin=firstFeasibleCheckin();
  if(nextCheckin)bookingCalendarMonth=new Date(dateFromIso(nextCheckin).getFullYear(),dateFromIso(nextCheckin).getMonth(),1);
  $('bookingAvailability').textContent=nextCheckin?'Calendrier positionné sur la prochaine disponibilité. Choisissez vos dates de séjour.':'Aucune période permettant un séjour minimum n’a été trouvée dans les 12 prochains mois.';
  renderBookingCalendar();
 }catch(e){bookingCalendarLoading=false;$('bookingAvailability').textContent='Impossible de charger les disponibilités : '+e.message;renderBookingCalendar();}
}
$('calendarPrev').addEventListener('click',()=>{bookingCalendarMonth=new Date(bookingCalendarMonth.getFullYear(),bookingCalendarMonth.getMonth()-1,1);renderBookingCalendar();});
$('calendarNext').addEventListener('click',()=>{bookingCalendarMonth=new Date(bookingCalendarMonth.getFullYear(),bookingCalendarMonth.getMonth()+1,1);renderBookingCalendar();});
function closeBooking(){ $('bookingModal').style.display='none'; }
async function refreshBookingAvailability(){
 const checkin=$('bookingCheckin').value,checkout=$('bookingCheckout').value;
 bookingDatesAvailable=false;
 $('bookingSubmit').disabled=true;
 if(!checkin||!checkout||checkout<=checkin){$('bookingAvailability').textContent='Sélectionnez une arrivée et un départ valides.';return false;}
 const nights=bookingNights(checkin,checkout);if(bookingRules.contract_end_date&&(checkin>=bookingRules.contract_end_date||checkout>bookingRules.contract_end_date)){$('bookingAvailability').textContent='Le séjour doit être entièrement compris avant la fin du contrat ('+bookingRules.contract_end_date+').';return false;}if(checkin<bookingEarliestCheckin()){$('bookingAvailability').textContent='Ce logement doit être réservé au moins '+bookingRules.min_notice_days+' jour(s) avant l’arrivée.';return false;}if(nights<bookingRules.min_nights){$('bookingAvailability').textContent='Séjour minimum : '+bookingRules.min_nights+' nuit(s).';return false;}if(bookingRules.max_nights&&nights>bookingRules.max_nights){$('bookingAvailability').textContent='Séjour maximum : '+bookingRules.max_nights+' nuit(s).';return false;}
 $('bookingAvailability').textContent='Vérification des disponibilités…';
 try{
  const result=await bookingService({action:'availability',listing_id:$('bookingListingId').value,from:checkin,to:checkout},new URLSearchParams(location.search).get('preview')==='1'?session?.access_token||'':'');
  const freshRanges=result.ranges||[];const rangeKeys=new Set(bookingAvailabilityRanges.map(r=>[r.start,r.end,r.kind].join('|')));freshRanges.forEach(r=>{const key=[r.start,r.end,r.kind].join('|');if(!rangeKeys.has(key)){bookingAvailabilityRanges.push(r);rangeKeys.add(key);}});
  const clash=freshRanges.some(r=>r.kind==='booking'&&checkin<r.end&&checkout>r.start);
  if(clash){$('bookingAvailability').textContent='Ces dates ne sont pas disponibles. Choisissez une autre période.';return false;}
  bookingDatesAvailable=true;
  $('bookingAvailability').textContent='Ces dates semblent disponibles. Votre demande devra être acceptée par le gérant.';
  $('bookingSubmit').disabled=false;return true;
 }catch(e){$('bookingAvailability').textContent=e.message;return false;}
}
$('closeBookingModal').addEventListener('click',closeBooking);
$('bookingModal').addEventListener('click',e=>{if(e.target.id==='bookingModal')closeBooking();});
$('bookingCheckin').addEventListener('change',()=>{if($('bookingCheckin').value)$('bookingCheckout').min=$('bookingCheckin').value;renderBookingCalendar();refreshBookingAvailability();});
$('bookingCheckout').addEventListener('change',()=>{renderBookingCalendar();refreshBookingAvailability();});
let bookingTurnstileWidget=null,bookingTurnstileToken='';
function loadBookingTurnstile(){
 if(!TURNSTILE_SITE_KEY)return;
 const container=$('bookingTurnstile');if(!container)return;
 container.style.display='block';
 const render=()=>{
  if(!window.turnstile||bookingTurnstileWidget!==null)return;
  bookingTurnstileWidget=window.turnstile.render(container,{
   sitekey:TURNSTILE_SITE_KEY,
   callback:token=>{bookingTurnstileToken=token;},
   'expired-callback':()=>{bookingTurnstileToken='';},
   'error-callback':()=>{bookingTurnstileToken='';}
  });
 };
 if(window.turnstile){render();return;}
 if(!document.querySelector('script[data-turnstile-loader]')){
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;script.dataset.turnstileLoader='1';script.onload=render;document.head.appendChild(script);
 }else{
  const wait=()=>{if(window.turnstile)render();else setTimeout(wait,100);};wait();
 }
}
function resetBookingTurnstile(){
 bookingTurnstileToken='';
 if(window.turnstile&&bookingTurnstileWidget!==null)window.turnstile.reset(bookingTurnstileWidget);
}
$('bookingForm').addEventListener('submit',async e=>{
 e.preventDefault();if(TURNSTILE_SITE_KEY&&!bookingTurnstileToken){$('bookingResult').textContent='Veuillez confirmer que vous n’êtes pas un robot.';return;}const guestEmail=$('bookingGuestEmail').value.trim(),guestPhone=$('bookingGuestPhone').value.trim();if(!guestEmail&&!guestPhone){$('bookingResult').textContent='Veuillez renseigner au moins une adresse e-mail ou un numéro de téléphone.';return;}if(guestEmail&&!/^\S+@\S+\.\S+$/.test(guestEmail)){$('bookingResult').textContent='Veuillez vérifier votre adresse e-mail.';return;}if(new URLSearchParams(location.search).get('preview')==='1'){$('bookingResult').textContent='Aperçu privé : aucun envoi de demande n’est effectué.';return;}$('bookingResult').textContent='Envoi de votre demande…';$('bookingSubmit').disabled=true;
 try{
  if(!bookingDatesAvailable && !(await refreshBookingAvailability()))throw new Error('Veuillez choisir des dates disponibles.');
  const result=await bookingService({
   action:'create_request',listing_id:$('bookingListingId').value,
   guest_name:$('bookingGuestName').value,guest_email:$('bookingGuestEmail').value,
   guest_phone:$('bookingGuestPhone').value,checkin:$('bookingCheckin').value,
   checkout:$('bookingCheckout').value,adults:Number($('bookingAdults').value||1),
   children:Number($('bookingChildren').value||0),babies:Number($('bookingBabies').value||0),
   message:$('bookingMessage').value,website:$('bookingWebsite').value,turnstile_token:bookingTurnstileToken,
  });
  if(!result||result.ok!==true)throw new Error(result?.error||'La demande n’a pas été enregistrée. Merci de réessayer.');
  $('bookingResult').textContent='Votre demande a bien été reçue et elle est actuellement en cours de traitement. Le propriétaire vérifie les disponibilités et les modalités du séjour. Il reviendra vers vous dès que possible.';
  $('bookingForm').querySelectorAll('input,textarea,button').forEach(el=>{if(el.id!=='closeBookingModal')el.disabled=true;});
 }catch(err){resetBookingTurnstile();$('bookingResult').textContent=err.message;$('bookingSubmit').disabled=false;}
});

const propertyPhotoLightbox=document.getElementById('propertyPhotoLightbox');
const propertyPhotoLightboxImage=document.getElementById('propertyPhotoLightboxImage');
let plbList=[],plbIndex=0,plbZoom=1,plbX=0,plbY=0,plbPointers=new Map(),plbPinchStart=null,plbDragStart=null;
function paintPlbZoom(){propertyPhotoLightboxImage.style.transform='translate('+plbX+'px,'+plbY+'px) scale('+plbZoom+')';$('plbZoomReset').textContent=Math.round(plbZoom*100)+' %';$('plbZoomOut').disabled=plbZoom<=1;$('plbZoomIn').disabled=plbZoom>=4;}
function resetPlbZoom(){plbZoom=1;plbX=0;plbY=0;plbPointers.clear();plbPinchStart=null;plbDragStart=null;paintPlbZoom();}
function setPlbZoom(value){plbZoom=Math.max(1,Math.min(4,value));if(plbZoom===1){plbX=0;plbY=0;}paintPlbZoom();}
function showPlb(i){plbIndex=(i+plbList.length)%plbList.length;const p=plbList[plbIndex];resetPlbZoom();propertyPhotoLightboxImage.src=p.src;propertyPhotoLightboxImage.alt=p.alt||'Photo du logement';$('plbPrev').hidden=$('plbNext').hidden=plbList.length<2;}
function openPropertyPhotoLightbox(src,alt,group){if(!src||!propertyPhotoLightbox||!propertyPhotoLightboxImage)return;plbList=(group&&group.length?group:[{src,alt}]).map(p=>({src:p.src||p.currentSrc,alt:p.alt}));showPlb(Math.max(0,plbList.findIndex(p=>p.src===src)));propertyPhotoLightbox.hidden=false;document.body.style.overflow='hidden';}
function closePropertyPhotoLightbox(){if(!propertyPhotoLightbox)return;propertyPhotoLightbox.hidden=true;propertyPhotoLightboxImage.src='';resetPlbZoom();document.body.style.overflow='';}
document.getElementById('publicApp').addEventListener('click',e=>{const photo=e.target.closest('img.zoomable-photo');if(photo&&photo.src){e.preventDefault();openPropertyPhotoLightbox(photo.src,photo.alt,photo.closest('#listingDetail')?[...document.querySelectorAll('#listingDetail img.zoomable-photo')]:null);}});
document.getElementById('propertyPhotoLightboxClose').addEventListener('click',closePropertyPhotoLightbox);
propertyPhotoLightbox.addEventListener('click',e=>{if(e.target===propertyPhotoLightbox)closePropertyPhotoLightbox();});
$('plbPrev').addEventListener('click',()=>showPlb(plbIndex-1));$('plbNext').addEventListener('click',()=>showPlb(plbIndex+1));
$('plbZoomIn').addEventListener('click',()=>setPlbZoom(plbZoom+.5));$('plbZoomOut').addEventListener('click',()=>setPlbZoom(plbZoom-.5));$('plbZoomReset').addEventListener('click',resetPlbZoom);
propertyPhotoLightbox.addEventListener('wheel',e=>{if(propertyPhotoLightbox.hidden)return;e.preventDefault();setPlbZoom(plbZoom+(e.deltaY<0?.2:-.2));},{passive:false});
propertyPhotoLightboxImage.addEventListener('dblclick',e=>{e.preventDefault();setPlbZoom(plbZoom===1?2:1);});
propertyPhotoLightboxImage.addEventListener('pointerdown',e=>{e.preventDefault();propertyPhotoLightboxImage.setPointerCapture(e.pointerId);plbPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(plbPointers.size===1)plbDragStart={x:e.clientX,y:e.clientY,px:plbX,py:plbY};else if(plbPointers.size===2){const pts=[...plbPointers.values()];plbPinchStart={distance:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),zoom:plbZoom};}});
propertyPhotoLightboxImage.addEventListener('pointermove',e=>{if(!plbPointers.has(e.pointerId))return;e.preventDefault();plbPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(plbPointers.size>=2&&plbPinchStart){const pts=[...plbPointers.values()],distance=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);setPlbZoom(plbPinchStart.zoom*distance/Math.max(1,plbPinchStart.distance));}else if(plbZoom>1&&plbDragStart){plbX=plbDragStart.px+(e.clientX-plbDragStart.x);plbY=plbDragStart.py+(e.clientY-plbDragStart.y);paintPlbZoom();}});
function endPlbPointer(e){plbPointers.delete(e.pointerId);if(plbPointers.size<2)plbPinchStart=null;if(plbPointers.size===1){const p=[...plbPointers.values()][0];plbDragStart={x:p.x,y:p.y,px:plbX,py:plbY};}else if(!plbPointers.size)plbDragStart=null;}
propertyPhotoLightboxImage.addEventListener('pointerup',endPlbPointer);propertyPhotoLightboxImage.addEventListener('pointercancel',endPlbPointer);
document.addEventListener('keydown',e=>{if(propertyPhotoLightbox.hidden)return;if(e.key==='Escape')closePropertyPhotoLightbox();else if(e.key==='ArrowLeft')showPlb(plbIndex-1);else if(e.key==='ArrowRight')showPlb(plbIndex+1);else if(e.key==='+'||e.key==='=')setPlbZoom(plbZoom+.5);else if(e.key==='-')setPlbZoom(plbZoom-.5);else if(e.key==='0')resetPlbZoom();});
function route(){const params=new URLSearchParams(location.search);const adminHash=/^#admin(?:\/|$)/i.test(location.hash||'');const adminQuery=params.get('espace')==='proprietaire';if(adminHash||adminQuery){document.documentElement.classList.add('owner-entry');document.documentElement.classList.remove('owner-workspace-ready');$('publicApp').style.display='none';$('adminApp').style.display='block';if(!ownerSessionReady)return;if(session?.access_token&&currentUser?.id&&currentProfile){renderManager(currentProfile);}else{renderLogin();}return;}document.documentElement.classList.remove('owner-entry');document.documentElement.classList.remove('owner-workspace-ready');$('adminApp').style.display='none';$('publicApp').style.display='block';loadPublic();}
document.addEventListener('click',e=>{
 if(e.target.closest('#originalElementHandles')){e.preventDefault();e.stopPropagation();return;}
 if(customCanvasSelectionHandled){customCanvasSelectionHandled=false;e.preventDefault();e.stopPropagation();return;}
 const backOwner=e.target.closest('#previewReturnOwner');
 if(backOwner){e.preventDefault();backOwner.remove();document.body.classList.remove('private-preview-editing');$('previewPhotoPicker')?.remove();$('previewPhotoNotice')?.remove();const u=new URL(location.href);u.hash='';u.searchParams.delete('preview');u.searchParams.set('espace','proprietaire');history.pushState({view:'owner'},'',u.pathname+u.search);document.documentElement.classList.add('owner-entry');$('publicApp').style.display='none';$('adminApp').style.display='block';if(session?.access_token&&currentUser?.id&&currentProfile)renderManager(currentProfile);else renderLogin();return;}
 if(e.target.closest('#originalElementHandles'))return;
 const photoTarget=e.target.closest('[data-preview-photo]');
 const textBlock=e.target.closest('[data-site-edit-key]');
 const symbolBlock=e.target.closest('[data-site-symbol-key]');
 // Un texte peut être contenu dans la zone photo du bandeau (hero). Priorité au texte :
 // sinon le clic ouvre le sélecteur de photo et empêche l'édition du titre sur mobile.
 const editableTarget=textBlock||symbolBlock||photoTarget;
 if(editableTarget&&new URLSearchParams(location.search).get('preview')==='1'&&!textBlock?.isContentEditable){
  e.preventDefault();e.stopPropagation();
  const touchMode=window.matchMedia&&window.matchMedia('(hover:none), (pointer:coarse)').matches;
  if(touchMode&&editableTarget.dataset.touchArmed!=='1'){
   document.querySelectorAll('[data-touch-armed="1"]').forEach(el=>{el.dataset.touchArmed='0';});
   editableTarget.dataset.touchArmed='1';
   showPreviewPhotoNotice('Zone sélectionnée. Touchez une seconde fois pour modifier.');
   return;
  }
  editableTarget.dataset.touchArmed='0';
  if(textBlock)openIndividualTextEditor(textBlock.dataset.siteEditKey,textBlock.dataset.siteEditLabel,textBlock);
  else if(symbolBlock)openIndividualTextEditor(symbolBlock.dataset.siteSymbolKey,symbolBlock.dataset.siteSymbolLabel||'Symbole destination',symbolBlock);
  else if(photoTarget)showOriginalPhotoToolbar(photoTarget);
  return;
 }
 const open=e.target.closest('#previewSiteBtn');
 if(open){e.preventDefault();return;}

});
let ownerBootPromise=null;function finishOwnerRestore(){if(ownerBootPromise)return ownerBootPromise;ownerBootPromise=restoreOwnerSession().then(()=>{ownerSessionReady=true;route();}).catch(e=>{ownerAccessMessage=String(e?.message||'Impossible de vérifier votre connexion Planning Conciergerie.');ownerSessionReady=true;route();});return ownerBootPromise;}function isOwnerEntry(){const params=new URLSearchParams(location.search);return /^#admin(?:\/|$)/i.test(location.hash||'')||params.get('espace')==='proprietaire';}function navigateSiteRoute(){if(isOwnerEntry()||new URLSearchParams(location.search).get('preview')==='1'){if(ownerSessionReady)route();else finishOwnerRestore();}else route();}window.addEventListener('hashchange',navigateSiteRoute);window.addEventListener('popstate',navigateSiteRoute);if(isOwnerEntry()||new URLSearchParams(location.search).get('preview')==='1'){finishOwnerRestore();}else{ownerSessionReady=true;route();}
