// Fondo de la portada: estrella cinética de 12 ramas alrededor de un centro vacío.
// Cada rama tiene un carril ancho y muy tenue (siempre a la vista) por el que una bola
// naranja va y viene dejando una estela detrás que se estrecha y se desvanece. Al darse
// la vuelta, la estela vieja se apaga mientras nace la nueva. Las bolas van desfasadas,
// así que unas suben mientras otras bajan; la figura gira muy despacio y se desplaza un
// poco con el ratón. Se pinta en un <canvas> con requestAnimationFrame y se detiene fuera
// de pantalla, con la pestaña oculta y con «reducir movimiento».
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
  const ONDA = 6000;                 // ms que tarda cada bola en ir y volver
  const ESTELA = 0.3;                // duración de la estela, en fracción de ONDA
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
      ctx.arc(dist ? x2 : x1, dist ? y2 : y1, Math.max(a, b), 0, VUELTA);
    } else {
      const eje = Math.atan2(dy, dx), g = Math.acos((b - a) / dist);
      ctx.arc(x1, y1, a, eje + g, eje - g);
      ctx.arc(x2, y2, b, eje - g, eje + g);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Posición de la bola en su carril (-1 dentro, 1 fuera): casi a velocidad constante,
  // frenando suave en los extremos (onda triangular redondeada)
  const SUAVE = 0.96, NORMA = Math.asin(SUAVE);
  const sitio = f => Math.asin(SUAVE * Math.sin(f)) / NORMA;

  let t = ONDA * 0.12, ox = 0, oy = 0, objX = 0, objY = 0;
  function pintar() {
    if (!d) return;
    const k = lienzo.width / lado;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    ctx.setTransform(k, 0, 0, k, (lado / 2 + ox) * k, (lado / 2 + oy) * k);

    const R = d / 2;
    const ancho = clamp(R * 0.095, 14, 30);        // ancho del carril
    const bola = ancho * 0.36;                     // radio de la bola
    const dentro = R * 0.38 + ancho / 2, fuera = R - ancho / 2;   // centro vacío
    const medio = (dentro + fuera) / 2, largo = (fuera - dentro) / 2;
    const giro = (t / GIRO) * VUELTA, fase = (t / ONDA) * VUELTA;
    const cola = ESTELA * VUELTA;                  // duración de la estela, en fase
    // La estela se estrecha y se apaga con la edad (0 = recién pasada, 1 = la más vieja)
    const grosor = e => bola * (0.9 - 0.65 * e);
    const tinta = e => `rgba(249,87,34,${(0.6 * (1 - e)).toFixed(3)})`;
    ctx.lineCap = 'round';

    for (let i = 0; i < RAYOS; i++) {
      const ang = giro + (i / RAYOS) * VUELTA, ux = Math.cos(ang), uy = Math.sin(ang);
      const punto = u => medio + largo * u;

      // Carril: siempre entero, gris cálido muy suave
      ctx.strokeStyle = 'rgba(200,180,170,0.14)';
      ctx.lineWidth = ancho;
      ctx.beginPath();
      ctx.moveTo(ux * dentro, uy * dentro);
      ctx.lineTo(ux * fuera, uy * fuera);
      ctx.stroke();

      // Trozo de estela entre dos posiciones del carril, con sus edades
      const trozo = (u1, e1, u2, e2) => {
        const r1 = punto(u1), r2 = punto(u2);
        if (Math.abs(r2 - r1) < 0.5) return;
        const g = ctx.createLinearGradient(ux * r1, uy * r1, ux * r2, uy * r2);
        g.addColorStop(0, tinta(e1));
        g.addColorStop(1, tinta(e2));
        ctx.fillStyle = g;
        capsula(ux * r1, uy * r1, grosor(e1), ux * r2, uy * r2, grosor(e2));
      };

      const f = fase - i * DESFASE, u = sitio(f), atras = sitio(f - cola);
      // ¿Se dio la vuelta hace menos de lo que dura la estela? Entonces la estela va de la
      // bola al extremo donde giró y desde ahí vuelve, ya vieja, hasta donde estaba antes.
      const desde = (((f - Math.PI / 2) % Math.PI) + Math.PI) % Math.PI;
      if (desde < cola) {
        const extremo = Math.cos(f) >= 0 ? -1 : 1;   // de donde viene
        const e = desde / cola;
        trozo(extremo, e, atras, 1);
        trozo(u, 0, extremo, e);
      } else {
        trozo(u, 0, atras, 1);
      }

      // Bola: naranja de marca con un núcleo más profundo para darle volumen
      const r = punto(u), bx = ux * r, by = uy * r;
      const luz = ctx.createRadialGradient(bx - bola * 0.3, by - bola * 0.3, 0, bx, by, bola);
      luz.addColorStop(0, '#ff7a4a');
      luz.addColorStop(0.55, '#f95722');
      luz.addColorStop(1, '#d93d0b');
      ctx.fillStyle = luz;
      ctx.beginPath();
      ctx.arc(bx, by, bola, 0, VUELTA);
      ctx.fill();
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
