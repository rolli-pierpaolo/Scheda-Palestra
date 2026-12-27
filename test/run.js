const assert = require('assert');
const { loadApp } = require('./app-loader');

const tests = [];
function test(name, fn){ tests.push({ name, fn }); }

test('forceNextWeekForDay collassa la vera settimana corrente, non quella indovinata dai dati esercizio', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4,
    currentWeek: 1,
    days: [{
      name: 'Giorno A',
      esercizi: [{
        nome: 'Ex A', recupero: ['60s','60s','60s','60s'],
        weekDone: [true, false, false, false], weekSkipped: [false,false,false,false]
      }]
    }]
  };
  window.__bridge.collapsedMap = {};
  window.forceNextWeekForDay(0, window.__bridge.state.currentWeek);
  const cm = window.__bridge.collapsedMap;
  assert.strictEqual(cm['0_0_1'], true, 'la settimana 2 (quella vera, appena conclusa) deve risultare chiusa');
  assert.strictEqual(cm['0_0_2'], false, 'la settimana 3 deve restare aperta di default');
  assert.notStrictEqual(cm['0_0_0'], true, 'BUG: non deve chiudere la settimana 1 solo perche\' e\' l\'ultima segnata "fatta" nell\'array');
});

test('forceNextWeekForDay tocca solo il giorno passato, non gli altri giorni', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [
      { name:'Giorno A', esercizi:[{ nome:'Ex A', recupero:['60s','60s','60s','60s'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false] }] },
      { name:'Giorno B', esercizi:[{ nome:'Ex B', recupero:['60s','60s','60s','60s'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false] }] }
    ]
  };
  window.__bridge.collapsedMap = {};
  window.forceNextWeekForDay(0, 0);
  const cm = window.__bridge.collapsedMap;
  assert.strictEqual(cm['0_0_0'], true);
  assert.strictEqual(cm['1_0_0'], undefined, 'il giorno B non finito non deve essere toccato');
});

test('closeWeekDoneConfirm spunta anche il partner di un esercizio collegato (superset/jumpset)', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{
      name: 'Giorno A',
      esercizi: [
        { nome:'Ex A', linkGroupId:'g1', linkType:'superset', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] },
        { nome:'Ex B', linkGroupId:'g1', linkType:'superset', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
      ]
    }]
  };
  window.__bridge.weekDoneConfirmTarget = { exi: 0, w: 0 };
  window.closeWeekDoneConfirm(true);
  const days = window.__bridge.state.days;
  assert.strictEqual(days[0].esercizi[0].weekDone[0], true, 'il primo esercizio deve risultare spuntato');
  assert.strictEqual(days[0].esercizi[1].weekDone[0], true, 'BUG: anche il partner collegato deve risultare spuntato, non solo quello scritto');
});

test('computeCurrentDoingExerciseIdx punta al primo esercizio non ancora fatto, in ordine di esecuzione', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{
      name: 'Giorno A',
      esercizi: [
        { nome:'Ex A', recupero:['60s','60s','60s','60s'], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false] },
        { nome:'Ex B', recupero:['60s','60s','60s','60s'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false] },
        { nome:'Ex C', recupero:['60s','60s','60s','60s'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false] }
      ]
    }]
  };
  const days = window.__bridge.state.days;
  assert.strictEqual(window.computeCurrentDoingExerciseIdx(0), 1, 'Ex A fatto -> deve puntare a Ex B (indice 1)');
  days[0].esercizi[1].weekDone[0] = true;
  assert.strictEqual(window.computeCurrentDoingExerciseIdx(0), 2, 'A e B fatti -> deve puntare a Ex C (indice 2)');
  days[0].esercizi[2].weekDone[0] = true;
  assert.strictEqual(window.computeCurrentDoingExerciseIdx(0), 2, 'tutti fatti -> resta sull\'ultimo, non torna indietro');
});

test('allExercisesClosed usa la vera settimana del programma (state.currentWeek), non un indice indovinato', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 1,
    days: [{ name:'Giorno A', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false] }
    ]}]
  };
  const day = window.__bridge.state.days[0];
  assert.strictEqual(window.allExercisesClosed(day), false);
  day.esercizi[0].weekDone[1] = true;
  assert.strictEqual(window.allExercisesClosed(day), true);
});

test('getStorico unisce DATA.storico e storicoExtra; deleteHistEntry nasconde per sempre anche le voci baked-in', async () => {
  const window = loadApp();
  window.__bridge.DATA.storico = { 'Demo-0': [{ name:'Demo', esercizi:[] }] };
  window.__bridge.storicoExtra = { 'WO 1': [{ name:'Reale', esercizi:[] }] };
  window.__bridge.deletedStorico = [];

  const before = window.getStorico();
  assert.ok(before['Demo-0'], 'deve includere le voci baked-in di DATA.storico');
  assert.ok(before['WO 1'], 'deve includere le voci reali di storicoExtra');

  window.ViridisConfirmDialog = async () => true;
  await window.deleteHistEntry('Demo-0');

  const after = window.getStorico();
  assert.ok(!after['Demo-0'], 'una volta eliminata non deve piu\' comparire (DATA.storico non si puo\' modificare davvero, va nascosta)');
  assert.ok(after['WO 1'], 'le altre voci non toccate devono restare');
  assert.ok(window.__bridge.deletedStorico.includes('Demo-0'), 'deve restare segnata come eliminata per sempre');
});

test('validateBackup accetta un backup vero e rifiuta quelli corrotti con un motivo specifico', () => {
  const window = loadApp();
  window.__bridge.state = { weeksPerBlock:4, currentWeek:0, days: [] };
  window.__bridge.storicoExtra = {};
  window.__bridge.collapsedMap = {};
  window.__bridge.deletedStorico = [];
  window.__bridge.calendarLog = {};
  window.__bridge.extraLists = {esercizi:[],recuperi:[],schemi:[],giorni:[]};
  window.__bridge.exerciseGroups = {};
  window.__bridge.deletedEsercizi = [];

  const good = window.buildBackupPayload();
  assert.strictEqual(window.validateBackup(good).valid, true);
  assert.strictEqual(good.schemaVersion, 2);

  assert.strictEqual(window.validateBackup({}).valid, false);
  assert.strictEqual(window.validateBackup({state:{days:'non-array'}}).valid, false);
  assert.strictEqual(window.validateBackup({state:{days:[{name:'A'}]}}).valid, false, 'un giorno senza array esercizi deve essere rifiutato');
  assert.strictEqual(window.validateBackup({state:{days:[]}, storicoExtra:[1,2]}).valid, false, 'un campo del tipo sbagliato deve essere rifiutato');
});

test('computeProgressionHint pesca dal pool motivazionale del GRUPPO MUSCOLARE dell\'esercizio, mai il numero di ripetizioni fatte prima', () => {
  const window = loadApp();
  window.__bridge.exerciseGroups = { 'panca piana': 'Petto' };
  const exMoltoRipetute = { nome:'Panca piana', sets: [[{peso:60, rip:12}], [], [], []] };
  const hintPeso = window.computeProgressionHint(exMoltoRipetute, 1);
  assert.ok(hintPeso, 'con tante ripetizioni la scorsa settimana deve suggerire qualcosa');
  assert.ok(hintPeso.icon, 'deve avere un\'icona colorata, come le frasi motivazionali di Home');
  assert.ok(!/\d/.test(hintPeso.text), 'BUG: il testo non deve contenere numeri (rivelerebbe indirettamente la performance precedente)');
  const poolPettoTexts = window.__bridge.MUSCLE_MOTIVATION['Petto'].map(p => window.splitMotivation(p).text);
  assert.ok(poolPettoTexts.some(t => hintPeso.text.startsWith(t)), 'la frase deve iniziare con una base presa dal pool "Petto", non generica');
  assert.ok(window.__bridge.PROGRESSION_SUFFIX_PESO.some(s => hintPeso.text.endsWith(s)), 'con reps alte il suffisso deve venire dal pool "piu\' peso", non una frase fissa sempre uguale');

  const exSenzaGruppo = { nome:'Esercizio mai assegnato', sets: [[{peso:60, rip:6}], [], [], []] };
  const hintGenerico = window.computeProgressionHint(exSenzaGruppo, 1);
  const poolDefaultTexts = window.__bridge.DEFAULT_MOTIVATION.map(p => window.splitMotivation(p).text);
  assert.ok(poolDefaultTexts.some(t => hintGenerico.text.startsWith(t)), 'senza un gruppo assegnato deve ripiegare sul pool generico, non rompersi');

  const hintPrimaSettimana = window.computeProgressionHint({nome:'Esercizio nuovo', sets:[[]]}, 0);
  assert.ok(hintPrimaSettimana, 'BUG: alla primissima settimana deve comunque esserci una frase motivazionale');
  const baseNuovoTexts = window.__bridge.DEFAULT_MOTIVATION.map(p => window.splitMotivation(p).text);
  assert.ok(baseNuovoTexts.includes(hintPrimaSettimana.text), 'senza settimana precedente il testo deve essere ESATTAMENTE la base, senza nessun suffisso di direzione');

  const hintSenzaDatiScorsi = window.computeProgressionHint({nome:'Esercizio B', sets:[[],[]]}, 1);
  assert.ok(hintSenzaDatiScorsi, 'BUG: anche senza dati validi la settimana scorsa deve comunque esserci una frase motivazionale');
  assert.ok(baseNuovoTexts.includes(hintSenzaDatiScorsi.text), 'senza dati validi la settimana scorsa il testo deve essere ESATTAMENTE la base, senza suffisso');

  assert.strictEqual(window.computeProgressionHint({sets:[[]]}, -1), null, 'una settimana negativa non ha senso');
});

test('computeExerciseTrend aggrega volume e 1RM stimato su mesi archiviati + settimane del blocco attivo', () => {
  const window = loadApp();
  window.__bridge.state = {
    title: 'Attuale', weeksPerBlock: 4, currentWeek: 1,
    days: [{ name:'Push', esercizi: [{
      nome: 'Panca piana', sets: [[{peso:60,rip:8}], [], [], []]
    }]}]
  };
  window.__bridge.storicoExtra = {
    'WO 1': [{ name:'Push', esercizi: [{ nome:'Panca piana', sets: [[{peso:55,rip:8}],[{peso:57,rip:8}],[],[]] }] }]
  };
  window.__bridge.storicoDates = { 'WO 1': '2026-07-01' };
  window.__bridge.deletedStorico = [];

  const { volumePoints, oneRMPoints } = window.computeExerciseTrend('Panca piana');
  assert.strictEqual(volumePoints.length,3,'una voce per settimana anche nelle schede archiviate');
  assert.strictEqual(volumePoints[0].label,'WO 1 · S1');
  assert.strictEqual(volumePoints[0].value,55*8);
  assert.strictEqual(volumePoints[1].value,57*8);
  assert.strictEqual(volumePoints[2].label,'Sett. 1');
  assert.ok(oneRMPoints.length===3&&oneRMPoints[2].value>0);
});

test('computeHomeVolumeTrend confronta due settimane gia\' concluse, non "questo mese contro il precedente" mentre e\' ancora a meta\'', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 2,
    days: [{ name:'Push', esercizi: [{
      nome: 'Panca', sets: [[{peso:60,rip:8}], [{peso:66,rip:8}], [], []]
    }]}]
  };
  const trend = window.computeHomeVolumeTrend();
  assert.ok(trend, 'con 2 settimane concluse (indici 0 e 1) deve dare un risultato');
  assert.strictEqual(trend.pct, 10, '(66*8 - 60*8) / (60*8) = +10%');

  window.__bridge.state.currentWeek = 1;
  assert.strictEqual(window.computeHomeVolumeTrend(), null, 'con una sola settimana conclusa non c\'e\' ancora un confronto onesto da fare');
});

test('computeDayProgress conta le coppie collegate come UN solo esercizio e usa la vera settimana corrente', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Ex1', recupero:['60s','60s','60s','60s'], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false] },
      { nome:'Ex2A', linkGroupId:'g1', recupero:['60s','60s','60s','60s'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false] },
      { nome:'Ex2B', linkGroupId:'g1', recupero:['60s','60s','60s','60s'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false] },
      { nome:'Ex3', recupero:['60s','60s','60s','60s'], weekDone:[false,false,false,false], weekSkipped:[true,false,false,false] }
    ]}]
  };
  const day = window.__bridge.state.days[0];
  const progress = window.computeDayProgress(day);
  assert.strictEqual(progress.total, 3, 'la coppia collegata (Ex2A+Ex2B) deve contare come UN solo esercizio, non due');
  assert.strictEqual(progress.done, 2, 'Ex1 (fatto) + Ex3 (saltato, conta comunque come chiuso) = 2');
  assert.strictEqual(progress.items.length, 3);
  assert.strictEqual(progress.items[1].exi, 1, 'la voce della coppia punta al primo dei due indici (exi=1), non al partner');
});

test('toggleWeekSkipped chiude una settimana senza avviare una sessione, e un mix fatto/saltato chiude comunque esercizio e giorno', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.workoutInProgress = false;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
    ]}]
  };
  window.toggleWeekSkipped(0, 0);
  assert.strictEqual(window.__bridge.workoutInProgress, false, 'saltare una settimana non deve avviare "allenamento in corso": quello parte solo con una ripetizione');

  const ex = window.__bridge.state.days[0].esercizi[0];
  assert.strictEqual(ex.weekSkipped[0], true);

  ex.weekDone[1] = true; ex.weekSkipped[2] = true; ex.weekDone[3] = true;
  assert.strictEqual(window.exerciseFullyClosed(ex), true, 'fatta+saltata su tutte le settimane deve contare come esercizio chiuso, non solo tutto fatto');

  const day = window.__bridge.state.days[0];
  assert.strictEqual(window.allExercisesClosed(day), true, 'il giorno deve risultare chiuso (bottone "Giorno terminato") anche con un mix fatto/saltato');
});

test('la conferma del gruppo collegato parte dalla spunta finale, non dai campi', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Upper', esercizi: [
      { nome:'Ex A', linkGroupId:'g1', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'',rip:''}],[],[],[]] },
      { nome:'Ex B', linkGroupId:'g1', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'',rip:''}],[],[],[]] }
    ]}]
  };
  window.__bridge.weekDoneConfirmTarget = null;

  window.updateSet(0, 0, 0, 'peso', '50');
  window.updateSet(0, 0, 0, 'rip', '8');
  assert.strictEqual(window.__bridge.weekDoneConfirmTarget, null, 'BUG: non deve chiedere conferma finche\' il partner (Ex B) non ha finito anche lui');

  window.updateSet(1, 0, 0, 'peso', '50');
  window.updateSet(1, 0, 0, 'rip', '8');
  assert.strictEqual(window.__bridge.weekDoneConfirmTarget,null,'scrivere non apre la conferma');
  window.completeSeriesUI(0,0,0,1);
  const target = window.__bridge.weekDoneConfirmTarget;
  assert.ok(target, 'la spunta finale deve chiedere conferma');
  assert.strictEqual(target.exi, 0);
  assert.strictEqual(target.w, 0);
});

test('extendWeeksPerBlock allunga (mai riduce) le settimane del blocco in corso, copiando avanti l\'ultimo schema/recupero', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 2, currentWeek: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', schema:['3x8','4x6'], recupero:['60s','90s'], weekNote:['',''], weekDone:[true,false], weekSkipped:[false,false], maxShown:[false,false],
        sets:[[{peso:50,rip:8}],[]], maxExtra:[[],[]], maxEntries:[[{afterSet:0,peso:'50',rip:'8'}],[]] }
    ]}]
  };
  const ok = window.extendWeeksPerBlock(4);
  assert.strictEqual(ok, true);
  assert.strictEqual(window.__bridge.state.weeksPerBlock, 4);
  const ex = window.__bridge.state.days[0].esercizi[0];
  assert.strictEqual(ex.schema.length, 4);
  assert.strictEqual(ex.schema[2], '4x6', 'le settimane nuove ereditano l\'ultimo schema scritto');
  assert.strictEqual(ex.recupero[3], '90s', 'stesso principio per il recupero');
  assert.strictEqual(ex.weekDone[2], false);
  assert.strictEqual(ex.sets[0][0].peso, 50, 'le settimane gia\' scritte non devono essere toccate');
  assert.strictEqual(ex.sets[2].length, 0, 'le settimane nuove partono con le serie vuote');
  assert.strictEqual(ex.maxEntries[2].length, 1, 'le settimane nuove mantengono anche il layout Max');
  assert.strictEqual(ex.maxEntries[2][0].peso, '50');
  assert.strictEqual(ex.maxEntries[2][0].rip, '');

  ex.sets[2].push({peso:99, rip:1});
  assert.strictEqual(ex.sets[3].length, 0, 'BUG: le settimane nuove non devono condividere lo stesso array di serie');
  ex.maxEntries[2][0].peso = '55';
  assert.strictEqual(ex.maxEntries[3][0].peso, '50', 'i Max delle nuove settimane non devono condividere lo stesso oggetto');

  const notOk = window.extendWeeksPerBlock(3);
  assert.strictEqual(notOk, false);
  assert.strictEqual(window.__bridge.state.weeksPerBlock, 4, 'non deve mai ridurre le settimane da qui');
});

