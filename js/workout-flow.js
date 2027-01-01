// Nuovo flusso Allenamento (2026-12-27): panoramica giornata -> esecuzione
// singolo esercizio in uno schermo. I dati restano quelli esistenti:
// esercizi singoli, uniti solo da linkGroupId (jump set/superserie alternati
// in allenamento, salvati per esercizio singolo). Niente timer recupero.
let flowScreen = 'overview';
let flowUserOverview=false; // indietro volontario: non riaprire esercizio da solo // 'overview' | 'exec' | 'classic'
let flowDayKey = null;
let flowDeleteBlock = null; // indice blocco con tasto Elimina visibile (pressione lunga)
let flowLongPressFired = false;
let flowWeek = null; // settimana mostrata in panoramica/esecuzione (null = in corso)
let flowCompareKey = null; // confronto aperto nella card serie corrente
let flowManualSet = null; // serie aperta a mano con doppio tocco (settimana attuale)
let flowFutureConfirmedWeek = null; // settimana futura aperta solo dopo doppio tocco + conferma
// Posizione nel flusso persistita: bloccare il telefono o uscire dall'app
// mentre si è dentro un esercizio (anche senza aver segnato un peso) deve
// riportare nello stesso esercizio, non alla lista.
const FLOW_POS_KEY='scheda_wo18_flow_pos_v1';
function flowSavePos(){
  try{
    if(flowScreen==='exec') localStorage.setItem(FLOW_POS_KEY, JSON.stringify({screen:'exec',dayIdx:activeDayIdx,exi:activeExerciseIdx,week:flowWeek,future:flowFutureConfirmedWeek,curWeek:state.currentWeek||0}));
    else localStorage.removeItem(FLOW_POS_KEY);
  }catch(e){}
}
function flowPersistedExec(){
  try{ const pos=JSON.parse(localStorage.getItem(FLOW_POS_KEY)||'null');
    if(pos&&pos.screen==='exec'&&typeof pos.dayIdx==='number'&&typeof pos.exi==='number'&&(!state.days.length||(state.days[pos.dayIdx]&&state.days[pos.dayIdx].esercizi[pos.exi]))) return pos;
  }catch(e){}
  return null;
}
(function flowRestorePos(){
  const pos=flowPersistedExec(); if(!pos) return;
  activeDayIdx=pos.dayIdx; activeExerciseIdx=pos.exi;
  flowWeek=(typeof pos.week==='number')?pos.week:null;
  flowFutureConfirmedWeek=(typeof pos.future==='number')?pos.future:null;
  flowScreen='exec';
  // Sessione avviata entrando nell'esercizio, anche senza peso/reps:
  // senza questo al rientro la sessione veniva cancellata (nessun
  // "progresso reale") e si tornava a Home/lista.
  if(typeof markWorkoutStartedByRep==='function') markWorkoutStartedByRep();
})();
function flowWeekIdx(){ const cur=state.currentWeek||0; if(flowWeek===null) return cur; if(flowWeek>cur && flowWeek!==flowFutureConfirmedWeek) return cur; return Math.max(0,flowWeek); }
let flowFutureLastTap = {w:-1, t:0};
function flowSelectWeek(w){ const cur=state.currentWeek||0;
  if(w>cur && w!==flowFutureConfirmedWeek){
    // Doppio tocco rilevato a mano sui click: su iOS ondblclick non arriva
    // in modo affidabile al tocco, quindi niente ondblclick.
    const now=Date.now();
    if(flowFutureLastTap.w===w && now-flowFutureLastTap.t<600){ flowFutureLastTap={w:-1,t:0}; flowOpenFutureWeek(w); return; }
    flowFutureLastTap={w, t:now};
    ViridisToast('Settimana futura '+(w+1)+': bloccata. Tocca due volte per entrare e modificare.');
    return;
  }
  flowFutureLastTap={w:-1,t:0};
  flowWeek=(w===cur?null:w); flowDeleteBlock=null; flowScreen='overview'; flowSavePos(); renderActive(); }
let flowFutureDialogOpen = false;
async function flowOpenFutureWeek(w){
  const cur=state.currentWeek||0; if(w<=cur){ flowSelectWeek(w); return; }
  if(flowFutureDialogOpen) return;
  flowFutureDialogOpen = true;
  if(typeof ViridisToastDismiss==='function') ViridisToastDismiss();
  const ok=await ViridisConfirmDialog('Settimana futura: la settimana '+(w+1)+' non è ancora iniziata. Vuoi entrare per apportare modifiche?', {title:'Settimana futura', acceptLabel:'Entra e modifica'});
  flowFutureDialogOpen = false;
  if(!ok) return; // annullando resta fuori
  flowFutureConfirmedWeek=w; flowWeek=w; flowDeleteBlock=null; flowScreen='overview'; flowSavePos(); renderActive();
}
try{ if(typeof restPreferences!=='undefined' && restPreferences.enabled){ restPreferences.enabled=false; saveRestPreferences(); } }catch(e){}
try{ if(typeof stopWorkoutRest==='function') stopWorkoutRest(); }catch(e){}

