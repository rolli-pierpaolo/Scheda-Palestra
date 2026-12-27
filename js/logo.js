// Logo Viridis: palla di metallo liquido verde fluo -> gocce a cerchio -> V asimmetrica.
// I pezzi sono gli stessi dall'inizio alla fine: si fondono (filtro gooey) e restano in V.
const ViridisLogo = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  let lastPlayedAt = 0;

  function markSvg(idSuffix){
    return `<svg class="viridis-logo-mark" viewBox="0 0 120 104" aria-hidden="true" focusable="false">
      <defs><linearGradient id="viridisMarkGrad-${idSuffix}" x1="-40" y1="0" x2="80" y2="104" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#24450f"/><stop offset=".3" stop-color="#8ee63a"/>
        <stop offset=".47" stop-color="#ffffff"/><stop offset=".63" stop-color="#c9ff8a"/>
        <stop offset=".85" stop-color="#4d8f1c"/><stop offset="1" stop-color="#eaffd0"/>
        <animate attributeName="x1" dur="3s" repeatCount="indefinite" values="-60;30;-60"/>
        <animate attributeName="x2" dur="3s" repeatCount="indefinite" values="60;150;60"/>
      </linearGradient></defs>
      <path d="M28 30 L60 92 L104 10" fill="none" stroke="url(#viridisMarkGrad-${idSuffix})" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  function reducedMotion(){
    return document.body.classList.contains('a11y-reduce-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function mountHome(container){
    if(!container) return;
    container.innerHTML = `
      <svg class="viridis-logo-home-svg" viewBox="0 0 240 170" role="img" aria-label="Logo Viridis">
        <defs>
          <filter id="viridisGoo" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur"/>
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -14" result="goo"/>
            <feColorMatrix in="goo" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/>
          </filter>
          <linearGradient id="viridisLiquid" gradientUnits="userSpaceOnUse" x1="-60" y1="0" x2="180" y2="170">
            <stop offset="0" stop-color="#24450f"/><stop offset=".3" stop-color="#8ee63a"/>
            <stop offset=".47" stop-color="#ffffff"/><stop offset=".63" stop-color="#c9ff8a"/>
            <stop offset=".85" stop-color="#4d8f1c"/><stop offset="1" stop-color="#eaffd0"/>
            <animate attributeName="x1" dur="3s" repeatCount="indefinite" values="-90;60;-90"/>
            <animate attributeName="x2" dur="3s" repeatCount="indefinite" values="150;300;150"/>
          </linearGradient>
          <mask id="viridisGooMask"><g class="viridis-logo-pieces" filter="url(#viridisGoo)" fill="#fff"><circle class="viridis-logo-core" cx="120" cy="86" r="36"/></g></mask>
        </defs>
        <rect x="-40" y="-30" width="320" height="230" fill="url(#viridisLiquid)" mask="url(#viridisGooMask)"/>
      </svg>
      <div class="viridis-logo-word">Viridis</div>`;

    const group = container.querySelector('.viridis-logo-pieces');
    const core = container.querySelector('.viridis-logo-core');
    const word = container.querySelector('.viridis-logo-word');
    const clamp = v => Math.max(0, Math.min(1, v));
    const lerp = (a,b,t) => a + (b-a)*t;
    const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
    // Geometria V verificata: A(62,42) -> B(108,122) braccio corto; B -> C(178,24) braccio lungo.
    const A={x:62,y:42}, B={x:108,y:122}, C={x:178,y:24};
    const on=(p,q,t)=>({x:lerp(p.x,q.x,t),y:lerp(p.y,q.y,t)});
    const ang=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI+90;
    // Gocce disposte a cerchio, in ordine lungo la V cosi' i percorsi non si incrociano.
    const specs=[
      {s:[66,41],  f:on(A,B,.02), a:ang(A,B), len:26},
      {s:[50,86],  f:on(A,B,.30), a:ang(A,B), len:28},
      {s:[66,131], f:on(A,B,.60), a:ang(A,B), len:28},
      {s:[102,154],f:on(A,B,.88), a:ang(A,B), len:26},
      {s:[144,152],f:on(B,C,.14), a:ang(B,C), len:30},
      {s:[177,126],f:on(B,C,.38), a:ang(B,C), len:32},
      {s:[190,86], f:on(B,C,.62), a:ang(B,C), len:32},
      {s:[177,46], f:on(B,C,.84), a:ang(B,C), len:30},
      {s:[144,20], f:on(B,C,1.0), a:ang(B,C), len:26},
    ];
    const pieces = specs.map(p=>{
      const e=document.createElementNS(NS,'ellipse');
      group.appendChild(e);
      return {...p,e};
    });

    function render(t){
      const split=ease(clamp(t/.28));          // palla -> cerchio
      const toV=ease(clamp((t-.42)/.58));      // cerchio -> V (con pausa sul cerchio)
      core.setAttribute('r', Math.max(0, lerp(36,0,split)));
      pieces.forEach(p=>{
        const circleX=lerp(120,p.s[0],split), circleY=lerp(86,p.s[1],split);
        const cx=lerp(circleX,p.f.x,toV), cy=lerp(circleY,p.f.y,toV);
        const rx=lerp(lerp(10,15,split),12.5,toV);
        const ry=lerp(lerp(10,15,split),p.len,toV);
        const a=lerp(0,p.a,toV);
        p.e.setAttribute('cx',0); p.e.setAttribute('cy',0);
        p.e.setAttribute('rx',rx); p.e.setAttribute('ry',ry);
        p.e.setAttribute('transform',`translate(${cx} ${cy}) rotate(${a})`);
      });
      const w=clamp(t/.16); // scritta subito visibile, non a fine animazione
      word.style.opacity=w;
      word.style.transform=`translateY(${(1-w)*10}px)`;
      word.style.letterSpacing=(.32-.18*w)+'em';
    }

    const now = Date.now();
    if(reducedMotion() || now - lastPlayedAt < 30000){
      render(1);
      return;
    }
    lastPlayedAt = now;
    const duration = 2200;
    const start = performance.now();
    render(0); // primo frame immediato, logo visibile subito
    (function frame(ts){
      if(!container.isConnected) return;
      const t = clamp((ts-start)/duration);
      render(t);
      if(t<1) requestAnimationFrame(frame);
    })(start);
  }

  return { markSvg, mountHome };
})();

document.addEventListener('DOMContentLoaded', () => {
  const slot = document.getElementById('topbarLogo');
  if(slot && !slot.innerHTML) slot.innerHTML = ViridisLogo.markSvg('topbar');
});
