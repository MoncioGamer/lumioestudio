(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { whatsapp = '', email = '', registro = '' } = window.CONTACTO || {};
  // Visitas para el panel: solo si hay registro; anónimas (página, día y web de procedencia),
  // sin cookies. Con ?no-contar en la dirección, este aparato deja de contar (para ti).
  try { if (new URLSearchParams(location.search).has('no-contar')) localStorage.setItem('lumio-no-contar', '1'); } catch {}
  const anotar = (tipo, extra = {}) => {
    if (!registro) return;
    try { if (localStorage.getItem('lumio-no-contar')) return; } catch {}
    const archivo = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
    const datos = JSON.stringify({ tipo, pagina: !archivo || archivo === 'index' ? 'inicio' : archivo, ...extra });
    try { navigator.sendBeacon(registro, new Blob([datos], { type: 'text/plain;charset=utf-8' })); } catch {}
  };
  let origen = '';
  try { const r = document.referrer && new URL(document.referrer); if (r && r.host !== location.host) origen = r.hostname; } catch {}
  anotar('visita', { origen });
  // Clics que abren WhatsApp (cualquier enlace a wa.me)
  document.addEventListener('click', e => { if (e.target.closest?.('a[href*="wa.me"], [data-hablar]')) anotar('whatsapp'); }, true);

  const cabecera = $('.cabecera');
  const movil = matchMedia('(max-width: 900px)');
  const atajo = $('.atajo');
  const pie = $('.pie');
  const menu = $('.menu');

  // La luz se enciende al subir la cortinilla de la pantalla de carga (o al cargar si no la hay)
  const portada = $('.portada');
  if (portada) {
    let entrada = false;
    const entrar = () => {
      if (entrada) return;
      entrada = true;
      requestAnimationFrame(() => portada.classList.add('entra'));
    };
    if (document.documentElement.classList.contains('precarga')) {
      addEventListener('lumio:revela', entrar, { once: true });
      setTimeout(entrar, 9500);   // por si la pantalla de carga no llegara a arrancar
    } else entrar();
  }
  // Google → web → WhatsApp: empieza al quedar a la vista y se inclina un poco hacia el ratón
  const escena = $('.escena');
  if (escena) {
    if (!('IntersectionObserver' in window)) escena.classList.add('entra');
    else {
      const ojo = new IntersectionObserver(([e]) => { if (e.isIntersecting) { escena.classList.add('entra'); ojo.disconnect(); } }, { threshold: 0.35 });
      ojo.observe(escena);
    }
    if (!quieto && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const zona = escena.closest('section');
      zona.addEventListener('pointermove', e => {
        const r = escena.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) / innerWidth, y = (e.clientY - r.top - r.height / 2) / innerHeight;
        escena.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`);
        escena.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`);
      }, { passive: true });
      zona.addEventListener('pointerleave', () => { escena.style.removeProperty('--ry'); escena.style.removeProperty('--rx'); });
    }
  }

  // El nombre del negocio: se escribe en la portada (o en el formulario de la demo) y sale en los
  // rótulos, en el mapa y en el mensaje de reseñas. Solo se guarda en esta pestaña, para que el
  // formulario ya lo tenga puesto; no se envía a ningún sitio.
  const NOMBRE = 'lumio-negocio';
  const encajar = () => $$('.rotulo').forEach(r => {
    const n = $('.negocio', r);
    if (!n || !r.clientWidth) return;
    n.style.removeProperty('--encoge');
    const cabe = r.clientWidth * 0.92 / n.getBoundingClientRect().width;
    if (cabe < 1) n.style.setProperty('--encoge', cabe.toFixed(3));
  });
  const ponerNegocio = nombre => {
    const limpio = nombre.replace(/\s+/g, ' ').trim().slice(0, 60);
    $$('.negocio').forEach(n => {
      const suyo = $('.negocio-suyo', n);
      if (!suyo) return;   // el rótulo de Lumio no cambia
      suyo.textContent = limpio;
      suyo.hidden = !limpio;
      $('.negocio-ejemplo', n).hidden = !!limpio;
    });
    encajar();
    try { limpio ? sessionStorage.setItem(NOMBRE, limpio) : sessionStorage.removeItem(NOMBRE); } catch {}
  };
  const camposNombre = $$('[data-prueba] input, #analisis [name=empresa]');
  let yaDicho = '';
  try { yaDicho = sessionStorage.getItem(NOMBRE) || ''; } catch {}
  if (yaDicho) { camposNombre.forEach(c => { if (!c.value) c.value = yaDicho; }); ponerNegocio(yaDicho); }
  camposNombre.forEach(c => c.addEventListener('input', () => ponerNegocio(c.value)));
  if ($('.rotulo')) {
    new ResizeObserver(encajar).observe($('.rotulo'));
    document.fonts?.ready.then(encajar);
    addEventListener('lumio:idioma', encajar);
  }

  const wa = $('[data-wa]');
  if (wa && whatsapp) { wa.href = `https://wa.me/${whatsapp}`; wa.hidden = false; }
  // «Hablar conmigo» de un añadido a medida: WhatsApp con el mensaje ya escrito, en el idioma de la página
  if (whatsapp) $$('[data-hablar]').forEach(a => {
    const poner = () => {
      const texto = document.documentElement.lang === 'ro' ? a.dataset.hablarRo : a.dataset.hablar;
      a.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(texto)}`;
    };
    poner();
    a.target = '_blank';
    a.rel = 'noopener';
    a.addEventListener('click', poner);
  });

  // Las posiciones se miden solo al cargar y al cambiar de tamaño; al hacer scroll
  // solo se compara con números guardados y se tocan clases si algo cambia,
  // así cada fotograma de scroll no obliga al navegador a recalcular la página.
  let pieArriba = Infinity;
  function medir() {
    const y = scrollY;
    pieArriba = pie ? pie.getBoundingClientRect().top + y : Infinity;
    alDesplazar();
  }
  let fija = null, visible = null, enPrecios = false;
  // La barra flotante se esconde mientras hay un carrusel en pantalla (precios, proyectos,
  // opiniones) o ya hay a la vista un botón que lleva a lo mismo (portada y cierre)
  const tapables = $$('.config, .proyectos-rejilla, .resenas, .prueba, .cierre-texto');
  if (tapables.length && 'IntersectionObserver' in window) {
    const dentro = new Set();
    const ojoBarra = new IntersectionObserver(es => {
      es.forEach(e => (e.isIntersecting ? dentro.add(e.target) : dentro.delete(e.target)));
      enPrecios = dentro.size > 0;
      alDesplazar();
    }, { rootMargin: '0px 0px 60px 0px' });
    tapables.forEach(t => ojoBarra.observe(t));
  }
  function actualizar() {
    pendiente = false;
    const y = scrollY, alto = innerHeight;
    const f = y > 60;
    // Aparece tras la portada y se esconde al llegar al pie
    const v = y > alto * 0.6 && pieArriba - y > alto - 20 && !enPrecios && !menu?.classList.contains('abierto');
    if (f !== fija) cabecera?.classList.toggle('fija', fija = f);
    if (v !== visible) atajo?.classList.toggle('visible', visible = v);
  }
  let pendiente = false;
  function alDesplazar() {
    if (!pendiente) { pendiente = true; requestAnimationFrame(actualizar); }
  }
  addEventListener('scroll', alDesplazar, { passive: true });
  movil.addEventListener?.('change', medir);
  // La primera medida la hace el propio ResizeObserver (llega con la página ya maquetada):
  // medir al cargar el script obligaría a maquetar todo de golpe en mitad de la precarga
  new ResizeObserver(medir).observe(document.body);

  const boton = $('.abrir-menu');
  const cerrar = () => { menu.classList.remove('abierto'); boton.setAttribute('aria-expanded', 'false'); alDesplazar(); };
  if (boton && menu) {
    boton.addEventListener('click', () => {
      boton.setAttribute('aria-expanded', menu.classList.toggle('abierto'));
      alDesplazar();
    });
    menu.addEventListener('click', e => { if (e.target.closest('a')) cerrar(); });
    addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
  }

  if ('IntersectionObserver' in window) {
    const ver = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visto'); ver.unobserve(e.target); }
    }), { threshold: 0.12 });
    $$('.aparece, .sube').forEach(el => ver.observe(el));
    // La calle del final se enciende cuando ya se ve casi entera
    const calleFinal = $('.calle-cierre');
    if (calleFinal) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { calleFinal.parentElement.classList.add('visto'); o.disconnect(); } }, { threshold: 0.45 }).observe(calleFinal);
  } else $$('.aparece, .sube, .cierre').forEach(el => el.classList.add('visto'));

  const carril = $('.carril');
  // Cada clic avanza una tarjeta desde donde iba a parar el anterior: así varios clics
  // seguidos se suman en vez de cortar el desplazamiento suave a medio camino
  let destino = null, soltarDestino = 0;
  $$('[data-mover]').forEach(b => b.addEventListener('click', () => {
    const paso = carril.firstElementChild.offsetWidth + 16;
    const maximo = carril.scrollWidth - carril.clientWidth;
    const base = Math.min(destino ?? carril.scrollLeft, maximo);
    destino = Math.max(0, Math.min(maximo, (Math.round(base / paso) + Number(b.dataset.mover)) * paso));
    carril.scrollTo({ left: destino, behavior: quieto ? 'auto' : 'smooth' });
    clearTimeout(soltarDestino);
    soltarDestino = setTimeout(() => { destino = null; }, 900);
  }));

  // Barra de progreso de un carril (solo transform) y flechas que se apagan en los extremos
  function progreso(pista, barra, atras, alante) {
    if (!pista || !barra) return;
    let fraccion = 1, maximo = 0, pendienteB = false;
    const pintarB = () => {
      pendienteB = false;
      const p = maximo > 0 ? Math.min(1, Math.max(0, pista.scrollLeft / maximo)) : 0;
      barra.style.transform = `translateX(${(p * (1 / fraccion - 1) * 100).toFixed(2)}%)`;
      const ini = p < 0.01, fin = p > 0.99;
      if (atras && atras.disabled !== ini) atras.disabled = ini;
      if (alante && alante.disabled !== fin) alante.disabled = fin;
    };
    const medirB = () => {
      maximo = pista.scrollWidth - pista.clientWidth;
      fraccion = Math.min(1, pista.clientWidth / (pista.scrollWidth || 1));
      barra.style.width = `${(fraccion * 100).toFixed(2)}%`;
      pintarB();
    };
    new ResizeObserver(medirB).observe(pista);
    pista.addEventListener('scroll', () => {
      if (!pendienteB) { pendienteB = true; requestAnimationFrame(pintarB); }
    }, { passive: true });
    return medirB;   // para volver a medir si cambia el contenido (filtros)
  }
  progreso(carril, $('.mandos .progreso i'), ...$$('[data-mover]'));
  progreso($('.resenas'), $('.resenas-progreso i'));

  // Webs de muestra: se recorren solas mientras están a la vista (el CSS anima «vivo»)
  // y, con ratón, se inclinan hacia el puntero con un reflejo de luz
  if (!quieto && 'IntersectionObserver' in window) {
    const ojoVistas = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('vivo', e.isIntersecting)), { threshold: 0.4 });
    $$('.proyecto .p-vista').forEach(v => ojoVistas.observe(v));
  }
  if (!quieto && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.proyecto').forEach(p => {
      const v = $('.p-vista', p);
      if (!v) return;
      p.addEventListener('pointermove', e => {
        const r = v.getBoundingClientRect();
        const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        v.style.setProperty('--ry', `${((x - 0.5) * 7).toFixed(2)}deg`);
        v.style.setProperty('--rx', `${((0.5 - y) * 5).toFixed(2)}deg`);
        v.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
        v.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
      });
      p.addEventListener('pointerleave', () => ['--rx', '--ry', '--gx', '--gy'].forEach(k => v.style.removeProperty(k)));
    });
  }

  // Precios: configurador. Cada opción marcada pone «con-<clave>» en .config (el CSS enseña esa
  // página o pieza en la muestra). Al marcar una página, la muestra va a ella; al marcar una pieza,
  // vuelve a Inicio y baja hasta ella. El total se recuenta, se desglosa y salta la diferencia.
  const config = $('.config');
  if (config) {
    const entradas = $$('.config-opciones input', config);
    const paginas = entradas.filter(e => e.name === 'pagina').map(e => e.value);
    const sitio = $('.cv-sitio', config);
    const cifras = $$('[data-total]', config);
    const saltos = $$('[data-salto]', config);
    const detalle = $('[data-pack-detalle]', config);
    const lineas = $('[data-lineas]', config);
    const ruta = $('[data-ruta]', config);
    const ejemplos = $$('[data-ejemplo]', config);
    // En la muestra a pantalla completa (móvil), los packs también se cambian desde abajo
    const cambiar = $$('[data-cambiar]', config);
    const pedir = $('.config-total [data-hablar]', config);
    const rutas = Object.fromEntries(config.dataset.rutas.split(' ').map(r => r.split(':')));
    const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';
    const suave = quieto ? 'auto' : 'smooth';
    let total = null, anim = 0;
    const contar = (de, a) => {
      cancelAnimationFrame(anim);
      const poner = n => cifras.forEach(c => { c.textContent = miles(n); });
      if (quieto || de === null) { poner(a); return; }
      const t0 = performance.now();
      const paso = t => {
        const k = Math.min(1, (t - t0) / 450);
        poner(Math.round(de + (a - de) * (1 - (1 - k) ** 3)));
        if (k < 1) anim = requestAnimationFrame(paso);
      };
      anim = requestAnimationFrame(paso);
    };
    let moverPieza, moverMenu;
    const ir = (pagina, arriba = true) => {
      if (!paginas.includes(pagina) || !config.classList.contains(`con-${pagina}`)) pagina = 'inicio';
      clearTimeout(moverPieza);
      clearTimeout(moverMenu);
      config.dataset.ver = pagina;
      const entrada = entradas.find(e => e.value === pagina);
      if (entrada) anunciar(entrada);
      if (ruta) ruta.textContent = rutas[pagina] ? `/${rutas[pagina]}` : '';
      // En la muestra estrecha el menú es una fila que se desliza: la pestaña activa, a la vista
      const menu = $('.cv-menu', config), activa = $(`[data-ir="${pagina}"]`, config);
      // (espera a que la pestaña nueva termine de abrirse)
      moverMenu = setTimeout(() => { if (menu && activa && menu.scrollWidth > menu.clientWidth) menu.scrollTo({ left: Math.max(0, activa.offsetLeft - menu.offsetLeft - 40), behavior: suave }); }, quieto ? 0 : 520);
      if (arriba) sitio?.scrollTo({ top: 0, behavior: 'auto' });
    };
    const packTxt = $('[data-pack]', config);
    const plazos = $('[data-plazos]', config);
    const pista = $('[data-pista]', config);
    // Primer uso de los precios en esta visita (para el panel; no se guarda nada en el aparato)
    let usado = false;
    const usar = e => {
      if (usado || !e.isTrusted) return;   // solo lo que toca una persona, no lo que dispara el código
      usado = true;
      setTimeout(() => anotar('configurador', { pack: ejemplos.find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.es || '' }), 0);
    };
    config.addEventListener('change', usar);
    config.addEventListener('click', e => { if (e.target.closest('[data-ejemplo], [data-cambiar], [data-anadir], [data-completar], .op')) usar(e); });
    const pintar = nueva => {
      let sueltas = 0;
      const elegidas = [];
      for (const e of entradas) {
        config.classList.toggle(`con-${e.value}`, e.checked);
        if (!e.checked) continue;
        sueltas += +e.dataset.precio;
        elegidas.push(e);
      }
      // Lo más barato: todo suelto o un pack más lo que se salga de él
      const marcadas = new Set(elegidas.filter(e => !e.disabled).map(e => e.value));
      const precioDe = e => +e.dataset.precio;
      let suma = sueltas, pack = null;
      for (const b of ejemplos) {
        const dentro = new Set(b.dataset.marca.split(' '));
        const fuera = elegidas.filter(e => !e.disabled && !dentro.has(e.value)).reduce((t, e) => t + precioDe(e), 0);
        if (+b.dataset.precio + fuera < suma) { suma = +b.dataset.precio + fuera; pack = b; }
      }
      // El pack se ve pulsado solo si lo elegido es exactamente el pack
      const exacto = ejemplos.find(b => { const m = b.dataset.marca.split(' '); return m.length === marcadas.size && m.every(x => marcadas.has(x)); });
      ejemplos.forEach(o => o.setAttribute('aria-pressed', o === exacto));
      cambiar.forEach(o => o.setAttribute('aria-pressed', o.dataset.cambiar === exacto?.dataset.ejemplo));
      const elegido = exacto;
      const ro = document.documentElement.lang === 'ro';
      const nombre = b => b.dataset[ro ? 'ro' : 'es'];
      if (plazos) plazos.textContent = ro ? `sau 2 plăți de ${miles(Math.ceil(suma / 2))}` : `o 2 pagos de ${miles(Math.ceil(suma / 2))}`;
      if (detalle) {
        if (elegido) {
          detalle.replaceChildren(elegido.dataset[ro ? 'resumenRo' : 'resumenEs']);
          if (elegido.dataset.suelto) {
            const tachado = document.createElement('s');
            tachado.textContent = miles(+elegido.dataset.suelto);
            detalle.append(ro ? ' · separat ' : ' · por separado ', tachado);
          }
        } else detalle.textContent = ro ? 'Pe măsură: alege mai jos ce vrei' : 'A tu medida: elige abajo lo que quieras';
      }
      // «Pack Completa: ahorras 440 €»; en el móvil la barra es estrecha y se queda en «Ahorras 440 €»
      if (packTxt) {
        if (pack) {
          const quien = document.createElement('span'), cuanto = document.createElement('span');
          quien.className = 'ct-pack-nombre';
          quien.textContent = ro ? `Pachet ${nombre(pack)}: ` : `Pack ${nombre(pack)}: `;
          cuanto.textContent = ro ? `economisești ${miles(sueltas - suma)}` : `ahorras ${miles(sueltas - suma)}`;
          packTxt.replaceChildren(quien, cuanto);
        } else packTxt.replaceChildren();
      }
      // Si al pack le falta algo, por el mismo precio se puede tener entero
      const faltan = pack ? pack.dataset.marca.split(' ').filter(x => !marcadas.has(x)) : [];
      if (pista) {
        pista.hidden = !faltan.length;
        if (faltan.length) {
          const nombres = faltan.map(x => entradas.find(e => e.value === x)?.dataset[ro ? 'ro' : 'es']).filter(Boolean).join(', ');
          pista.firstChild.textContent = ro ? `La același preț, pachetul ${nombre(pack)} include și: ${nombres}.` : `Por el mismo precio, el pack ${nombre(pack)} incluye también: ${nombres}.`;
          pista.lastChild.textContent = ro ? 'Adaugă' : 'Añadir';
          pista.lastChild.dataset.completar = pack.dataset.ejemplo;
        }
      }
      // La diferencia salta junto al total de la barra
      if (total !== null && suma !== total && !quieto) {
        saltos.forEach(salto => {
          salto.textContent = (suma > total ? '+' : '−') + miles(Math.abs(suma - total));
          salto.classList.remove('va'); void salto.offsetWidth; salto.classList.add('va');
        });
      }
      contar(total, suma);
      total = suma;
      // Desglose: una línea por cosa elegida; la recién marcada se ilumina un momento
      if (lineas) {
        const filas = elegidas.map(e => {
          const li = document.createElement('li');
          li.innerHTML = `<span></span><b>${miles(+e.dataset.precio)}</b>`;
          li.firstChild.textContent = e.dataset[ro ? 'ro' : 'es'];
          if (e.value === nueva) li.className = 'nueva';
          return li;
        });
        if (pack) {
          const li = document.createElement('li');
          li.className = 'ahorro';
          li.innerHTML = `<span></span><b>−${miles(sueltas - suma)}</b>`;
          li.firstChild.textContent = ro ? `Pachet ${nombre(pack)}` : `Pack ${nombre(pack)}`;
          filas.push(li);
        }
        lineas.replaceChildren(...filas);
      }
      // Mensaje de WhatsApp y resumen para el formulario de la demo, con lo elegido
      const listaEs = elegido ? `Pack ${elegido.dataset.es}` : elegidas.map(e => e.dataset.es).join(', ');
      const listaRo = elegido ? `Pachetul ${elegido.dataset.ro}` : elegidas.map(e => e.dataset.ro).join(', ');
      if (pedir) {
        pedir.dataset.hablar = `Hola, quiero una web así: ${listaEs}. Total: ${miles(suma)}. ¿Lo hablamos?`;
        pedir.dataset.hablarRo = `Bună, vreau un site așa: ${listaRo}. Total: ${miles(suma)}. Putem vorbi?`;
      }
      try {
        sessionStorage.setItem('lumio-web', `${listaEs} (${miles(suma)})`);
        sessionStorage.setItem('lumio-pack', JSON.stringify({ pack: (elegido || pack)?.dataset.ejemplo || '', exacto: !!elegido, es: listaEs, ro: listaRo, total: miles(suma) }));
      } catch {}
      // La muestra enseña lo nuevo: una página se abre; una pieza, en Inicio y bajando hasta ella
      if (!nueva) { ir(config.dataset.ver, false); return; }
      if (paginas.includes(nueva)) { ir(nueva); return; }
      clearTimeout(moverPieza);
      const pieza = $(`[data-pieza="${nueva}"]`, config);
      if (pieza) {
        if (config.dataset.ver !== 'inicio') ir('inicio');
        pieza.classList.remove('recien'); void pieza.offsetWidth; pieza.classList.add('recien');
        moverPieza = setTimeout(() => {
          const y = pieza.getBoundingClientRect().top - sitio.getBoundingClientRect().top;
          sitio.scrollTo({ top: sitio.scrollTop + y - $('.cv-nav', sitio).offsetHeight, behavior: suave });
        }, 80);
      }
    };
    entradas.forEach(e => e.addEventListener('change', () => {
      if (!e.checked && config.dataset.ver === e.value) ir('inicio');
      pintar(e.checked ? e.value : null);
      anunciar(e);
    }));
    // Ejemplos de un toque: marcan su lista y la muestra vuelve a Inicio
    ejemplos.forEach(b => b.addEventListener('click', () => {
      const marca = new Set(b.dataset.marca.split(' '));
      entradas.forEach(e => { if (!e.disabled) e.checked = marca.has(e.value); });
      ir('inicio');
      pintar(null);
    }));
    // La muestra acompaña al formulario en móvil. Los atajos usan el scroll de la landing.
    const estrecho = matchMedia('(max-width: 900px)');
    const vista = $('.config-der', config);
    const grupos = $$('.config-opciones fieldset', config);
    const atajos = $$('.editor-grupos button', config);
    const estado = $('.editor-estado', config);
    const horizontal = matchMedia('(min-width: 560px) and (max-height: 520px)');
    const superior = () => parseFloat(getComputedStyle(vista).top) + (horizontal.matches ? 0 : vista.offsetHeight) + 8;
    let grupoActivo = -1;
    const actualizarGrupo = () => {
      if (!estrecho.matches || config.classList.contains('hoja')) return;
      const rect = config.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) return;
      const limite = superior() + 24;
      let actual = 0;
      grupos.forEach((g, i) => { if (g.getBoundingClientRect().top <= limite) actual = i; });
      if (actual === grupoActivo) return;
      grupoActivo = actual;
      atajos.forEach((b, i) => b.setAttribute('aria-pressed', i === actual));
    };
    atajos.forEach((b, i) => b.addEventListener('click', () => {
      window.scrollBy({ top: grupos[i].getBoundingClientRect().top - superior(), behavior: suave });
    }));
    addEventListener('scroll', actualizarGrupo, { passive: true });
    addEventListener('resize', actualizarGrupo);
    actualizarGrupo();
    function anunciar(entrada) {
      const ro = document.documentElement.lang === 'ro';
      const nombre = entrada.dataset[ro ? 'ro' : 'es'];
      estado.textContent = entrada.checked ? nombre : (ro ? 'Eliminat · ' : 'Quitado · ') + nombre;
    }
    // Los huecos de la muestra añaden lo que falta
    $$('[data-anadir]', config).forEach(b => b.addEventListener('click', () => {
      const e = entradas.find(x => x.value === b.dataset.anadir);
      if (e && !e.checked) e.click();
    }));
    cambiar.forEach(b => b.addEventListener('click', () => $(`[data-ejemplo="${b.dataset.cambiar}"]`, config)?.click()));
    // «Añadirlo»: completa el pack que ya se está pagando
    $('[data-completar]', config)?.addEventListener('click', ev => {
      $(`[data-ejemplo="${ev.currentTarget.dataset.completar}"]`, config)?.click();
    });
    // El menú de la muestra se puede tocar para ir de una página a otra
    $$('[data-ir]', config).forEach(b => b.addEventListener('click', () => ir(b.dataset.ir)));
    // Ver la muestra en ordenador o en móvil
    const aparatos = $$('[data-aparato]', config);
    aparatos.forEach(b => b.addEventListener('click', () => {
      aparatos.forEach(o => o.setAttribute('aria-pressed', o === b));
      config.classList.toggle('movil', b.dataset.aparato === 'movil');
    }));
    // Móvil: la muestra se abre en una hoja que sube desde abajo (Esc, la X o tocar fuera la cierran)
    let antes = null;
    const abierta = () => config.classList.contains('hoja');
    const cerrarHoja = () => {
      if (!abierta()) return;
      config.classList.remove('hoja');
      document.documentElement.classList.remove('hoja-abierta');
      antes?.focus?.({ preventScroll: true });
    };
    $$('[data-hoja]', config).forEach(b => b.addEventListener('click', () => {
      antes = b;
      config.classList.add('hoja');
      document.documentElement.classList.add('hoja-abierta');
      $('.hoja-seguir', config)?.focus({ preventScroll: true });
    }));
    $$('[data-hoja-cerrar]', config).forEach(b => b.addEventListener('click', cerrarHoja));
    config.addEventListener('click', e => { if (e.target === config) cerrarHoja(); });
    addEventListener('keydown', e => { if (e.key === 'Escape') cerrarHoja(); });
    estrecho.addEventListener('change', () => { cerrarHoja(); actualizarGrupo(); });
    addEventListener('lumio:idioma', () => pintar(null));
    pintar(null);
  }

  // «Más información» de cada plan: abre su ventana; se cierra con la X, Esc o tocando fuera
  $$('[data-abre]').forEach(b => {
    const v = document.getElementById(b.dataset.abre);
    if (!v?.showModal) return;
    b.addEventListener('click', () => { v.showModal(); $('.ficha-caja', v).scrollTop = 0; });
    $('[data-cierra]', v).addEventListener('click', () => v.close());
    v.addEventListener('click', e => { if (e.target === v) v.close(); });
    v.addEventListener('close', () => b.focus({ preventScroll: true }));
  });

  // Proyectos de muestra: filtros por sector y ficha en una ventana
  const rejilla = $('.proyectos-rejilla');
  const ficha = $('.ficha:not(.plan-info)');
  if (rejilla) {
    const tarjetas = $$('.proyecto', rejilla);
    const filtros = $$('[data-filtro]');
    const remedir = progreso(rejilla, $('.proyectos-progreso i'));
    filtros.forEach(b => b.addEventListener('click', () => {
      const f = b.dataset.filtro;
      filtros.forEach(o => o.setAttribute('aria-pressed', o === b));
      let n = 0;
      for (const t of tarjetas) {
        const ver = f === 'todos' || t.dataset.cat === f;
        t.hidden = !ver;
        // Las que quedan entran con un fundido corto, una detrás de otra
        if (ver && !quieto && t.animate) t.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }],
          { duration: 420, delay: n++ * 50, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
      }
      rejilla.scrollLeft = 0;
      remedir?.();
    }));

    if (ficha?.showModal) {
      const cuerpo = $('.ficha-cuerpo', ficha);
      let origen = null;
      rejilla.addEventListener('click', e => {
        const t = e.target.closest('.proyecto');
        if (!t) return;
        const datos = $('.ficha-datos', t).cloneNode(true);
        // La copia de la ficha va quieta: sin «vivo» ni la inclinación del ratón
        const copia = $('.p-vista', t).cloneNode(true);
        copia.classList.remove('vivo');
        ['--rx', '--ry', '--gx', '--gy'].forEach(k => copia.style.removeProperty(k));
        cuerpo.replaceChildren(copia, ...datos.childNodes);
        $('h3', cuerpo).id = 'ficha-titulo';
        const demo = $('.demo', cuerpo);
        if (demo) {
          // Etiqueta y título van a la columna libre junto a la demo
          $('.demo-lado', demo).append($('.proyecto-meta', cuerpo), $('h3', cuerpo));
          prepararDemo(demo, $('.p-vista', cuerpo));
        }
        // El botón lleva al análisis con el sector ya escrito
        const cta = $('.ficha-cta', ficha);
        if (cta) cta.href = t.dataset.sector ? `analisis.html?sector=${encodeURIComponent(t.dataset.sector)}` : 'analisis.html';
        // Lo que va debajo del botón (la nota de «muestra»; el proyecto real no la lleva)
        $('.ficha-pie-extra', ficha).replaceChildren(...$$('.al-pie', cuerpo));
        origen = $('.proyecto-abrir', t);
        ficha.showModal();
        $('.ficha-caja', ficha).scrollTop = 0;
      });
      $('.ficha-cerrar', ficha).addEventListener('click', () => ficha.close());
      // Clic fuera de la caja (en el velo): cierra
      ficha.addEventListener('click', e => { if (e.target === ficha) ficha.close(); });
      ficha.addEventListener('close', () => origen?.focus({ preventScroll: true }));
      // Al cambiar de idioma, la copia abierta quedaría en el idioma anterior
      addEventListener('lumio:idioma', () => { if (ficha.open) ficha.close(); });
    }
  }

  // Cinta de oficios: se para fuera de pantalla y con su botón (también en el móvil)
  const oficios = $('.oficios');
  if (oficios) {
    const pausa = $('.cinta-pausa', oficios);
    pausa?.addEventListener('click', () => {
      oficios.classList.toggle('parada');
    });
    if ('IntersectionObserver' in window)
      new IntersectionObserver(([e]) => oficios.classList.toggle('fuera', !e.isIntersecting)).observe(oficios);
  }

  // Demo de la ficha: un trocito de la web de muestra que se puede tocar.
  // El HTML trae todos los textos (traducidos por idioma.js); aquí solo se cambian estados.
  function prepararDemo(demo, vista) {
    const inicial = $('.demo-caja', demo).cloneNode(true);
    const miles = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const limpio = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    const latir = el => { if (!quieto) { el.classList.remove('cambia'); void el.offsetWidth; el.classList.add('cambia'); } };
    const poner = (out, valor) => {
      if (!out || out.textContent === valor) return;
      out.textContent = valor;
      latir(out);
    };
    function calcular(caja, aviso) {
      const pulsados = $$('button[aria-pressed="true"]', caja);
      const total = pulsados.reduce((s, b) => s + (+b.dataset.precio || 0), 0);
      if (caja.hasAttribute('data-rango')) {
        poner($('output[data-min]', caja), miles(Math.round(total * .95 / 1000) * 1000));
        poner($('output[data-max]', caja), miles(Math.round(total * 1.05 / 1000) * 1000));
      } else if ($('[data-precio]', caja)) poner($('output', caja), miles(total));
      const reloj = $('[data-tiempo]', caja);
      if (reloj) {
        const m = pulsados.reduce((s, b) => s + (+b.dataset.minutos || 0), 0);
        reloj.textContent = m >= 60 ? `${Math.floor(m / 60)}\u00a0h${m % 60 ? `\u00a0${m % 60}\u00a0min` : ''}` : `${m}\u00a0min`;
        $('[data-accion]', caja).disabled = !m;
      }
      // Web en otro idioma: cambia el titular y el botón de la vista de arriba
      const lengua = $('[data-titular][aria-pressed="true"]', caja);
      if (lengua && vista) {
        const tit = $('.p-titular', vista);
        if (tit.textContent !== lengua.dataset.titular) {
          const d = lengua.dataset;
          const cambios = [[tit, d.titular], [$('.p-cta', vista), d.cta], [$('.p-ante', vista), d.ante], [$('.p-sub', vista), d.sub]];
          $$('.p-links i', vista).forEach((el, i) => cambios.push([el, d.links.split('|')[i]]));
          for (const [el, texto] of cambios) {
            if (!el || !texto) continue;
            el.textContent = texto;
            if (aviso) latir(el);
          }
          vista.lang = lengua.lang;
        }
      }
    }
    function terminar(caja, resumen) {
      $('.demo-resumen', caja).textContent = resumen;
      caja.classList.add('hecho');
      // El foco va al mensaje final: así el lector de pantalla lo lee entero
      $('.demo-fin p', caja).focus({ preventScroll: true });
    }
    demo.onclick = e => {
      const b = e.target.closest('button');
      const caja = $('.demo-caja', demo);
      if (!b || !caja.contains(b)) return;
      if (b.hasAttribute('data-reinicio')) {
        const nueva = inicial.cloneNode(true);
        caja.replaceWith(nueva);
        calcular(nueva, true);
        $('button', nueva)?.focus({ preventScroll: true });
        return;
      }
      const grupo = b.closest('[data-grupo]');
      if (grupo) {
        $$('button', grupo).forEach(o => o.setAttribute('aria-pressed', o === b));
        if (b.dataset.dia) caja.dataset.dia = b.dataset.dia;
        if (b.dataset.i) b.closest('.demo-juego').dataset.i = b.dataset.i;
      } else if (b.closest('[data-multi]')) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
      if (b.hasAttribute('data-sig')) {
        b.setAttribute('aria-pressed', 'true');
        const n = +caja.dataset.paso + 1;
        if (n > 3) terminar(caja, $$('.demo-paso [aria-pressed="true"]', caja).map(limpio).join(' · '));
        else {
          caja.dataset.paso = n;
          $(`.demo-paso[data-n="${n}"] button`, caja)?.focus({ preventScroll: true });
        }
      } else if (b.hasAttribute('data-hora')) {
        terminar(caja, `${limpio($('[data-grupo] [aria-pressed="true"]', caja))} · ${limpio(b)}`);
      } else if (b.hasAttribute('data-accion')) {
        const precio = $$('.demo-precios>span', caja).find(el => getComputedStyle(el).display !== 'none');
        const partes = [...$$('[data-grupo] [aria-pressed="true"], [data-multi] [aria-pressed="true"] span', caja).map(limpio),
          limpio(precio || $('.demo-total b', caja)), limpio($('[data-tiempo]', caja))];
        terminar(caja, partes.filter(Boolean).join(' · '));
      } else calcular(caja, true);
    };
    calcular($('.demo-caja', demo));
  }

  // «Cómo trabajo»: gráficos parados fuera de pantalla y, en pantallas táctiles,
  // el icono de cada tarjeta se anima al quedar a la vista (no hay «hover»)
  if (carril && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => carril.classList.toggle('anda', e.isIntersecting && !quieto)).observe(carril);
    if (matchMedia('(hover: none)').matches) {
      const enVista = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('en-vista', e.isIntersecting)),
        { root: carril, threshold: 0.7 });
      $$('.carta', carril).forEach(c => enVista.observe(c));
    }
  }

  // Comparador antes / después: la web de antes va encima dentro de una máscara;
  // máscara y contenido se desplazan en sentidos opuestos (solo transform, sin repintar)
  // y las dos webs miden lo mismo, así el texto nunca se recoloca al arrastrar.
  const comparador = $('.comparador');
  if (comparador) {
    const mascara = $('.antes-mascara', comparador);
    const antes = $('.vista.antes', comparador);
    const divisor = $('.divisor', comparador);
    const rango = $('.comparador-rango', comparador);
    const impacto = $('.impacto');
    let pct = 50, ancho = 0, pendienteC = false, pista = null, caja = null;

    const pintarC = () => {
      pendienteC = false;
      mascara.style.transform = `translateX(${(pct - 100).toFixed(2)}%)`;
      antes.style.transform = `translateX(${(100 - pct).toFixed(2)}%)`;
      divisor.style.transform = `translateX(${(pct / 100 * ancho).toFixed(1)}px)`;
      // Las métricas cambian al cruzar la mitad (en el empate gana «después»)
      const estado = pct > 50 ? 'antes' : 'despues';
      if (impacto && impacto.dataset.estado !== estado) impacto.dataset.estado = estado;
    };
    const poner = v => {
      pct = Math.min(100, Math.max(0, v));
      if (!pendienteC) { pendienteC = true; requestAnimationFrame(pintarC); }
    };
    // El recuadro se mide al pulsar, no en cada movimiento
    const desde = e => poner(((e.clientX - caja.left) / caja.width) * 100);
    const fijarValor = () => { rango.value = Math.round(pct); };
    const pararPista = () => { if (pista) { cancelAnimationFrame(pista); pista = null; fijarValor(); } };

    // Ratón: mueve al pulsar. Dedo: espera a ver si el gesto es horizontal
    // (si es vertical, el navegador hace scroll y cancela), y un toque sin mover salta ahí.
    let arrastre = null;
    comparador.addEventListener('pointerdown', e => {
      pararPista();
      arrastre = { id: e.pointerId, tactil: e.pointerType !== 'mouse', movido: false };
      caja = comparador.getBoundingClientRect();
      try { comparador.setPointerCapture(e.pointerId); } catch {}
      comparador.classList.add('arrastrando');
      if (!arrastre.tactil) desde(e);
    });
    comparador.addEventListener('pointermove', e => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      arrastre.movido = true;
      desde(e);
    });
    const soltar = e => {
      if (!arrastre) return;
      if (e.type === 'pointerup' && arrastre.tactil && !arrastre.movido) desde(e);
      arrastre = null;
      comparador.classList.remove('arrastrando');
      fijarValor();
    };
    comparador.addEventListener('pointerup', soltar);
    comparador.addEventListener('pointercancel', soltar);
    // Teclado (flechas) a través del control de rango oculto
    rango.addEventListener('input', () => { pararPista(); poner(+rango.value); });
    rango.addEventListener('focus', pararPista);

    // La web de antes no se adapta: se maqueta a 1000 px y se encoge entera si no cabe
    const antesTodo = $('.a-todo', comparador);
    new ResizeObserver(([e]) => {
      ancho = e.contentRect.width;
      antesTodo.style.setProperty('--esc', Math.min(1, ancho / 1000).toFixed(4));
      comparador.classList.toggle('escala', ancho < 750);
      pintarC();
    }).observe(comparador);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        comparador.classList.toggle('cerca', e.isIntersecting);
        // Sin capas no se anima: si la invitación sigue en marcha, se corta y vuelve al centro
        if (!e.isIntersecting && pista) { pararPista(); poner(50); fijarValor(); }
      }, { rootMargin: '300px 0px' }).observe(comparador);
    } else comparador.classList.add('cerca');

    // La web de antes carga a trozos la primera vez que asoma (sin animaciones, ya cargada)
    if (quieto || !('IntersectionObserver' in window)) comparador.classList.add('cargada');
    else {
      const vigia = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        vigia.disconnect();
        comparador.classList.add('cargada');
      }, { threshold: 0.3 });
      vigia.observe(comparador);
    }

    // Ver como ordenador o como móvil
    const navegador = comparador.closest('.navegador');
    const modos = document.querySelectorAll('[data-modo]');
    for (const b of modos) b.addEventListener('click', () => {
      const movil = b.dataset.modo === 'movil';
      if (movil === navegador.classList.contains('telefono')) return;
      const cambiar = () => {
        navegador.classList.toggle('telefono', movil);
        for (const o of modos) o.setAttribute('aria-pressed', o === b);
      };
      if (!quieto && document.startViewTransition) document.startViewTransition(cambiar);
      else cambiar();
    });

    // Invitación: al aparecer en pantalla se mueve solo una vez (50 → 68 → 32 → 50)
    if (!quieto && 'IntersectionObserver' in window) {
      const tramos = [[50, 68, 650], [68, 32, 1000], [32, 50, 650]];
      const suave = u => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
      const invitar = () => {
        let i = 0, t0 = null;
        const paso = ahora => {
          if (t0 === null) t0 = ahora;
          const [de, a, dur] = tramos[i];
          const u = Math.min(1, (ahora - t0) / dur);
          poner(de + (a - de) * suave(u));
          if (u >= 1) { i++; t0 = ahora; if (i === tramos.length) { pista = null; fijarValor(); return; } }
          pista = requestAnimationFrame(paso);
        };
        pista = requestAnimationFrame(paso);
      };
      const ojo = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        ojo.disconnect();
        setTimeout(() => { if (!arrastre && document.activeElement !== rango) invitar(); }, 250);
      }, { threshold: 0.55 });
      ojo.observe(comparador);
    }
  }

  // Datos de contacto del pie
  const lista = $('[data-contacto]');
  if (lista && (whatsapp || email)) {
    lista.replaceChildren();
    for (const [texto, href] of [
      whatsapp && ['WhatsApp', `https://wa.me/${whatsapp}`],
      email && [email, `mailto:${email}`]
    ].filter(Boolean)) {
      const li = document.createElement('li');
      const a = Object.assign(document.createElement('a'), { textContent: texto, href });
      li.append(a);
      lista.append(li);
    }
  }

  // A qué se dedica: viene de la cinta de oficios o de una ficha (?sector=…) y hay atajos
  const sector = $('#sector');
  if (sector) {
    const campo = sector.closest('.campo-sector');
    const t = s => (window.lumioTexto || (x => x))(s);
    const rapidos = $$('.rapidos [data-sector]');
    const marcar = () => rapidos.forEach(b => b.setAttribute('aria-pressed', b.textContent.trim() === sector.value.trim()));
    let pedido = (new URLSearchParams(location.search).get('sector') || '').slice(0, 60).trim();
    let mostrado = '';
    if (pedido) {
      sector.value = mostrado = t(pedido);
      campo.classList.add('prellenado');
    }
    rapidos.forEach(b => b.addEventListener('click', () => {
      sector.value = b.textContent.trim();
      pedido = '';
      campo.classList.remove('prellenado');
      marcar();
      $('[name=zona]')?.focus();
    }));
    sector.addEventListener('input', () => { campo.classList.remove('prellenado'); marcar(); });
    // Al cambiar de idioma, lo que puso la web cambia con ella (lo que escribió la persona, no)
    addEventListener('lumio:idioma', () => {
      const elegido = rapidos.find(b => b.getAttribute('aria-pressed') === 'true');
      if (elegido) sector.value = elegido.textContent.trim();
      else if (pedido && sector.value === mostrado) sector.value = mostrado = t(pedido);
      marcar();
    });
    marcar();
  }

  // Demo: qué pack se prepara. Llega elegido desde Precios (o ?pack=) y cambia lo que incluye
  const demoPacks = $$('[data-demo-pack]');
  if (demoPacks.length) {
    const campo = $('input[name=pack]');
    const propia = $('.demo-propia');
    const elegir = clave => {
      demoPacks.forEach(b => b.setAttribute('aria-pressed', b.dataset.demoPack === clave));
      $$('[data-incluye]').forEach(d => { d.hidden = d.dataset.incluye !== clave; });
      campo.value = clave;
    };
    let guardado = null;
    try { guardado = JSON.parse(sessionStorage.getItem('lumio-pack') || 'null'); } catch {}
    const pedido = new URLSearchParams(location.search).get('pack');
    const inicial = [pedido, guardado?.pack].find(c => c && demoPacks.some(b => b.dataset.demoPack === c));
    if (inicial) elegir(inicial);
    // Si en Precios eligió cosas sueltas, se le recuerda (el pack es el más parecido)
    const pintarPropia = () => {
      if (!propia) return;
      const sirve = guardado && !guardado.exacto && guardado.es && campo.value === guardado.pack;
      propia.hidden = !sirve;
      if (sirve) {
        const ro = document.documentElement.lang === 'ro';
        propia.innerHTML = '';
        const b = document.createElement('b');
        b.textContent = `${ro ? guardado.ro : guardado.es} (${guardado.total})`;
        propia.append(ro ? 'Ai ales în prețuri: ' : 'En precios elegiste: ', b, ro ? '. O pregătim pe baza acestui pachet.' : '. La preparo sobre este pack.');
      }
    };
    pintarPropia();
    addEventListener('lumio:idioma', pintarPropia);
    demoPacks.forEach(b => b.addEventListener('click', () => { elegir(b.dataset.demoPack); pintarPropia(); }));
    // Al vaciar el formulario (volver atrás), las tarjetas siguen al campo
    campo.form?.addEventListener('reset', () => setTimeout(() => { elegir(campo.value); pintarPropia(); }));
  }

  // El formulario guarda la solicitud en la hoja de Google (si hay «registro» en config.js)
  // y luego abre WhatsApp o el correo con el mensaje escrito: así no se pierde nadie
  // aunque no llegue a pulsar enviar
  const form = $('#analisis');
  // Intro pasa al siguiente campo en vez de enviar a medias
  form?.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.matches('input:not([type=checkbox])')) return;
    const campos = $$('input', form);
    const siguiente = campos[campos.indexOf(e.target) + 1];
    if (siguiente) { e.preventDefault(); siguiente.focus(); }
  });
  // Al volver a la página, el formulario aparece vacío
  addEventListener('pageshow', e => { if (e.persisted) form?.reset(); });
  form?.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(form);
    let elegida = '';
    try { elegida = sessionStorage.getItem('lumio-web') || ''; } catch {}
    const botonPack = $(`[data-demo-pack="${d.get('pack')}"]`, form);
    const packDemo = botonPack ? `${botonPack.dataset.es} (${$('.pack-precio', botonPack).firstChild.textContent.trim()} + IVA)` : '';
    const mensaje = [
      'Hola, quiero la demostración gratis de mi negocio.',
      `Nombre: ${d.get('nombre')}`,
      `Negocio: ${d.get('empresa')}`,
      `A qué se dedica: ${d.get('sector')}`,
      `Zona: ${d.get('zona')}`,
      `Web o ficha de Google: ${d.get('web') || 'no tengo'}`,
      `Contacto: ${d.get('contacto')}`
    ].concat(packDemo ? [`Demo del pack: ${packDemo}`] : [], elegida && !elegida.startsWith('Pack ') ? [`Lo que eligió en precios: ${elegida}`] : []).join('\n');
    const aviso = $('.aviso', form);
    const t = window.lumioTexto || (s => s);
    if (registro) {
      const datos = JSON.stringify({ ...Object.fromEntries(['nombre', 'empresa', 'sector', 'zona', 'web', 'contacto'].map(k => [k, d.get(k) || ''])),
        tipo: 'demo', pack: botonPack?.dataset.es || '', eligio: elegida && !elegida.startsWith('Pack ') ? elegida : '', idioma: document.documentElement.lang });
      // text/plain: no hace falta permiso CORS y el envío sigue aunque la página cambie a WhatsApp
      try { navigator.sendBeacon(registro, new Blob([datos], { type: 'text/plain;charset=utf-8' })) || fetch(registro, { method: 'POST', body: datos, mode: 'no-cors', keepalive: true }); } catch {}
    }
    if (whatsapp || email) form.reset();
    if (whatsapp) {
      location.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`;
      aviso.textContent = t('Se abre WhatsApp con el mensaje preparado. Pulsa enviar para que me llegue.');
    } else if (email) {
      location.href = `mailto:${email}?subject=${encodeURIComponent('Demostración gratis')}&body=${encodeURIComponent(mensaje)}`;
      aviso.textContent = t('Se abre tu correo con el mensaje preparado. Pulsa enviar para que me llegue.');
    } else {
      aviso.textContent = t('El formulario aún no tiene destino: falta rellenar js/config.js. No se ha enviado nada.');
    }
  });
})();
