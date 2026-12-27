let histActive = null;
let histDayIdx = 0;
let histEditMode = false;

function showHistSection(){ /* Progressi pulito v1.202: una sola schermata, niente sottotab */ }

function progressTimelineEntries(limit=4){
  return Object.keys(calendarLog || {})
    .filter(key => Array.isArray(calendarLog[key]) && calendarLog[key].length)
    .sort((a,b) => b.localeCompare(a))
    .slice(0, limit)
    .map(key => ({ key, entries: calendarLog[key] || [] }));
}
function progressDateLabel(key){
  if(typeof formatDateItalian === 'function') return formatDateItalian(key);
  const parts = String(key || '').split('-').map(Number);
  return parts.length === 3 ? `${parts[2]}/${String(parts[1]).padStart(2,'0')}` : String(key || '');
}
function renderProgressOverview(){
  if(typeof renderHistList==='function') renderHistList();
  const el = document.getElementById('workoutHistoryList');
  if(!el || typeof state === 'undefined') return;
  const sessions = (state.sessionHistory || []).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const seen = new Set(sessions.map(s=>historyDateKey(s.date)+'|'+s.day));
  const rows = sessions.map(s=>{
    const sets = (s.exercises||[]).reduce((n,ex)=>n+[...(ex.sets||[]),...(ex.maxEntries||[])].filter(x=>String(x.rip??'').trim()).length,0);
    const exNames = (s.exercises||[]).filter(ex=>[...(ex.sets||[]),...(ex.maxEntries||[])].some(x=>String(x.rip??'').trim())).map(ex=>ex.nome);
    return {date:historyDateKey(s.date), name:s.day, sub:`Settimana ${(s.week||0)+1} · ${exNames.length} ${exNames.length===1?'esercizio':'esercizi'} · ${sets} serie`, detail:exNames.join(' · ')};
  });
  Object.keys(calendarLog || {}).sort((a,b)=>b.localeCompare(a)).forEach(key=>{
    (calendarLog[key]||[]).forEach(entry=>{
      if(seen.has(key+'|'+entry.name)) return;
      rows.push({date:key, name:entry.name||'Allenamento', sub:'Giorno completato', detail:''});
    });
  });
  rows.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  el.innerHTML = rows.length ? rows.slice(0,30).map(row=>`
    <div class="workout-history-row">
      <div><b>${escapeHtml(row.name)}</b><small>${escapeHtml(progressDateLabel(row.date))} · ${escapeHtml(row.sub)}</small>${row.detail?`<small class="workout-history-detail">${escapeHtml(row.detail)}</small>`:''}</div>
    </div>`).join('') : '<div class="progress-timeline-empty">Nessun allenamento registrato ancora. Quando completi un giorno, lo trovi qui.</div>';
}
function openSettingsModal(){
  if(typeof renderAppearanceSettings === 'function') renderAppearanceSettings();
  if(typeof renderAccessibilitySettings === 'function') renderAccessibilitySettings();
  if(typeof renderSharingSection === 'function') renderSharingSection();
  if(typeof renderPushStatus === 'function') renderPushStatus();
  if(typeof renderAutoBackupStatus === 'function') renderAutoBackupStatus();
  const modal = document.getElementById('settingsModal');
  prepareSettingsFinder(modal);
  modal.style.display = 'flex';
  const b=modal.querySelector('.modal-body'); if(b) b.scrollTop=0;
}
function prepareSettingsFinder(modal){
  const body = modal?.querySelector('.modal-body');
  if(!body) return;
  let finder = body.querySelector('.settings-menu-search');
  if(!finder){
    finder = document.createElement('label');
    finder.className = 'settings-menu-search';
    finder.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.5 4.5"></path></svg><input type="search" autocomplete="off" placeholder="Cerca: tema, backup, testo…" aria-label="Cerca nelle impostazioni">';
    const version = body.querySelector('.settings-version');
    if(version) version.insertAdjacentElement('afterend',finder);
    else body.prepend(finder);
  }
  let empty = body.querySelector('.settings-search-empty');
  if(!empty){
    empty=document.createElement('p');
    empty.className='settings-search-empty';
    empty.textContent='Nessuna impostazione corrisponde alla ricerca.';
    empty.hidden=true;
    finder.insertAdjacentElement('afterend',empty);
  }
  const input=finder.querySelector('input');
  input.value='';
  const filter=()=>{
    const query=input.value.trim().toLocaleLowerCase('it').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    let visible=0;
    body.querySelectorAll(':scope > .hist-section-label').forEach(section=>{
      const panel=section.nextElementSibling?.classList.contains('hist-panel')?section.nextElementSibling:null;
      const norm=t=>t.toLocaleLowerCase('it').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
      const sectionMatch=!query||norm(section.textContent).includes(query);
      let rowMatch=false;
      if(panel) panel.querySelectorAll('label, button, .meta-row').forEach(row=>{
        const showRow=!query||sectionMatch||norm(row.textContent).includes(query);
        row.hidden=!showRow; row.style.display=showRow?'':'none'; if(showRow&&query) rowMatch=true;
      });
      const show=!query||sectionMatch||rowMatch;
      section.hidden=!show;
      if(panel) panel.hidden=!show;
      if(show) visible++;
    });
    body.querySelectorAll(':scope > .footer-note').forEach(note=>note.hidden=!!query);
    empty.hidden=!query||visible>0;
  };
  input.oninput=filter;
  filter();
}
function closeSettingsModal(){
  document.getElementById('settingsModal').style.display = 'none';
}
function toggleHistEdit(){
  histEditMode = !histEditMode;
  const btn = document.getElementById('histEditBtn');
  if(btn){ btn.innerHTML = histEditMode ? (ICON_CHECK+' Fatto') : (ICON_PENCIL+' Modifica'); btn.classList.toggle('active', histEditMode); }
  renderHistList();
}
function renderHistList(){
  if(typeof renderExerciseHistory==='function') renderExerciseHistory();
  if(typeof searchExerciseHistory==='function' && !document.getElementById('exerciseHistorySearch')?.value) searchExerciseHistory('');
  const el = document.getElementById('histList');
  const titles = Object.keys(getStorico());
  const editBtn = document.getElementById('histEditBtn');
  if(!titles.length){
    el.innerHTML = `<div class="history-empty-list"><span>${ICON_ARCHIVE}</span><div><b>Nessuna scheda archiviata</b><small>Quando chiudi un blocco, potrai rivederlo qui senza perdere lo storico.</small></div></div>`;
    if(editBtn){
      editBtn.hidden = true;
      editBtn.style.setProperty('display', 'none', 'important');
    }
    return;
  }
  if(editBtn){
    editBtn.hidden = false;
    editBtn.style.removeProperty('display');
  }
  el.innerHTML = titles.map(t=>{
    const safe = String(t).replace(/'/g,"\\'");
    const delBtn = histEditMode ? `<button class="hist-del" onclick="event.stopPropagation();deleteHistEntry('${safe}')" title="Elimina">\u2715</button>` : '';
    const dateKey = storicoDates[t];
    const dateHtml = dateKey ? `<span class="hist-chip-date">${formatDateItalian(dateKey)}</span>` : '';
    return `<span class="hist-chip-wrap"><button class="hist-chip ${t===histActive?'active':''}" onclick="selectHist('${safe}')">${escapeHtml(t)}${dateHtml}</button>${delBtn}</span>`;
  }).join('');
}
function selectHist(t){
  histActive = t; histDayIdx = 0;
  renderHistList();
  renderHistDayTabs();
  renderHistBody();
}
function renderHistDayTabs(){
  const el = document.getElementById('histDayTabs');
  if(!histActive){ el.innerHTML=''; return; }
  const days = getStorico()[histActive];
  el.innerHTML = days.map((d,i)=>{
    const a = dayAccent(d, i);
    return `<button class="day-btn ${i===histDayIdx?'active':''}" style="--accent:${a.c}" onclick="selectHistDay(${i})">${escapeHtml(d.name)}</button>`;
  }).join('');
}
function selectHistDay(i){ histDayIdx=i; renderHistDayTabs(); renderHistBody(); }
function renderHistBody(){
  const el = document.getElementById('histBody');
  if(!histActive){ el.innerHTML = `<div class="history-empty-state"><span>${ICON_ARCHIVE}</span><b>Le tue schede archiviate</b><small>Seleziona un blocco per vedere esercizi, serie e settimane registrate.</small></div>`; return; }
  const day = getStorico()[histActive][histDayIdx];
  const a = dayAccent(day, histDayIdx);
  el.innerHTML = day.esercizi.map(ex=>{
    const nWeeks = (ex.sets && ex.sets.length) || (ex.recupero && ex.recupero.length) || 4;
    const weeksHtml = Array.from({length:nWeeks}, (_,i)=>i).map(w=>{
      const sets = (ex.sets[w]||[]).filter(s=>s.peso||s.rip);
      if(!sets.length){
        if(ex.weekSkipped && ex.weekSkipped[w]) return `<div class="hist-week hist-week-skipped">Sett.${w+1}: saltata</div>`;
        return '';
      }
      const chips = sets.map(s=>`<span class="hist-set">${s.dropset?'↓ ':''}${escapeHtml(s.peso??'')}${s.peso&&s.rip?' × ':''}${escapeHtml(s.rip??'')}${s.rpe?' @'+escapeHtml(String(s.rpe)):''}</span>`).join('');
      return `<div class="hist-week">Sett.${w+1} (${escapeHtml(ex.recupero[w]||'')}): ${chips}</div>`;
    }).join('');
    return `<div class="card hist-card" style="--accent:${a.c}">
      <div class="ex-name">${escapeHtml(ex.nome)}</div>
      <div class="schema-line">${escapeHtml(ex.schema[0]||'')}</div>
      <div style="padding:0 12px 12px;">${weeksHtml || '<span class="footer-note">Nessun dato registrato</span>'}</div>
    </div>`;
  }).join('');
}
