(function(){
  if(!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  let reloading=false;
  let registrationRef=null;
  function showUpdate(registration){
    if(!registration.waiting || !navigator.serviceWorker.controller || document.getElementById('appUpdateNotice')) return;
    const style=document.createElement('style');
    style.textContent='#appUpdateNotice{position:fixed;z-index:11000;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(460px,calc(100% - 24px));display:flex;align-items:center;gap:12px;padding:12px 14px;background:#173f36;color:#fff;border-radius:12px;box-shadow:0 8px 30px #0003;font:500 13px/1.4 system-ui,sans-serif}#appUpdateNotice button{border:0;border-radius:8px;padding:9px 12px;background:#fff;color:#173f36;font-weight:700;white-space:nowrap;cursor:pointer}#appUpdateNotice span{flex:1}';
    document.head.appendChild(style);
    const notice=document.createElement('div');
    notice.id='appUpdateNotice';
    notice.setAttribute('role','status');
    notice.setAttribute('aria-live','polite');
    const label=document.createElement('span');label.textContent='Une nouvelle version de Planning Conciergerie est disponible.';
    const button=document.createElement('button');button.type='button';button.textContent='Mettre à jour';
    button.addEventListener('click',function(){
      button.disabled=true;button.textContent='Mise à jour…';
      navigator.serviceWorker.addEventListener('controllerchange',function(){
        if(reloading)return;reloading=true;location.reload();
      },{once:true});
      if(registration.waiting) registration.waiting.postMessage({type:'SKIP_WAITING'});
    });
    notice.append(label,button);document.body.appendChild(notice);
  }
  function checkForUpdate(){
    if(!registrationRef) return;
    if(registrationRef.waiting){showUpdate(registrationRef);return;}
    if(navigator.onLine && typeof registrationRef.update==='function'){
      registrationRef.update().then(function(){showUpdate(registrationRef);}).catch(function(){});
    }
  }
  navigator.serviceWorker.register('./sw.js').then(function(registration){
    registrationRef=registration;
    showUpdate(registration);
    registration.addEventListener('updatefound',function(){
      const worker=registration.installing;if(!worker)return;
      worker.addEventListener('statechange',function(){
        if(worker.state==='installed' && navigator.serviceWorker.controller){
          if(registration.waiting) showUpdate(registration);
          else setTimeout(function(){showUpdate(registration);},250);
        }
      });
    });
    checkForUpdate();
    window.addEventListener('focus',checkForUpdate);
    document.addEventListener('visibilitychange',function(){
      if(document.visibilityState==='visible') checkForUpdate();
    });
    window.addEventListener('online',checkForUpdate);
  }).catch(function(){});
})();