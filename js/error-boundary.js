
const SELF_HEAL_KEY = 'scheda_wo18_self_heal_attempted_v1';

let runtimeErrorNoticeVisible = false;

function showRuntimeErrorNotice(){
  if(runtimeErrorNoticeVisible || !document.body) return;
  runtimeErrorNoticeVisible = true;
  const el = document.createElement('div');
  el.className = 'viridis-toast is-error';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.textContent = 'Si è verificato un problema temporaneo. Puoi continuare a usare l’app.';
  document.body.appendChild(el);
  setTimeout(()=>{el.remove();runtimeErrorNoticeVisible=false;},5000);
}

function showStartupRecovery(err){
  if(err) console.error('Errore durante l’avvio di VIRIDIS', err);
  const home = document.getElementById('viewHome');
  if(!home) return showRuntimeErrorNotice();
  const escape = value => String(value || '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const days = Array.isArray(state?.days) ? state.days : [];
  const dayButtons = days.map((day,index) => `<button class="add-ex small2" type="button" onclick="selectDay(${index});showView('active')">Apri ${escape(day?.name || `Giorno ${index+1}`)}</button>`).join('');
  home.innerHTML = `<section class="hist-panel" style="margin:20px 16px;padding:20px;border-radius:20px;">
    <h2>Avvio incompleto</h2>
    <p>La schermata principale non si è caricata. I dati restano salvati su questo dispositivo.</p>
    <div style="display:grid;gap:10px;margin-top:16px;">
      <button class="add-ex small2" type="button" onclick="window.location.reload()">Riprova</button>
      ${dayButtons}
    </div>
  </section>`;
  ['viewActive','viewHist'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none';});
  home.style.display='block';
  document.querySelectorAll('.bottom-nav-btn').forEach(button=>button.classList.remove('active'));
  document.getElementById('tabHomeBtn')?.classList.add('active');
  if(typeof setWorkoutTopbarMode==='function')setWorkoutTopbarMode(false);
}

window.addEventListener('error', function(event){
  console.error('Errore VIRIDIS', event.error || event.message);
  showRuntimeErrorNotice();
});
window.addEventListener('unhandledrejection', function(event){
  console.error('Operazione VIRIDIS non completata', event.reason);
  showRuntimeErrorNotice();
});

async function attemptSelfHealOrShowBanner(err){
  if(err) console.error('Avvio VIRIDIS interrotto', err);
  let alreadyTried = false;
  try{ alreadyTried = sessionStorage.getItem(SELF_HEAL_KEY) === '1'; }catch(e){}
  if(alreadyTried){
    showStartupRecovery(err);
    return;
  }
  try{ sessionStorage.setItem(SELF_HEAL_KEY, '1'); }catch(e){}
  try{
    if('caches' in window){
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
    if('serviceWorker' in navigator){
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
  }catch(e){}
  window.location.reload();
}

