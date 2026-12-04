// Fondo de la portada: un anillo naranja completo (360°) que gira despacio.
// Mitad inferior: un arco sólido grueso. Mitad superior: dos filas concéntricas de
// puntos del mismo ancho y curvatura, así al girar siempre hay naranja a la vista.
// Por rendimiento el anillo se dibuja UNA vez, ya con su ligero desenfoque, en un
// <canvas>; el giro es una animación CSS que hace el compositor (cero trabajo por
// fotograma en el hilo principal). Se para fuera de pantalla y con «reducir movimiento».
(() => {
  const caja = document.querySelector('.fondo-optico');
  if (!caja) return;
  const portada = caja.parentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLOR = '#f95722';
  // Geometría sobre un lienzo de 1000 unidades con el centro en (500, 500)
  const R = 440;          // radio del anillo (al centro de la banda)
  const GRUESO = 38;      // ancho de la banda: arco sólido y filas de puntos
  const PUNTO = 12;       // diámetro de cada punto
  const MARGEN = 60;      // aire alrededor para que el desenfoque no se corte
  const DESENFOQUE = 4.5; // en unidades del lienzo (≈ 4 px en escritorio)
  const LADO = Math.min(1400, Math.round(1100 * Math.min(2, devicePixelRatio || 1)));

  function svgAnillo() {
    const p = (r, g) => [500 + r * Math.cos(g * Math.PI / 180), 500 + r * Math.sin(g * Math.PI / 180)];
    // Arco sólido: de 0° a 180° pasando por abajo (en SVG los ángulos crecen hacia abajo)
    const [x0, y0] = p(R, 0), [x1, y1] = p(R, 180);
    let dentro = `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${COLOR}" stroke-width="${GRUESO}" stroke-linecap="round"/>`;
    // Dos filas de puntos por arriba (de 180° a 360°), alineadas por parejas.
    // Junto a las uniones los puntos crecen un poco para fundirse con el arco.
    const filas = [R - (GRUESO - PUNTO) / 2, R + (GRUESO - PUNTO) / 2];
    const paso = 3.4, n = Math.round(180 / paso);
    for (let i = 1; i < n; i++) {
      const g = 180 + i * (180 / n);
      const borde = Math.min(i, n - i);                       // distancia a la unión, en puntos
      const radio = PUNTO / 2 * (borde <= 2 ? 1 + (3 - borde) * 0.12 : 1);
      for (const r of filas) {
        const [x, y] = p(r, g);
        dentro += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radio.toFixed(2)}"/>`;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}" viewBox="${-MARGEN} ${-MARGEN} ${1000 + 2 * MARGEN} ${1000 + 2 * MARGEN}">` +
      `<filter id="b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${DESENFOQUE}"/></filter>` +
      `<g fill="${COLOR}" filter="url(#b)">${dentro}</g></svg>`;
  }

  async function pieza(svg) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = LADO;
    c.className = 'anillo';
    c.getContext('2d').drawImage(img, 0, 0, LADO, LADO);
    return c;
  }

  // ---------- Tamaño y sitio (solo al cargar y al cambiar de tamaño) ----------
  // Devuelve el centro (x, y) y el diámetro d del anillo en coordenadas de la portada
  function colocar(w, h) {
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    if (innerWidth <= 900) {
      // Móvil: 90 % del ancho, en la esquina inferior derecha
      const d = innerWidth * 0.9;
      return { x: w - 0.02 * d, y: h + 0.04 * d, d };
    }
    // Escritorio: unos 82vh de diámetro, asomando por la derecha (right: -18vw)
    // y por abajo (bottom: -15vh): más de la mitad siempre a la vista
    const d = clamp(Math.min(innerHeight * 0.82, innerWidth * 0.5), 420, 920);
    return { x: w + 0.18 * innerWidth - d / 2, y: h + 0.15 * innerHeight - d / 2, d };
  }
  let anillo = null;
  function medir() {
    if (!anillo) return;
    const { x, y, d } = colocar(portada.clientWidth, portada.clientHeight);
    const lado = d * (1000 + 2 * MARGEN) / (2 * R + GRUESO);
    anillo.style.width = anillo.style.height = `${lado.toFixed(1)}px`;
    anillo.style.left = `${(x - lado / 2).toFixed(1)}px`;
    anillo.style.top = `${(y - lado / 2).toFixed(1)}px`;
  }

  // Mientras la pantalla de carga tapa la portada no gira: arranca al subir la cortinilla
  let tapado = document.documentElement.classList.contains('precarga'), visible = true;
  const andar = () => caja.classList.toggle('anda', !quieto && !tapado && visible);
  if (tapado) {
    const destapar = () => { tapado = false; andar(); };
    addEventListener('lumio:revela', destapar, { once: true });
    setTimeout(destapar, 9500);   // por si la pantalla de carga no llegara a arrancar
  }

  pieza(svgAnillo())
    .then(c => {
      anillo = c;
      medir();
      caja.prepend(c);
      new ResizeObserver(medir).observe(portada);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; andar(); }).observe(portada);
      andar();
    })
    .catch(() => caja.remove());
})();