test('computeExerciseRepsAtSameWeight confronta le ripetizioni fatte allo stesso peso (il piu\' usato) nel tempo', () => {
  const window = loadApp();
  window.__bridge.state = {
    title:'Attuale', weeksPerBlock: 3, currentWeek: 2,
    days: [{ name:'Push', esercizi: [{
      nome:'Panca',
      sets: [[{peso:60,rip:6}], [{peso:60,rip:8}], [{peso:65,rip:5}]]
    }]}]
  };
  window.__bridge.storicoExtra = {};
  window.__bridge.storicoDates = {};
  window.__bridge.deletedStorico = [];

  const { referenceWeight, points } = window.computeExerciseRepsAtSameWeight('Panca');
  assert.strictEqual(referenceWeight, 60, '60kg e\' il peso usato piu\' spesso (2 volte contro 1)');
  assert.strictEqual(points.length, 2, 'solo i periodi dove e\' stato usato ESATTAMENTE quel peso');
  assert.strictEqual(points[0].value, 6);
  assert.strictEqual(points[1].value, 8, 'le rip a 60kg sono salite da 6 a 8: si vede il progresso a parita\' di peso');
});

test('il confronto post-serie legge solo la stessa serie della settimana precedente', () => {
  const window = loadApp();
  const ex = { sets:[[{rip:'8'},{rip:'10'}],[{rip:'9'},{rip:'7'}]] };
  assert.strictEqual(window.getPreviousWeekRep(ex, 1, 0), '8');
  assert.strictEqual(window.getPreviousWeekRep(ex, 1, 1), '10');
  assert.strictEqual(window.getPreviousWeekRep(ex, 0, 0), null, 'nella prima settimana non esiste un confronto');
  assert.strictEqual(window.getPreviousWeekRep({sets:[[]]}, 1, 0), null, 'una serie assente non deve inventare dati');
});

test('il carosello Allenamento mostra un esercizio a schermo e naviga con goToExerciseSlide', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.activeExerciseIdx = null;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] },
      { nome:'Ex B', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] },
      { nome:'Ex C', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
    ]}]
  };
  window.renderActive();

  assert.strictEqual(window.__bridge.activeExerciseIdx, 0, 'senza posizione salvata deve partire dal primo non ancora fatto');
  let track = window.document.getElementById('exCarouselTrack');
  assert.ok(track, 'il carosello deve essere in pagina');
  assert.strictEqual(track.style.transform, 'translateX(-0%)', 'la prima slide deve partire in posizione 0');
  assert.strictEqual(window.document.getElementById('exStickyHeaderOuter'), null, 'il vecchio tab del titolo non deve più essere nella pagina');
  assert.strictEqual(window.document.querySelector('.ex-carousel-nav'), null, 'non deve restare il vecchio indice a pallini');
  assert.strictEqual(window.document.querySelectorAll('.day-ex-chip').length, 3, 'i riquadri in alto sono l\'unico indice degli esercizi');

  window.goToExerciseSlide(2);
  assert.strictEqual(window.__bridge.activeExerciseIdx, 2);
  track = window.document.getElementById('exCarouselTrack');
  assert.strictEqual(track.style.transform, 'translateX(-200%)', 'la terza slide deve essere alla posizione 2');
  assert.strictEqual(window.document.querySelector('.ex-carousel-nav'), null, 'anche dopo il cambio slide non devono tornare pallini o frecce');

  window.goToExerciseSlide(0);
  window.toggleWeekDone(0, 0);
  assert.strictEqual(window.__bridge.state.days[0].esercizi[0].weekDone[0], true);
  assert.strictEqual(window.__bridge.activeExerciseIdx, 0, 'l\'avanzamento automatico e\' rimandato, non deve scattare subito');
});

test('il menu contestuale (pressione prolungata) si apre e chiude senza toccare i dati, con tutte le azioni', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
    ]}]
  };
  assert.strictEqual(window.document.getElementById('exContextMenu'), null);

  window.openExerciseContextMenu(0, 'Ex A');
  const menu = window.document.getElementById('exContextMenu');
  assert.ok(menu, 'deve apparire nel DOM');
  assert.strictEqual(menu.querySelector('.ex-context-title').textContent.trim(), 'Ex A');
  assert.strictEqual(menu.querySelectorAll('.ex-context-action').length, 5, 'Grafico, Calcola dischi, Collega, Condividi, Elimina (modifica sta sulla matita)');
  assert.ok(menu.querySelector('.ex-context-action.danger'), 'Elimina deve essere marcata come azione pericolosa');

  window.closeExerciseContextMenu();
  assert.strictEqual(window.document.getElementById('exContextMenu'), null, 'deve sparire completamente, non solo nascondersi');
  assert.strictEqual(window.__bridge.state.days[0].esercizi.length, 1, 'aprire/chiudere il menu non deve toccare i dati');
});

test('il menu "..." mantiene le azioni Max e Serie in una action sheet compatta', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[{},{}],[],[],[]], maxEntries:[[{afterSet:1,peso:'80',rip:'3'}],[],[],[]] }
    ]}]
  };
  window.openExerciseContextMenu(0, 'Ex A', 0);
  const menu = window.document.getElementById('exContextMenu');
  const maxActions = menu.querySelector('.ex-context-max-actions');
  const seriesActions = menu.querySelector('.ex-context-series-actions');
  assert.ok(seriesActions.compareDocumentPosition(maxActions)&window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(!menu.textContent.includes('Modifica esercizio'), 'modifica nome/serie/reps sta sulla matita, non nei tre puntini');
  assert.ok(maxActions, 'Aggiungi/Rimuovi Max devono restare disponibili nella sezione rapida');
  assert.ok(maxActions.textContent.includes('Aggiungi serie Max') && maxActions.textContent.includes('Rimuovi serie Max'), 'con un Max esistente devono apparire sia Aggiungi sia Rimuovi Max');
  assert.strictEqual(seriesActions.querySelectorAll('.paired-action').length, 2, 'Aggiungi e Rimuovi serie devono restare affiancati');
  assert.ok(seriesActions.textContent.includes('Aggiungi serie') && seriesActions.textContent.includes('Rimuovi ultima serie'), 'la coppia rapida deve riguardare le serie');
  const labels = [...menu.querySelectorAll('.ex-context-group-label')].map(el=>el.textContent.trim());
  assert.ok(labels.includes('Strumenti'), 'Calcola dischi deve essere separato dalle azioni sulle serie');
  assert.ok(menu.querySelector('.ex-context-danger-zone .danger'), 'Elimina esercizio deve restare separato e marcato come distruttivo');
  const handlers = [...menu.querySelectorAll('button')].map(button=>button.getAttribute('onclick')||'').join(' ');
  ['requestAddMax','requestRemoveMax','addSet','removeSet','openPlateCalc','openLinkPicker','openChart','shareExercise','deleteExercise'].forEach(action=>{
    assert.ok(handlers.includes(action), `${action} deve restare collegata al proprio pulsante dopo il restyling`);
  });
  window.closeExerciseContextMenu();
});

test('advanceProgramWeek riporta avanti lo schema ("Serie") nella settimana nuova solo se e\' ancora vuota', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, completedTrainingDays: [0], completedWeeks: [],
    days: [{
      name: 'Giorno A',
      esercizi: [{
        nome: 'Ex A', recupero: ['60s','60s','60s','60s'],
        schema: ['4x8 RM8', '', 'gia\' scritta a mano', ''],
        weekDone: [true,false,false,false], weekSkipped: [false,false,false,false], sets: [[],[],[],[]]
      }]
    }]
  };
  window.advanceProgramWeek();
  let ex = window.__bridge.state.days[0].esercizi[0];
  assert.strictEqual(window.__bridge.state.currentWeek, 1, 'deve essere avanzata alla settimana 2');
  assert.strictEqual(ex.schema[1], '4x8 RM8', 'la settimana 2, vuota, deve riprendere lo schema della settimana 1');

  window.__bridge.state.completedTrainingDays = [0];
  window.__bridge.state.days[0].esercizi[0].weekDone[1] = true;
  window.advanceProgramWeek();
  ex = window.__bridge.state.days[0].esercizi[0];
  assert.strictEqual(window.__bridge.state.currentWeek, 2);
  assert.strictEqual(ex.schema[2], 'gia\' scritta a mano', 'BUG: non deve sovrascrivere uno schema gia\' compilato a mano');
});

test('suggestNextWeight/suggestNextMaxWeight ripropongono il testo esatto della settimana scorsa, lettere comprese', () => {
  const window = loadApp();
  const ex = {
    weekDone: [true, false],
    sets: [[{peso:'4,5p', rip:'8'}], []],
    maxExtra: [[{peso:'22,5kg fallimento', rip:'3'}], []]
  };
  assert.strictEqual(window.suggestNextWeight(ex, 1, 0), '4,5p', 'BUG: la lettera "p" (peso a corpo libero/annotazione personale) non deve sparire dal suggerimento');
  assert.strictEqual(window.suggestNextMaxWeight(ex, 1, 0), '22,5kg fallimento', 'anche il suggerimento del Max deve riportare il testo cosi\' com\'e\' stato scritto');

  assert.strictEqual(window.suggestNextWeight(ex, 0, 0), null);
  const ex2 = { weekDone: [false], sets: [[{peso:'10', rip:'8'}]] };
  assert.strictEqual(window.suggestNextWeight(ex2, 1, 0), null, 'se la settimana prima non e\' stata completata, non deve suggerire un peso non confermato');
});

test('shareExercise costruisce il testo dal record (se c\'e\') e lo passa a navigator.share', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Panca piana', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'82.5',rip:'5'}],[],[],[]] }
    ]}]
  };
  let shared = null;
  window.navigator.share = (data) => { shared = data; return Promise.resolve(); };
  window.shareExercise(0);
  assert.ok(shared, 'deve chiamare navigator.share');
  assert.ok(shared.text.includes('82.5kg'), 'deve includere il peso del record: ' + shared.text);
  assert.ok(shared.text.includes('Panca piana'), 'deve includere il nome dell\'esercizio');

  window.navigator.share = undefined;
  let copied = null;
  window.navigator.clipboard = { writeText: (t) => { copied = t; return Promise.resolve(); } };
  window.shareExercise(0);
  assert.ok(copied && copied.includes('Panca piana'), 'senza Web Share API deve ripiegare su clipboard.writeText');
});

test('updateThemeColor segue l\'accent del giorno in Allenamento, torna neutro su Home/Storico', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', color:'#FF3D7F', esercizi: [] }]
  };
  const meta = window.document.querySelector('meta[name="theme-color"]');
  assert.ok(meta, 'il tag meta theme-color deve esistere in index.html');

  window.document.getElementById('viewActive').style.display = 'none';
  window.updateThemeColor();
  assert.strictEqual(meta.getAttribute('content'), '#0D0D0D', 'fuori da Allenamento deve restare sul nero della testata');

  window.document.getElementById('viewActive').style.display = '';
  window.updateThemeColor();
  assert.notStrictEqual(meta.getAttribute('content'), '#0D0D0D', 'in Allenamento deve seguire l\'accent del giorno, non restare neutro');
});

test('su iPhone la superficie si estende dietro la status bar della PWA', () => {
  const window = loadApp();
  const statusBar = window.document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  const viewport = window.document.querySelector('meta[name="viewport"]');
  assert.ok(statusBar, 'il tag della status bar deve esistere');
  assert.strictEqual(statusBar.getAttribute('content'), 'black-translucent', 'la PWA deve estendere il materiale dietro l orologio');
  assert.ok(viewport.getAttribute('content').includes('viewport-fit=cover'), 'lo sfondo deve coprire anche la safe area');
});

test('computeWeeklyMuscleSetCounts conta le serie con dati dei gruppi con un esercizio COMPLETATO nella settimana corrente', () => {
  const window = loadApp();
  window.__bridge.exerciseGroups = { 'panca piana':'Petto', 'squat':'Quadricipiti', 'rematore':'Schiena', 'corsa':'Cardio' };
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 1,
    days: [
      { name:'A', esercizi: [
        { nome:'Panca piana', weekDone:[true,true,false,false], sets:[[],[{peso:'50',rip:'8'},{peso:'50',rip:'8'},{peso:'50',rip:'6'}],[],[]] },
        { nome:'Squat', weekDone:[true,false,false,false], sets:[[{peso:'80',rip:'5'}],[{peso:'80',rip:'5'}],[],[]] },
        { nome:'Corsa', weekDone:[false,true,false,false], sets:[[],[{peso:'',rip:'20'}],[],[]] }
      ]},
      { name:'B', esercizi: [
        { nome:'Rematore', weekSkipped:[false,true,false,false], sets:[[],[{peso:'40',rip:'10'}],[],[]] }
      ]}
    ]
  };
  const counts = window.computeWeeklyMuscleSetCounts();
  assert.strictEqual(counts['Petto'], 3, 'Petto deve contare le 3 serie con dati di Panca piana completata questa settimana');
  assert.ok(!counts['Quadricipiti'], 'BUG: Squat era completato la settimana scorsa, non questa');
  assert.ok(!counts['Schiena'], 'BUG: una settimana saltata non deve contare come allenata');
  assert.strictEqual(counts['Cardio'], 1, 'Cardio deve risultare tra gli extra con 1 serie');
});

test('la sync cloud riusa buildBackupPayload/validateBackup/applyBackup e non lascia che i dati remoti sovrascrivano il collasso locale', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, title: 'Dispositivo A',
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'50',rip:'5'}],[],[],[]] }
    ]}]
  };
  window.__bridge.storicoExtra = {};
  window.__bridge.extraLists = {esercizi:[], recuperi:[], schemi:[], giorni:[]};
  window.__bridge.exerciseGroups = {};
  window.__bridge.deletedEsercizi = [];
  window.__bridge.calendarLog = {};
  window.__bridge.deletedStorico = [];

  const payload = window.buildBackupPayload();
  const check = window.validateBackup(payload);
  assert.strictEqual(check.valid, true, 'la busta costruita da buildBackupPayload deve essere sempre un backup valido per validateBackup');
  assert.strictEqual(payload.state.title, 'Dispositivo A');

  const remotePayload = JSON.parse(JSON.stringify(payload));
  remotePayload.state.title = 'Dispositivo B';
  remotePayload.collapsedMap = {'9_9_9': true};
  window.__bridge.collapsedMap = {'0_0_0': true};

  const localCollapsed = window.__bridge.collapsedMap;
  window.applyBackup(remotePayload);
  assert.strictEqual(window.__bridge.state.title, 'Dispositivo B', 'i dati veri (allenamento) devono venire dal payload remoto');
  assert.strictEqual(Object.keys(window.__bridge.collapsedMap)[0], '9_9_9', 'applyBackup da solo sovrascrive anche il collasso (comportamento noto, e\' per questo che pullFromCloud lo ripristina dopo)');
  window.__bridge.collapsedMap = localCollapsed;
  assert.strictEqual(Object.keys(window.__bridge.collapsedMap)[0], '0_0_0', 'BUG: dopo il ripristino il collasso deve restare quello di QUESTO dispositivo, non quello arrivato dalla sync');
});

test('initSync NON deve sovrascrivere lo stato locale solo perche\' trova una sessione gia\' esistente al riavvio (BUG: il giorno/la settimana tornavano indietro ad ogni riapertura dell\'app)', async () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 2, completedTrainingDays: [0,1],
    days: [{ name:'Push', esercizi: [] }]
  };
  const stateBefore = JSON.stringify(window.__bridge.state);

  window.__bridge.supabaseClient = {
    auth: {
      getSession(){ return Promise.resolve({ data: { session: { user: { id:'u1', email:'a@b.com' } } } }); },
      onAuthStateChange(){}
    },
    channel(){ return { on(){ return this; }, subscribe(){ return this; } }; },
    from(){
      return { select(){ return this; }, eq(){ return this; }, maybeSingle(){ return Promise.resolve({ data:null, error:null }); } };
    }
  };
  window.initSync();
  await new Promise(r => setTimeout(r, 20));

  assert.strictEqual(JSON.stringify(window.__bridge.state), stateBefore, 'BUG: trovare una sessione gia\' esistente al boot non deve MAI toccare lo stato locale - solo un login VERO (evento SIGNED_IN) puo\' farlo');
});

test('checkRemoteUpdateOnBoot avvisa (mai in automatico) solo se il cloud ha qualcosa di piu\' recente di quanto inviato da questo dispositivo', async () => {
  const window = loadApp();
  window.__bridge.syncSession = { user: { id:'u1', email:'a@b.com' } };
  function mockClient(updatedAtIso){
    return { from(){ return { select(){ return this; }, eq(){ return this; }, maybeSingle(){ return Promise.resolve({ data: updatedAtIso?{updated_at:updatedAtIso}:null, error:null }); } }; } };
  }
  const bannerShown = () => { const el = window.document.getElementById('syncUpdateBanner'); return !!el && el.classList.contains('show'); };

  window.localStorage.setItem('scheda_wo18_last_cloud_push_v1', String(Date.now()));
  window.__bridge.supabaseClient = mockClient(new Date().toISOString());
  await window.checkRemoteUpdateOnBoot();
  assert.strictEqual(bannerShown(), false, 'BUG: non deve avvisare se il cloud non ha nulla di piu\' recente di quanto inviato da qui');

  window.__bridge.supabaseClient = mockClient(new Date(Date.now()+60000).toISOString());
  await window.checkRemoteUpdateOnBoot();
  assert.strictEqual(bannerShown(), true, 'BUG: deve avvisare se il cloud ha una scrittura piu\' recente arrivata da un altro dispositivo');
});