const _renderActiveInnerClassic = renderActiveInner;
renderActiveInner = function(){
  if(!flowUserOverview && flowScreen!=='exec' && flowScreen!=='classic'){
    const pos=flowPersistedExec();
    if(pos && state.days[pos.dayIdx] && state.days[pos.dayIdx].esercizi[pos.exi]){
      activeDayIdx=pos.dayIdx; activeExerciseIdx=pos.exi;
      if(typeof pos.week==='number') flowWeek=pos.week;
      if(typeof pos.future==='number') flowFutureConfirmedWeek=pos.future;
      flowScreen='exec';
    }
  }
  const day = state.days[activeDayIdx];
  const key = activeDayIdx+':'+(state.currentWeek||0);
  if(flowDayKey!==key){ const first=flowDayKey===null; flowDayKey=key; if(!first){ flowWeek=null; flowFutureConfirmedWeek=null; } flowCompareKey=null; flowManualSet=null; if(!first && flowScreen!=='classic'){ flowScreen='overview'; flowSavePos(); } }
  if(reorderMode || editingExerciseIdx!==null || flowScreen==='classic' || !day || !day.esercizi.length){
    document.body.classList.remove('flow-exec','flow-overview');
    _renderActiveInnerClassic();
    if(flowScreen==='classic' && day && day.esercizi.length){
      const main=document.getElementById('viewActive');
      const bar=document.createElement('div');bar.className='flow-classic-bar';
      bar.innerHTML='<button type="button" onclick="flowGoOverview()">← Panoramica giornata</button>';
      main.prepend(bar);
    }
    return;
  }
  prepareWorkoutIdentity();
  // Tastiera rapida aperta in esecuzione: un rerender (es. onchange kg
  // passando a reps, sync) non deve chiuderla né perdere il campo.
  // Ricorda campo attivo e ripristinalo dopo il replace dell'HTML.
  const kbRestore=(flowScreen==='exec' && typeof quickKeyboardIsOpen==='function' && quickKeyboardIsOpen() &&
    document.activeElement && document.activeElement.matches && document.activeElement.matches('#viewActive input.set-input'))
    ? {label:document.activeElement.getAttribute('aria-label'),
       start:document.activeElement.selectionStart, end:document.activeElement.selectionEnd}
    : null;
  if(!kbRestore && typeof resetQuickKeyboardUI==='function') resetQuickKeyboardUI();
  day.esercizi.forEach(ex=>{ if(syncMaxLayoutsForward(ex)) saveState(); });
  const a=dayAccent(day,activeDayIdx);
  updateThemeColor();
  const main=document.getElementById('viewActive');
  main.style.setProperty('--accent',a.c);
  document.body.style.setProperty('--water-base',darkenColor(a.c,0.10));
  document.body.style.setProperty('--water-mid',darkenColor(a.c,0.55));
  document.body.style.setProperty('--water-glow',darkenColor(a.c,0.85));
  activeExerciseIdx=resolveActiveExerciseIdx(day); saveActivePos(); if(flowScreen==='exec') flowSavePos();
  document.body.style.transform=''; document.body.style.opacity=''; document.body.style.transition='';
  document.body.classList.toggle('flow-exec',flowScreen==='exec');
  document.body.classList.toggle('flow-overview',flowScreen!=='exec');
  main.innerHTML = flowScreen==='exec' ? flowExecHtml(day,a) : flowOverviewHtml(day,a);
  if(flowScreen!=='exec') flowBindOverviewLongPress(); else flowBindSwipeBack();
  updateBlockFinishTab(); updateWorkoutTopbarTitle();
  if(kbRestore){
    // Niente animazione d'ingresso (opacity .4 = lampeggio) e niente
    // scroll a zero mentre si scrive: stesso campo, stessa tastiera.
    const sec=main.querySelector('section.flow-exec');
    if(sec) sec.classList.add('flow-no-anim');
    const input=[...main.querySelectorAll('input.set-input')].find(i=>i.getAttribute('aria-label')===kbRestore.label);
    if(input){
      input.focus({preventScroll:true});
      try{ input.setSelectionRange(kbRestore.start,kbRestore.end); }catch(e){}
      if(typeof primeQuickKeyboardInput==='function') primeQuickKeyboardInput(input);
    } else if(typeof resetQuickKeyboardUI==='function') resetQuickKeyboardUI();
    return;
  }
  window.scrollTo({top:0,behavior:'instant'});
};
function flowGoOverview(){ flowUserOverview=true; flowScreen='overview'; flowSavePos(); renderActive(); }
// Swipe a destra (dal bordo sinistro o fluido) per tornare alla lista
// esercizi del giorno, con la schermata che segue il dito.
function flowBindSwipeBack(){
  // ATTENZIONE: anche <body> ha classe flow-exec (per nascondere topbar/nav):
  // il selettore generico restituiva il body, lo swipe traslava tutto
  // il body fuori schermo (schermo nero) e non veniva mai ripristinato.
  const el=document.querySelector('#viewActive > section.flow-exec'); if(!el || el.dataset.swipeBound) return;
  el.dataset.swipeBound='1';
  let sx=0, sy=0, dx=0, t0=0, tracking=false, horizontal=false;
  el.addEventListener('touchstart', e=>{
    if(e.touches.length!==1) return;
    // Con la tastiera rapida aperta niente swipe-back: in palestra un
    // dito che scivola su card/bottoni non deve buttare fuori
    // dall'esercizio. Indietro resta la freccia in alto.
    if(typeof quickKeyboardIsOpen==='function' && quickKeyboardIsOpen()) return;
    // Solo da zone non interattive: bottoni, label dei campi, serie
    // piccole e note non avviano mai la navigazione.
    if(e.target.closest('input,textarea,select,button,label,a,[role="button"],#quickNumberBar')) return;
    if(document.querySelector('.viridis-dialog-overlay,#exContextMenu,#flowEditExercise,#flowNoteSheet')) return;
    sx=e.touches[0].clientX; sy=e.touches[0].clientY; dx=0; t0=Date.now(); tracking=true; horizontal=false;
    el.style.transition='none';
  }, {passive:true});
  el.addEventListener('touchmove', e=>{
    if(!tracking) return;
    const x=e.touches[0].clientX, y=e.touches[0].clientY;
    dx=x-sx; const dy=y-sy;
    if(!horizontal && Math.abs(dx)>12 && Math.abs(dx)>Math.abs(dy)*1.4 && dx>0) horizontal=true;
    if(horizontal){
      if(e.cancelable) e.preventDefault();
      el.style.transform='translateX('+Math.max(0,dx)+'px)';
      el.style.opacity=String(Math.max(.55, 1-dx/700));
    }
  }, {passive:false});
  const end=()=>{
    if(!tracking) return; tracking=false;
    el.style.transition='transform .22s ease, opacity .22s ease';
    // Solo swipe chiaro e lungo: niente scorciatoia "corto ma veloce",
    // che in palestra scattava per sbaglio.
    if(horizontal && dx>90 && !(typeof quickKeyboardIsOpen==='function' && quickKeyboardIsOpen())){
      el.style.transform='translateX(100%)'; el.style.opacity='0.4';
      setTimeout(()=>{ el.style.transform=''; el.style.opacity=''; el.style.transition=''; flowGoOverview(); }, 180);
    } else {
      el.style.transform=''; el.style.opacity='';
    }
    dx=0; horizontal=false;
  };
  // touchcancel = gesto interrotto dal sistema: annulla, non navigare.
  const cancel=()=>{
    if(!tracking) return; tracking=false;
    el.style.transition='transform .22s ease, opacity .22s ease';
    el.style.transform=''; el.style.opacity='';
    dx=0; horizontal=false;
  };
  el.addEventListener('touchend', end, {passive:true});
  el.addEventListener('touchcancel', cancel, {passive:true});
}
function flowOpenExercise(exi){ flowUserOverview=false; flowManualSet=null; flowCompareKey=null; activeExerciseIdx=exi; saveActivePos(); flowScreen='exec'; flowSavePos(); if(typeof markWorkoutStartedByRep==='function') markWorkoutStartedByRep(); renderActive(); }
function flowOpenClassic(){ flowScreen='classic'; flowSavePos(); renderActive(); }
function flowBlockOf(day,exi){ return computeExerciseBlocks(day).find(b=>b.includes(exi))||[exi]; }
function flowSetsOf(ex,w){ const s=ex.sets&&ex.sets[w]; return (s&&s.length)?s:[{peso:'',rip:''},{peso:'',rip:''},{peso:'',rip:''},{peso:'',rip:''}]; }
function flowSetDone(exi,w,si){ return seriesUIFinished(seriesUIEntries(exi,w,si)); }
function flowSequence(day,block,w){
  const max=Math.max(...block.map(i=>flowSetsOf(day.esercizi[i],w).length));
  const seq=[];
  for(let si=0;si<max;si++) for(const exi of block){ if(si<flowSetsOf(day.esercizi[exi],w).length) seq.push({exi,si}); }
  return seq;
}
function flowBlockStatus(day,block,w){
  const closed=block.every(i=>{const ex=day.esercizi[i];return (ex.weekDone&&ex.weekDone[w])||(ex.weekSkipped&&ex.weekSkipped[w]);});
  if(closed) return 'done';
  const seq=flowSequence(day,block,w);
  const started=seq.some(({exi,si})=>flowSetDone(exi,w,si)||String(flowSetsOf(day.esercizi[exi],w)[si].rip??'').trim());
  return started?'doing':'todo';
}
function flowOverviewHtml(day,a){
  const w=flowWeekIdx(), blocks=computeExerciseBlocks(day);
  const progress={total:blocks.length,done:blocks.filter(b=>flowBlockStatus(day,b,w)==='done').length};
  const nWeeks=state.weeksPerBlock||4, curW=state.currentWeek||0;
  const weekSel='<div class="flow-week-sel" role="group" aria-label="Settimana">'+Array.from({length:nWeeks},(_,i)=>`<button type="button" class="${i===w?'sel':''} ${i>curW?'locked':''}" onclick="flowSelectWeek(${i})" aria-label="Settimana ${i+1}${i>curW?', futura bloccata, doppio tocco per modificare':i===curW?', in corso':''}" aria-pressed="${i===w}">${i>curW?'🔒 ':''}S${i+1}</button>`).join('')+'</div>';
  const rows=blocks.map((block,bi)=>{
    const names=block.map(i=>escapeHtml(day.esercizi[i].nome||'Esercizio')).join(' + ');
    const linked=block.length>1;
    const nSets=flowSequence(day,block,w).length;
    const st=flowBlockStatus(day,block,w);
    const stLabel=st==='done'?'✓ Completato':st==='doing'?'In corso':'Da iniziare';
    const delHtml = flowDeleteBlock===bi ? `<span class="flow-ov-del">${block.map(i=>`<button type="button" class="flow-del-btn" onclick="event.stopPropagation();flowDeleteExercise(${i})" aria-label="Elimina ${escapeAttr(day.esercizi[i].nome||'esercizio')}">🗑 Elimina${linked?' '+escapeHtml(day.esercizi[i].nome||''):''}</button>`).join('')}</span>` : `<span class="flow-ov-status">${stLabel}</span>`;
    return `<div class="flow-ov-row ${st} ${flowDeleteBlock===bi?'deleting':''}" role="button" tabindex="0" data-flow-block="${bi}" onclick="flowRowTap(${block[0]})" aria-label="Apri ${escapeAttr(day.esercizi[block[0]].nome||'esercizio')}">
      <span class="flow-ov-pos">${String(bi+1).padStart(2,'0')}</span>
      <span class="flow-ov-main"><b>${names}</b><small>${linked?escapeHtml(exerciseLinkLabel(day.esercizi[block[0]]))+' · ':''}${nSets} serie · reps per serie${block.some(i=>String(day.esercizi[i].commento||'').trim()||String(day.esercizi[i].notaPersonale||'').trim()||String(day.esercizi[i].descrizione||day.esercizi[i].tecnica||'').trim()||String((day.esercizi[i].weekNote&&day.esercizi[i].weekNote[w])||'').trim())?' · 📝 nota':''}</small></span>
      ${delHtml}</div>`;
  }).join('');
  // "Completa giorno" solo nella settimana attuale e se il giorno non è
  // già completato: nelle settimane passate/future è solo consultazione
  // (o modifica), il pulsante non deve esserci.
  const dayCompleted = (progress.total>0 && progress.done>=progress.total) || (w===curW && (state.completedTrainingDays||[]).includes(activeDayIdx));
  const footHtml = (w===curW && !dayCompleted)
    ? `<button type="button" class="flow-primary" onclick="openFinishWorkoutModal(${activeDayIdx})">✓ Completa giorno</button>`
    : `<div class="flow-ov-state" role="status">${dayCompleted?'✓ Giorno completato':(w<curW?'Settimana passata · consultazione':'Settimana futura · modifiche')}</div>`;
  const suggestedIdx=computeSuggestedDayIdx();
  const switchHtml=activeDayIdx!==suggestedIdx?`<button class="switch-training-pill" onclick="confirmSwitchTrainingDay(${activeDayIdx}, ${suggestedIdx})">${ICON_WARNING} Previsto: ${escapeHtml(state.days[suggestedIdx].name)} — tocca per fare ${escapeHtml(day.name)} oggi</button>`:'';
  return `<section class="flow-overview" style="--accent:${a.c}">
    <header class="flow-ov-head">
      <div><h2>${escapeHtml(day.name||'Allenamento')}</h2><p>Settimana ${w+1}${w<curW?' · passata':w>curW?' · futura · modifiche':''} · ${progress.done}/${progress.total} esercizi completati</p></div>
      <span class="flow-head-btns"><button type="button" class="flow-icon-btn" onclick="openDayManagementMenu()" aria-label="Opzioni giornata">⋯</button></span>
    </header>
    ${weekSel}
    <div class="flow-ov-track"><span style="width:${progress.total?Math.round(progress.done/progress.total*100):0}%"></span></div>
    ${switchHtml}
    <div class="flow-ov-list">${rows}</div>
    <footer class="flow-ov-foot">${footHtml}</footer></section>`;
}
function flowExecHtml(day,a){
  const w=flowWeekIdx(), blocks=computeExerciseBlocks(day);
  const block=flowBlockOf(day,activeExerciseIdx);
  const bi=blocks.findIndex(b=>b[0]===block[0]);
  const seq=flowSequence(day,block,w);
  const doneCount=seq.filter(({exi,si})=>flowSetDone(exi,w,si)).length;
  let curIdx=seq.findIndex(({exi,si})=>!flowSetDone(exi,w,si));
  if(curIdx<0) curIdx=seq.length-1;
  // Doppio tocco su una serie chiusa (settimana attuale): quella serie
  // diventa la card aperta modificabile, senza toccare le altre.
  if(flowManualSet && w===(state.currentWeek||0)){
    const mi=seq.findIndex(({exi,si})=>exi===flowManualSet.exi&&si===flowManualSet.si);
    if(mi>=0 && !flowSetDone(seq[mi].exi,w,seq[mi].si)) curIdx=mi;
  }
  const linked=block.length>1;
  const title=block.map(i=>escapeHtml(day.esercizi[i].nome||'Esercizio')).join(' + ');
  // Settimane passate e future: niente serie corrente gigante, tutte le
  // serie aperte uguali così si vedono/inseriscono tutti i dati.
  const equalSets = w !== (state.currentWeek||0);
  const items=seq.map(({exi,si},idx)=>{
    const ex=day.esercizi[exi], s=flowSetsOf(ex,w)[si];
    const pres=getSetPrescription(ex.schema&&ex.schema[w],si);
    const label=linked?`${exi===block[0]?'A':'B'}${si+1} · ${escapeHtml(ex.nome||'')}`:`Serie ${si+1}`;
    if(equalSets){
      const record=getRecordForExercise(ex.nome), recordAttr=record?record.peso:'null';
      const done=flowSetDone(exi,w,si);
      return `<div class="flow-set equal ${done?'done':''}" data-flow-set="${idx}">
        <div class="flow-equal-info"><b>${label}</b>${pres.target?`<small>ob. ${escapeHtml(pres.target)}</small>`:''}${done?'<em>✓ Fatta</em>':''}</div>
        <label class="flow-equal-field"><span>KG</span><input type="text" class="set-input flow-equal-input" aria-label="Peso serie ${si+1}" placeholder="0" value="${escapeAttr(s.peso??'')}" oninput="updateSet(${exi},${w},${si},'peso',this.value,${recordAttr},true)" onchange="updateSet(${exi},${w},${si},'peso',this.value,${recordAttr});flowRefreshSoon()"></label>
        <span class="flow-equal-x">×</span>
        <label class="flow-equal-field"><span>REPS</span><input type="text" class="set-input flow-equal-input" aria-label="Ripetizioni serie ${si+1}" placeholder="0" value="${escapeAttr(s.rip??'')}" oninput="updateSet(${exi},${w},${si},'rip',this.value,undefined,true)" onchange="updateSet(${exi},${w},${si},'rip',this.value)"></label>
        ${renderMaxEntries(ex,exi,w,si,false,false)}
      </div>`;
    }
    if(idx===curIdx && !flowSetDone(exi,w,si)){
      const record=getRecordForExercise(ex.nome), recordAttr=record?record.peso:'null';
      const maxHtml=renderMaxEntries(ex,exi,w,si,false,true);
      const maxCount=maxEntriesAfter(ex,w,si).length;
      return `<div class="flow-set current${maxCount?` has-max max-count-${maxCount}`:''}" data-flow-set="${idx}">
        <div class="flow-set-head"><b>${label}</b><span class="flow-now">ORA</span></div>
        ${linked?`<div class="flow-now-do">Ora fai: ${escapeHtml(ex.nome||'')} (${exi===block[0]?'A':'B'}${si+1})</div>`:''}
        ${pres.target?`<div class="flow-target">Obiettivo ${linked?(exi===block[0]?'A':'B')+(si+1):'serie '+(si+1)}: <b>${escapeHtml(pres.target)}</b>${pres.extras?` <small>${escapeHtml(pres.extras)}</small>`:''}</div>`:''}
        <div class="flow-fields">
          <label><span>PESO KG</span><span class="flow-kg"><button type="button" class="stepper" aria-label="Riduci peso" onclick="stepSet(${exi},${w},${si},-2.5,this);flowAfterStepper()">−</button><input type="text" class="set-input flow-input" aria-label="Peso serie ${si+1}" placeholder="0" value="${escapeAttr(s.peso??'')}" oninput="updateSet(${exi},${w},${si},'peso',this.value,${recordAttr},true)" onchange="updateSet(${exi},${w},${si},'peso',this.value,${recordAttr});flowRefreshSoon()"><button type="button" class="stepper" aria-label="Aumenta peso" onclick="stepSet(${exi},${w},${si},2.5,this);flowAfterStepper()">+</button></span></label>
          <label><span>RIPETIZIONI</span><input type="text" class="set-input flow-input" aria-label="Ripetizioni serie ${si+1}" placeholder="0" value="${escapeAttr(s.rip??'')}" oninput="updateSet(${exi},${w},${si},'rip',this.value,undefined,true)" onchange="updateSet(${exi},${w},${si},'rip',this.value)"></label>
        </div>
        ${maxHtml}
        ${flowPreviousChip(ex,exi,w,si)}
        <button type="button" class="flow-complete" onclick="flowCompleteSet(${exi},${w},${si})">✓ Completa serie</button>
      </div>`;
    }
    const done=flowSetDone(exi,w,si);
    const prevS=flowPrevSet(ex,w,si);
    const prevTxt=(prevS&&String(prevS.peso??'').trim())?` · ult. ${escapeHtml(prevS.peso)} kg`:'';
    return `<button type="button" class="flow-set small ${done?'done':''}" onclick="flowReopenOrFocus(${exi},${w},${si})">
      <b>${label}</b><span>${done?`${escapeHtml(s.peso)} kg × ${escapeHtml(s.rip)}${pres.target?' / ob. '+escapeHtml(pres.target.replace(' reps','')):''}`:(pres.target?'ob. '+escapeHtml(pres.target):'')}${prevTxt}</span>
      <em>${done?'✓ Fatta':'In attesa'}</em></button>`;
  }).join('');
  const prev=bi>0?blocks[bi-1][0]:null, next=bi<blocks.length-1?blocks[bi+1][0]:null;
  const allDone=doneCount===seq.length;
  return `<section class="flow-exec${seq.length>5?' sets-many':''}${equalSets?' sets-equal':''}" style="--accent:${a.c}">
    <header class="flow-ex-head">
      <button type="button" class="flow-back" onclick="flowGoOverview()" aria-label="Torna alla lista esercizi">←</button>
      <span>${escapeHtml(day.name||'')} · ${bi+1} di ${blocks.length}</span>
      <span class="flow-head-btns"><button type="button" class="flow-icon-btn" onclick="flowOpenEditExercise(${block[0]},${w}${linked?','+block[1]:''})" aria-label="Modifica esercizio" title="Modifica esercizio">✎</button><button type="button" class="flow-icon-btn" onclick="openExerciseContextMenu(${block[0]},'${escapeJs(day.esercizi[block[0]].nome||'')}',${w}${linked?','+block[1]:''})" aria-label="Impostazioni esercizio" title="Impostazioni esercizio">⋯</button></span>
    </header>
    <h2 class="flow-ex-title">${title}</h2>
    ${linked?`<p class="flow-ex-sub">${escapeHtml(exerciseLinkLabel(day.esercizi[block[0]]))} · alterna A1 → B1 → A2 → B2</p>`:''}
    <div class="flow-ex-meta"><span><b>${seq.length}</b> SERIE</span><span><b>${doneCount}/${seq.length}</b> FATTE</span></div>
    ${flowNoteRow(day,block,w)}
    <div class="flow-sets">${items}</div>
    ${allDone?`<div class="flow-all-done">✓ Tutte le serie fatte</div>`:''}
    <div class="flow-ex-actions">
      <button type="button" onclick="toggleWeekSkipped(${block[0]},${w})${linked?`;toggleWeekSkipped(${block[1]},${w})`:''}">Salta esercizio</button>
      <button type="button" onclick="toggleWeekDone(${block[0]},${w})${linked?`;toggleWeekDone(${block[1]},${w})`:''}">Completa esercizio</button>
    </div>
    <footer class="flow-ex-nav">
      <button type="button" ${prev===null?'disabled':`onclick="flowOpenExercise(${prev})"`}>← Precedente</button>
      <button type="button" class="flow-primary" ${next===null?'disabled':`onclick="flowOpenExercise(${next})"`}>Successivo →</button>
    </footer></section>`;
}

