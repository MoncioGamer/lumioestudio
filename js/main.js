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

  const wa = $('[data-wa]');
  if (wa && whatsapp) { wa.href = `https://wa.me/${whatsapp}`; wa.hidden = false; }

  // Primero se mide todo y después se cambian clases, una sola vez por fotograma:
  // mezclar medidas y cambios obliga al navegador a recalcular la página en cada evento.
  function actualizar() {
    pendiente = false;
    const y = scrollY, alto = innerHeight;
    // Aparece tras la portada y se esconde al llegar al pie
    const antesDelPie = !pie || pie.getBoundingClientRect().top > alto - 20;
    // El círculo más cercano al centro queda activo: en escritorio el centro vertical
    // de la pantalla; en móvil, el centro del carrusel que se desliza de lado
    const enCarrusel = movil.matches && carrusel;
    const centro = enCarrusel ? (() => { const r = carrusel.getBoundingClientRect(); return r.left + r.width / 2; })() : alto / 2;
    let mejor, distancia = Infinity;
    for (const c of circulos) {
      const r = c.getBoundingClientRect();
      const d = Math.abs(enCarrusel ? r.left + r.width / 2 - centro : r.top + r.height / 2 - centro);
      if (d < distancia) { distancia = d; mejor = c; }
    }
    const menuAbierto = $('.menu.abierto');
    cabecera?.classList.toggle('fija', y > 60);
    atajo?.classList.toggle('visible', y > alto * 0.6 && antesDelPie && !menuAbierto);
    circulos.forEach(c => c.classList.toggle('activo', c === mejor));
    const indice = circulos.indexOf(mejor);
    puntosCarrusel.forEach((p, i) => p.classList.toggle('activo', i === indice));
  }
  let pendiente = false;
  function alDesplazar() {
    if (!pendiente) { pendiente = true; requestAnimationFrame(actualizar); }
  }
  addEventListener('scroll', alDesplazar, { passive: true });
  carrusel?.addEventListener('scroll', alDesplazar, { passive: true });
  movil.addEventListener?.('change', alDesplazar);
  actualizar();

  const boton = $('.abrir-menu');
  const menu = $('.menu');
  const cerrar = () => { menu.classList.remove('abierto'); boton.setAttribute('aria-expanded', 'false'); };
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
    $$('.aparece').forEach(el => ver.observe(el));
  } else $$('.aparece').forEach(el => el.classList.add('visto'));

  const carril = $('.carril');
  $$('[data-mover]').forEach(b => b.addEventListener('click', () => {
    const paso = carril.firstElementChild.offsetWidth + 16;
    carril.scrollBy({ left: paso * Number(b.dataset.mover), behavior: quieto ? 'auto' : 'smooth' });
  }));

  // Comparador antes / después: la web de antes va encima y se recorta con clip-path,
  // así las dos miden lo mismo y el texto nunca se recoloca al arrastrar.
  const comparador = $('.comparador');
  if (comparador) {
    const antes = $('.vista.antes', comparador);
    const divisor = $('.divisor', comparador);
    const rango = $('.comparador-rango', comparador);
    const impacto = $('.impacto');
    let pct = 50, ancho = comparador.clientWidth, pendienteC = false, pista = null;

    const pintarC = () => {
      pendienteC = false;
      antes.style.clipPath = `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`;
      divisor.style.transform = `translateX(${(pct / 100 * ancho).toFixed(1)}px)`;
      // Las métricas cambian al cruzar la mitad (en el empate gana «después»)
      const estado = pct > 50 ? 'antes' : 'despues';
      if (impacto && impacto.dataset.estado !== estado) impacto.dataset.estado = estado;
    };
    const poner = v => {
      pct = Math.min(100, Math.max(0, v));
      rango.value = Math.round(pct);
      if (!pendienteC) { pendienteC = true; requestAnimationFrame(pintarC); }
    };
    const desde = e => {
      const r = comparador.getBoundingClientRect();
      poner(((e.clientX - r.left) / r.width) * 100);
    };
    const pararPista = () => { if (pista) { cancelAnimationFrame(pista); pista = null; } };

    // Ratón: mueve al pulsar. Dedo: espera a ver si el gesto es horizontal
    // (si es vertical, el navegador hace scroll y cancela), y un toque sin mover salta ahí.
    let arrastre = null;
    comparador.addEventListener('pointerdown', e => {
      pararPista();
      arrastre = { id: e.pointerId, tactil: e.pointerType !== 'mouse', movido: false };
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
    };
    comparador.addEventListener('pointerup', soltar);
    comparador.addEventListener('pointercancel', soltar);
    // Teclado (flechas) a través del control de rango oculto
    rango.addEventListener('input', () => { pararPista(); poner(+rango.value); });
    rango.addEventListener('focus', pararPista);

    new ResizeObserver(() => { ancho = comparador.clientWidth; pintarC(); }).observe(comparador);
    pintarC();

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
          if (u >= 1) { i++; t0 = ahora; if (i === tramos.length) { pista = null; return; } }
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
    if (whatsapp || email) form.reset();
    if (whatsapp) {
      location.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`;
      aviso.textContent = 'Se abre WhatsApp con el mensaje preparado. Pulsa enviar para que me llegue.';
    } else if (email) {
      location.href = `mailto:${email}?subject=${encodeURIComponent('Análisis gratis')}&body=${encodeURIComponent(mensaje)}`;
      aviso.textContent = 'Se abre tu correo con el mensaje preparado. Pulsa enviar para que me llegue.';
    } else {
      aviso.textContent = 'El formulario aún no tiene destino: falta rellenar js/config.js. No se ha enviado nada.';
    }
  });
})();