test('un conflitto cloud con modifiche locali offre entrambe le copie, senza ricaricare da solo', () => {
  const window = loadApp();
  window.__bridge.syncLocalRevision = 4;
  window.__bridge.syncConfirmedRevision = 3;
  window.showSyncUpdateBanner(new Date().toISOString());
  const el = window.document.getElementById('syncUpdateBanner');
  assert.ok(el.classList.contains('show'), 'l’avviso deve essere visibile');
  assert.ok(el.textContent.includes('Carica l\'altra copia'), 'deve rendere disponibile la copia arrivata dall’altro dispositivo');
  assert.ok(el.textContent.includes('Tieni questa copia'), 'deve rendere disponibile anche la copia locale');
});

test('le preferenze di accessibilità si applicano senza modificare la scheda', () => {
  const window = loadApp();
  const before = JSON.stringify(window.__bridge.state);
  window.setAccessibilityPref('largeText', true);
  window.setAccessibilityPref('highContrast', true);
  window.setAccessibilityPref('reduceMotion', true);
  assert.ok(window.document.body.classList.contains('a11y-large-text'));
  assert.ok(window.document.body.classList.contains('a11y-high-contrast'));
  assert.ok(window.document.body.classList.contains('a11y-reduce-motion'));
  assert.strictEqual(JSON.stringify(window.__bridge.state), before, 'le preferenze visive non devono alterare allenamenti o dati');
});

test('le impostazioni premium conservano tutti i controlli e le azioni esistenti', () => {
  const window = loadApp();
  window.renderAccessibilitySettings();
  const modal = window.document.getElementById('settingsModal');

  assert.ok(modal, 'il foglio Impostazioni deve restare disponibile');
  assert.strictEqual(modal.querySelector('.settings-account-action')?.getAttribute('onclick'), 'openAuthModal()', 'l’azione account deve continuare ad aprire la sincronizzazione');
  assert.strictEqual(modal.querySelector('#pushToggleBtn')?.getAttribute('onclick'), 'enablePushNotifications()', 'il promemoria deve mantenere la sua azione');
  assert.strictEqual(modal.querySelectorAll('.a11y-setting-row').length, 4, 'devono restare disponibili tutte e quattro le preferenze di accessibilità');
  assert.strictEqual(modal.querySelectorAll('.a11y-setting-row input[type="checkbox"]').length, 4, 'ogni preferenza deve mantenere un controllo touch');
  assert.strictEqual(modal.querySelector('[onclick="inviteViewer()"]').textContent.trim(), 'Invita', 'l’invito al coach deve rimanere disponibile');
  assert.strictEqual(modal.querySelector('[onclick="archiveAndReset()"]').textContent.trim(), 'Archivia ed inizia un nuovo mese', 'l’archiviazione del blocco deve restare disponibile');
});

test('il tema chiaro è una preferenza locale e non modifica i dati della scheda', () => {
  const window = loadApp();
  const before = JSON.stringify(window.__bridge.state);
  window.setThemePreference('light');
  assert.ok(window.document.body.classList.contains('theme-light'), 'il tema chiaro deve applicare la classe visiva');
  assert.strictEqual(window.localStorage.getItem('scheda_wo18_theme_v1'), 'light', 'la scelta tema deve restare salvata sul dispositivo');
  assert.strictEqual(window.document.querySelector('meta[name="color-scheme"]').getAttribute('content'), 'light dark', 'i controlli nativi devono conoscere il tema chiaro');
  assert.strictEqual(JSON.stringify(window.__bridge.state), before, 'la preferenza tema non deve entrare nei dati di allenamento');
  window.renderAppearanceSettings();
  assert.ok(window.document.querySelector('#appearanceSettings input[type="checkbox"]').checked, 'il controllo del tema deve rappresentare lo stato salvato');
});

test('Progressi pulito: solo storico esercizi e allenamenti, strumenti in Altro', () => {
  const window = loadApp();
  window.__bridge.state = {
    title:'Allenamento', programStartDate:'2026-09-01', currentWeek:0, weeksPerBlock:4,
    completedTrainingDays:[], currentTrainingDayIdx:0,
    days:[{name:'Push Day', esercizi:[]},{name:'Pull Day', esercizi:[]}]
  };
  const before = JSON.stringify(window.__bridge.state);
  window.__bridge.calendarLog = {
    '2026-09-21': [{name:'Push Day', color:'#7EA83C'}],
    '2026-09-19': [{name:'Pull Day', color:'#417C8E'}]
  };
  window.renderProgressOverview();
  const overview = window.document.getElementById('workoutHistoryList');
  assert.ok(overview.textContent.includes('Push Day'), 'lo storico allenamenti deve mostrare i giorni completati');
  assert.ok(overview.textContent.includes('Pull Day'), 'lo storico allenamenti deve mostrare tutti i giorni completati');
  assert.ok(!window.document.querySelector('.progress-hero-card'), 'niente hero KPI nel Progressi pulito');
  assert.ok(window.document.querySelector('.progress-altro'), 'gli strumenti restano raggiungibili in Altro');
  assert.strictEqual(JSON.stringify(window.__bridge.state), before, 'la dashboard non deve alterare la scheda');
});

test('la guida premium conserva un percorso breve in tre passaggi e l’editor reale', () => {
  const window = loadApp();
  window.__bridge.state = {
    title:'Allenamento', currentWeek:0, weeksPerBlock:4, completedTrainingDays:[],
    days:[{name:'Push Day', esercizi:[]},{name:'Pull Day', esercizi:[]}]
  };
  window.renderOnboardingModal(0, false);
  const body = window.document.getElementById('onboardingBody');
  assert.ok(body.textContent.includes('PASSO 1'), 'la guida deve iniziare dal primo passo');
  assert.ok(body.querySelector('[onclick="openOnboardingPlanSetup()"]').textContent.includes('Personalizza giorni e colori'), 'la guida deve portare all’editor vero della scheda');
  window.continueOnboarding();
  assert.ok(body.textContent.includes('PASSO 2'), 'Continua deve passare al secondo passo della guida');
});

test('checkRemoteUpdateOnBoot al PRIMISSIMO controllo (mai registrato un invio da qui prima) non deve avvisare, solo registrare il punto di partenza', async () => {
  const window = loadApp();
  window.__bridge.syncSession = { user: { id:'u1', email:'a@b.com' } };
  function mockClient(updatedAtIso){
    return { from(){ return { select(){ return this; }, eq(){ return this; }, maybeSingle(){ return Promise.resolve({ data:{updated_at:updatedAtIso}, error:null }); } }; } };
  }
  const bannerShown = () => { const el = window.document.getElementById('syncUpdateBanner'); return !!el && el.classList.contains('show'); };

  window.localStorage.removeItem('scheda_wo18_last_cloud_push_v1');
  window.__bridge.supabaseClient = mockClient(new Date(Date.now()-3600000).toISOString());
  await window.checkRemoteUpdateOnBoot();
  assert.strictEqual(bannerShown(), false, 'BUG: il primissimo controllo (nessun riferimento salvato ancora) non deve avvisare da solo');
  assert.ok(window.localStorage.getItem('scheda_wo18_last_cloud_push_v1'), 'deve pero\' registrare il punto di partenza per i controlli successivi');
});

test('pullFromCloud NON deve azzerare la posizione (giorno/esercizio su cui si e\') se il giorno resta valido nei dati nuovi', async () => {
  const window = loadApp();
  window.__bridge.syncSession = { user: { id:'u1', email:'a@b.com' } };
  window.__bridge.activeDayIdx = 2;
  window.__bridge.activeExerciseIdx = 1;
  window.__bridge.collapsedMap = {};
  const dayCEsercizi = [
    { nome:'Ex1', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] },
    { nome:'Ex2', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
  ];
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, title: 'locale', completedTrainingDays: [], trainingQueue: [0,1,2], currentTrainingDayIdx: 2,
    days: [
      { name:'A', esercizi: [] },
      { name:'B', esercizi: [] },
      { name:'C', esercizi: dayCEsercizi }
    ]
  };
  const remotePayload = {
    state: {
      weeksPerBlock:4, currentWeek:0, title:'dal cloud', completedTrainingDays: [], trainingQueue: [0,1,2], currentTrainingDayIdx: 2,
      days: [
        { name:'A', esercizi: [] },
        { name:'B', esercizi: [] },
        { name:'C', esercizi: dayCEsercizi }
      ]
    },
    storicoExtra:{}, collapsedMap:{}, deletedStorico:[], calendarLog:{}, extraLists:{esercizi:[],recuperi:[],schemi:[],giorni:[]}, exerciseGroups:{}, deletedEsercizi:[]
  };
  window.__bridge.supabaseClient = {
    from(){ return { select(){ return this; }, eq(){ return this; }, maybeSingle(){ return Promise.resolve({ data: {payload: remotePayload}, error:null }); } }; }
  };
  await window.pullFromCloud(true);
  assert.strictEqual(window.__bridge.activeDayIdx, 2, 'BUG: dopo pullFromCloud, se il giorno su cui si era resta valido nei dati nuovi, deve restarci - non tornare al primo giorno (applyBackup da solo azzera sempre a 0, giusto per un ripristino vero ma non per un semplice allineamento dati)');
  assert.strictEqual(window.__bridge.activeExerciseIdx, 1, 'anche l\'esercizio su cui si era deve restare, se ancora valido');
  assert.strictEqual(window.__bridge.state.title, 'dal cloud', 'i dati veri devono comunque venire dal payload remoto');
});

test('mentre si guardano dati condivisi da un altro utente, nessun salvataggio deve partire (ne\' locale ne\' cloud)', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.collapsedMap = {};
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', esercizi: [] }]
  };
  window.localStorage.removeItem('scheda_wo18_state_v1');
  window.localStorage.removeItem('scheda_wo18_active_pos_v1');
  window.localStorage.removeItem('scheda_wo18_collapsed_v1');

  window.__bridge.viewingSharedOwnerId = null;
  window.saveState();
  window.__bridge.activeExerciseIdx = 2;
  window.saveActivePos();
  window.__bridge.collapsedMap = {'x': true};
  window.saveCollapsed();
  assert.ok(window.localStorage.getItem('scheda_wo18_state_v1'), 'in condizioni normali saveState() deve procedere');
  assert.ok(window.localStorage.getItem('scheda_wo18_active_pos_v1'), 'in condizioni normali saveActivePos deve scrivere su localStorage');
  assert.ok(window.localStorage.getItem('scheda_wo18_collapsed_v1'), 'in condizioni normali saveCollapsed deve scrivere su localStorage');

  window.localStorage.removeItem('scheda_wo18_state_v1');
  window.localStorage.removeItem('scheda_wo18_active_pos_v1');
  window.localStorage.removeItem('scheda_wo18_collapsed_v1');
  window.__bridge.viewingSharedOwnerId = 'owner-fittizio-123';
  window.saveState();
  window.saveActivePos();
  window.saveCollapsed();
  assert.strictEqual(window.localStorage.getItem('scheda_wo18_state_v1'), null, 'BUG DI SICUREZZA: mentre si vedono dati condivisi saveState() non deve nemmeno iniziare');
  assert.strictEqual(window.localStorage.getItem('scheda_wo18_active_pos_v1'), null, 'BUG DI SICUREZZA: mentre si vedono dati condivisi saveActivePos non deve scrivere su localStorage');
  assert.strictEqual(window.localStorage.getItem('scheda_wo18_collapsed_v1'), null, 'BUG DI SICUREZZA: mentre si vedono dati condivisi saveCollapsed non deve scrivere su localStorage');
});

test('saveState() scrive SUBITO su localStorage, in modo sincrono, senza nessun debounce', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name:'Push', esercizi: [] }]
  };
  window.localStorage.removeItem('scheda_wo18_state_v1');

  window.saveState();
  const saved = window.localStorage.getItem('scheda_wo18_state_v1');
  assert.ok(saved, 'BUG: saveState() deve scrivere SUBITO, in modo sincrono - ogni ritardo e\' una finestra in cui una modifica esiste solo in memoria e si perde se l\'app va in background prima che scatta il salvataggio');
  assert.strictEqual(JSON.parse(saved).days[0].name, 'Push', 'deve scrivere lo stato vero, non un placeholder');

  window.localStorage.removeItem('scheda_wo18_state_v1');
  window.flushSaveState();
  assert.strictEqual(window.localStorage.getItem('scheda_wo18_state_v1'), null, 'senza un saveState() in sospeso, una flush in piu\' non deve riscrivere nulla');
});

test('una settimana gia\' fatta/saltata parte collassata anche se e\' nominalmente quella corrente', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.collapsedMap = {};
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 1, title: 'T',
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[true,true,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
    ]}]
  };
  window.renderActive();
  const weekCurrent = window.document.querySelector('.week-block[data-week="1"] .week-toggle');
  const weekPrevious = window.document.querySelector('.week-block[data-week="0"] .week-toggle');
  assert.strictEqual(window.document.querySelectorAll('.week-block').length, 4, 'devono esserci 4 blocchi settimana');
  assert.ok(weekCurrent.classList.contains('collapsed'), 'BUG: la settimana corrente gia\' fatta deve partire collassata, non spalancata');
  assert.ok(weekPrevious.classList.contains('collapsed'), 'la settimana passata deve restare collassata come prima');

  window.__bridge.collapsedMap = {'0_0_1': false};
  window.renderActive();
  const currentToggleAfterChoice = window.document.querySelector('.week-block[data-week="1"] .week-toggle');
  assert.ok(!currentToggleAfterChoice.classList.contains('collapsed'), 'una scelta esplicita in collapsedMap deve avere sempre l\'ultima parola');
});

test('la settimana corrente precede concluse e prossime, che restano in gruppi distinti', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.collapsedMap = {};
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 1, title: 'T',
    days: [{ name:'Push', esercizi:[{ nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }] }]
  };
  window.renderActive();
  const sections = [...window.document.querySelectorAll('.weeks > .week-section')];
  assert.deepStrictEqual(sections.map(section=>section.className), ['week-section week-section-current','week-section week-section-completed','week-section week-section-future']);
  assert.strictEqual(sections[0].querySelector('.week-block').dataset.week, '1', 'la settimana corrente deve essere la prima a schermo');
  assert.ok(sections[1].querySelector('.week-group-content').classList.contains('collapsed'), 'le concluse devono restare chiuse per default');
  assert.strictEqual(sections[2].querySelector('.week-block').dataset.week, '2', 'le settimane future devono restare dopo le concluse');
});

test('l\'icona "Termina blocco" nella riga dei giorni si accende solo a blocco completo (tutte le settimane fatte)', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 1, completedWeeks: [0], completedTrainingDays: [],
    days: [{ name:'Push', esercizi: [] }]
  };
  window.renderDayTabs();
  const btn = window.document.getElementById('blockFinishTab');
  assert.ok(btn, 'l\'icona deve esistere nella riga dei giorni');
  assert.ok(!btn.classList.contains('ready'), 'solo 1 settimana su 4 completata: non deve ancora accendersi');

  window.__bridge.state.completedWeeks = [0,1,2,3];
  window.updateBlockFinishTab();
  assert.ok(btn.classList.contains('ready'), 'tutte le settimane del blocco completate: deve accendersi');
});

test('archiveAndReset avvisa e chiede conferma esplicita se il blocco non e\' ancora completo', async () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, completedWeeks: [0], completedTrainingDays: [], title: 'WO',
    days: [{ name:'Push', esercizi: [] }, { name:'Pull', esercizi: [] }]
  };
  let confirmCalls = 0, confirmMessage = '', promptCalled = false;
  window.ViridisConfirmDialog = (msg) => { confirmCalls++; confirmMessage = msg; return false; };
  window.ViridisInputDialog = () => { promptCalled = true; return null; };

  await window.archiveAndReset();
  assert.strictEqual(confirmCalls, 1, 'a blocco incompleto deve mostrare un avviso PRIMA di qualunque prompt');
  assert.ok(/settiman/i.test(confirmMessage), 'l\'avviso deve menzionare le settimane mancanti');
  assert.ok(!promptCalled, 'BUG: se si annulla l\'avviso, non deve comunque chiedere il nome da salvare');

  window.__bridge.state.completedWeeks = [0,1,2,3];
  confirmCalls = 0; promptCalled = false;
  await window.archiveAndReset();
  assert.strictEqual(confirmCalls, 0, 'a blocco completo non deve comparire l\'avviso extra');
  assert.ok(promptCalled, 'a blocco completo si passa dritti al prompt del nome da salvare');
});

