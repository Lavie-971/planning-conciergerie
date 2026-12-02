(function(){
  function stage(message){var el=document.getElementById('gateStage');if(el)el.textContent=message;}
  window.addEventListener('error',function(event){
    var detail=event.message||'Erreur JavaScript au démarrage';
    if(event.filename)detail+=' ('+event.filename.split('/').pop()+':'+(event.lineno||'?')+')';
    stage('Erreur au démarrage : '+detail);
  });
  window.addEventListener('unhandledrejection',function(event){
    var reason=event.reason;
    stage('Erreur au démarrage : '+(reason&&reason.message?reason.message:String(reason||'promesse rejetée')));
  });
  setTimeout(function(){var g=document.getElementById('accountGate'),m=document.getElementById('gateSlow');if(g&&!g.hidden&&m)m.hidden=false;},15000);
})();

document.getElementById('gateReload')?.addEventListener('click', function(){ location.reload(); });
