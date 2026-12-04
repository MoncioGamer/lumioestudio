// Fondo de la portada: estrella cinética de 12 rayos alrededor de un centro vacío.
// Cada rayo tiene un carril ancho y muy tenue (siempre a la vista) y, dentro, un trazo
// fino y sólido naranja con una estela que se ensancha hasta el ancho del carril y se
// desvanece. Los rayos «voltean» en perspectiva: el trazo se desliza de un extremo al
// otro y la estela cambia de sentido, con una onda desfasada que recorre los 12.
// Además la figura entera gira muy despacio y se desplaza un poco con el ratón.
// Se pinta en un <canvas> con requestAnimationFrame y se detiene fuera de pantalla,
// con la pestaña oculta y con «reducir movimiento».
(() => {
  const caja = document.querySelector('.fondo-optico');
  if (!caja) return;
  const portada = caja.parentElement;
  const lienzo = document.createElement('canvas');
  const ctx = lienzo.getContext('2d');
  if (!ctx) { caja.remove(); return; }
  lienzo.className = 'estrella';

  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const raton = matchMedia('(hover: hover) and (pointer: fine)');
  const RAYOS = 12;
  const DESFASE = Math.PI * 5 / 6;   // desfase entre vecinos: unos van, otros vuelven
  const ONDA = 7000;                 // ms que tarda cada rayo en ir y volver
  const GIRO = 52000;                // ms por vuelta completa de la figura
  const PARALAJE = 12;               // px máximos de desplazamiento con el ratón
  const HOLGURA = PARALAJE + 8;      // aire alrededor dentro del canvas
  const VUELTA = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // ---------- Tamaño y sitio (solo al cargar y al cambiar de tamaño) ----------
  // Centro (x, y) y diámetro d de la estrella, en coordenadas de la portada
  function colocar(w, h) {
    if (innerWidth <= 900) {
      // Móvil: 85vw, abajo a la derecha y más tenue (la opacidad la pone el CSS)
      const d = innerWidth * 0.85;
      return { x: w - 0.06 * d, y: h - 0.42 * d, d };
    }
    // Escritorio: unos 80vh de diámetro, centrada en vertical y asomando por la
    // derecha (right: -12vw). Con poco ancho se encoge para no pisar el titular.
    let d = clamp(innerHeight * 0.8, 380, 900);
    const y = h / 2, lineas = textos();
    for (let intento = 0; intento < 8; intento++, d *= 0.92) {
      // Si alguna línea de texto queda a menos de AIRE del borde, se empuja a la derecha
      let x = w + 0.12 * innerWidth - d / 2;
      const r = d / 2 + AIRE;
      for (const l of lineas) {
        const dy = Math.max(l.top - y, 0, y - l.bottom);
        if (dy < r) x = Math.max(x, l.right + Math.sqrt(r * r - dy * dy));
      }
      if (x <= w + 0.04 * d) return { x, y, d };   // más de media figura a la vista
    }
    return { x: w + 0.04 * d, y, d };
  }
  // Rectángulos de cada línea del texto de la portada (en coordenadas de la portada)
  const AIRE = 36;
  function textos() {
    const base = portada.getBoundingClientRect(), lineas = [];
    for (const el of portada.querySelectorAll('.logotipo, h1, .portada-pie p, .boton')) {
      const rango = document.createRange();
      rango.selectNodeContents(el);
      for (const r of rango.getClientRects())
        lineas.push({ right: r.right - base.left, top: r.top - base.top, bottom: r.bottom - base.top });
    }
    return lineas;
  }

  let d = 0, lado = 0;
  function medir() {
    const { x, y, d: diametro } = colocar(portada.clientWidth, portada.clientHeight);
    d = diametro;
    lado = d + 2 * HOLGURA;
    // Nitidez de pantalla (hasta x2) sin pasar de 2000 px de lienzo
    const pixeles = Math.round(lado * Math.min(2, devicePixelRatio || 1, 2000 / lado));
    if (lienzo.width !== pixeles) lienzo.width = lienzo.height = pixeles;
    lienzo.style.width = lienzo.style.height = `${lado.toFixed(1)}px`;
    lienzo.style.left = `${(x - lado / 2).toFixed(1)}px`;
    lienzo.style.top = `${(y - lado / 2).toFixed(1)}px`;
    pintar();
  }

  // ---------- Dibujo ----------
  // Cápsula cónica: círculo de radio a en (x1, y1) unido por tangentes al de radio b en (x2, y2)
  function capsula(x1, y1, a, x2, y2, b) {
    const dx = x2 - x1, dy = y2 - y1, dist = Math.hypot(dx, dy);
    ctx.beginPath();
    if (dist <= Math.abs(b - a) + 0.01) {
      ctx.arc(x2, y2, Math.max(a, b), 0, VUELTA);
    } else {
      const eje = Math.atan2(dy, dx), g = Math.acos((b - a) / dist);
      ctx.arc(x1, y1, a, eje + g, eje - g);   // vuelta larga por detrás de la punta
      ctx.arc(x2, y2, b, eje - g, eje + g);   // vuelta corta por la cola
    }
    ctx.closePath();
    ctx.fill();
  }

  let t = ONDA * 0.12, ox = 0, oy = 0, objX = 0, objY = 0;
  function pintar() {
    if (!d) return;
    const k = lienzo.width / lado;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    ctx.setTransform(k, 0, 0, k, (lado / 2 + ox) * k, (lado / 2 + oy) * k);

    const R = d / 2;
    const ancho = clamp(R * 0.095, 14, 30);       // ancho del carril y de la estela
    const fino = clamp(ancho * 0.26, 4, 8);       // grosor del trazo sólido (6–8 px)
    const dentro = R * 0.38 + ancho / 2, fuera = R - ancho / 2;   // centro vacío
    const medio = (dentro + fuera) / 2, largo = (fuera - dentro) / 2;
    const giro = (t / GIRO) * VUELTA, fase = (t / ONDA) * VUELTA;
    ctx.lineCap = 'round';

    for (let i = 0; i < RAYOS; i++) {
      const ang = giro + (i / RAYOS) * VUELTA, ux = Math.cos(ang), uy = Math.sin(ang);

      // Carril: siempre entero, gris cálido muy suave
      ctx.strokeStyle = 'rgba(200,180,170,0.13)';
      ctx.lineWidth = ancho;
      ctx.beginPath();
      ctx.moveTo(ux * dentro, uy * dentro);
      ctx.lineTo(ux * fuera, uy * fuera);
      ctx.stroke();

      // Volteo en perspectiva: la punta va de un extremo al otro y la cola al contrario.
      // La curva pasa rápido por el cruce para que el trazo no se quede en nada.
      const onda = Math.sin(fase - i * DESFASE);
      const s = Math.sign(onda) * Math.abs(onda) ** 0.7;
      const rp = medio + largo * s, rc = medio - largo * s;
      const px = ux * rp, py = uy * rp, cx = ux * rc, cy = uy * rc;
      let vx = cx - px, vy = cy - py;              // sentido punta → cola
      const n = Math.hypot(vx, vy);
      if (n > 0.5) { vx /= n; vy /= n; } else { const sg = s >= 0 ? -1 : 1; vx = ux * sg; vy = uy * sg; }

      // Estela: se ensancha desde la punta hasta el ancho del carril y se desvanece
      const estela = ctx.createLinearGradient(px, py, cx + vx * ancho / 2, cy + vy * ancho / 2);
      estela.addColorStop(0, 'rgba(249,87,34,0.62)');
      estela.addColorStop(0.42, 'rgba(249,87,34,0.36)');
      estela.addColorStop(0.78, 'rgba(200,180,170,0.1)');
      estela.addColorStop(1, 'rgba(249,87,34,0)');
      ctx.fillStyle = estela;
      capsula(px, py, fino / 2, cx, cy, ancho / 2);

      // Trazo sólido: ocupa la primera mitad, del núcleo profundo al naranja de marca
      const ex = px + (cx - px) * 0.5, ey = py + (cy - py) * 0.5;
      const nucleo = ctx.createLinearGradient(px - vx * fino, py - vy * fino, ex + vx * fino, ey + vy * fino);
      nucleo.addColorStop(0, '#d93d0b');
      nucleo.addColorStop(0.7, '#f95722');
      nucleo.addColorStop(1, 'rgba(249,87,34,0.55)');
      ctx.strokeStyle = nucleo;
      ctx.lineWidth = fino;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  }

  // ---------- Animación ----------
  let id = 0, previo = 0;
  function fotograma(ahora) {
    id = requestAnimationFrame(fotograma);
    t += Math.min(50, previo ? ahora - previo : 16);   // sin saltos al volver de una pausa
    previo = ahora;
    ox += (objX - ox) * 0.06;
    oy += (objY - oy) * 0.06;
    pintar();
  }

  // Mientras la pantalla de carga tapa la portada no se anima: arranca al subir la cortinilla
  let tapado = document.documentElement.classList.contains('precarga'), visible = true;
  function andar() {
    const toca = !quieto && !tapado && visible;
    if (toca && !id) { previo = 0; id = requestAnimationFrame(fotograma); }
    else if (!toca && id) { cancelAnimationFrame(id); id = 0; }
  }
  if (tapado) {
    const destapar = () => { tapado = false; andar(); };
    addEventListener('lumio:revela', destapar, { once: true });
    setTimeout(destapar, 9500);   // por si la pantalla de carga no llegara a arrancar
  }

  // Paralaje suave con el ratón (solo con puntero fino y si hay movimiento)
  if (!quieto) {
    portada.addEventListener('pointermove', e => {
      if (!raton.matches) return;
      objX = (e.clientX / innerWidth - 0.5) * 2 * PARALAJE;
      objY = (e.clientY / innerHeight - 0.5) * 2 * PARALAJE;
    }, { passive: true });
    portada.addEventListener('pointerleave', () => { objX = objY = 0; });
  }

  medir();
  caja.prepend(lienzo);
  new ResizeObserver(medir).observe(portada);
  document.fonts?.ready.then(medir);   // el titular cambia de ancho al llegar la fuente
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; andar(); }).observe(portada);
  andar();
})();
