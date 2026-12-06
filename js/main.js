(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { whatsapp = '', email = '' } = window.CONTACTO || {};

  const cabecera = $('.cabecera');
  const circulos = $$('.circulos li');
  const carrusel = $('.circulos');
  const puntosCarrusel = $$('.circulos-puntos i');
  const movil = matchMedia('(max-width: 900px)');
  const atajo = $('.atajo');
  const pie = $('.pie');
  const menu = $('.menu');

  const wa = $('[data-wa]');
  if (wa && whatsapp) { wa.href = `https://wa.me/${whatsapp}`; wa.hidden = false; }

  // Las posiciones se miden solo al cargar y al cambiar de tamaño; al hacer scroll
  // solo se compara con números guardados y se tocan clases si algo cambia,
  // así cada fotograma de scroll no obliga al navegador a recalcular la página.
  let pieArriba = Infinity, centros = [], enCarrusel = false, anchoCarrusel = 0;
  function medir() {
    enCarrusel = movil.matches && !!carrusel;
    const y = scrollY;
    pieArriba = pie ? pie.getBoundingClientRect().top + y : Infinity;
    // Escritorio: centro vertical de cada círculo en la página.
    // Móvil: centro horizontal dentro del carrusel (con su scroll ya descontado).
    anchoCarrusel = carrusel ? carrusel.clientWidth : 0;
    const base = enCarrusel ? carrusel.getBoundingClientRect().left - carrusel.scrollLeft : 0;
    centros = circulos.map(c => {
      const r = c.getBoundingClientRect();
      return enCarrusel ? r.left - base + r.width / 2 : r.top + y + r.height / 2;
    });
    alDesplazar();
  }
  let fija = null, visible = null, activo = -1, enPrecios = false;
  // La barra flotante se esconde mientras hay un carrusel en pantalla (precios, proyectos,
  // opiniones): así nunca tapa sus botones ni su barra de progreso
  const tapables = $$('.planes, .proyectos-rejilla, .resenas');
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
    const centro = enCarrusel ? carrusel.scrollLeft + anchoCarrusel / 2 : y + alto / 2;
    let mejor = -1, distancia = Infinity;
    centros.forEach((c, i) => { const d = Math.abs(c - centro); if (d < distancia) { distancia = d; mejor = i; } });
    const f = y > 60;
    // Aparece tras la portada y se esconde al llegar al pie
    const v = y > alto * 0.6 && pieArriba - y > alto - 20 && !enPrecios && !menu?.classList.contains('abierto');
    if (f !== fija) cabecera?.classList.toggle('fija', fija = f);
    if (v !== visible) atajo?.classList.toggle('visible', visible = v);
    if (mejor !== activo) {
      circulos[activo]?.classList.remove('activo');
      puntosCarrusel[activo]?.classList.remove('activo');
      circulos[mejor]?.classList.add('activo');
      puntosCarrusel[mejor]?.classList.add('activo');
      activo = mejor;
    }
  }
  let pendiente = false;
  function alDesplazar() {
    if (!pendiente) { pendiente = true; requestAnimationFrame(actualizar); }
  }
  addEventListener('scroll', alDesplazar, { passive: true });
  carrusel?.addEventListener('scroll', alDesplazar, { passive: true });
  movil.addEventListener?.('change', medir);
  // La primera medida la hace el propio ResizeObserver (llega con la página ya maquetada):
  // medir al cargar el script obligaría a maquetar todo de golpe en mitad de la precarga
  new ResizeObserver(medir).observe(document.body);
  if (carrusel) new ResizeObserver(medir).observe(carrusel);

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
  } else $$('.aparece, .sube').forEach(el => el.classList.add('visto'));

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
  progreso($('.planes'), $('.planes-progreso i'));
  progreso($('.resenas'), $('.resenas-progreso i'));

  // Proyectos de muestra: filtros por sector y ficha en una ventana
  const rejilla = $('.proyectos-rejilla');
  const ficha = $('.ficha');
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
        cuerpo.replaceChildren($('.p-vista', t).cloneNode(true), ...datos.childNodes);
        $('h3', cuerpo).id = 'ficha-titulo';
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

  // El formulario no guarda nada: abre WhatsApp o el correo con el mensaje escrito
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
    const mensaje = [
      'Hola, quiero el análisis gratis de mi negocio.',
      `Nombre: ${d.get('nombre')}`,
      `Negocio: ${d.get('empresa')}`,
      `A qué se dedica: ${d.get('sector')}`,
      `Zona: ${d.get('zona')}`,
      `Web o ficha de Google: ${d.get('web') || 'no tengo'}`,
      `Contacto: ${d.get('contacto')}`
    ].join('\n');
    const aviso = $('.aviso', form);
    const t = window.lumioTexto || (s => s);
    if (whatsapp || email) form.reset();
    if (whatsapp) {
      location.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`;
      aviso.textContent = t('Se abre WhatsApp con el mensaje preparado. Pulsa enviar para que me llegue.');
    } else if (email) {
      location.href = `mailto:${email}?subject=${encodeURIComponent('Análisis gratis')}&body=${encodeURIComponent(mensaje)}`;
      aviso.textContent = t('Se abre tu correo con el mensaje preparado. Pulsa enviar para que me llegue.');
    } else {
      aviso.textContent = t('El formulario aún no tiene destino: falta rellenar js/config.js. No se ha enviado nada.');
    }
  });
})();
