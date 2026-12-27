function openDaysModal(){
  const body = document.getElementById('daysModalBody');
  body.innerHTML = '<p class="days-intro">Qui modifichi il blocco di allenamento: nome di ogni giorno e suo colore. Tocca il quadratino <b>Colore</b> per sceglierlo: lo sfondo dell\'app si tinge subito di quel colore.</p>'
  + state.days.map((d,i)=>{
    const a = dayAccent(d, i);
    const nEx=(d.esercizi||[]).length;
    const nSets=(d.esercizi||[]).reduce((t,ex)=>t+((ex.sets&&ex.sets[0])?ex.sets[0].length:0),0);
    return `
    <div class="days-row days-card" style="--accent:${a.c}">
      <span class="days-label">Giorno ${i+1}<small>${nEx} esercizi${nSets?' · '+nSets+' serie':''}</small></span>
      <div class="combo-wrap"><input class="meta-input" value="${escapeAttr(d.name)}" aria-label="Nome del giorno ${i+1}" oninput="onComboInput(this,'giorni')" onfocus="onComboFocus(this,'giorni')" onchange="renameDay(${i},this.value)"></div>
      <button type="button" class="day-color-input" style="background:${a.c}" aria-label="Cambia colore di ${escapeAttr(d.name||('giorno '+(i+1)))}" onclick="chooseDayColor(${i})"><span>Colore</span></button>
      <button class="del-day-btn" onclick="deleteDay(${i})" title="Elimina giorno" aria-label="Elimina giorno ${i+1}">${ICON_TRASH}</button>
    </div>`;
 }).join('')
+ '<button class="add-ex small2" style="margin-top:6px;" onclick="addDay()">+ Aggiungi giorno</button>'
+ `
<div class="days-row" style="margin-top:12px;">
  <span class="days-label">Allenamento</span>
  <input class="meta-input"
    value="${escapeAttr(state.title || '')}"
    placeholder="Nome allenamento"
    onchange="updateWorkoutTitle(this.value)">
</div>
<div class="days-row">
  <span class="days-label">Settimane</span>
  <input class="meta-input" type="text"
    value="${state.weeksPerBlock||4}"
    onchange="handleExtendWeeksInput(this)">
</div>
`
+ '<div class="footer-note" style="padding:12px 0 0;text-align:left;">Il nome scelto determina l\'etichetta della scheda per quel giorno; il colore puoi cambiarlo qui a fianco. Le settimane si possono solo allungare da qui (mai accorciare, per non perdere quelle gia\' scritte) - per accorciarle archivia e inizia un nuovo blocco. Vale solo per il ciclo attivo.</div>';
  document.getElementById('daysModal').style.display = 'flex';
}
function closeDaysModal(){
  document.getElementById('daysModal').style.display = 'none';
}
/* v1.201: selettore colore visivo del giorno.
   Quadratini pronti + ruota colore (tocco/trascina) + slider intensita' e
   luminosita'. Niente codice da scrivere: l'esadecimale e' solo mostrato.
   Anteprima live sul giorno; conferma applica e tinge anche lo sfondo. */