// Note dentro esercizio, tre tipi:
// 1) Spiegazione/tecnica del coach: campo descrizione/tecnica se presente
//    nei dati (oggi non importato da MoveCare: UI pronta, niente testi inventati)
// 2) Nota coach (ex.commento, es. "1 sec fermo", "SPARARLE!!!"): visibile subito
// 3) Nota personale (ex.notaPersonale): sua, modificabile e salvata
// Più nota settimana (ex.weekNote[w]) già esistente.
function flowExNotes(ex,w){
  return {
    descrizione:String(ex.descrizione||ex.tecnica||'').trim(),
    coach:String(ex.commento||'').trim(),
    personale:String(ex.notaPersonale||'').trim(),
    settimana:String((ex.weekNote&&ex.weekNote[w])||'').trim()
  };
}
function flowNoteRow(day,block,w){
  const all=block.map(i=>flowExNotes(day.esercizi[i],w));
  const coach=all.map(n=>n.coach).filter(Boolean).join(' | ');
  const pers=all.map(n=>n.personale).filter(Boolean).join(' | ');
  const sett=all.map(n=>n.settimana).filter(Boolean).join(' | ');
  const hasDesc=all.some(n=>n.descrizione);
  const parts=[];
  if(coach) parts.push('🏋️ Coach: '+coach);
  if(sett) parts.push('Sett. '+(w+1)+': '+sett);
  if(pers) parts.push('📝 '+pers);
  if(hasDesc) parts.push('📖 Tecnica');
  const has=parts.length>0;
  return `<button type="button" class="flow-note-row${has?' has-note':''}" onclick="flowOpenNote(${block[0]},${w}${block.length>1?','+block[1]:''})" aria-label="${has?'Note esercizio, tocca per leggere e modificare':'Aggiungi nota personale'}"><span class="flow-note-txt">${has?escapeHtml(parts.join(' · ')):'📝 Aggiungi nota personale'}</span><span class="flow-note-chev">›</span></button>`;
}
function flowOpenNote(exi,w,partnerExi){
  flowCloseNote();
  const day=state.days[activeDayIdx]; if(!day) return;
  const idxs=[exi]; if(typeof partnerExi==='number') idxs.push(partnerExi);
  const blocks=idxs.map(i=>{const ex=day.esercizi[i]; if(!ex) return '';
    const n=flowExNotes(ex,w);
    return `<div class="flow-edit-block">
      ${idxs.length>1?`<div class="flow-note-name">${escapeHtml(ex.nome||'Esercizio')}</div>`:''}
      ${n.descrizione?`<details class="flow-note-sec flow-note-desc"><summary>📖 Spiegazione del coach <span>›</span></summary><p>${escapeHtml(n.descrizione)}</p></details>`:''}
      ${n.coach?`<div class="flow-note-sec coach"><b>🏋️ Nota del coach</b><p>${escapeHtml(n.coach)}</p></div>`:''}
      <label class="flow-edit-label">📝 Nota personale<textarea class="flow-edit-input" rows="2" placeholder="Le tue note su questo esercizio…" aria-label="Nota personale" onchange="flowUpdatePersonalNote(${i},this.value)">${escapeHtml(ex.notaPersonale||'')}</textarea></label>
      <label class="flow-edit-label">Nota settimana ${w+1}<textarea class="flow-edit-input" rows="2" placeholder="Nota per questa settimana (facoltativo)" aria-label="Nota settimana ${w+1}" onchange="updateWeekNote(${i},${w},this.value)">${escapeHtml((ex.weekNote&&ex.weekNote[w])||'')}</textarea></label>
    </div>`;}).join('');
  const el=document.createElement('div');
  el.id='flowNoteSheet'; el.className='modal-overlay ex-context-overlay';
  el.onclick=e=>{ if(e.target===el) flowCloseNote(); };
  el.innerHTML=`<div class="ex-context-sheet" role="dialog" aria-modal="true" aria-labelledby="flowNoteTitle" tabindex="-1">
    <div class="ex-sheet-grip" aria-hidden="true"><span></span></div>
    <div class="ex-sheet-header"><div class="ex-context-title" id="flowNoteTitle">Note esercizio</div><button type="button" class="ex-sheet-close" aria-label="Chiudi note" onclick="flowCloseNote()">${ICON_CLOSE}</button></div>
    <div class="ex-sheet-content">${blocks}
    <button type="button" class="flow-edit-done" onclick="flowCloseNote()">✓ Fatto</button></div></div>`;
  document.body.appendChild(el);
  el.sheetCleanup=bindViridisSheet(el,el.querySelector('.ex-context-sheet'),flowCloseNote);
  vibrate(20);
}
function flowUpdatePersonalNote(exi,val){
  state.days[activeDayIdx].esercizi[exi].notaPersonale=val;
  saveState();
}
function flowCloseNote(){
  const el=document.getElementById('flowNoteSheet');
  if(el){ el.sheetCleanup?.(); el.remove(); }
  if(flowScreen==='exec') renderActive();
}
// Matita in esecuzione: apre subito la modifica di nome e serie/ripetizioni
// obiettivo. Tutte le altre impostazioni stanno nei tre puntini accanto
// (openExerciseContextMenu: serie Max, unisci, storico, dischi, condividi, elimina).
function flowOpenEditExercise(exi,w,partnerExi){
  flowCloseEditExercise();
  const day=state.days[activeDayIdx]; if(!day) return;
  const idxs=[exi]; if(typeof partnerExi==='number') idxs.push(partnerExi);
  const blocks=idxs.map(i=>{
    const ex=day.esercizi[i]; if(!ex) return '';
    const nSets=flowSetsOf(ex,w).length;
    return `<div class="flow-edit-block">
      <label class="flow-edit-label">Nome esercizio<input class="flow-edit-input" type="text" value="${escapeAttr(ex.nome||'')}" aria-label="Nome esercizio" onchange="updateName(${i},this.value)"></label>
      <label class="flow-edit-label">Serie e ripetizioni obiettivo<textarea class="flow-edit-input" rows="2" placeholder="Es. 4x8-12" aria-label="Serie e ripetizioni obiettivo" onchange="updateMeta(${i},'schema',${w},this.value)">${escapeHtml((ex.schema&&ex.schema[w])||'')}</textarea></label>
      <div class="flow-edit-sets"><span>Serie: <b>${nSets}</b></span>
        <button type="button" onclick="flowEditRemoveSet(${i},${w}${typeof partnerExi==='number'?','+partnerExi:''})" aria-label="Rimuovi ultima serie">− Serie</button>
        <button type="button" onclick="flowEditAddSet(${i},${w}${typeof partnerExi==='number'?','+partnerExi:''})" aria-label="Aggiungi serie">+ Serie</button>
      </div></div>`;
  }).join('');
  const el=document.createElement('div');
  el.id='flowEditExercise'; el.className='modal-overlay ex-context-overlay';
  el.onclick=e=>{ if(e.target===el) flowCloseEditExercise(); };
  el.innerHTML=`<div class="ex-context-sheet" role="dialog" aria-modal="true" aria-labelledby="flowEditTitle" tabindex="-1">
    <div class="ex-sheet-grip" aria-hidden="true"><span></span></div>
    <div class="ex-sheet-header"><div class="ex-context-title" id="flowEditTitle">Modifica esercizio</div><button type="button" class="ex-sheet-close" aria-label="Chiudi modifica esercizio" onclick="flowCloseEditExercise()">${ICON_CLOSE}</button></div>
    <div class="ex-sheet-content">${blocks}
    <button type="button" class="flow-edit-done" onclick="flowCloseEditExercise()">✓ Fatto</button></div></div>`;
  document.body.appendChild(el);
  el.sheetCleanup=bindViridisSheet(el,el.querySelector('.ex-context-sheet'),flowCloseEditExercise);
  vibrate(20);
}
function flowCloseEditExercise(){
  const el=document.getElementById('flowEditExercise');
  if(el){ el.sheetCleanup?.(); el.remove(); }
  if(flowScreen==='exec') renderActive();
}
function flowEditAddSet(exi,w,partnerExi){
  addSet(exi,w); if(typeof partnerExi==='number'&&partnerExi!==exi) addSet(partnerExi,w);
  flowOpenEditExercise(typeof partnerExi==='number'?Math.min(exi,partnerExi):exi,w,typeof partnerExi==='number'?Math.max(exi,partnerExi):undefined);
}
async function flowEditRemoveSet(exi,w,partnerExi){
  await removeSet(exi,w); if(typeof partnerExi==='number'&&partnerExi!==exi) await removeSet(partnerExi,w);
  flowOpenEditExercise(typeof partnerExi==='number'?Math.min(exi,partnerExi):exi,w,typeof partnerExi==='number'?Math.max(exi,partnerExi):undefined);
}
// Precedente stessa serie settimana scorsa: chip sotto i campi kg/reps,
// toccandolo riempie automaticamente SOLO i kg (le reps precedenti sono
// fuorvianti: si vedono solo col tasto Confronta nella stessa card).
function flowPrevSet(ex,w,si){
  if(w<1) return null;
  const p=ex.sets&&ex.sets[w-1]&&ex.sets[w-1][si];
  if(!p||(!String(p.peso??'').trim()&&!String(p.rip??'').trim())) return null;
  return p;
}
function flowPreviousChip(ex,exi,w,si){
  const p=flowPrevSet(ex,w,si);
  // Riga sempre presente ad altezza fissa: quando il chip sparisce
  // (kg inseriti) Completa serie e campi NON si spostano sotto il dito.
  if(!p) return '<div class="flow-prev-row" aria-hidden="true"></div>';
  const hasKg=String(p.peso??'').trim(), hasRip=String(p.rip??'').trim();
  if(!hasKg&&!hasRip) return '<div class="flow-prev-row" aria-hidden="true"></div>';
  const key=exi+':'+w+':'+si, open=flowCompareKey===key;
  const curKg=String((flowSetsOf(ex,w)[si]||{}).peso??'').trim();
  const chip=(hasKg&&!curKg)?`<button type="button" class="flow-prev-chip" onclick="flowFillPrevious(${exi},${w},${si})" aria-label="Inserisci i kg della settimana scorsa: ${escapeAttr(p.peso)} kg">↺ Ultima volta: <b>${escapeHtml(p.peso)} kg</b></button>`:'';
  const cmp=hasRip?`<button type="button" class="flow-compare-btn" aria-expanded="${open}" onclick="flowToggleCompare('${key}',this)">${open?'Nascondi':'Confronta'}</button>`:'';
  const out=open&&hasRip?`<div class="flow-compare-out" aria-live="polite">Settimana ${w}: <b>${escapeHtml(p.peso||'—')} kg × ${escapeHtml(p.rip)} rip</b></div>`:'';
  if(!chip&&!cmp&&!out) return '<div class="flow-prev-row" aria-hidden="true"></div>';
  return `<div class="flow-prev-row">${chip}${cmp}</div>${out}`;
}
function flowToggleCompare(key,btn){
  flowCompareKey=(flowCompareKey===key?null:key);
  // Sul posto, senza rerender: la card non si ridisegna sotto il dito.
  const row=btn&&btn.closest('.flow-prev-row');
  if(!row){ renderActive(); return; }
  const open=flowCompareKey===key;
  btn.textContent=open?'Nascondi':'Confronta';
  btn.setAttribute('aria-expanded',String(open));
  let out=row.parentElement.querySelector('.flow-compare-out');
  if(open&&!out){
    const [exi,w,si]=key.split(':').map(Number);
    const ex=state.days[activeDayIdx].esercizi[exi], p=flowPrevSet(ex,w,si);
    if(p){ out=document.createElement('div'); out.className='flow-compare-out'; out.setAttribute('aria-live','polite');
      out.innerHTML='Settimana '+w+': <b>'+escapeHtml(p.peso||'—')+' kg × '+escapeHtml(p.rip)+' rip</b>';
      row.after(out); }
  } else if(!open&&out) out.remove();
}
function flowAfterStepper(){
  // Niente rerender a ogni tocco +/-: il valore è già nel campo.
  // Via solo il chip Ultima volta (riga ad altezza fissa: niente salti).
  const chip=document.querySelector('.flow-set.current .flow-prev-chip');
  const kg=document.querySelector('.flow-set.current input[aria-label^="Peso"]');
  if(chip&&kg&&String(kg.value).trim()) chip.remove();
}
function flowFillPrevious(exi,w,si){
  const ex=state.days[activeDayIdx].esercizi[exi];
  const p=flowPrevSet(ex,w,si);
  if(!p) return;
  const record=getRecordForExercise(ex.nome);
  if(String(p.peso??'').trim()) updateSet(exi,w,si,'peso',String(p.peso),record?record.peso:null); // solo kg, mai le reps
  if(typeof vibrate==='function') vibrate(15);
  // Aggiorna sul posto senza rerender: se la tastiera è aperta deve
  // restare aperta per scrivere subito le reps.
  const input=document.querySelector(`.flow-set.current input[aria-label="Peso serie ${si+1}"]`);
  const chip=document.querySelector('.flow-prev-chip');
  if(input && chip){ input.value=String(p.peso); input.setAttribute('value',String(p.peso)); chip.remove(); }
  else renderActive();
}
let flowRefreshTimer=null;
function flowRefreshSoon(delay){
  clearTimeout(flowRefreshTimer);
  flowRefreshTimer=setTimeout(()=>{
    if(flowScreen!=='exec') return;
    // Mai rerender mentre la tastiera rapida è aperta: distruggerebbe
    // il campo focalizzato e chiuderebbe la tastiera (bug 2026-12-29,
    // passaggio kg -> reps). I valori sono già in stato e a schermo;
    // il refresh (chip Ultima volta ecc.) parte appena la tastiera
    // si chiude davvero.
    if(typeof quickKeyboardIsOpen==='function' && quickKeyboardIsOpen()){ flowRefreshSoon(300); return; }
    renderActive();
  },delay||60);
}
let flowLastCompleteAt=0, flowLastCompleteKey='';
function flowCompleteSet(exi,w,si){
  const nowC=Date.now(), keyC=exi+':'+w+':'+si;
  if(keyC===flowLastCompleteKey && nowC-flowLastCompleteAt<600) return;
  flowLastCompleteAt=nowC; flowLastCompleteKey=keyC;
  prepareWorkoutIdentity();
  if(typeof isViewingShared==='function'&&isViewingShared())return;
  if(!document.getElementById('quickNumberBar')?.hidden||isQuickNumberTarget(document.activeElement)) finishQuickKeyboardInput();
  const entries=seriesUIEntries(exi,w,si);
  if(!entries.length||entries.some(s=>!String(s.rip??'').trim()||!String(s.peso??'').trim())){
    ViridisToast('Inserisci peso e ripetizioni di tutta la serie, inclusi eventuali Max.');return;
  }
  flowManualSet=null; flowCompareKey=null;
  entries.forEach(s=>finishedSeriesUI.set(seriesEntryKeys.get(s),`${s.peso}|${s.rip}`));
  saveFinishedSeriesUI();
  recordExerciseDate(state.days[activeDayIdx].esercizi[exi],w);
  saveState(); vibrate(15);
  const day=state.days[activeDayIdx], block=flowBlockOf(day,exi), seq=flowSequence(day,block,w);
  const allDone=seq.every(({exi:i,si:j})=>flowSetDone(i,w,j));
  // La card successiva sta in un'altra posizione: per 550ms niente
  // click su chip/serie/bottoni, così un doppio tocco rapido su
  // Completa non finisce sul chip Ultima volta della serie nuova.
  window.__flowGuardUntil=Date.now()+550;
  renderActive();
  if(allDone && !(day.esercizi[block[0]].weekDone&&day.esercizi[block[0]].weekDone[w])){
    requestWeekDoneConfirm(block[0],w,day.esercizi[block[0]].nome);
  }
}
let flowSetTap = {key:'', t:0, timer:null};
function flowReopenOrFocus(exi,w,si){
  // Con la tastiera aperta le serie piccole non reagiscono: un tocco
  // rapido/slittato non deve cambiare serie mentre si scrive.
  if(typeof quickKeyboardIsOpen==='function'&&quickKeyboardIsOpen()) return;
  // Doppio tocco a mano (ondblclick inaffidabile su iOS): apre quella
  // serie come card modificabile. Tocco singolo: comportamento attuale
  // (serie fatta si riapre, in attesa non succede nulla).
  const key=exi+':'+w+':'+si, now=Date.now();
  if(flowSetTap.key===key && now-flowSetTap.t<600){
    clearTimeout(flowSetTap.timer); flowSetTap={key:'',t:0,timer:null};
    if(flowSetDone(exi,w,si)) reopenSeriesUI(exi,w,si);
    flowManualSet={exi,si};
    if(typeof vibrate==='function') vibrate(15);
    renderActive();
    return;
  }
  flowSetTap.key=key; flowSetTap.t=now;
  clearTimeout(flowSetTap.timer);
  if(flowSetDone(exi,w,si)){
    // Breve attesa per distinguere il doppio tocco prima di riaprire.
    flowSetTap.timer=setTimeout(()=>{ flowSetTap={key:'',t:0,timer:null}; reopenSeriesUI(exi,w,si); renderActive(); },380);
  }
}
function flowRowTap(exi){
  if(flowLongPressFired){ flowLongPressFired=false; return; }
  if(flowDeleteBlock!==null){ flowDeleteBlock=null; renderActive(); return; }
  flowOpenExercise(exi);
}
function flowBindOverviewLongPress(){
  document.querySelectorAll('.flow-ov-row[data-flow-block]').forEach(row=>{
    let timer=null, sx=0, sy=0;
    const cancel=()=>{ if(timer){clearTimeout(timer);timer=null;} };
    row.addEventListener('pointerdown',e=>{
      if(e.target.closest('.flow-del-btn')) return;
      sx=e.clientX; sy=e.clientY;
      cancel();
      timer=setTimeout(()=>{
        timer=null; flowLongPressFired=true;
        flowDeleteBlock=Number(row.dataset.flowBlock);
        if(typeof vibrate==='function') vibrate(25);
        renderActive();
      },520);
    });
    row.addEventListener('pointermove',e=>{ if(Math.abs(e.clientX-sx)>10||Math.abs(e.clientY-sy)>10) cancel(); });
    row.addEventListener('pointerup',cancel);
    row.addEventListener('pointercancel',cancel);
    row.addEventListener('pointerleave',cancel);
    row.addEventListener('contextmenu',e=>e.preventDefault());
  });
}
async function flowDeleteExercise(exi){
  flowDeleteBlock=null;
  await deleteExercise(exi); // conferma + annulla esistenti
  renderActive();
}
