// Fondo de la portada: un anillo naranja desenfocado que giran y "respiran".
// Por rendimiento no se anima el SVG en la página: cada pieza (arco de barras y
// arco sólido) se dibuja UNA vez, ya desenfocada, en una imagen pequeña, y luego
// un único <canvas> a media resolución solo la gira y la escala. Como todo es
// borroso, la media resolución no se nota y el coste por fotograma es mínimo.
// Se para cuando la portada no se ve, en pestañas de fondo y con «reducir movimiento».
(() => {
  const lienzo = document.querySelector('.fondo-optico');
  if (!lienzo) return;
  const portada = lienzo.parentElement;
  const ctx = lienzo.getContext('2d');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CALIDAD = 0.5;   // píxeles del canvas por píxel CSS
  const LADO = 512;      // resolución de cada pieza pregenerada
  const MARGEN = 60;     // margen del dibujo para que el halo no se corte

  // ---------- Piezas en SVG (geometría sobre un círculo de 1000 unidades) ----------
  function svgDial(color, desenfoque) {
    let barras = '';
    for (let i = 0; i < 27; i++) {
      const u = i / 26;
      const op = Math.sin(Math.PI * u) ** 1.6;   // se desvanecen hacia los extremos
      barras += `<rect x="489" y="50" width="22" height="78" rx="7" opacity="${op.toFixed(2)}" transform="rotate(${(-75 + u * 150).toFixed(1)} 500 500)"/>`;
    }
    return envolver(`<g fill="${color}" filter="url(#b)">${barras}</g>`, desenfoque);
  }
  function svgArco(color, desenfoque) {
    const r = 411, p = a => [500 + r * Math.cos(a * Math.PI / 180), 500 + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(15), [x1, y1] = p(165);
    return envolver(
      `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="89" y1="0" x2="911" y2="0"><stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset=".32" stop-color="${color}"/><stop offset=".68" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>` +
      `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="url(#g)" stroke-width="52" stroke-linecap="round" filter="url(#b)"/>`,
      desenfoque);
  }
  const envolver = (dentro, desenfoque) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}" viewBox="${-MARGEN} ${-MARGEN} ${1000 + 2 * MARGEN} ${1000 + 2 * MARGEN}">` +
    `<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${desenfoque}"/></filter>${dentro}</svg>`;

  async function pieza(svg) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = LADO;
    c.getContext('2d').drawImage(img, 0, 0, LADO, LADO);
    return c;
  }

  // ---------- Anillos: tamaño, sitio, giro y respiración ----------
  // vueltas en segundos (negativo = al revés); respiración: periodo y desfase
  const ANILLOS = [
    { id: 'cerca', color: '#f95722', desenfoque: 13, dial: 42, arco: -54, periodo: 30, desfase: 0 }
  ];
  function colocar(w, h) {
    const movil = innerWidth <= 900;
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    if (movil) {
      const d = clamp(w * 1.18, 380, 640);
      return { cerca: { x: w - 0.12 * d, y: h * 0.5, d, op: [0.45, 0.56] } };
    }
    const d = clamp(innerHeight * 0.92, 440, 1040);
    return { cerca: { x: w - 0.26 * d, y: h / 2 + 0.04 * d, d, op: [0.68, 0.8] } };
  }

  let w = 0, h = 0, sitio = null;
  function medir() {
    w = portada.clientWidth; h = portada.clientHeight;
    lienzo.width = Math.round(w * CALIDAD);
    lienzo.height = Math.round(h * CALIDAD);
    sitio = colocar(w, h);
  }

  function pintar(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    ctx.scale(CALIDAD, CALIDAD);
    for (const a of ANILLOS) {
      const s = sitio[a.id];
      const fase = 0.5 - 0.5 * Math.cos((2 * Math.PI * (t - a.desfase)) / a.periodo);
      const escala = 0.97 + 0.07 * fase;
      const lado = s.d * escala * (1000 + 2 * MARGEN) / 1000;
      ctx.globalAlpha = s.op[0] + (s.op[1] - s.op[0]) * fase;
      for (const [img, vuelta] of [[a.imgDial, a.dial], [a.imgArco, a.arco]]) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate((2 * Math.PI * t) / vuelta);
        ctx.drawImage(img, -lado / 2, -lado / 2, lado, lado);
        ctx.restore();
      }
    }
    // Se difumina al final de la portada para que no se vea un corte
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createLinearGradient(0, h * 0.72, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }

  let visible = true, enMarcha = false, ultimo = 0, reloj = 0, antes = null;
  function fotograma(ahora) {
    if (!visible || document.hidden) { enMarcha = false; antes = null; return; }
    // 30 fotogramas por segundo bastan para un giro tan lento y borroso, y gastan la mitad
    if (ahora - ultimo >= 32) {
      if (antes !== null) reloj += Math.min(ahora - antes, 100) / 1000;
      antes = ahora;
      ultimo = ahora;
      pintar(reloj);
    }
    requestAnimationFrame(fotograma);
  }
  function arrancar() {
    if (quieto) { pintar(8); return; }
    if (!enMarcha && visible && !document.hidden) { enMarcha = true; requestAnimationFrame(fotograma); }
  }

  Promise.all(ANILLOS.flatMap(a => [pieza(svgDial(a.color, a.desenfoque)), pieza(svgArco(a.color, a.desenfoque))]))
    .then(imgs => {
      ANILLOS.forEach((a, i) => { a.imgDial = imgs[2 * i]; a.imgArco = imgs[2 * i + 1]; });
      medir();
      new ResizeObserver(() => { medir(); if (quieto || !enMarcha) pintar(reloj || 8); }).observe(portada);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; arrancar(); }).observe(portada);
      document.addEventListener('visibilitychange', arrancar);
      arrancar();
    })
    .catch(() => lienzo.remove());
})();