test('loadState() salva di nuovo SOLO se ha davvero corretto/riempito qualcosa, non a ogni avvio senza motivo', () => {
  const window = loadApp();
  const cleanState = {
    title: 'WO', days: [{ name:'Push', esercizi: [] }],
    currentWeek: 0, completedTrainingDays: [], completedWeeks: [],
    trainingQueue: [0], currentTrainingDayIdx: 0, weeksPerBlock: 4
  };
  const cleanStateJson = JSON.stringify(cleanState);
  window.localStorage.setItem('scheda_wo18_state_v1', cleanStateJson);
  window.localStorage.removeItem('scheda_wo18_calendar_log_v1');
  window.localStorage.removeItem('scheda_wo18_workout_in_progress_v1');
  window.loadState();

  assert.strictEqual(window.localStorage.getItem('scheda_wo18_state_v1'), cleanStateJson, 'BUG: uno stato già corretto non deve essere riscritto a ogni avvio: un invio cloud inutile farebbe comparire un falso aggiornamento su altri dispositivi');
});

test('loadState() conserva il segnale di sessione: la decisione avviene dopo, con giorno e settimana attivi', () => {
  const window = loadApp();
  window.localStorage.setItem('scheda_wo18_state_v1', JSON.stringify({
    title: 'WO', currentWeek: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', weekDone:[false,false,false,false], weekSkipped:[true,false,false,false] }
    ]}]
  }));
  window.localStorage.setItem('scheda_wo18_workout_in_progress_v1', '1');
  window.loadState();
  assert.strictEqual(window.__bridge.workoutInProgress, true, 'loadState deve leggere il segnale salvato; app-init deciderà poi se è una sessione reale');
});

test('"in corso" si attiva SOLO scrivendo una ripetizione vera (non aprendo la scheda né con il solo peso)', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.workoutInProgress = false;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, completedTrainingDays: [], trainingQueue: [0], currentTrainingDayIdx: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]], maxExtra:[[],[],[],[]] }
    ]}]
  };

  window.startDayFromHome(0);
  assert.strictEqual(window.__bridge.workoutInProgress, false, 'BUG: aprire il giorno da solo (senza scrivere nulla) non deve attivare "in corso"');

  window.updateSet(0, 0, 0, 'rip', '8');
  assert.strictEqual(window.__bridge.workoutInProgress, true, 'scrivere una ripetizione deve attivare "in corso"');

  window.__bridge.workoutInProgress = false;
  window.updateSet(0, 0, 0, 'peso', '50');
  assert.strictEqual(window.__bridge.workoutInProgress, false, 'un peso predisposto o corretto non deve attivare "in corso"');

  window.__bridge.workoutInProgress = false;
  window.updateMax(0, 0, 0, 'rip', '3');
  assert.strictEqual(window.__bridge.workoutInProgress, true, 'una ripetizione massimale deve attivare "in corso"');
  window.__bridge.workoutInProgress = false;
  window.updateMax(0, 0, 0, 'peso', '55');
  assert.strictEqual(window.__bridge.workoutInProgress, false, 'il peso di un massimale non deve attivare "in corso"');
});

test('showHome NON deve azzerare "allenamento in corso" se il giorno attivo e\' ancora a meta\'', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.workoutInProgress = true;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, completedTrainingDays: [],
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'50',rip:'8'}],[],[],[]] },
      { nome:'Ex B', recupero:['60s','60s','60s','60s'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
    ]}]
  };
  window.showHome();
  assert.strictEqual(window.__bridge.workoutInProgress, true, 'BUG: dare solo un\'occhiata alla Home a meta\' allenamento non deve far perdere "in corso" - altrimenti riaprendo l\'app si viene rimandati al giorno suggerito invece che a quello vero');

  window.__bridge.state.days[0].esercizi[1].weekDone = [true,false,false,false];
  window.showHome();
  assert.strictEqual(window.__bridge.workoutInProgress, false, 'con il giorno tutto chiuso ma mai confermato, la Home deve ancora azzerare "in corso" come prima');
});

test('dayHasRealProgressThisWeek: BUG segnalato da un utente vero - "in corso" e\' del blocco intero, ma alla riapertura conta solo il giorno/settimana attivi', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 2,
    days: [
      { name:'A', esercizi: [
        { nome:'Ex A', weekDone:[true,true,false,false], sets:[[{peso:'50',rip:'5'}],[{peso:'52',rip:'5'}],[],[]] }
      ]},
      { name:'C', esercizi: [
        { nome:'Ex C', weekDone:[false,false,false,false], sets:[[],[],[],[]] }
      ]}
    ]
  };
  assert.strictEqual(window.dayHasRealProgressThisWeek(window.__bridge.state.days[1]), false, 'BUG: il giorno 3 e\' vuoto per la settimana corrente, non deve risultare "con progresso" solo perche\' il blocco nel suo insieme e\' andato avanti altrove');

  window.__bridge.state.days[1].esercizi[0].sets[2] = [{peso:'20', rip:''}];
  assert.strictEqual(window.dayHasRealProgressThisWeek(window.__bridge.state.days[1]), false, 'un peso da solo non deve contare come allenamento iniziato');
  window.__bridge.state.days[1].esercizi[0].sets[2][0].rip = '8';
  assert.strictEqual(window.dayHasRealProgressThisWeek(window.__bridge.state.days[1]), true, 'una ripetizione nella settimana corrente deve contare come progresso vero');
  window.__bridge.state.days[1].esercizi[0].sets[2][0].rip = '';
  window.__bridge.state.days[1].esercizi[0].maxEntries = [[],[],[{peso:'25',rip:'3'}],[]];
  assert.strictEqual(window.dayHasRealProgressThisWeek(window.__bridge.state.days[1]), true, 'anche una ripetizione Max deve conservare una sessione davvero iniziata');
});

test('Home "I tuoi giorni": l\'ordine resta fisso (quello di state.days), un giorno fatto non finisce in fondo', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, currentTrainingDayIdx: 1, trainingQueue: [1,2,3], completedTrainingDays: [0],
    days: [
      { name:'A', esercizi: [{nome:'Ex', recupero:['60s'], sets:[[]]}] },
      { name:'B', esercizi: [{nome:'Ex', recupero:['60s'], sets:[[]]}] },
      { name:'C', esercizi: [{nome:'Ex', recupero:['60s'], sets:[[]]}] },
      { name:'D', esercizi: [{nome:'Ex', recupero:['60s'], sets:[[]]}] }
    ]
  };
  window.showHome();
  const cards = [...window.document.querySelectorAll('.home-day-card')];
  const names = cards.map(c => c.textContent.replace(/[0-9]/g,'').trim());
  assert.strictEqual(names.join(','), 'A,B,C,D', 'BUG: l\'ordine deve restare quello fisso di state.days - A completato non deve finire in fondo alla lista');
  assert.ok(cards[0].classList.contains('completed'), 'A (completato) deve avere la classe completed, restando comunque al primo posto');
  assert.ok(cards[1].classList.contains('active-training'), 'B (currentTrainingDayIdx) deve risultare quello corrente');
});

test('Home premium: conserva dati e CTA, ma espone una gerarchia settimanale compatta', () => {
  const window = loadApp();
  window.__bridge.state = {
    title: 'Workout 19', weeksPerBlock: 4, currentWeek: 3,
    currentTrainingDayIdx: 1, trainingQueue: [1, 2, 3], completedTrainingDays: [0],
    days: [
      { name:'Push day', color:'#8bcc37', esercizi:[{ nome:'Panca', recupero:['60s'], sets:[[]] }] },
      { name:'Pull day', color:'#7ba6ff', esercizi:[{ nome:'Trazioni', recupero:['60s'], sets:[[]] }] },
      { name:'Legs day', color:'#f0a95a', esercizi:[{ nome:'Squat', recupero:['60s'], sets:[[]] }] },
      { name:'Upper day', color:'#c58cff', esercizi:[{ nome:'Military', recupero:['60s'], sets:[[]] }] }
    ]
  };

  window.showHome();

  const home = window.document.querySelector('#viewHome');
  assert.ok(home.querySelector('.home-progress-module'), 'la Home deve conservare il blocco progresso');
  assert.ok(home.querySelector('.home-progress-day .home-progress-label'), 'GIORNO deve restare una label secondaria nel blocco progresso');
  assert.ok(home.querySelector('.home-suggested-btn'), 'la CTA per iniziare il workout deve restare presente');
  assert.ok(home.querySelector('.home-quick-stats .home-total-stat'), 'il totale mensile deve restare disponibile nelle statistiche rapide');
  assert.strictEqual(home.querySelectorAll('.home-day-card').length, 4, 'l\'elenco dei giorni deve mantenere tutti i workout');
  assert.ok(home.querySelector('.home-muscle-map'), 'la mappa muscolare deve restare disponibile senza cambiare i dati');
});

test('striscia esercizi del giorno: ordine vero, fatto = colorato/piccolo, corrente = evidenziato', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.activeExerciseIdx = 1;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, completedTrainingDays: [], trainingQueue: [0], currentTrainingDayIdx: 0,
    days: [{ name:'Push', esercizi: [
      { nome:'Panca piana', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] },
      { nome:'Military press', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] },
      { nome:'Alzate laterali', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
    ]}]
  };
  window.renderActive();
  const chips = [...window.document.querySelectorAll('.day-ex-chip')];
  const names = chips.map(c=>c.querySelector('.day-ex-chip-name').textContent.trim());
  assert.strictEqual(names.join(','), 'Panca piana,Military press,Alzate laterali', 'l\'ordine deve essere quello vero degli esercizi del giorno');
  assert.strictEqual(chips.map(c=>c.querySelector('.day-ex-chip-pos').textContent).join(','), '1,2,3', 'ogni riquadro deve mostrare il numero esercizio sopra al nome');
  assert.ok(chips[0].classList.contains('done'), 'il primo (weekDone) deve risultare fatto');
  assert.ok(!chips[0].classList.contains('current'), 'quello fatto non deve essere segnato come corrente');
  assert.ok(chips[1].classList.contains('current'), 'quello su cui si e\' (activeExerciseIdx) deve essere segnato come corrente');
  assert.ok(!chips[1].classList.contains('done'), 'quello corrente, non ancora fatto, non deve avere la classe done');
});

test('Workout UI: progresso, card unica, serie leggibili e azione primaria restano collegati ai dati esistenti', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.activeExerciseIdx = 0;
  window.__bridge.state = {
    title:'WO 19', weeksPerBlock:4, currentWeek:1, completedTrainingDays:[], trainingQueue:[0], currentTrainingDayIdx:0,
    days:[{name:'Push Day', color:'#FF3D7F', esercizi:[
      {nome:'Spinte su panca a 45°', recupero:['2\'','2\'','2\'','2\''], schema:['1x6-10 1x10-12+MAX+MAX','1x6-10 1x10-12+MAX+MAX','1x6-10','1x6-10'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'20',rip:'8'},{peso:'15',rip:'10'}],[{peso:'25',rip:'8'},{peso:'15',rip:'10'}],[],[]]},
      {nome:'Shoulder press', recupero:['2\'','2\'','2\'','2\''], schema:['1x8','1x8','1x8','1x8'], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]]}
    ]}]
  };
  window.document.getElementById('viewActive').style.display = '';
  window.setWorkoutTopbarMode(true);
  window.renderActive();
  window.updateWorkoutTopbarTitle();
  assert.strictEqual(window.document.getElementById('viewActive').style.getPropertyValue('--accent'), '#FF3D7F', 'la superficie Allenamento deve riusare l accento dinamico gia associato al giorno');
  assert.match(window.document.querySelector('.workout-progress').textContent, /Esercizio\s*1\s*di\s*2/, 'il progresso deve riferirsi alla slide attiva');
  assert.strictEqual(window.document.querySelector('.workout-progress-track span').style.width, '0%', 'la barra deve usare gli esercizi completati, non la posizione');
  assert.strictEqual(window.document.querySelector('.topbar-subtitle').textContent, 'Workout 19 · Settimana 2', 'la testata deve usare giorno, titolo della scheda e settimana reale');
  assert.ok(window.document.querySelector('.exercise-card-hero'), 'il nome esercizio deve vivere nella card principale');
  assert.ok(window.document.querySelector('.set-columns-labels').textContent.includes('PESO (kg)'), 'kg deve essere sempre esplicitato sopra il campo');
  assert.match(window.document.querySelector('.set-series-heading').textContent, /SERIE 1[\s\S]*6–10 reps/, 'la prescrizione di serie deve restare leggibile accanto al numero');
  assert.strictEqual(window.document.querySelector('.week-done-btn span').textContent, 'Completa esercizio', 'la conferma deve essere l azione primaria in fondo alla card');
  assert.strictEqual(window.document.getElementById('tabActiveLabel').textContent, 'Allenamento', 'la tab inferiore non deve mostrare il codice interno della scheda');
});

test('schema 2x8-10 mostra il range su entrambe le serie, non solo sulla prima', () => {
  const window = loadApp();
  const first = window.getSetPrescription('2x8-10 1x12-15', 0);
  const second = window.getSetPrescription('2x8-10 1x12-15', 1);
  const third = window.getSetPrescription('2x8-10 1x12-15', 2);
  assert.strictEqual(first.target, '8–10 reps');
  assert.strictEqual(second.target, '8–10 reps', 'BUG: la seconda delle due serie deve mantenere lo stesso range');
  assert.strictEqual(third.target, '12–15 reps');
});

test('Fine chiude sempre la tastiera rapida anche se onchange ridisegna la card', async () => {
  const window = loadApp();
  const input = window.document.createElement('input');
  input.type = 'text';
  input.className = 'set-input';
  window.document.body.appendChild(input);
  input.focus();
  window.syncQuickNumberBar();
  const keyboard = window.document.getElementById('quickNumberBar');
  assert.strictEqual(keyboard.hidden, false, 'la tastiera deve aprirsi sul campo');
  input.value = '12';
  input.dataset.quickKeyboardDirty = '1';
  input.addEventListener('change', ()=>input.remove(), {once:true});
  window.finishQuickKeyboardInput();
  await new Promise(resolve=>setTimeout(resolve,270));
  assert.strictEqual(keyboard.hidden, true, 'BUG: Fine deve chiudere anche se onchange ha rimosso il campo');
});

test('tastiera rapida conserva 123/ABC e mostra il feedback sul solo tasto premuto', async () => {
  const window = loadApp();
  const keyboard = window.document.getElementById('quickNumberBar');
  assert.ok(keyboard.querySelector('.quick-keyboard-mode-switch'), '123 e ABC devono vivere in un unico controllo compatto');
  const one = keyboard.querySelector('.quick-keyboard-numbers button');
  window.flashQuickKeyboardKey(one);
  assert.ok(one.classList.contains('is-pressed'), 'il tasto appena toccato deve ricevere un feedback visivo proprio');
  assert.ok(!keyboard.querySelector('.quick-keyboard-numbers button:nth-child(2)').classList.contains('is-pressed'), 'il feedback non deve coinvolgere i tasti vicini');
  window.setQuickKeyboardMode('letters');
  assert.strictEqual(keyboard.querySelector('.quick-keyboard-letters').hidden, false, 'ABC deve rimanere disponibile');
  assert.strictEqual(keyboard.querySelector('.quick-keyboard-numbers').hidden, true, '123 deve potersi nascondere senza cambiare la logica dei campi');
  await new Promise(resolve=>setTimeout(resolve,120));
  assert.ok(!one.classList.contains('is-pressed'), 'il feedback deve essere breve e non lasciare il tasto bloccato verde');
});

test('tastiera rapida aggancia il campo al tap completo, anche senza focus mobile', () => {
  const window = loadApp();
  const input = window.document.createElement('input');
  input.type = 'text';
  input.className = 'set-input';
  window.document.body.appendChild(input);
  input.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true}));
  const one = window.document.querySelector('.quick-keyboard-numbers button');
  one.dispatchEvent(new window.Event('pointerdown',{bubbles:true,cancelable:true}));
  assert.strictEqual(input.value, '1', 'BUG: il primo tasto deve scrivere nel campo appena toccato');
});

test('tastiera rapida crea spazio e porta in alto le serie sotto il quarto blocco', () => {
  const window = loadApp();
  const input = window.document.createElement('input');
  input.type = 'text';
  input.className = 'set-input';
  window.document.body.appendChild(input);
  const keyboard = window.document.getElementById('quickNumberBar');
  input.getBoundingClientRect = () => ({top:620,bottom:668,height:48});
  keyboard.getBoundingClientRect = () => ({top:250,bottom:590,height:340});
  let scroll = null;
  window.scrollBy = options => { scroll = options; };
  input.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true}));
  window.revealQuickKeyboardInput();
  assert.ok(window.document.body.classList.contains('quick-keyboard-open'), 'deve aggiungere spazio reale sotto l ultima serie');
  assert.strictEqual(window.document.body.style.getPropertyValue('--quick-keyboard-space'), '392px');
  assert.ok(scroll && scroll.top > 400, 'la serie bassa deve salire ben sopra la tastiera, non solo di pochi pixel');
});

