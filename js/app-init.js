if('storage' in navigator && navigator.storage.persist && localStorage.getItem('scheda_wo18_storage_persist_asked_v1') !== '1'){
  navigator.storage.persist().catch(()=>{}).finally(()=>{
    try{ localStorage.setItem('scheda_wo18_storage_persist_asked_v1','1'); }catch(e){}
  });
}
function updateTopbarHeightVar(){
  const el = document.querySelector('.topbar');
  if(el) document.documentElement.style.setProperty('--topbar-h', el.offsetHeight + 'px');
}
updateTopbarHeightVar();
window.addEventListener('resize', updateTopbarHeightVar);
if(typeof ResizeObserver !== 'undefined'){
  const topbarElement = document.querySelector('.topbar');
  if(topbarElement) new ResizeObserver(updateTopbarHeightVar).observe(topbarElement);
}

try{
  loadState();
  loadAccessibilityPrefs();
  workoutStartedAt = Number(localStorage.getItem(WORKOUT_STARTED_AT_KEY)) || 0;
  loadActivePos();
  prepareWorkoutIdentity();
  restoreWorkoutView();
  loadAchievements();
  maybeAutoBackup();
  updateTitles();
  if('clearAppBadge' in navigator) navigator.clearAppBadge().catch(()=>{});
  if(typeof initSync === 'function') initSync();

  if(activeWorkoutTimer() || workoutInProgress && (dayHasRealProgressThisWeek(state.days[activeDayIdx]) || (typeof flowPersistedExec==='function' && flowPersistedExec()))){
    renderDayTabs();
    renderActive();
    showView('active');
    requestWakeLock();
  } else {
    if(workoutInProgress) clearWorkoutSession();
    showHome();
  }
  // Cronologia/obiettivi non servono al primo paint: dopo, in idle.
  const deferInit = window.requestIdleCallback ? (fn)=>requestIdleCallback(fn,{timeout:1500}) : (fn)=>setTimeout(fn,50);
  deferInit(()=>{ try{ renderHistList(); }catch(err){ console.error('Errore caricamento cronologia', err); } });
  deferInit(()=>{ try{ checkAchievements(); }catch(err){ console.error('Errore aggiornamento obiettivi', err); } });
  deferInit(()=>{ try{ renderHistBody(); }catch(err){ console.error('Errore caricamento storico', err); } });

  setTimeout(()=>{ maybeShowOnboarding(); }, 300);

  setTimeout(()=>{ maybeShowInstallBanner(); }, 900);
  setTimeout(()=>{ if(typeof offerWeekStateRecovery === 'function') offerWeekStateRecovery(); }, 1400);
  try{ sessionStorage.removeItem('scheda_wo18_self_heal_attempted_v1'); }catch(e){}
}catch(err){
  attemptSelfHealOrShowBanner(err);
}
