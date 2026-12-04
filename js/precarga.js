// Pantalla de carga de Lumio Estudio, sin dependencias.
// Un cuadrado naranja se divide en tres figuras (barra, anillo y cuadrado) que bailan
// y acaban formando «LUMIO ESTUDIO.»: la barra revela las letras, el anillo se
// convierte en la última O y el cuadrado aterriza como punto final.
// Todo sale de una única línea de tiempo en segundos: para ajustar una fase basta
// con cambiar sus números. Cada fotograma solo toca transform y opacity.
//
// Uso: LumioPrecarga(elemento, { loop: false, onComplete() {} })
// Verla en bucle: index.html?precarga=loop   ·   Forzarla una vez: index.html?precarga
// Congelarla en un segundo (consola): LumioPrecarga.actual.ver(1.8); reanudar: .ver()
(() => {
  const FIN = 3.6;        // duración total
  const SALIDA = 2.9;     // adonde salta si el visitante toca la pantalla
  const CORTINA = 3.05;   // empieza a subir la cortinilla

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const tramo = (t, a, b) => clamp((t - a) / (b - a));
  // cubic-bezier igual que en CSS
  const bezier = (x1, y1, x2, y2) => {
    const c = (a, b, s) => 3 * a * (1 - s) ** 2 * s + 3 * b * (1 - s) * s * s + s ** 3;
    return u => {
      if (u <= 0) return 0;
      if (u >= 1) return 1;
      let lo = 0, hi = 1, s = u;
      for (let i = 0; i < 22; i++) { s = (lo + hi) / 2; if (c(x1, x2, s) < u) lo = s; else hi = s; }
      return c(y1, y2, s);
    };
  };
  const ease = {
    lineal: u => u,
    estudio: bezier(0.76, 0, 0.24, 1),     // la curva de la cortinilla
    suave: bezier(0.45, 0, 0.55, 1),
    expo: u => (u >= 1 ? 1 : 1 - 2 ** (-10 * u)),
    entra: bezier(0.55, 0, 0.85, 0.4),
    muelle: u => (u >= 1 ? 1 : 1 - Math.exp(-6 * u) * Math.cos(10 * u)),
    inercia: u => { const c = 1.4; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; }
  };
  // Fotogramas clave: [[t0, v0], [t1, v1, curva], ...]
  const kf = (t, claves) => {
    if (t <= claves[0][0]) return claves[0][1];
    for (let i = 1; i < claves.length; i++) {
      const [t1, v1, e = ease.estudio] = claves[i];
      if (t <= t1) {
        const [t0, v0] = claves[i - 1];
        return lerp(v0, v1, e(tramo(t, t0, t1)));
      }
    }
    return claves[claves.length - 1][1];
  };

  function LumioPrecarga(capa, { loop = false, onComplete } = {}) {
    const $ = s => capa.querySelector(s);
    const texto = $('.precarga-texto');
    const letras = [...capa.querySelectorAll('.pc-l:not(.pc-o) > span')];
    const letraO = $('.pc-o > span');
    const cajaO = $('.pc-o');
    const hueco = $('.pc-hueco');
    const barra = $('.pc-barra'), anillo = $('.pc-anillo'), cuad = $('.pc-cuad'), destello = $('.pc-destello');

    // Medidas del logo, relativas al centro de la pantalla (se repiten al girar o redimensionar)
    let M = null;
    const lienzo = document.createElement('canvas').getContext('2d');
    function medir() {
      const c = capa.getBoundingClientRect();
      const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
      const est = getComputedStyle(texto);
      const f = parseFloat(est.fontSize);
      lienzo.font = `${est.fontWeight} ${f}px ${est.fontFamily}`;
      const o = lienzo.measureText('O'), i = lienzo.measureText('I');
      const tr = texto.getBoundingClientRect();
      const ho = hueco.getBoundingClientRect();
      const co = cajaO.getBoundingClientRect();
      const base = ho.bottom - cy;                               // línea base del texto
      const trazo = i.actualBoundingBoxLeft + i.actualBoundingBoxRight;   // grosor de la I
      M = {
        f, trazo,
        izq: tr.left - cx, der: tr.right - cx, ancho: tr.width,
        linea: co.bottom - cy,                                   // borde de la máscara
        ox: co.left - cx + (o.actualBoundingBoxRight - o.actualBoundingBoxLeft) / 2,
        oy: base - (o.actualBoundingBoxAscent - o.actualBoundingBoxDescent) / 2,
        ow: o.actualBoundingBoxLeft + o.actualBoundingBoxRight,
        oh: o.actualBoundingBoxAscent + o.actualBoundingBoxDescent,
        px: ho.left + ho.width / 2 - cx, py: ho.top + ho.height / 2 - cy, pl: ho.width
      };
      // Tamaños base (una vez); el resto de la animación solo escala y mueve
      barra.style.cssText += `;width:${M.ancho}px;height:${trazo}px`;
      anillo.style.cssText += `;width:${M.ow}px;height:${M.oh}px;border-width:${trazo * 0.95}px`;
      cuad.style.cssText += `;width:${M.pl}px;height:${M.pl}px`;
      destello.style.cssText += `;width:${M.pl}px;height:${M.pl}px`;
    }
    let t = 0;
    const kfCortina = () => kf(t, [[CORTINA, 0], [FIN, -1, ease.estudio]]);

    const pon = (el, x, y, extra = '') =>
      (el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) translate(-50%,-50%) ${extra}`);
    // Estirado según la velocidad (squash & stretch)
    const estirar = (pos, t, fuerza) => {
      const h = 1 / 120, [x0, y0] = pos(t - h), [x1, y1] = pos(t + h);
      const vx = (x1 - x0) / (2 * h), vy = (y1 - y0) / (2 * h);
      const s = Math.min(0.32, (Math.hypot(vx, vy) / (M.f * 70)) * fuerza);
      const a = Math.atan2(vy, vx) * 180 / Math.PI;
      return s < 0.005 ? '' : `rotate(${a.toFixed(1)}deg) scale(${1 + s},${1 - s * 0.55}) rotate(${(-a).toFixed(1)}deg)`;
    };

    // ---------- Trayectorias ----------
    function posCuad(t) {
      const { f, ancho, izq, px, py } = M;
      if (t < 2.0) {
        // Órbita alrededor de la barra y el anillo, abriéndose desde el centro
        const r = kf(t, [[0.45, 0], [0.95, 1, ease.suave]]);
        const a = kf(t, [[0.45, -Math.PI / 2], [2.0, 3 * Math.PI, ease.suave]]);
        return [Math.cos(a) * ancho * 0.56 * r, -0.15 * f + Math.sin(a) * f * 1.05 * r];
      }
      // Arco veloz por encima de la palabra hasta el punto final
      const x0 = -ancho * 0.56, y0 = -0.15 * f;
      const u = tramo(t, 2.0, 2.45), e = ease.entra(u);
      return [lerp(x0, px, ease.suave(u)), lerp(y0, py, e) - Math.sin(Math.PI * Math.min(1, e * 1.08)) * f * 1.25];
    }
    function posAnillo(t) {
      const { f, ancho, linea, ox, oy, oh } = M;
      const sobreLinea = linea - oh / 2 - M.trazo;
      if (t < 1.5) {
        const x = kf(t, [[0.4, 0], [0.62, 1.3 * f, ease.expo], [1.05, ancho * 0.3, ease.inercia], [1.5, -ancho * 0.22, ease.inercia]]);
        const y = kf(t, [[0.62, 0], [1.0, sobreLinea, ease.suave]]);
        return [x, y];
      }
      const u = ease.estudio(tramo(t, 1.5, 2.3));
      return [lerp(-ancho * 0.22, ox, u), lerp(sobreLinea, oy, u)];
    }

    function pintar() {
      if (!M) return;
      const { f, ancho, izq, der, linea } = M;

      // Cuadrado naranja: aparece, gira a rombo, baila y aterriza como punto
      const escala = kf(t, [[0, 0], [0.32, 2.6, ease.muelle], [0.45, 2.6], [0.62, 2.1, ease.expo], [2.0, 2.1], [2.42, 1, ease.suave]]);
      const giro = kf(t, [[0.12, 0], [0.45, 45], [2.0, 405, ease.suave], [2.45, 450, ease.entra]]);
      const [qx, qy] = posCuad(t);
      // Golpe al aterrizar: se aplasta y recupera con peso
      const aplasta = kf(t, [[2.45, 1], [2.5, 0.62, ease.expo], [2.72, 1, ease.muelle]]);
      const pulso = kf(t, [[2.95, 1], [3.03, 1.18, ease.expo], [3.2, 1, ease.suave]]);
      const bajar = (1 - aplasta) * M.pl / 2;
      pon(cuad, qx, qy + bajar,
        `${t < 2.45 ? estirar(posCuad, t, 1) : ''} scale(${(2 - aplasta) * pulso},${aplasta * pulso}) rotate(${giro.toFixed(1)}deg) scale(${escala.toFixed(3)})`);
      cuad.style.opacity = t > 0 ? 1 : 0;

      // Micro-destello del punto
      const d = tramo(t, 2.95, 3.3);
      pon(destello, M.px, M.py, `scale(${(1 + ease.expo(d) * 2.4).toFixed(3)})`);
      destello.style.opacity = d > 0 && d < 1 ? (0.55 * (1 - d)).toFixed(3) : 0;

      // Barra: sale del rombo en vertical, gira 90°, barre el centro y hace de máscara
      const bx = kf(t, [[0.38, 0], [0.62, -1.3 * f, ease.expo], [1.05, 0], [1.5, izq + ancho * 0.15, ease.inercia], [2.15, der - ancho * 0.15], [2.4, der, ease.expo]]);
      const by = kf(t, [[0.62, 0], [1.05, linea]]);
      const largo = kf(t, [[0.38, 0], [0.62, 1.4 * f, ease.expo], [1.05, ancho * 0.6], [1.5, ancho * 0.3], [2.15, ancho * 0.3], [2.4, 0, ease.expo]]);
      const gb = kf(t, [[0.62, 90], [1.05, 0]]);
      pon(barra, bx, by, `rotate(${gb.toFixed(2)}deg) scaleX(${(largo / ancho).toFixed(4)})`);
      barra.style.opacity = kf(t, [[0.38, 0], [0.44, 1, ease.lineal], [2.3, 1], [2.4, 0, ease.lineal]]);

      // Anillo: nace del rombo, rueda sobre la línea y encaja en la última O
      const [ax, ay] = posAnillo(t);
      const ea = kf(t, [[0.4, 0], [0.62, 0.72, ease.muelle], [1.5, 0.72], [2.3, 1]]);
      pon(anillo, ax, ay, `${estirar(posAnillo, t, 0.6)} scale(${ea.toFixed(3)})`);
      const funde = tramo(t, 2.22, 2.42);
      anillo.style.opacity = t < 0.4 ? 0 : (1 - funde).toFixed(3);
      letraO.style.opacity = funde.toFixed(3);

      // Letras: emergen desde la línea de la barra, escalonadas 0,03 s
      letras.forEach((l, i) => {
        const p = ease.expo(tramo(t, 1.55 + i * 0.03, 2.15 + i * 0.03));
        const v = `translateY(${((1 - p) * 115).toFixed(1)}%)`;
        if (l._v !== v) l.style.transform = l._v = v;   // quietas: no se toca nada
      });

      // Cortinilla: toda la pantalla sube y deja ver la web
      capa.style.transform = `translateY(${(kfCortina() * 100).toFixed(3)}%)`;
      if (t >= CORTINA && !revelado) { revelado = true; dispatchEvent(new Event('lumio:revela')); }
    }

    let antes = null, revelado = false, terminado = false, pausado = false, listo = false;
    function fotograma(ahora) {
      if (terminado) return;
      // El reloj avanza por fotogramas: en una pestaña de fondo espera en vez de saltarse la animación
      if (listo && antes !== null && !pausado && !document.hidden) t += Math.min((ahora - antes) / 1000, 0.25);
      antes = ahora;
      if (t >= FIN) {
        if (loop) { t = 0; revelado = false; }
        else { t = FIN; pintar(); terminar(); return; }
      }
      pintar();
      requestAnimationFrame(fotograma);
    }

    function saltar() { if (t < SALIDA) t = SALIDA; }
    function terminar() {
      terminado = true;
      quitar();
      onComplete?.();
    }
    const alCambiarTamano = () => medir();
    const escuchas = ['pointerdown', 'keydown'];
    function quitar() {
      escuchas.forEach(e => removeEventListener(e, saltar));
      removeEventListener('resize', alCambiarTamano);
    }
    if (!loop) escuchas.forEach(e => addEventListener(e, saltar));
    addEventListener('resize', alCambiarTamano);

    // La primera medida espera a que la capa blanca ya esté en pantalla
    requestAnimationFrame(() => { medir(); pintar(); requestAnimationFrame(fotograma); });
    // Espera a la tipografía (máximo medio segundo) para medir el logo con la letra buena
    // y a que la página acabe de cargar (máximo 1,5 s) más dos fotogramas: así el primer
    // maquetado completo de la web pasa con la pantalla aún en blanco, no en mitad del baile
    const cargada = document.readyState === 'complete' ? null : new Promise(r => addEventListener('load', r, { once: true }));
    const fotogramas = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    Promise.all([
      Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 500))]),
      Promise.race([cargada, new Promise(r => setTimeout(r, 1500))])
    ]).then(fotogramas).then(() => { medir(); listo = true; });

    function ver(s) { pausado = s !== undefined; if (pausado && M) { t = s; pintar(); } }
    return { saltar, ver, detener: terminar };
  }

  window.LumioPrecarga = LumioPrecarga;

  // Arranque en la portada. El script del <head> decide si toca mostrarla (html.precarga).
  const raiz = document.documentElement;
  const capa = document.querySelector('.precarga-capa');
  if (!capa) return;
  if (!raiz.classList.contains('precarga')) { capa.remove(); return; }
  clearTimeout(window.__precargaSeguro);
  try { localStorage.setItem('lumio-precarga', Date.now()); } catch {}
  window.LumioPrecarga.actual = LumioPrecarga(capa, {
    loop: /[?&]precarga=loop\b/.test(location.search),
    onComplete() {
      capa.remove();
      raiz.classList.remove('precarga');   // devuelve el scroll
      dispatchEvent(new Event('lumio:cargado'));
    }
  });
})();