test('azioni giornata accanto alla lista e modifica dentro la card', () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 1, completedTrainingDays: [],
    days: [{ name:'Push', esercizi: [
      { nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[true,true,false,false], weekSkipped:[false,false,false,false], sets:[[],[],[],[]] }
    ]}]
  };
  window.renderActive();
  assert.ok(!window.document.getElementById('exDayFinishTab'), 'BUG: non deve piu\' esserci l\'icona accanto ai pallini');
  assert.strictEqual(window.document.querySelector('.finish-day-btn'), null, 'non deve restare il vecchio bottone di fine giornata in fondo alla card');
  const actions=window.document.querySelector('#viewActive > .workout-list-actions');
  assert.strictEqual(actions,null);
  window.renderDayTabs();
  assert.ok(window.document.getElementById('dayTabsActive').textContent.includes('Opzioni giornata'));
  assert.ok(window.document.querySelector('#dayExStrip > .day-add-exercise'));
  assert.strictEqual(window.document.querySelector('.card .day-management-row'),null);
  assert.ok(window.document.querySelector('.card-heading-actions .card-edit-button'));
  assert.ok(window.document.getElementById('workoutTitleEditBtn').hidden);
  window.openDayManagementMenu();
  const menu = window.document.getElementById('dayManagementMenu');
  assert.ok(menu, 'il comando comune deve aprire il suo menu');
  assert.ok(menu.textContent.includes('Modalità allenamento grande'), 'la modalità grande deve vivere nel menu comune "..."');
  assert.ok(menu.textContent.includes('Termina giornata'), 'con tutti gli esercizi chiusi deve proporre la chiusura della giornata');
  assert.strictEqual(window.document.querySelector('.training-focus-toggle'), null, 'non deve restare il vecchio pulsante grande fuori dal menu');
  window.closeDayManagementMenu();
});

test('Salta giornata chiude solo gli esercizi rimasti e lascia intatti quelli completati', async () => {
  const window = loadApp();
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, completedTrainingDays: [],
    days: [{ name:'Push', esercizi: [
      { nome:'Gia completato', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'80',rip:'8'}],[],[],[]] },
      { nome:'Da saltare', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'40',rip:'10'}],[],[],[]] }
    ]}]
  };
  let modalOpened = false;
  window.openFinishWorkoutModal = () => { modalOpened = true; };
  window.ViridisConfirmDialog = () => true;
  await window.skipRemainingExercisesForDay();
  const [completed, skipped] = window.__bridge.state.days[0].esercizi;
  assert.strictEqual(completed.weekDone[0], true, 'un esercizio gia completato non deve essere toccato');
  assert.strictEqual(completed.weekSkipped[0], false, 'un esercizio gia completato non deve diventare saltato');
  assert.strictEqual(completed.sets[0][0].peso, '80', 'i dati gia inseriti devono restare identici');
  assert.strictEqual(skipped.weekSkipped[0], true, 'solo l esercizio ancora aperto deve diventare saltato');
  assert.strictEqual(skipped.weekDone[0], false, 'saltare non deve farlo risultare completato');
  assert.ok(window.allExercisesClosed(window.__bridge.state.days[0]), 'dopo il salto la giornata deve risultare chiusa');
  assert.ok(modalOpened, 'dopo il salto deve apparire il normale riepilogo di fine giornata');
});

test('il tab Allenamento in basso apre il giorno suggerito, non resta fermo su un giorno vecchio', () => {
  const window = loadApp();
  window.__bridge.workoutInProgress = false;
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0, currentTrainingDayIdx: 2, trainingQueue: [2,0,1], completedTrainingDays:[],
    days: [
      { name:'A', esercizi: [] },
      { name:'B', esercizi: [{nome:'Ex B', recupero:['60s'], sets:[[{peso:'50',rip:'8'}]]}] },
      { name:'C (oggi tocca a lui)', esercizi: [] }
    ]
  };
  window.goToActiveTab();
  assert.strictEqual(window.__bridge.activeDayIdx, 2, 'BUG: deve aprire il giorno suggerito (quello che tocca oggi), non restare sul giorno 0');

  window.__bridge.workoutInProgress = true;
  window.__bridge.activeDayIdx = 1;
  window.goToActiveTab();
  assert.strictEqual(window.__bridge.activeDayIdx, 1, 'con un allenamento gia\' in corso su un giorno preciso, quella scelta va rispettata');
});

test('ricerca globale trova esercizi sia nella scheda attiva sia nello storico', () => {
  const window = loadApp();
  window.__bridge.state = {
    weeksPerBlock:4, currentWeek:0,
    days:[{name:'Push', esercizi:[{nome:'Panca piana', recupero:[], sets:[]}]}]
  };
  window.__bridge.DATA.storico = {
    'WO passato': [{name:'Pull', esercizi:[{nome:'Rematore bilanciere', recupero:[], sets:[]}]}]
  };
  window.openGlobalSearch();
  window.renderGlobalSearchResults('rematore');
  const results = window.document.querySelectorAll('.global-search-result');
  assert.strictEqual(results.length, 1);
  assert.match(results[0].textContent, /WO passato/);
  window.renderGlobalSearchResults('panca');
  assert.strictEqual(window.document.querySelectorAll('.global-search-result').length, 1);
  assert.match(window.document.querySelector('.global-search-result').textContent, /Scheda attiva/);
});

test('la testata Allenamento ha una classe propria e non conserva il colore del giorno quando si torna fuori', () => {
  const window = loadApp();
  const topbar = window.document.querySelector('.topbar');
  topbar.style.setProperty('--workout-accent', '#7EA83C');

  window.setWorkoutTopbarMode(true);
  assert.ok(topbar.classList.contains('is-workout-header'), 'il titolo esercizio deve avere uno stato proprio, non dipendere solo dal body');

  window.setWorkoutTopbarMode(false);
  assert.ok(!topbar.classList.contains('is-workout-header'), 'uscendo da Allenamento deve tornare il componente-logo');
  assert.strictEqual(topbar.style.getPropertyValue('--workout-accent'), '', 'il colore del giorno non deve contaminare Home o Progressi');
});

function workoutInputFixture(){
  const window = loadApp();
  const ex = {nome:'Lat machine',recupero:['90','90'],schema:['3x8','3x8'],sets:Array.from({length:2},()=>Array.from({length:3},()=>({peso:'',rip:''}))),weekDone:[false,false],weekSkipped:[false,false]};
  window.__bridge.state={title:'Test',weeksPerBlock:2,currentWeek:0,completedWeeks:[],completedTrainingDays:[],days:[{name:'Pull',esercizi:[ex]}]};
  window.__bridge.activeDayIdx=0;
  window.document.getElementById('viewActive').style.display='';
  window.renderActive();
  return {window,ex};
}
test('schema della foto: la terza serie mantiene 12–15 reps anche con ritorni a capo',()=>{
  const window=loadApp();
  for(const schema of ['1X6-10 1X10-12+MAX+MAX 1X12-\n15+20"REST+MAX+20"REST+MAX','1X6-10\n1X10-12+MAX+MAX\n1X12-15+20"REST+MAX+20"REST+MAX']){
    const third=window.getSetPrescription(schema,2);
    assert.strictEqual(third.target,'12–15 reps');
    assert.strictEqual(third.extras,'+ 20"REST + MAX + 20"REST + MAX');
    assert.strictEqual(window.getSetPrescription(schema,1).target,'10–12 reps');
  }
});
test('ripetizioni salvate a ogni tasto prima di Fine, senza confermare la prima cifra',()=>{
  const {window,ex}=workoutInputFixture();
  let confirmations=0;
  window.requestWeekDoneConfirm=()=>confirmations++;
  const input=window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni serie 3"]');
  input.focus();
  window.insertQuickKey('1');
  assert.strictEqual(JSON.parse(window.localStorage.getItem('scheda_wo18_state_v1')).days[0].esercizi[0].sets[0][2].rip,'1');
  assert.strictEqual(confirmations,0);
  window.insertQuickKey('2');
  assert.strictEqual(ex.sets[0][2].rip,'12');
  assert.strictEqual(confirmations,0);
  window.finishQuickKeyboardInput();
  assert.strictEqual(confirmations,0);
  ex.sets[0][2].peso='40';
  window.completeSeriesUI(0,0,2,null);
  assert.strictEqual(confirmations,0,'ultima serie da sola non chiude la settimana');
  ex.sets[0][0]={peso:'40',rip:'10'};ex.sets[0][1]={peso:'40',rip:'10'};
  window.completeSeriesUI(0,0,0,null);window.completeSeriesUI(0,0,1,null);
  window.completeSeriesUI(0,0,2,null);
  assert.strictEqual(confirmations,1,'tutte le serie completate: domanda settimana');
});
test('ridisegnare la card prima di Fine non cancella peso o ripetizioni',()=>{
  const {window}=workoutInputFixture();
  const input=window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni serie 3"]');
  input.focus();window.insertQuickKey('8');
  window.renderActive();
  assert.strictEqual(window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni serie 3"]').value,'8');
  const peso=window.document.querySelector('.week-body[data-week="0"] [aria-label="Peso serie 3 in chilogrammi"]');
  peso.value='45';peso.dispatchEvent(new window.Event('input',{bubbles:true}));
  window.renderActive();
  assert.strictEqual(window.document.querySelector('.week-body[data-week="0"] [aria-label="Peso serie 3 in chilogrammi"]').value,'45');
  const saved=JSON.parse(window.localStorage.getItem('scheda_wo18_state_v1'));
  assert.strictEqual(saved.days[0].esercizi[0].sets[0][2].rip,'8');
  assert.strictEqual(saved.days[0].esercizi[0].sets[0][2].peso,'45');
});
test('passaggio rapido fra due campi non perde il valore precedente',()=>{
  const {window,ex}=workoutInputFixture();
  const first=window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni serie 1"]');
  const second=window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni serie 2"]');
  first.focus();
  const key=window.document.querySelector('[data-quick-key="8"]');
  key.dispatchEvent(new window.Event('pointerdown',{bubbles:true,cancelable:true}));
  second.dispatchEvent(new window.Event('pointerdown',{bubbles:true,cancelable:true}));
  second.focus();window.insertQuickKey('9');
  assert.strictEqual(ex.sets[0][0].rip,'8');
  assert.strictEqual(ex.sets[0][1].rip,'9');
});
test('Max salva le ripetizioni solo nella settimana compilata',()=>{
  const {window,ex}=workoutInputFixture();
  ex.maxEntries=[[{afterSet:2,peso:'',rip:''}],[]];
  window.renderActive();
  const input=window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni Max 1"]');
  input.focus();window.insertQuickKey('1');window.insertQuickKey('2');
  assert.strictEqual(JSON.parse(window.localStorage.getItem('scheda_wo18_state_v1')).days[0].esercizi[0].maxEntries[0][0].rip,'12');
  assert.strictEqual(ex.maxEntries[1].length,1, 'la riga Max esiste subito anche nella settimana successiva');
  assert.strictEqual(ex.maxEntries[1][0].rip,'');
  window.finishQuickKeyboardInput();
  assert.strictEqual(ex.maxEntries[1][0].rip,'');
});
test('un gruppo Max riporta struttura e kg, mai ripetizioni',()=>{
  const {window,ex}=workoutInputFixture();
  ex.recupero=['90','90','90'];
  ex.sets.push(Array.from({length:3},()=>({peso:'',rip:''})));
  ex.maxEntries=[[{afterSet:1,peso:'80',rip:'9'},{afterSet:1,peso:'80',rip:'8'}],[],[]];
  window.carryMaxLayoutForward(ex,0);
  for(const week of [1,2]){
    assert.strictEqual(ex.maxEntries[week].length,2);
    assert.deepStrictEqual(ex.maxEntries[week].map(entry=>entry.afterSet),[1,1]);
    assert.deepStrictEqual(ex.maxEntries[week].map(entry=>[entry.peso,entry.rip]),[['80',''],['80','']]);
  }
});
test('riporto Max conserva risultati esistenti e lascia vuote le nuove settimane',()=>{
  const {window,ex}=workoutInputFixture();
  ex.maxEntries=[[{afterSet:1,peso:'80',rip:'9'}],[{afterSet:1,peso:'85',rip:'7'}]];
  window.carryMaxLayoutForward(ex,0);
  assert.strictEqual(ex.maxEntries[1][0].rip,'7');
  assert.strictEqual(ex.maxEntries[1][0].peso,'85');
  window.extendWeeksPerBlock(3);
  assert.strictEqual(ex.maxEntries[0][0].rip,'9');
  assert.strictEqual(ex.maxEntries[1][0].rip,'7');
  assert.strictEqual(ex.maxEntries[2][0].peso,'85');
  assert.strictEqual(ex.maxEntries[2][0].rip,'');
});

test('aggiungere una serie aggiorna solo settimana corrente e successive',()=>{
  const {window,ex}=workoutInputFixture();
  ex.recupero=['90','90','90'];
  ex.sets.push(Array.from({length:3},()=>({peso:'',rip:''})));
  window.addSet(0,1);
  assert.strictEqual(ex.sets[0].length,3, 'le settimane passate non cambiano');
  assert.strictEqual(ex.sets[1].length,4);
  assert.strictEqual(ex.sets[2].length,4);
});
test('rimuovere una serie mantiene le settimane future che hanno dati',async()=>{
  const {window,ex}=workoutInputFixture();
  ex.recupero=['90','90','90','90'];
  ex.sets.push(
    Array.from({length:3},()=>({peso:'',rip:''})),
    Array.from({length:3},()=>({peso:'',rip:''}))
  );
  ex.sets[1][0].rip='8';
  ex.sets[3][2].peso='40';
  ex.maxEntries=[[],[],[{afterSet:2,peso:'',rip:''}],[]];
  await window.removeSet(0,0);
  assert.deepStrictEqual(ex.sets.map(sets=>sets.length),[2,3,2,3]);
  assert.strictEqual(ex.maxEntries[2].length,0, 'i Max vuoti della serie eliminata non restano orfani');
  assert.strictEqual(ex.sets[1][0].rip,'8');
  assert.strictEqual(ex.sets[3][2].peso,'40');
});

test('tastiera riprende dopo sospensione mantenendo spazio e dati',()=>{
  const {window,ex}=workoutInputFixture();
  const input=window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni serie 1"]');
  input.focus();window.insertQuickKey('8');
  window.document.body.classList.add('quick-keyboard-open');
  window.document.body.style.setProperty('--quick-keyboard-space','400px');
  window.dispatchEvent(new window.Event('pagehide'));
  assert.ok(!window.document.getElementById('quickNumberBar').hidden);
  assert.ok(window.document.body.classList.contains('quick-keyboard-open'));
  window.dispatchEvent(new window.Event('pageshow'));
  input.dispatchEvent(new window.Event('click',{bubbles:true}));
  assert.ok(!window.document.getElementById('quickNumberBar').hidden);
  assert.strictEqual(ex.sets[0][0].rip,'8');
});
test('scorrere da un campo o ripristinare il focus iOS non apre la tastiera',()=>{
  const {window,ex}=workoutInputFixture();
  window.matchMedia=()=>({matches:true});
  const input=window.document.querySelector('.set-input');
  const bar=window.document.getElementById('quickNumberBar');
  const before=JSON.stringify(ex);
  input.dispatchEvent(new window.Event('touchstart',{bubbles:true}));
  input.dispatchEvent(new window.Event('pointerdown',{bubbles:true}));
  input.focus();
  input.dispatchEvent(new window.Event('pointermove',{bubbles:true}));
  input.dispatchEvent(new window.Event('pointercancel',{bubbles:true}));
  window.syncQuickNumberBar();
  assert.ok(bar.hidden,'uno swipe o il focus residuo non devono aprire il pannello');
  assert.ok(!window.document.body.classList.contains('quick-keyboard-open'));
  input.click();
  assert.ok(!bar.hidden,'il tap completo deve aprirlo anche se il campo ha già focus');
  window.resetQuickKeyboardUI();
  window.syncQuickNumberBar();
  assert.ok(bar.hidden,'il focus residuo dopo un reset non deve riaprire il pannello');
  assert.strictEqual(JSON.stringify(ex),before);
});

test('il campo appena toccato prevale sul vecchio focus iOS',()=>{
  const {window,ex}=workoutInputFixture();
  const first=window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni serie 1"]');
  const second=window.document.querySelector('.week-body[data-week="0"] [aria-label="Ripetizioni serie 2"]');
  first.focus();window.insertQuickKey('7');
  second.dispatchEvent(new window.Event('click',{bubbles:true}));
  assert.strictEqual(window.document.activeElement,first);
  window.insertQuickKey('9');
  assert.strictEqual(ex.sets[0][0].rip,'7');
  assert.strictEqual(ex.sets[0][1].rip,'9');
});
test('campo rimosso o nascosto non mantiene la tastiera bloccata',()=>{
  const {window}=workoutInputFixture();
  const input=window.document.querySelector('.set-input');input.focus();
  window.renderActive();window.syncQuickNumberBar();
  assert.ok(window.document.getElementById('quickNumberBar').hidden);
  const next=window.document.querySelector('.set-input');next.focus();
  window.document.getElementById('viewActive').style.display='none';
  window.syncQuickNumberBar();
  assert.ok(window.document.getElementById('quickNumberBar').hidden);
  assert.ok(!window.isQuickNumberTarget(next));
});
test('storico esercizio: serie e Max di tutte le schede, senza modificare dati o includere settimane future',async()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0]=[{peso:'27',rip:'7'},{peso:'27,0',rip:'6'},{peso:'18',rip:''}];
  ex.sets[1]=[{peso:'99',rip:'99'}];
  ex.maxEntries=[[{afterSet:1,peso:'18',rip:'12'}],[]];
  const archived={nome:'LAT MACHINE',sets:[[{peso:'27.0',rip:'5'}]],maxExtra:[[{peso:'18',rip:'10'}]]};
  window.__bridge.storicoExtra={'WO 1':[{name:'Pull',esercizi:[archived]}]};
  const before=JSON.stringify([window.__bridge.state,window.__bridge.storicoExtra]);
  const records=window.collectExerciseHistory('Lat machine');
  assert.strictEqual(records.length,2);
  assert.ok(records[0].current);
  assert.strictEqual(records[0].rows.length,3);
  assert.strictEqual(records[1].rows[1].rip,'10');
  assert.strictEqual(window.historyWeightKey('27,0'),window.historyWeightKey('27.0'));
  window.searchExerciseHistory('lat machine');
  const choices=[...window.document.querySelectorAll('.exercise-history-choice')];
  assert.strictEqual(choices.filter(b=>b.textContent.toLowerCase()==='lat machine').length,1);
  const choice=choices.find(b=>b.textContent.toLowerCase()==='lat machine');
  choice.click();
  window.ViridisOptionPicker=async()=> '27';
  await window.chooseExerciseHistoryWeight();
  const tables=window.document.querySelectorAll('.exercise-history-session');
  assert.strictEqual(tables.length,2);
  assert.strictEqual(tables[0].querySelectorAll('tbody tr').length,2);
  assert.ok(tables[0].textContent.includes('7'));
  assert.ok(!tables[0].textContent.includes('Max'));
  assert.ok(window.document.querySelector('.exercise-history-overview').textContent.includes('Migliore serie a 27 kg'));
  assert.strictEqual(JSON.stringify([window.__bridge.state,window.__bridge.storicoExtra]),before);
});

