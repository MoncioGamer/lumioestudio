// Fondo de la portada: anillo orgánico de gotas líquidas (metaballs) naranja #F95722.
// Ocho gotas ovaladas de tamaños distintos se mecen despacio a lo largo de una
// circunferencia; cuando dos vecinas se acercan se unen con un puente líquido y al
// alejarse vuelven a separarse. El anillo gira casi imperceptiblemente y las gotas
// cercanas al ratón se acercan un poco a él, con inercia.
// Se pinta con WebGL: un único rectángulo cuyo sombreador suma el campo de las 8 gotas
// y recorta con borde nítido y suavizado (sin halo). Es trabajo de la tarjeta gráfica,
// casi nada en el hilo principal. Se detiene fuera de pantalla y con «reducir movimiento».
(() => {
  const caja = document.querySelector('.fondo-optico');
  if (!caja) return;
  const portada = caja.parentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const raton = matchMedia('(hover: hover) and (pointer: fine)');
  const GOTAS = 8;
  const GIRO = 72000;              // ms por vuelta completa del anillo
  const ATRAE = 14;                // px máximos que el ratón acerca una gota
  // Aire alrededor dentro del canvas, para que el desenfoque (CSS blur) no se corte
  const holgura = () => 48;
  const AIRE = 36;                 // distancia mínima al texto
  const ALCANCE = 1.75;            // alcance del campo de cada gota, en radios
  const UMBRAL = (1 - 1 / (ALCANCE * ALCANCE)) ** 3;   // así una gota sola mide su radio
  const VUELTA = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // Cada gota con su tamaño, amplitud y ritmo propios (fijos, para que siempre se vea igual)
  const TAM = [1.06, 0.74, 0.97, 0.66, 1.1, 0.86, 0.72, 0.96];
  const gotas = TAM.map((tam, i) => ({
    tam,
    base: (i / GOTAS) * VUELTA + 0.12 * Math.sin(i * 2.3),
    amp: 0.15 + 0.05 * ((i * 5) % 3),                  // vaivén por la circunferencia (rad)
    ritmo: VUELTA / (9000 + ((i * 7) % 5) * 1400),     // de 9 a 14,6 s por vaivén
    fase: i * 1.9,
    ox: 0, oy: 0, tx: 0, ty: 0,                        // desplazamiento por el ratón
  }));

  // ---------- Tamaño y sitio (solo al cargar y al cambiar de tamaño) ----------
  // Rectángulos de cada línea del texto de la portada (en coordenadas de la portada)
  function textos() {
    const base = portada.getBoundingClientRect(), lineas = [];
    for (const el of portada.querySelectorAll('.logotipo, h1, .portada-pie p, .boton')) {
      const rango = document.createRange();
      rango.selectNodeContents(el);
      for (const r of rango.getClientRects())
        lineas.push({ left: r.left - base.left, right: r.right - base.left, top: r.top - base.top, bottom: r.bottom - base.top });
    }
    return lineas;
  }
  // Centro (x, y) y diámetro d del anillo, en coordenadas de la portada
  function colocar(w, h) {
    // Con escena, el resplandor queda centrado detrás del navegador de muestra
    const web = portada.querySelector('.esc-nav');
    if (web) {
      // Con offset* (sin transformaciones): no le afecta la animación de entrada
      const base = portada.getBoundingClientRect(), e = portada.querySelector('.escena').getBoundingClientRect(), m = web.offsetParent;
      const x = e.left - base.left + m.offsetLeft + web.offsetLeft + web.offsetWidth / 2;
      const y = e.top - base.top + m.offsetTop + web.offsetTop + web.offsetHeight / 2;
      return { x, y, d: clamp(web.offsetWidth * (innerWidth <= 900 ? 0.8 : 1.16), 260, 900) };
    }
    if (innerWidth <= 900) {
      // Móvil: 80vw, centrado en vertical y asomando por la derecha. Va desenfocado y
      // más tenue (lo pone el CSS), así que puede quedar detrás del texto.
      const d = innerWidth * 0.8;
      return { x: w - 0.1 * d, y: h / 2, d };
    }
    // Escritorio: unos 75vh, centrado en vertical y asomando por la derecha (right: -10vw).
    // Si alguna línea queda a menos de AIRE, se empuja a la derecha; si así se viera
    // menos del 58 % del anillo, se encoge un poco y se prueba otra vez.
    let d = clamp(innerHeight * 0.75, 380, 880);
    const y = h / 2, lineas = textos();
    for (let intento = 0; intento < 30; intento++, d *= 0.92) {
      let x = w + 0.1 * innerWidth - d / 2;
      const r = d / 2 + AIRE;
      for (const l of lineas) {
        const dy = Math.max(l.top - y, 0, y - l.bottom);
        if (dy < r) x = Math.max(x, l.right + Math.sqrt(r * r - dy * dy));
      }
      if (x <= w - 0.08 * d || d * 0.92 < 380) return { x, y, d };
    }
    return { x: w - 0.08 * d, y, d };
  }

  // ---------- WebGL ----------
  const lienzo = document.createElement('canvas');
  lienzo.className = 'gotas';
  const gl = lienzo.getContext('webgl', { antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) { caja.remove(); return; }

  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec4 uG[${GOTAS}];   // centro (x, y) y radios (rx, ry) en px CSS, origen en el centro
uniform vec2 uR[${GOTAS}];   // coseno y seno del giro propio de cada gota
uniform vec2 uL;             // lado del canvas en px CSS y píxeles de pantalla por px CSS
void main(){
  vec2 p = vec2(gl_FragCoord.x / uL.y - uL.x * .5, uL.x * .5 - gl_FragCoord.y / uL.y);
  float f = 0.;
  for (int i = 0; i < ${GOTAS}; i++) {
    vec2 q = p - uG[i].xy;
    q = vec2(q.x * uR[i].x + q.y * uR[i].y, q.y * uR[i].x - q.x * uR[i].y) / (uG[i].zw * ${ALCANCE.toFixed(3)});
    float w = max(0., 1. - dot(q, q));
    f += w * w * w;
  }
  float a = clamp((f - ${UMBRAL.toFixed(5)}) / max(fwidth(f), 1e-5) + .5, 0., 1.);
  gl_FragColor = vec4(vec3(.976, .341, .133) * a, a);   // #F95722, borde suavizado 1 px
}`;
  function sombreador(tipo, src) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { caja.remove(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uG = gl.getUniformLocation(prog, 'uG'), uR = gl.getUniformLocation(prog, 'uR'), uL = gl.getUniformLocation(prog, 'uL');
  const datosG = new Float32Array(GOTAS * 4), datosR = new Float32Array(GOTAS * 2);

  let d = 0, lado = 0;
  function medir() {
    const { x, y, d: diametro } = colocar(portada.clientWidth, portada.clientHeight);
    d = diametro;
    lado = d + 2 * holgura();
    const pixeles = Math.round(lado * Math.min(2, devicePixelRatio || 1, 2000 / lado));
    if (lienzo.width !== pixeles) lienzo.width = lienzo.height = pixeles;
    lienzo.style.width = lienzo.style.height = `${lado.toFixed(1)}px`;
    lienzo.style.left = `${(x - lado / 2).toFixed(1)}px`;
    lienzo.style.top = `${(y - lado / 2).toFixed(1)}px`;
    pintar();
  }

  // Ángulo de cada gota en el anillo en el instante t
  const angulo = (g, giro) => g.base + giro + g.amp * Math.sin(g.ritmo * t + g.fase);

  let t = 4000;
  function pintar() {
    if (!d) return;
    // Radio del anillo y de las gotas: lo más exterior (gota grande, estirada y abultada
    // al fundirse) queda dentro del diámetro d
    const anillo = d / 3, radio = anillo * 0.33;
    const giro = (t / GIRO) * VUELTA;
    gotas.forEach((g, i) => {
      const s = g.ritmo * t + g.fase;
      const ang = angulo(g, giro);
      const dist = anillo * (1 + 0.05 * Math.sin(0.7 * s + i));
      const r = radio * g.tam * (1 + 0.06 * Math.sin(1.3 * s + 2 * i));
      const estira = 0.12 * Math.sin(0.9 * s + i * 1.1);    // ovalada: rx y ry respiran
      const rot = ang + 0.35 * Math.sin(0.6 * s + i);
      datosG.set([Math.cos(ang) * dist + g.ox, Math.sin(ang) * dist + g.oy, r * (1 + estira), r * (1 - estira)], i * 4);
      datosR.set([Math.cos(rot), Math.sin(rot)], i * 2);
    });
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.uniform4fv(uG, datosG);
    gl.uniform2fv(uR, datosR);
    gl.uniform2f(uL, lado, lienzo.width / lado);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---------- Animación ----------
  let id = 0, previo = 0, mx = 0, my = 0, hayRaton = false;
  function fotograma(ahora) {
    id = requestAnimationFrame(fotograma);
    t += Math.min(50, previo ? ahora - previo : 16);   // sin saltos al volver de una pausa
    previo = ahora;
    // Las gotas cercanas al cursor se acercan un poco, con inercia
    const anillo = d / 3, giro = (t / GIRO) * VUELTA, zona = d * 0.35;
    for (const g of gotas) {
      g.tx = g.ty = 0;
      if (hayRaton) {
        const ang = angulo(g, giro);
        const dx = mx - Math.cos(ang) * anillo, dy = my - Math.sin(ang) * anillo, n = Math.hypot(dx, dy);
        if (n > 1 && n < zona) { const f = ATRAE * (1 - n / zona) / n; g.tx = dx * f; g.ty = dy * f; }
      }
      g.ox += (g.tx - g.ox) * 0.05;
      g.oy += (g.ty - g.oy) * 0.05;
    }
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

  if (!quieto) {
    portada.addEventListener('pointermove', e => {
      if (!raton.matches) return;
      const r = lienzo.getBoundingClientRect();
      mx = e.clientX - r.left - lado / 2;
      my = e.clientY - r.top - lado / 2;
      hayRaton = true;
    }, { passive: true });
    portada.addEventListener('pointerleave', () => { hayRaton = false; });
  }
  lienzo.addEventListener('webglcontextlost', () => { cancelAnimationFrame(id); id = 0; caja.remove(); });

  medir();
  caja.prepend(lienzo);
  requestAnimationFrame(() => lienzo.classList.add('lista'));   // aparece con un fundido
  new ResizeObserver(medir).observe(portada);
  document.fonts?.ready.then(medir);   // el titular cambia de ancho al llegar la fuente
  addEventListener('lumio:idioma', medir);   // y al cambiar de idioma
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; andar(); }).observe(portada);
  andar();
})();
