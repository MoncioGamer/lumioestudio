// Fondo de la portada: un anillo naranja desenfocado que gira y "respira".
// Por rendimiento, cada pieza (arco de barras y arco sólido) se dibuja UNA vez, ya
// desenfocada, en un <canvas> pequeño. A partir de ahí el giro, la escala y la
// opacidad son animaciones CSS que hace el compositor de la tarjeta gráfica: el
// hilo principal no trabaja nada por fotograma. El fundido inferior es un degradado
// encima (.fondo-optico::after). Se para fuera de pantalla y con «reducir movimiento».
(() => {
  const caja = document.querySelector('.fondo-optico');
  if (!caja) return;
  const portada = caja.parentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LADO = 512;      // resolución de cada pieza
  const MARGEN = 60;     // margen del dibujo para que el halo no se corte
  const COLOR = '#f95722', DESENFOQUE = 13;

  // ---------- Piezas en SVG (geometría sobre un círculo de 1000 unidades) ----------
  function svgDial() {
    let barras = '';
    for (let i = 0; i < 27; i++) {
      const u = i / 26;
      const op = Math.sin(Math.PI * u) ** 1.6;   // se desvanecen hacia los extremos
      barras += `<rect x="489" y="50" width="22" height="78" rx="7" opacity="${op.toFixed(2)}" transform="rotate(${(-75 + u * 150).toFixed(1)} 500 500)"/>`;
    }
    return envolver(`<g fill="${COLOR}" filter="url(#b)">${barras}</g>`);
  }
  function svgArco() {
    const r = 411, p = a => [500 + r * Math.cos(a * Math.PI / 180), 500 + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(15), [x1, y1] = p(165);
    return envolver(
      `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="89" y1="0" x2="911" y2="0"><stop offset="0" stop-color="${COLOR}" stop-opacity="0"/><stop offset=".32" stop-color="${COLOR}"/><stop offset=".68" stop-color="${COLOR}"/><stop offset="1" stop-color="${COLOR}" stop-opacity="0"/></linearGradient>` +
      `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="url(#g)" stroke-width="52" stroke-linecap="round" filter="url(#b)"/>`);
  }
  const envolver = dentro =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}" viewBox="${-MARGEN} ${-MARGEN} ${1000 + 2 * MARGEN} ${1000 + 2 * MARGEN}">` +
    `<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${DESENFOQUE}"/></filter>${dentro}</svg>`;

  async function pieza(svg, clase) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = LADO;
    c.className = clase;
    c.getContext('2d').drawImage(img, 0, 0, LADO, LADO);
    return c;
  }

  // ---------- Tamaño y sitio (solo al cargar y al cambiar de tamaño) ----------
  function colocar(w, h) {
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    if (innerWidth <= 900) {
      const d = clamp(w * 1.18, 380, 640);
      return { x: w - 0.12 * d, y: h * 0.5, d };
    }
    const d = clamp(innerHeight * 0.92, 440, 1040);
    return { x: w - 0.26 * d, y: h / 2 + 0.04 * d, d };
  }
  let piezas = [];
  function medir() {
    const { x, y, d } = colocar(portada.clientWidth, portada.clientHeight);
    const lado = d * (1000 + 2 * MARGEN) / 1000;
    for (const c of piezas) {
      c.style.width = c.style.height = `${lado.toFixed(1)}px`;
      c.style.left = `${(x - lado / 2).toFixed(1)}px`;
      c.style.top = `${(y - lado / 2).toFixed(1)}px`;
    }
  }

  // Mientras la pantalla de carga tapa la portada no gira: arranca al subir la cortinilla
  let tapado = document.documentElement.classList.contains('precarga'), visible = true;
  const andar = () => caja.classList.toggle('anda', !quieto && !tapado && visible);
  if (tapado) {
    const destapar = () => { tapado = false; andar(); };
    addEventListener('lumio:revela', destapar, { once: true });
    setTimeout(destapar, 9500);   // por si la pantalla de carga no llegara a arrancar
  }

  Promise.all([pieza(svgDial(), 'dial'), pieza(svgArco(), 'arco')])
    .then(ps => {
      piezas = ps;
      medir();
      caja.prepend(...ps);
      new ResizeObserver(medir).observe(portada);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; andar(); }).observe(portada);
      andar();
    })
    .catch(() => caja.remove());
})();