test('chiudere la tastiera conserva lo scroll anche dopo campi successivi',async()=>{
  const {window}=workoutInputFixture();
  let y=180;
  Object.defineProperty(window,'scrollY',{configurable:true,get:()=>y});
  const positions=[];
  window.scrollTo=options=>positions.push(options.top);
  window.scrollBy=options=>positions.push(options.top+y);
  const inputs=window.document.querySelectorAll('.set-input');
  inputs[0].focus();window.primeQuickKeyboardInput(inputs[0]);
  y=940;
  inputs[1].focus();window.primeQuickKeyboardInput(inputs[1]);
  window.finishQuickKeyboardInput();
  await new Promise(resolve=>setTimeout(resolve,300));
  assert.deepStrictEqual(positions,[],'nessun ritorno al punto di apertura');
  assert.strictEqual(y,940);
  assert.ok(window.document.getElementById('quickNumberBar').hidden);
});

test('scroll tastiera: un nuovo campo sostituisce il movimento e il gesto manuale lo interrompe', () => {
  const window = loadApp();
  const tweens = [];
  window.gsap.ticker = {};
  window.gsap.to = (position, options) => {
    const tween = {position, options, killed:false, kill(){this.killed=true;}};
    tweens.push(tween);
    return tween;
  };
  window.moveQuickKeyboardScroll(200);
  window.moveQuickKeyboardScroll(300);
  assert.strictEqual(tweens[0].killed,true);
  assert.ok(tweens[1].options.duration > tweens[0].options.duration,'più distanza deve avere più tempo');
  assert.ok(tweens[1].options.duration <= .52);
  window.dispatchEvent(new window.Event('touchstart'));
  assert.strictEqual(tweens[1].killed,true);
  let scroll;
  window.scrollTo = options => {scroll=options;};
  window.document.body.classList.add('a11y-reduce-motion');
  window.moveQuickKeyboardScroll(100);
  assert.strictEqual(tweens.length,2);
  assert.strictEqual(scroll.top,100);
  assert.strictEqual(scroll.behavior,'instant');
});

test('tap mobile: focus senza scroll nativo e una sola misura per frame', () => {
  const {window,ex}=workoutInputFixture();
  window.matchMedia=query=>({matches:query==='(pointer:coarse)'});
  const input=window.document.querySelector('.set-input');
  const before=JSON.stringify(ex);
  const frames=new Map();let nextId=0;
  window.requestAnimationFrame=callback=>{frames.set(++nextId,callback);return nextId;};
  window.cancelAnimationFrame=id=>frames.delete(id);
  let focusOptions;
  input.focus=options=>{focusOptions=options;};
  const down=new window.MouseEvent('mousedown',{bubbles:true,cancelable:true});
  input.dispatchEvent(down);
  assert.ok(down.defaultPrevented);
  assert.ok(window.document.getElementById('quickNumberBar').hidden);
  input.click();
  window.scheduleQuickKeyboardReveal();
  assert.strictEqual(focusOptions.preventScroll,true);
  assert.strictEqual(frames.size,1);
  window.resetQuickKeyboardUI();
  assert.strictEqual(frames.size,0);
  assert.strictEqual(JSON.stringify(ex),before);
});

test('Home: etichette Inizia/Riprendi e contesto muscoli senza modificare i dati', () => {
  const window=loadApp();
  const state={title:'Scheda',weeksPerBlock:4,currentWeek:0,currentTrainingDayIdx:0,trainingQueue:[0],completedTrainingDays:[],days:[{name:'Legs day',esercizi:[{nome:'Squat',sets:[[{peso:'40',rip:''}]],weekDone:[false]}]}]};
  window.__bridge.state=state;
  window.renderHome();
  assert.ok(window.document.querySelector('.home-suggested-action').textContent.includes('Inizia'));
  state.days[0].esercizi[0].sets[0][0].rip='8';
  window.__bridge.workoutInProgress=true;
  window.__bridge.activeDayIdx=0;
  const before=JSON.stringify(state);
  window.renderHome();
  assert.ok(window.document.querySelector('.home-suggested-action').textContent.includes('Riprendi'));
  assert.ok(window.document.querySelector('.home-section-note').textContent.includes('settimana 1'));
  assert.strictEqual(JSON.stringify(state),before);
  assert.ok(window.document.querySelector('#settingsModal #appVersion'));
});

test('promemoria carico: singola serie, persistenza backup, nessuna modifica ai carichi', async () => {
  const {window,ex}=workoutInputFixture();
  const before=JSON.stringify(ex.sets);
  window.ViridisToast=()=>{};
  window.ViridisInputDialog=async (message,value,options)=>{
    assert.ok(options.validate('-5'));
    assert.strictEqual(options.validate('42,5'),'');
    assert.strictEqual(options.validate(''),'');
    return '42,5';
  };
  await window.editLoadReminder(0,0,1);
  assert.strictEqual(window.loadReminderList().length,1);
  assert.ok(window.renderLoadReminder(ex,0,0,1).includes('42,5'));
  assert.ok(!window.renderLoadReminder(ex,0,0,0).includes('42,5'));
  assert.strictEqual(JSON.stringify(ex.sets),before);
  const backup=JSON.parse(JSON.stringify(window.buildBackupPayload()));
  assert.ok(window.validateBackup(backup).valid);
  assert.strictEqual(backup.state.loadReminders[0].target,'42,5');
  assert.ok(Object.keys(window.localStorage).some(key=>window.localStorage.getItem(key).includes('"target":"42,5"')));
  window.__bridge.state.currentWeek=1;
  assert.ok(window.renderLoadReminder(ex,0,1,1).includes('Obiettivo: 42,5'));
  window.ViridisOptionPicker=async()=> 'done';
  await window.editLoadReminder(0,1,1);
  assert.strictEqual(window.loadReminderList().length,0);
  assert.strictEqual(JSON.stringify(ex.sets),before);
});

test('promemoria: annullamento, sola lettura e cambio struttura non assegnano alla serie sbagliata', async () => {
  const {window,ex}=workoutInputFixture();window.ViridisToast=()=>{};
  window.ViridisInputDialog=async()=>null;
  await window.editLoadReminder(0,0,0);
  assert.strictEqual(window.loadReminderList().length,0);
  window.ViridisInputDialog=async()=>'';
  await window.editLoadReminder(0,0,0);
  const reminder=window.loadReminderList()[0];
  window.__bridge.state.currentWeek=1;
  ex.sets[1].pop();
  assert.ok(!window.loadReminderBound(reminder,ex,1));
  assert.ok(window.renderUnassignedLoadReminders(ex,0,1).includes('scegli la serie'));
  window.ViridisOptionPicker=async()=> '1';
  await window.reassignLoadReminder(0,1,0);
  assert.ok(window.loadReminderBound(reminder,ex,1));
  assert.strictEqual(reminder.setIndex,1);
  const before=JSON.stringify(window.__bridge.state);
  window.isViewingShared=()=>true;
  await window.editLoadReminder(0,1,1);
  assert.strictEqual(window.renderLoadReminder(ex,0,1,1),'');
  assert.strictEqual(JSON.stringify(window.__bridge.state),before);
});

test('nuovo blocco conserva i promemoria ma richiede riassociazione esplicita', async () => {
  const {window,ex}=workoutInputFixture();window.ViridisToast=()=>{};
  window.ViridisInputDialog=async()=> '45';
  await window.editLoadReminder(0,0,2);
  const texts=['Archivio promemoria','Nuovo blocco'];
  window.ViridisInputDialog=async()=>texts.shift();
  window.ViridisConfirmDialog=async()=>true;
  window.ViridisWeeksPicker=async()=> '2';
  await window.archiveAndReset();
  const next=window.__bridge.state.days[0].esercizi[0];
  const reminder=window.loadReminderList()[0];
  assert.strictEqual(reminder.target,'45');
  assert.ok(reminder.review);
  assert.ok(window.loadReminderMatches(reminder,next));
  assert.ok(!window.loadReminderBound(reminder,next,0));
  assert.ok(next.sets.flat().every(s=>s.peso===''&&s.rip===''));
});

test('confronto mostra peso e ripetizioni precedenti senza modificare i dati',()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0]={peso:'37,5',rip:'8'};
  ex.sets[1][0]={peso:'40',rip:'9'};
  const before=JSON.stringify(ex);
  const cell=window.document.createElement('div');
  cell.className='rip-cell';
  cell.innerHTML='<button></button><span class="rep-comparison" hidden></span>';
  window.showRepComparison(0,1,0,cell.querySelector('button'));
  assert.ok(cell.textContent.includes('37,5 kg × 8 rip'));
  assert.strictEqual(JSON.stringify(ex),before);
  ex.maxEntries=[[{afterSet:0,peso:'30',rip:'6'}],[{afterSet:0,peso:'32',rip:'7'}]];
  let message='';
  window.showQuickToast=text=>{message=text;};
  window.showMaxRepComparison(0,1,0);
  assert.ok(message.includes('30 kg × 6 rip'));
});

test('sospensione conserva posizione e pannello senza riaprire una tastiera chiusa',()=>{
  const {window}=workoutInputFixture();
  const positions=[];
  window.scrollTo=options=>positions.push(options.top);
  Object.defineProperty(window,'scrollY',{configurable:true,value:640});
  window.suspendWorkoutViewport();
  Object.defineProperty(window,'scrollY',{configurable:true,value:0});
  window.resumeWorkoutViewport();
  assert.deepStrictEqual(positions,[640]);
  const bar=window.document.getElementById('quickNumberBar');
  assert.ok(bar.hidden);
  bar.hidden=false;
  window.document.body.classList.add('quick-keyboard-open');
  window.suspendWorkoutViewport();
  window.resumeWorkoutViewport();
  assert.ok(!bar.hidden);
  assert.ok(window.document.body.classList.contains('quick-keyboard-open'));
  window.resumeWorkoutViewport();
  assert.strictEqual(positions.length,2);
});

test('uno swipe sulla scheda non cambia esercizio',()=>{
  const {window,ex}=workoutInputFixture();
  window.__bridge.state.days[0].esercizi.push(JSON.parse(JSON.stringify(ex)));
  window.matchMedia=()=>({matches:true});
  let changes=0;
  window.goToExerciseSlide=()=>changes++;
  const card=window.document.querySelector('.set-row');
  for(const [type,x] of [['touchstart',300],['touchend',40]]){
    const event=new window.Event(type,{bubbles:true});
    Object.defineProperty(event,type==='touchstart'?'touches':'changedTouches',{value:[{clientX:x,clientY:200}]});
    card.dispatchEvent(event);
  }
  assert.strictEqual(changes,0);
});

test('superset e dropset mostrano le prescrizioni senza riempire le ripetizioni registrate',()=>{
  const {window,ex}=workoutInputFixture();
  ex.schema[0]='SUPER SET 2x8-10 1x12-15+MAX+MAX';
  ex.sets[0][2].dropset=true;
  const before=JSON.stringify(ex);
  const html=window.linkedSubRowInputsHtml(ex,0,0,2);
  assert.ok(html.includes('12–15 reps'));
  assert.ok(html.includes('+ MAX + MAX'));
  assert.ok(window.linkedSubRowInputsHtml(ex,0,0,1).includes('8–10 reps'));
  assert.strictEqual(JSON.stringify(ex),before);
});

test('spunta conserva il bersaglio del click e compatta la serie senza perdere dati',()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0]={peso:'40',rip:'10'};
  window.renderActive();
  const button=window.document.querySelector('[data-finish-ex="0"][data-finish-set="0"]');
  const group=button.closest('.set-series-group');
  window.updateSet(0,0,0,'rip','11',undefined,true);
  assert.strictEqual(window.document.querySelector('[data-finish-ex="0"][data-finish-set="0"]'),button);
  button.click();
  assert.ok(group.classList.contains('series-collapsed'));
  assert.strictEqual(button.getAttribute('aria-pressed'),'true');
  assert.ok(group.querySelector('.series-completed-summary').textContent.includes('40 kg × 11'));
  window.renderActive();
  const summary=window.document.querySelector('.series-completed-summary');
  assert.ok(summary,'completamento conservato al rendering');
  summary.click();
  assert.ok(!window.document.querySelector('.series-collapsed'));
  assert.strictEqual(ex.sets[0][0].rip,'11');
  assert.strictEqual(ex.sets[0][0].peso,'40');
});

test('confronto resta disponibile nella serie completata senza riaprirla',()=>{
  const {window,ex}=workoutInputFixture();
  window.__bridge.state.currentWeek=1;
  ex.sets[0][0]={peso:'35',rip:'8'};
  ex.sets[1][0]={peso:'40',rip:'10'};
  window.renderActive();
  window.completeSeriesUI(0,1,0,null);
  const group=window.document.querySelector('.series-collapsed');
  const compare=group.querySelector('.series-completed-comparisons .rep-compare-btn');
  assert.ok(compare);
  compare.click();
  assert.ok(group.querySelector('.series-completed-comparisons .rep-comparison').textContent.includes('35 kg × 8'));
  assert.ok(group.classList.contains('series-collapsed'));
  window.refreshAllSeriesFinishUI();
  assert.strictEqual(group.querySelectorAll('.series-completed-comparisons').length,1);
  group.querySelector('.series-completed-summary').click();
  assert.ok(!group.querySelector('.series-completed-comparisons'));
});

test('spunte conservate al riavvio, riapertura persistente e settimane separate',()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0]={peso:'40',rip:'10'};
  window.completeSeriesUI(0,0,0,null);
  const key='viridis_finished_series_v1';
  const stateCopy=JSON.stringify(window.__bridge.state);
  const reload=loadApp({[key]:window.localStorage.getItem(key)});
  reload.__bridge.state=JSON.parse(stateCopy);reload.__bridge.activeDayIdx=0;
  assert.ok(reload.seriesUIFinished(reload.seriesUIEntries(0,0,0,null)));
  assert.ok(!reload.seriesUIFinished(reload.seriesUIEntries(0,1,0,null)));
  reload.reopenSeriesUI(0,0,0,null);
  const again=loadApp({[key]:reload.localStorage.getItem(key)});
  again.__bridge.state=JSON.parse(stateCopy);again.__bridge.activeDayIdx=0;
  assert.ok(!again.seriesUIFinished(again.seriesUIEntries(0,0,0,null)));
  reload.completeSeriesUI(0,0,0,null);
  reload.__bridge.state.days[0].esercizi[0].sets[0][0].rip='11';
  assert.ok(!reload.seriesUIFinished(reload.seriesUIEntries(0,0,0,null)));
  assert.strictEqual(JSON.parse(reload.localStorage.getItem(key)).length,0);
});

