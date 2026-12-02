const SUPABASE_URL='https://pezxvjollptmwmadykfk.supabase.co';
const SUPABASE_KEY='sb_publishable_18iXDJZ_uUphC2DeZA60wQ__cZTIiC_';
const reviewHashParams=new URLSearchParams(location.hash.replace(/^#/,''));
const legacyReviewToken=new URLSearchParams(location.search).get('token');
const token=reviewHashParams.get('token')||legacyReviewToken||'';
if(legacyReviewToken&&!reviewHashParams.get('token'))history.replaceState(null,'',location.pathname+location.hash);
let rating=0;
const labels=['','Pas satisfait','Peut mieux faire','Bien','Très bien','Excellent'];
const buttons=[...document.querySelectorAll('[data-rating]')];
const label=document.getElementById('ratingLabel');
const statusEl=document.getElementById('status');
const submitBtn=document.getElementById('submitBtn');
buttons.forEach(button=>button.addEventListener('click',()=>{
 rating=Number(button.dataset.rating);
 buttons.forEach(b=>{const active=Number(b.dataset.rating)<=rating;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(Number(b.dataset.rating)===rating));});
 label.textContent=rating+' / 5 — '+labels[rating];
}));
if(!/^[a-f0-9]{64}$/.test(token)){
 document.getElementById('reviewForm').hidden=true;
 statusEl.className='status error';
 statusEl.textContent='Ce lien de notation est incomplet ou invalide. Contactez votre hôte pour obtenir un nouveau lien.';
}
document.getElementById('reviewForm').addEventListener('submit',async event=>{
 event.preventDefault();
 if(!rating){statusEl.className='status error';statusEl.textContent='Merci de sélectionner une note de 1 à 5 étoiles.';return;}
 submitBtn.disabled=true;submitBtn.textContent='Envoi en cours…';statusEl.className='status';statusEl.textContent='';
 try{
  const response=await fetch(SUPABASE_URL+'/functions/v1/submit-guest-review',{method:'POST',headers:{'apikey':SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({token,rating,comment:document.getElementById('comment').value})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||'Votre avis n’a pas pu être enregistré.');
  const success=document.createElement('div');
  success.className='status success';
  success.textContent='⭐ Merci beaucoup pour votre avis ! Votre note a bien été enregistrée. Elle sera affichée après validation par votre hôte. Merci pour votre confiance ! 🌴';
  document.getElementById('reviewForm').replaceChildren(success);
 }catch(error){statusEl.className='status error';statusEl.textContent=error.message||'Une erreur est survenue.';submitBtn.disabled=false;submitBtn.textContent='Réessayer';}
});