const DAY_COLOR_SWATCHES=['#7EA83C','#8EE63A','#2FA36B','#17A398','#417C8E','#3A7BD5','#5B5BD6','#8E44AD','#C94F9E','#E5484D','#B23D30','#E67E22','#C98A3A','#E3B505','#F2F2ED','#8A8F8A'];
function hslToHex(h,s,l){
  s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l);
  const f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));
  return '#'+[f(0),f(8),f(4)].map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('').toUpperCase();
}
function hexToHsl(hex){
  const n=parseInt(String(hex).replace('#',''),16);
  let r=((n>>16)&255)/255,g=((n>>8)&255)/255,b=(n&255)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0;const d=mx-mn,l=(mx+mn)/2;
  const s=d===0?0:d/(1-Math.abs(2*l-1));
  if(d){if(mx===r)h=60*(((g-b)/d)%6);else if(mx===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);}
  return {h:(h+360)%360,s:Math.round(s*100),l:Math.round(l*100)};
}
function chooseDayColor(i){
  const day=state.days[i]; if(!day)return;
  let {h,s,l}=hexToHsl(dayAccent(day,i).c);
  if(s<8)s=65; if(l<18)l=42; if(l>78)l=60;
  const overlay=document.createElement('div');
  overlay.className='day-color-picker-overlay';
  overlay.innerHTML=`
   <div class="day-color-picker" role="dialog" aria-modal="true" aria-label="Colore del giorno">
    <div class="dcp-head"><b>Colore del giorno</b><button type="button" class="dcp-close" aria-label="Chiudi">✕</button></div>
    <div class="dcp-preview"><span class="dcp-preview-chip"></span><span class="dcp-preview-name">${escapeHtml(day.name||('Giorno '+(i+1)))}</span><span class="dcp-hex"></span></div>
    <div class="dcp-swatches">${DAY_COLOR_SWATCHES.map(c=>`<button type="button" class="dcp-swatch" data-color="${c}" style="background:${c}" aria-label="Colore ${c}"></button>`).join('')}</div>
    <div class="dcp-wheel-wrap"><div class="dcp-wheel" aria-label="Ruota dei colori"><span class="dcp-wheel-dot"></span></div></div>
    <label class="dcp-slider">Intensità <input type="range" class="dcp-sat" min="10" max="100" value="${s}"></label>
    <label class="dcp-slider">Luminosità <input type="range" class="dcp-light" min="22" max="72" value="${l}"></label>
    <div class="dcp-actions"><button type="button" class="dcp-cancel">Annulla</button><button type="button" class="dcp-confirm">Usa questo colore</button></div>
   </div>`;
  document.body.appendChild(overlay);
  const wheel=overlay.querySelector('.dcp-wheel'),dot=overlay.querySelector('.dcp-wheel-dot');
  const chip=overlay.querySelector('.dcp-preview-chip'),hexEl=overlay.querySelector('.dcp-hex');
  const sat=overlay.querySelector('.dcp-sat'),light=overlay.querySelector('.dcp-light');
  function current(){return hslToHex(h,s,l);}
  function paint(){
    const hex=current();
    chip.style.background=hex;hexEl.textContent=hex;
    overlay.querySelector('.dcp-preview').style.setProperty('--accent',hex);
    overlay.querySelector('.dcp-confirm').style.background=hex;
    const rad=(h-90)*Math.PI/180,R=wheel.clientWidth/2-14;
    dot.style.left=(wheel.clientWidth/2+Math.cos(rad)*R)+'px';
    dot.style.top=(wheel.clientHeight/2+Math.sin(rad)*R)+'px';
    dot.style.background=hex;
    overlay.querySelectorAll('.dcp-swatch').forEach(b=>b.classList.toggle('sel',b.dataset.color.toUpperCase()===hex));
  }
  function fromWheel(ev){
    const r=wheel.getBoundingClientRect();
    const x=(ev.clientX-r.left)-r.width/2,y=(ev.clientY-r.top)-r.height/2;
    h=(Math.atan2(y,x)*180/Math.PI+90+360)%360;paint();
  }
  let dragging=false;
  wheel.addEventListener('pointerdown',ev=>{dragging=true;wheel.setPointerCapture(ev.pointerId);fromWheel(ev);});
  wheel.addEventListener('pointermove',ev=>{if(dragging)fromWheel(ev);});
  wheel.addEventListener('pointerup',()=>dragging=false);
  sat.addEventListener('input',()=>{s=+sat.value;paint();});
  light.addEventListener('input',()=>{l=+light.value;paint();});
  overlay.querySelectorAll('.dcp-swatch').forEach(b=>b.addEventListener('click',()=>{
    const c=hexToHsl(b.dataset.color);h=c.h;s=Math.max(10,c.s);l=Math.min(72,Math.max(22,c.l));
    sat.value=s;light.value=l;paint();
  }));
  function close(){overlay.remove();}
  overlay.querySelector('.dcp-close').addEventListener('click',close);
  overlay.querySelector('.dcp-cancel').addEventListener('click',close);
  overlay.addEventListener('click',ev=>{if(ev.target===overlay)close();});
  overlay.querySelector('.dcp-confirm').addEventListener('click',()=>{
    const hex=current();close();
    updateDayColor(i,hex);
    if(i===activeDayIdx)renderActive(); else {renderDayTabs();}
    if(typeof renderHome==='function')renderHome();
    openDaysModal();
  });
  paint();
}
async function handleExtendWeeksInput(el){
  const current = state.weeksPerBlock || 4;
  const newTotal = parseInt(el.value, 10);
  if(isNaN(newTotal) || newTotal <= current){
    if(!isNaN(newTotal) && newTotal < current){
      ViridisToast('Da qui il blocco si può solo allungare, non accorciare (si perderebbero le settimane già scritte). Per accorciarlo, archivia e inizia un nuovo blocco con meno settimane.');
    }
    el.value = current;
    return;
  }
  if(!await ViridisConfirmDialog(`Allungare il blocco attuale da ${current} a ${newTotal} settimane? Le settimane nuove partono vuote (schema e recupero copiati dall'ultima settimana, per comodità).`)){
    el.value = current;
    return;
  }
  extendWeeksPerBlock(newTotal);
  renderActive();
  openDaysModal();
}
function renameDay(i, val){
  val = (val||'').trim();
  if(!val){ renderDayTabs(); renderActive(); return; }
  state.days[i].name = val;
  saveState();
  renderDayTabs();
  renderActive();
}
function updateWorkoutTitle(val){
  val = (val || '').trim();

  if(!val){
    state.title = "Allenamento";
  } else {
    state.title = val;
  }

  saveState();
  updateTitles();
}
function updateDayColor(i, hex){
  state.days[i].color = hex;
  saveState();
  renderDayTabs();
  if(i === activeDayIdx) renderActive();
}
function addDay(){
  state.days.push({ name: 'Nuovo giorno ' + (state.days.length + 1), esercizi: [] });
  saveState();
  openDaysModal();
  updateTitles();
  renderDayTabs();
}
async function deleteDay(i){
  if(state.days.length<=1){ ViridisToast('Deve rimanere almeno un giorno.'); return; }
  if(!await ViridisConfirmDialog('Eliminare "'+(state.days[i].name||('Giorno '+(i+1)))+'" e tutti i suoi esercizi?')) return;
  state.days.splice(i,1);
  if(activeDayIdx === i){ activeDayIdx = Math.min(i, state.days.length-1); }
  else if(activeDayIdx > i){ activeDayIdx--; }
  saveState();
  openDaysModal();
  updateTitles();
  renderDayTabs();
  renderActive();
}