test('spunta serie conferma il campo e chiude la tastiera',async()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0].peso='40';
  window.renderActive();
  const input=window.document.querySelector('[aria-label="Ripetizioni serie 1"]');
  input.focus();
  for(const digit of ['1','2']){
    const key=window.document.querySelector(`[data-quick-key="${digit}"]`);
    key.dispatchEvent(new window.Event('pointerdown',{bubbles:true,cancelable:true}));
    key.click();
  }
  const bar=window.document.getElementById('quickNumberBar');bar.hidden=false;
  const finish=window.document.querySelector('[data-finish-ex="0"][data-finish-set="0"]');
  finish.click();
  assert.ok(!window.seriesUIFinished(window.seriesUIEntries(0,0,0,null)),'il click residuo della tastiera resta bloccato');
  finish.dispatchEvent(new window.Event('pointerdown',{bubbles:true,cancelable:true}));
  finish.click();
  assert.strictEqual(ex.sets[0][0].rip,'12');
  assert.notStrictEqual(window.document.activeElement,input);
  assert.ok(window.seriesUIFinished(window.seriesUIEntries(0,0,0,null)));
  await new Promise(resolve=>setTimeout(resolve,300));
  assert.ok(bar.hidden);
  assert.strictEqual(JSON.parse(window.localStorage.getItem('scheda_wo18_state_v1')).days[0].esercizi[0].sets[0][0].rip,'12');
});

test('conferma finale solo alla spunta e dopo i Max compilati',()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0]={peso:'40',rip:'10'};ex.sets[0][1]={peso:'40',rip:'10'};
  ex.sets[0][2]={peso:'40',rip:''};
  ex.maxEntries=[[{afterSet:2,peso:'30',rip:''}],[]];
  window.completeSeriesUI(0,0,0,null);window.completeSeriesUI(0,0,1,null);
  window.updateSet(0,0,2,'rip','10');
  assert.strictEqual(window.__bridge.weekDoneConfirmTarget,null);
  window.completeSeriesUI(0,0,2,null);
  assert.strictEqual(window.__bridge.weekDoneConfirmTarget,null);
  window.updateMaxEntry(0,0,0,'rip','8');
  assert.strictEqual(window.__bridge.weekDoneConfirmTarget,null);
  window.completeSeriesUI(0,0,2,null);
  assert.ok(window.__bridge.weekDoneConfirmTarget);
  window.closeWeekDoneConfirm(false);
  window.completeSeriesUI(0,0,2,null);
  assert.strictEqual(window.__bridge.weekDoneConfirmTarget,null,'il doppio tocco non ripete la domanda');
});

test('completamento resiste a doppio tocco e ricostruzione dei dati',()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0]={peso:'40',rip:'10'};
  window.completeSeriesUI(0,0,0,null);
  window.completeSeriesUI(0,0,0,null);
  assert.ok(window.seriesUIFinished(window.seriesUIEntries(0,0,0,null)));
  window.__bridge.state=JSON.parse(JSON.stringify(window.__bridge.state));
  window.renderActive();
  assert.ok(window.document.querySelector('.series-completed-summary'));
  window.__bridge.state.days[0].esercizi[0].sets[0][0].rip='11';
  window.refreshSeriesFinishUI(0,0);
  assert.ok(!window.document.querySelector('.series-completed-summary'));
  window.__bridge.state.days[0].esercizi[0].sets[0][0].rip='10';
  assert.ok(!window.seriesUIFinished(window.seriesUIEntries(0,0,0,null)));
});

test('coppia separata resta unita nel riordino e conserva tutte le serie',()=>{
  const {window,ex}=workoutInputFixture();
  const partner=JSON.parse(JSON.stringify(ex));
  const single=JSON.parse(JSON.stringify(ex));single.nome='Singolo';
  ex.nome='Primo esercizio con un nome molto lungo';
  partner.nome='Secondo esercizio con un nome molto lungo';
  ex.linkGroupId=partner.linkGroupId='pair';ex.linkType=partner.linkType='jumpset';
  ex.sets[0]=Array.from({length:10},(_,i)=>({peso:String(40+i),rip:'8'}));
  partner.sets[0]=Array.from({length:10},(_,i)=>({peso:String(20+i),rip:'12'}));
  const day=window.__bridge.state.days[0];day.esercizi=[ex,single,partner];
  assert.strictEqual(JSON.stringify(window.computeExerciseBlocks(day)),'[[0,2],[1]]');
  assert.strictEqual(window.computeDayProgress(day).total,2);
  window.renderActive();
  assert.strictEqual(window.document.querySelectorAll('.current-week-block .series-finish').length,13);
  assert.ok(window.document.querySelector('.linked-hero').textContent.includes(partner.nome));
  assert.ok(window.document.querySelector('.linked-hero .exercise-link-label').textContent.includes('Jump set'));
  const snapshot=JSON.stringify([ex.sets,partner.sets]);
  window.moveExerciseBlock(0,1);
  assert.strictEqual(day.esercizi[0],single);
  assert.strictEqual(day.esercizi[1],ex);
  assert.strictEqual(day.esercizi[2],partner);
  assert.strictEqual(JSON.stringify([ex.sets,partner.sets]),snapshot);
  window.moveExerciseBlock(1,-1);
  assert.strictEqual(day.esercizi[0],ex);
  assert.strictEqual(day.esercizi[1],partner);
  const last=window.document.querySelector('.linked-group .current-week-block [data-finish-set="9"]');
  assert.ok(last);
  window.updateSet(1,0,9,'rip','15',undefined,true);
  assert.strictEqual(partner.sets[0][9].rip,'15');
});

test('completa superset richiede entrambe le serie e non cambia dati o avanzamento',()=>{
  const {window,ex}=workoutInputFixture();
  const partner=JSON.parse(JSON.stringify(ex));
  ex.linkGroupId=partner.linkGroupId='pair';ex.linkType=partner.linkType='superset';
  window.__bridge.state.days[0].esercizi.push(partner);
  ex.sets[0][0]={peso:'40',rip:'10'};
  const before=JSON.stringify(window.__bridge.state,(key,value)=>['uiId','sessionDates'].includes(key)?undefined:value);
  window.completeSeriesUI(0,0,0,1);
  assert.ok(!window.seriesUIFinished(window.seriesUIEntries(0,0,0,1)));
  assert.strictEqual(JSON.stringify(window.__bridge.state,(key,value)=>['uiId','sessionDates'].includes(key)?undefined:value),before);
  partner.sets[0][0]={peso:'20',rip:'12'};
  const filled=JSON.stringify(window.__bridge.state,(key,value)=>['uiId','sessionDates'].includes(key)?undefined:value);
  window.completeSeriesUI(0,0,0,1);
  assert.ok(window.seriesUIFinished(window.seriesUIEntries(0,0,0,1)));
  assert.ok(window.renderSeriesFinish(0,0,0,1).includes('superset completata'));
  assert.strictEqual(JSON.stringify(window.__bridge.state,(key,value)=>['uiId','sessionDates'].includes(key)?undefined:value),filled);
  assert.ok(!window.document.getElementById('workoutRestPanel'),'timer facoltativo disattivato inizialmente');
  partner.sets[0][0].rip='13';
  assert.ok(!window.seriesUIFinished(window.seriesUIEntries(0,0,0,1)));
});
test('dropset comprende tutti i Max e conserva il menu esercizio',()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0]={peso:'40',rip:'10',dropset:true};
  ex.maxEntries=[[{afterSet:0,peso:'30',rip:''}],[]];
  window.completeSeriesUI(0,0,0,null);
  assert.ok(!window.seriesUIFinished(window.seriesUIEntries(0,0,0,null)));
  ex.maxEntries[0][0].rip='8';
  window.completeSeriesUI(0,0,0,null);
  assert.ok(window.renderSeriesFinish(0,0,0,null).includes('dropset completata'));
  window.renderActive();
  assert.ok(window.document.querySelector('[aria-label="Impostazioni esercizio"]'));
});
test('recupero usa un termine assoluto e annuncia la fine una sola volta',async()=>{
  const {window,ex}=workoutInputFixture();
  assert.strictEqual(window.restSecondsFromText("2-3'"),null);
  assert.strictEqual(window.restSecondsFromText("2'"),120);
  assert.strictEqual(window.restSecondsFromText('SUPER SET 90"'),90);
  assert.strictEqual(window.restSecondsFromText('libero'),null);
  let now=100000,signals=0;
  window.Date.now=()=>now;window.playRestSignal=()=>{signals++;};
  ex.recupero[0]='90"';
  await window.startWorkoutRest(0,0);
  assert.strictEqual(window.document.querySelector('.rest-time').textContent,'1:30');
  now+=100000;window.tickWorkoutRest();window.tickWorkoutRest();
  assert.strictEqual(signals,1);
  assert.ok(window.document.querySelector('.rest-status').textContent.includes('terminato'));
  window.adjustWorkoutRest(15);
  assert.strictEqual(window.document.querySelector('.rest-time').textContent,'0:15');
  window.stopWorkoutRest();assert.ok(!window.document.getElementById('workoutRestPanel'));
});
test('errore cloud non appare come sincronizzato e conserva revisione in attesa',async()=>{
  const {window}=workoutInputFixture();
  window.__bridge.syncSession={user:{id:'test'}};
  window.__bridge.supabaseClient={from:()=>({upsert:async()=>({error:{message:'offline'}})})};
  window.saveState();await window.flushCloudPush();
  assert.ok(window.__bridge.syncLocalRevision>window.__bridge.syncConfirmedRevision);
  assert.ok(window.workoutSaveStatus().includes('in attesa'));
  window.__bridge.supabaseClient={from:()=>({upsert:async()=>({error:null})})};
  window.saveState();await window.flushCloudPush();
  assert.ok(window.workoutSaveStatus().includes('· sincronizzato'));
});
test('rimandare un promemoria conserva obiettivo e riferimento della serie',async()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0]={peso:'40',rip:'12'};
  window.ViridisInputDialog=async()=> '42,5';
  await window.editLoadReminder(0,0,0);
  assert.strictEqual(window.loadReminderList()[0].sourceReps,'12');
  const before=JSON.stringify(window.__bridge.state);
  window.ViridisOptionPicker=async()=> 'defer';
  await window.editLoadReminder(0,0,0);
  assert.strictEqual(JSON.stringify(window.__bridge.state),before);
});

test('ULTIMA STRIPPING appare soltanto alla fine del gruppo di serie',()=>{
  const window=loadApp();
  for(const schema of ['3X8-10   ULTIMA STRIPPING','3x8-10 (ultima stripping)','3×8–10\nULTIMA STRIPPING']){
    for(let i=0;i<3;i++){
      const p=window.getSetPrescription(schema,i);
      assert.strictEqual(p.target,'8–10 reps');
      assert.strictEqual(p.extras.toUpperCase(),i===2?'STRIPPING':'');
    }
  }
  assert.strictEqual(window.getSetPrescription('2X6-8 3X8-10 ULTIMA STRIPPING',3).extras,'');
  assert.strictEqual(window.getSetPrescription('2X6-8 3X8-10 ULTIMA STRIPPING',4).extras,'STRIPPING');
  assert.strictEqual(window.getSetPrescription('3X8-10+MAX ULTIMA STRIPPING',2).extras,'+ MAX · STRIPPING');
});

test('ramping non assegna il back-off alla prima serie e la nota vuota resta richiusa',()=>{
  const {window,ex}=workoutInputFixture();
  const schema='RAMPING TO 6 FAI TOP SET + 1XMAX BACK OFF 20%';
  for(let i=0;i<4;i++)assert.strictEqual(window.getSetPrescription(schema,i).target,'');
  ex.schema[0]=schema;
  window.renderActive();
  const note=window.document.querySelector('.exercise-note-disclosure');
  assert.ok(note&&!note.open);
  const group=window.document.querySelector('.set-series-group');
  assert.ok(group.querySelector('.set-series-heading .series-finish.compact'));
  assert.ok(group.querySelector('.kg-cell > .load-reminder-inline'));
  assert.strictEqual(group.querySelectorAll('.kg-wrap > .stepper').length,2);
  assert.ok(!group.querySelector('.set-series-heading .load-reminder-inline'));
  assert.ok(!group.querySelector('.load-reminder-chip'));
  ex.commento='Pausa in basso';window.renderActive();
  assert.ok(window.document.querySelector('.exercise-note-disclosure').open);
  assert.ok(window.document.querySelector('.week-plan-schema').textContent.includes(schema));
});

test('riga vuota si elimina senza avviso per dati in altre serie, Max compilati restano protetti',async()=>{
  const {window,ex}=workoutInputFixture();
  ex.sets[0][0]={peso:'40',rip:'10'};
  let confirmations=0;
  window.ViridisConfirmDialog=async()=>{confirmations++;return false;};
  await window.removeSet(0,0);
  assert.strictEqual(confirmations,0);
  assert.strictEqual(ex.sets[0].length,2);
  assert.strictEqual(ex.sets[0][0].rip,'10');
  ex.maxEntries=[[{afterSet:1,peso:'30',rip:'8'}],[]];
  await window.removeSet(0,0);
  assert.strictEqual(confirmations,1);
  assert.strictEqual(ex.sets[0].length,2);
  assert.strictEqual(ex.maxEntries[0][0].rip,'8');
  ex.maxEntries[0].unshift({afterSet:0,peso:'20',rip:'12'});
  window.ViridisConfirmDialog=async()=>true;
  await window.removeSet(0,0);
  assert.strictEqual(ex.sets[0].length,1);
  assert.strictEqual(ex.maxEntries[0].length,1);
  assert.strictEqual(ex.maxEntries[0][0].afterSet,0);
  assert.strictEqual(ex.maxEntries[0][0].rip,'12');
});
test('cambio tab Home Allenamento e Progressi riparte in cima',()=>{
  const {window}=workoutInputFixture();
  window.gsap=undefined;
  window.document.getElementById('viewHome').style.display='none';
  window.document.getElementById('viewHist').style.display='none';
  let y=650;
  Object.defineProperty(window,'scrollY',{get:()=>y});
  window.scrollTo=options=>{y=options.top;};
  window.showView('home');assert.strictEqual(y,0);
  y=150;window.showView('hist');assert.strictEqual(y,0);
  y=320;window.showView('active');assert.strictEqual(y,0);
  y=650;window.showView('active');assert.strictEqual(y,650,'stessa tab: nessuno spostamento');
  window.showView('home');assert.strictEqual(y,0);
  y=150;window.showView('hist');assert.strictEqual(y,0);
});

test('sheet esercizio ripristina focus e scorrimento con X, Escape e swipe',()=>{
  const {window}=workoutInputFixture();
  window.renderActive();
  const button=window.document.querySelector('[aria-label="Opzioni esercizio"]');
  button.focus();
  const before=JSON.stringify(window.__bridge.state);
  for(const method of ['close','escape','swipe','outside']){
    button.click();
    const overlay=window.document.getElementById('exContextMenu');
    assert.ok(overlay.querySelector('[role="dialog"]'));
    assert.strictEqual(window.document.body.style.overflow,'hidden');
    if(method==='close')overlay.querySelector('.ex-sheet-close').click();
    if(method==='outside')overlay.click();
    if(method==='escape')window.document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    if(method==='swipe'){
      const grip=overlay.querySelector('.ex-sheet-grip');
      grip.dispatchEvent(new window.MouseEvent('pointerdown',{clientY:20}));
      grip.dispatchEvent(new window.MouseEvent('pointerup',{clientY:90}));
    }
    assert.ok(!window.document.getElementById('exContextMenu'));
    assert.strictEqual(window.document.body.style.overflow,'');
    assert.strictEqual(window.document.activeElement,button);
    assert.strictEqual(JSON.stringify(window.__bridge.state),before);
  }
});

test('tap rapido sul campo rip dopo un tasto della tastiera rapida non viene inghiottito', () => {
  const window = loadApp();
  // Simula iPhone: tastiera touch.
  window.matchMedia = (q) => ({ matches: String(q).includes('pointer:coarse'), media: q, addEventListener(){}, removeEventListener(){} });
  window.__bridge.state = {
    weeksPerBlock: 4, currentWeek: 0,
    days: [{ name: 'PUSH DAY', esercizi: [{
      nome: 'Alzate laterali', recupero: ['60s','60s','60s','60s'], schema: ['','','',''],
      weekDone: [false,false,false,false], weekSkipped: [false,false,false,false],
      sets: [[{ peso: '9', rip: '' }], [], [], []],
    }] }],
  };
  window.__bridge.activeDayIdx = 0;
  window.__bridge.activeExerciseIdx = 0;
  window.__bridge.collapsedMap = {};
  window.renderActive();
  window.document.getElementById('viewActive').style.display = '';
  const doc = window.document;
  const tap = (el) => {
    const ev = (type) => new window.Event(type, { bubbles: true, cancelable: true });
    el.dispatchEvent(ev('pointerdown'));
    el.dispatchEvent(ev('touchstart'));
    el.dispatchEvent(ev('mousedown'));
    el.dispatchEvent(ev('mouseup'));
    el.dispatchEvent(ev('click'));
  };
  const peso = doc.querySelector('.kg-cell input.set-input');
  const rip = doc.querySelector('.rip-cell input.set-input');
  const bar = doc.getElementById('quickNumberBar');
  tap(peso);
  assert.strictEqual(doc.activeElement, peso, 'il tap sul peso deve mettere il focus sul peso');
  assert.strictEqual(bar.hidden, false, 'la tastiera rapida deve aprirsi sul peso');
  // Tasto della tastiera rapida: da qui parte la soppressione click di 600 ms.
  doc.querySelector('#quickNumberBar [data-quick-key="1"]')
    .dispatchEvent(new window.Event('pointerdown', { bubbles: true, cancelable: true }));
  // Subito dopo (entro 600 ms) l'utente tocca il campo rip della stessa serie.
  tap(rip);
  assert.strictEqual(doc.activeElement, rip, 'BUG: il tap sul campo rip entro 600 ms da un tasto della tastiera veniva inghiottito (focus fermo sul peso, tastiera da riaprire)');
  assert.strictEqual(bar.hidden, false, 'la tastiera rapida deve restare aperta sul campo rip');
});


test('giorno con serie placeholder e confronto settimana precedente si apre (bug quinto giorno)', () => {
  const window = loadApp();
  window.__bridge.state = {
    title:'WO test', weeksPerBlock:4, currentWeek:2, completedWeeks:[0,1],
    completedTrainingDays:[0], trainingQueue:[1], currentTrainingDayIdx:1,
    days:[
      { name:'PUSH DAY', esercizi:[{ nome:'Ex A', recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[true,true,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'10',rip:'10'}],[{peso:'10',rip:'10'}],[{peso:'10',rip:'9'}],[]] }] },
      { name:'LOWER DAY', esercizi:[
        { nome:'Leg extention', recupero:['','','',''], schema:['','1x8-10','1x8-10','1x8-10'], weekDone:[false,true,false,false], weekSkipped:[true,false,false,false],
          sets:[[],[{peso:'79',rip:'8'},{peso:'73',rip:'11'},{peso:'66',rip:'15'}],[{peso:'79',rip:'9'}],[]], maxEntries:[[],[],[],[]] },
        { nome:'Leg curl', recupero:['','','',''], schema:['','','1x8-10','1x8-10'], weekDone:[false,true,false,false], weekSkipped:[false,false,false,false],
          sets:[[],[{peso:'63',rip:'8'},{peso:'57',rip:'10'}],[],[]], maxEntries:[[],[],[],[]] }
      ] }
    ]
  };
  window.__bridge.activeDayIdx = 0;
  window.__bridge.collapsedMap = {};
  window.selectDay(1);
  const html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Leg extention') && html.includes('Leg curl'), 'il quinto giorno deve aprirsi con i suoi esercizi');
  assert.ok(html.includes('Confronta'), 'il confronto con la settimana precedente deve restare visibile anche sulle righe placeholder');
  assert.ok(!html.includes('non si è aperto'), 'non deve finire nel fallback');
  window.selectDay(0);
  assert.strictEqual(window.__bridge.activeDayIdx, 0, 'deve poter tornare a un altro giorno');
});

test('un giorno corrotto non blocca app: fallback con salto ad altro giorno, Home e Progressi', async () => {
  const window = loadApp();
  const mkDay = (name, exName) => ({ name, esercizi:[{ nome:exName, recupero:['60s','60s','60s','60s'], schema:['','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'10',rip:'10'}],[],[],[]] }] });
  window.__bridge.state = {
    title:'WO test', weeksPerBlock:4, currentWeek:0, completedWeeks:[],
    completedTrainingDays:[], trainingQueue:[1], currentTrainingDayIdx:1,
    days:[mkDay('PUSH DAY','Ex A'), mkDay('PULL DAY','Ex B'), mkDay('LEGS DAY','Squat')]
  };
  window.__bridge.collapsedMap = {};
  Object.defineProperty(window.__bridge.state.days[1].esercizi[0], 'nome', { get(){ throw new Error('dato corrotto sintetico'); } });
  window.selectDay(1);
  let html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('non si è aperto'), 'il giorno corrotto deve mostrare il fallback, non una schermata vuota');
  assert.ok(html.includes('Apri LEGS DAY') && html.includes('Torna alla Home'), 'il fallback deve permettere di saltare il giorno');
  window.selectDay(2);
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Squat'), 'dopo il giorno corrotto un altro allenamento deve aprirsi davvero');
  window.showHome();
  await new Promise(r=>setTimeout(r,200));
  assert.notStrictEqual(window.document.getElementById('viewHome').style.display, 'none', 'Home deve restare raggiungibile');
  window.showView('hist');
  await new Promise(r=>setTimeout(r,200));
  assert.notStrictEqual(window.document.getElementById('viewHist').style.display, 'none', 'Progressi deve restare raggiungibile');
});

test('nuovo flusso: panoramica, esecuzione serie corrente grande, reps per singola serie, niente recupero', () => {
  const window = loadApp();
  window.__bridge.flowScreen = 'overview';
  window.__bridge.activeDayIdx = 0;
  const sets = Array.from({length:8},()=>({peso:'',rip:''}));
  window.__bridge.state = { weeksPerBlock:4, currentWeek:0, title:'WO test', days:[{ name:'PUSH DAY', esercizi:[
    { nome:'Crunch al cavo', recupero:['60s','','',''], schema:['1x8-20 1x8-15 1x10-12 1x12-15 1x15-20 1x15-20 1x12-15 1x20-25','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[sets,[],[],[]] },
    { nome:'Pecfly', linkGroupId:'g1', linkType:'superset', recupero:['','','',''], schema:['4x10-12','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[Array.from({length:4},()=>({peso:'',rip:''})),[],[],[]] },
    { nome:'Push down', linkGroupId:'g1', linkType:'superset', recupero:['','','',''], schema:['4x12-15','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[Array.from({length:4},()=>({peso:'',rip:''})),[],[],[]] }
  ]}]};
  window.renderActive();
  let html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('flow-ov-row') && html.includes('Da iniziare'), 'panoramica con stati');
  assert.ok(html.includes('Pecfly + Push down'), 'coppia unita in panoramica');
  window.flowOpenExercise(0);
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Obiettivo serie 1') && html.includes('8–20 reps'), 'obiettivo reps della singola serie');
  assert.ok(html.includes('ob. 8–15 reps'), 'serie 2 obiettivo diverso');
  assert.ok(!/recupero|timer/i.test(html), 'niente recupero/timer');
  assert.strictEqual(window.document.querySelectorAll('.flow-set.small').length, 7, '8 serie: 1 grande + 7 piccole');
  window.updateSet(0,0,0,'peso','40'); window.updateSet(0,0,0,'rip','12');
  window.flowCompleteSet(0,0,0);
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('40 kg × 12'), 'serie fatta piccola con valori');
  assert.ok(html.includes('Obiettivo serie 2'), 'prossima serie grande');
  window.flowOpenExercise(1);
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Ora fai: Pecfly (A1)'), 'superset alternato A1');
  window.updateSet(1,0,0,'peso','45'); window.updateSet(1,0,0,'rip','12');
  window.flowCompleteSet(1,0,0);
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Ora fai: Push down (B1)'), 'dopo A1 tocca B1');
  assert.strictEqual(window.__bridge.state.days[0].esercizi[2].sets[0][0].rip, '', 'dati salvati per esercizio singolo');
});

test('nuovo flusso: ultima volta solo kg, Confronta nella card, selettore settimana', () => {
  const window = loadApp();
  window.__bridge.flowScreen = 'overview';
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = { weeksPerBlock:4, currentWeek:1, title:'WO test', days:[{ name:'PUSH DAY', esercizi:[
    { nome:'Crunch al cavo', recupero:['60s','60s','',''], schema:['3x8-20','3x8-20','',''], weekDone:[true,false,false,false], weekSkipped:[false,false,false,false],
      sets:[[{peso:'40',rip:'12'},{peso:'42,5',rip:'10'},{peso:'45',rip:'8'}],
            [{peso:'',rip:''},{peso:'',rip:''},{peso:'',rip:''}],[],[]] }
  ]}]};
  window.flowOpenExercise(0);
  let html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Ultima volta') && html.includes('40 kg'), 'ultima volta solo kg serie 1');
  assert.ok(!html.includes('40 kg × 12'), 'reps precedenti non visibili senza Confronta');
  assert.ok(html.includes('>Confronta<'), 'tasto Confronta nella card serie corrente');
  assert.ok(html.includes('ult. 42,5 kg') && !html.includes('ult. 42,5×10'), 'serie piccole solo kg precedente');
  window.flowToggleCompare('0:1:0');
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('40 kg × 12 rip'), 'confronto completo solo su click');
  window.flowToggleCompare('0:1:0');
  window.flowFillPrevious(0,1,0);
  const s = window.__bridge.state.days[0].esercizi[0].sets[1][0];
  assert.strictEqual(s.peso, '40', 'tocco riempie i kg');
  assert.strictEqual(s.rip, '', 'tocco NON riempie le reps');
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('value="40"'), 'kg riempito a schermo');
  window.updateSet(0,1,0,'rip','12');
  window.flowCompleteSet(0,1,0);
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('42,5 kg') && !html.includes('42,5 kg × 10'), 'serie 2 grande solo kg precedente');
  window.flowGoOverview();
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('flow-week-sel') && html.includes('S1') && html.includes('🔒 S3'), 'selettore settimana con future bloccate');
  window.flowSelectWeek(0);
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Settimana 1 · passata'), 'settimana passata consultabile');
  window.flowSelectWeek(2);
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Settimana 1 · passata'), 'settimana futura bloccata, non selezionata');
});


test('nuovo flusso: matita modifica nome/serie/reps, tre puntini impostazioni', () => {
  const window = loadApp();
  window.__bridge.flowScreen = 'overview';
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = { weeksPerBlock:4, currentWeek:0, title:'WO test', days:[{ name:'PUSH DAY', esercizi:[
    { nome:'Crunch al cavo', recupero:['60s','','',''], schema:['3x8-20','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false],
      sets:[[{peso:'',rip:''},{peso:'',rip:''},{peso:'',rip:''}],[],[],[]] }
  ]}]};
  window.flowOpenExercise(0);
  let html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('class="flow-back"') && html.includes('aria-label="Torna alla lista esercizi">←</button>') && !html.includes('← Panoramica'), 'in alto solo freccia indietro');
  assert.strictEqual(typeof window.flowBindSwipeBack, 'function', 'swipe indietro presente');
  const fsSwipe = require('fs'), pathSwipe = require('path');
  const flowSrc = fsSwipe.readFileSync(pathSwipe.join(__dirname,'..','js','workout-flow.js'),'utf8');
  assert.ok(flowSrc.includes("querySelector('#viewActive > section.flow-exec')"), 'swipe agganciato alla sezione esercizio, non al body (schermo nero)');
  assert.ok(!flowSrc.includes("querySelector('.flow-exec')"), 'niente selettore generico .flow-exec che prende il body');
  assert.ok(html.includes('aria-label="Modifica esercizio"') && html.includes('flowOpenEditExercise(0,0)'), 'matita apre modifica');
  assert.ok(html.includes('aria-label="Impostazioni esercizio"') && html.includes('openExerciseContextMenu(0,'), 'tre puntini accanto aprono impostazioni');
  window.flowOpenEditExercise(0,0);
  const sheet = window.document.getElementById('flowEditExercise');
  assert.ok(sheet, 'foglio modifica aperto subito');
  assert.ok(sheet.textContent.includes('Nome esercizio') && sheet.textContent.includes('Serie e ripetizioni obiettivo'), 'nome e serie/reps modificabili');
  assert.strictEqual(sheet.querySelector('input').value, 'Crunch al cavo');
  assert.strictEqual(sheet.querySelector('textarea').value, '3x8-20');
  window.updateName(0,'Crunch nuovo'); window.updateMeta(0,'schema',0,'4x10-12');
  assert.strictEqual(window.__bridge.state.days[0].esercizi[0].nome, 'Crunch nuovo');
  assert.strictEqual(window.__bridge.state.days[0].esercizi[0].schema[0], '4x10-12');
  window.flowCloseEditExercise();
  assert.strictEqual(window.document.getElementById('flowEditExercise'), null);
  window.openExerciseContextMenu(0,'Crunch nuovo',0);
  const menu = window.document.getElementById('exContextMenu');
  ['Unisci esercizio','Storico e grafico','Calcola dischi','Condividi esercizio','Elimina esercizio','Aggiungi serie Max'].forEach(t=>assert.ok(menu.textContent.includes(t), t+' nei tre puntini'));
  assert.ok(!menu.textContent.includes('Modifica esercizio'), 'niente doppione modifica nei tre puntini');
  window.closeExerciseContextMenu();
});


test('zoom disabilitato e settimana futura solo con doppio tocco + conferma', async () => {
  const fs2 = require('fs'), path2 = require('path');
  const indexHtml = fs2.readFileSync(path2.join(__dirname,'..','index.html'),'utf8');
  assert.ok(indexHtml.includes('maximum-scale=1') && indexHtml.includes('user-scalable=no'), 'meta viewport senza zoom');
  const window = loadApp();
  window.__bridge.flowScreen = 'overview';
  window.__bridge.activeDayIdx = 0;
  window.__bridge.state = { weeksPerBlock:4, currentWeek:0, title:'WO test', days:[{ name:'PUSH DAY', esercizi:[
    { nome:'Crunch al cavo', recupero:['60s','','',''], schema:['3x8-20','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false],
      sets:[[{peso:'',rip:''}],[],[],[]] }
  ]}]};
  window.renderActive();
  let html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(!html.includes('ondblclick'), 'niente ondblclick: iOS non lo manda al tocco');
  window.flowSelectWeek(1); // singolo tocco: resta fuori, toast visibile
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Settimana 1 ·') && !html.includes('futura · modifiche'), 'singolo tocco bloccato');
  assert.strictEqual(window.document.querySelectorAll('.viridis-toast').length, 1, 'un solo toast');
  window.ViridisToast('x'); window.ViridisToast('y'); window.ViridisToast('z');
  assert.strictEqual(window.document.querySelectorAll('.viridis-toast').length, 1, 'toast non accumulato');
  await new Promise(r=>setTimeout(r,2800));
  assert.strictEqual(window.document.querySelectorAll('.viridis-toast').length, 0, 'toast sparisce da solo');
  window.flowSelectWeek(1); // primo tocco del doppio tocco
  window.flowSelectWeek(1); // secondo tocco entro 600ms: chiede conferma
  const p = Promise.resolve();
  await new Promise(r=>setTimeout(r,50));
  const dlg = window.document.body.innerHTML;
  assert.ok(dlg.includes('Settimana futura') && dlg.includes('Entra e modifica'), 'notifica/conferma settimana futura');
  const btns=[...window.document.querySelectorAll('button')];
  const accept=btns.find(b=>b.textContent.trim()==='Entra e modifica');
  assert.ok(accept,'tasto conferma presente'); accept.click();
  await p; await new Promise(r=>setTimeout(r,350));
  html = window.document.getElementById('viewActive').innerHTML;
  assert.ok(html.includes('Settimana 2 · futura · modifiche'), 'dopo conferma entra nella settimana futura');
});

(async () => {
  let passed = 0, failed = 0;
  for(const t of tests){
    try{
      await t.fn();
      passed++;
      console.log('  ok - ' + t.name);
    }catch(err){
      failed++;
      console.log('  FAIL - ' + t.name);
      console.log('    ' + (err && err.message ? err.message : err));
    }
  }
  console.log('\n' + passed + ' passati, ' + failed + ' falliti su ' + tests.length);
  process.exit(failed > 0 ? 1 : 0);
})();

test('selettore giorni: tutti e 5 i giorni, CSS flusso scopato alla sezione non al body', () => {
  const window = loadApp();
  const mkDay = (name) => ({ name, esercizi:[{ nome:'Ex '+name, recupero:['60s','','',''], schema:['3x8-12','','',''], weekDone:[false,false,false,false], weekSkipped:[false,false,false,false], sets:[[{peso:'',rip:''}],[],[],[]] }] });
  window.__bridge.state = { title:'WO23', weeksPerBlock:4, currentWeek:1, completedWeeks:[0], completedTrainingDays:[], trainingQueue:[0,1,2,3,4], currentTrainingDayIdx:0,
    days:['PUSH DAY','PULL DAY','LEGS DAY','UPPER DAY','LOWER DAY'].map(mkDay) };
  window.__bridge.activeDayIdx = 0;
  window.renderDayTabs();
  const btns = [...window.document.querySelectorAll('#dayTabsActive .day-btn')].map(b=>b.textContent.trim());
  assert.deepStrictEqual(btns, ['PUSH DAY','PULL DAY','LEGS DAY','UPPER DAY','LOWER DAY'], 'picker con tutti e 5 i giorni');
  for(let i=0;i<5;i++){ window.selectDay(i); assert.strictEqual(window.__bridge.activeDayIdx, i, 'giorno '+(i+1)+' selezionabile'); }
  const fsCss = require('fs'), pathCss = require('path');
  const flowCss = fsCss.readFileSync(pathCss.join(__dirname,'..','css','workout-flow.css'),'utf8');
  assert.ok(flowCss.includes('section.flow-overview,section.flow-exec{display:flex'), 'layout flusso solo sulla sezione');
  assert.ok(!/(^|\n)\.flow-overview,\.flow-exec\{/.test(flowCss), 'niente .flow-overview generico: matchava body.flow-overview rendendolo flex e schiacciando lo spacer sotto la topbar (si vedevano solo 3 giorni)');
  assert.ok(!/(^|\n)\.flow-overview\{height:/.test(flowCss) && !/(^|\n)\.flow-exec\{height:/.test(flowCss), 'altezze flusso solo sulla sezione');
});
