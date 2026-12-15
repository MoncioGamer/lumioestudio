// Selector de idioma ES / RO, sin librerías.
// La web se escribe en español. El rumano está en js/ro.json (lo genera generar.py a partir
// de textos_ro.py) y solo se descarga si alguien lo elige. Cada clave es el texto en español
// tal cual está en la página: el contenido de un elemento (con sus <em> o <br>) o un trozo
// de texto suelto. Se recorre la página una vez, se cambia lo que tiene traducción y se
// apunta cómo deshacerlo para volver al español al instante.
// La preferencia se guarda en localStorage; el script del <head> oculta la página mientras
// llega el rumano para que no se vea un instante en español.
(() => {
  const CLAVE = 'lumio-idioma';
  const raiz = document.documentElement;
  const RUTA = document.currentScript?.dataset.ro;
  const ATRIBUTOS = ['aria-label', 'title', 'placeholder', 'alt'];
  const norm = s => s.replace(/\s+/g, ' ').trim();
  const tituloEs = document.title;
  let actual = 'es', dic = null, carga = null, cola = Promise.resolve();
  const deshacer = [];

  const pedir = () => (carga ??= fetch(RUTA).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => (dic = d), e => { carga = null; throw e; }));

  function traducir() {
    const paseo = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 3) {
          const k = norm(n.nodeValue);
          if (k && dic[k] !== undefined) {
            const antes = n.nodeValue, [, ini, fin] = antes.match(/^(\s*)[\s\S]*?(\s*)$/);
            n.nodeValue = ini + dic[k] + fin;
            deshacer.push(() => { n.nodeValue = antes; });
          }
          return NodeFilter.FILTER_SKIP;
        }
        if (n.matches('script,style,svg,noscript,[data-sin-traducir]')) return NodeFilter.FILTER_REJECT;
        for (const a of ATRIBUTOS) {
          const v = n.getAttribute(a);
          if (v && dic[norm(v)] !== undefined) {
            n.setAttribute(a, dic[norm(v)]);
            deshacer.push(() => n.setAttribute(a, v));
          }
        }
        // Elemento entero (texto con <em>, <br>…): se cambia de una vez y no se baja más
        if (n.textContent.length < 900) {
          const k = norm(n.innerHTML);
          if (dic[k] !== undefined) {
            const antes = n.innerHTML;
            n.innerHTML = dic[k];
            deshacer.push(() => { n.innerHTML = antes; });
            return NodeFilter.FILTER_REJECT;
          }
        }
        return NodeFilter.FILTER_SKIP;
      }
    });
    while (paseo.nextNode());
    if (dic[tituloEs]) document.title = dic[tituloEs];
  }
  function volver() {
    while (deshacer.length) deshacer.pop()();
    document.title = tituloEs;
  }
  function marcar() {
    raiz.classList.remove('ro-espera');
    raiz.lang = actual;
    for (const b of document.querySelectorAll('[data-idioma]')) b.setAttribute('aria-pressed', b.dataset.idioma === actual);
  }

  async function aplicar(id, guardar) {
    if (id !== actual) {
      if (id === 'ro') {
        try { await pedir(); } catch { marcar(); return; }   // sin red: se queda en español
        traducir();
      } else volver();
      actual = id;
      raiz.lang = id;
      dispatchEvent(new CustomEvent('lumio:idioma', { detail: id }));
    }
    marcar();
    if (guardar) try { localStorage.setItem(CLAVE, id); } catch {}
  }
  const poner = (id, guardar) => (cola = cola.then(() => aplicar(id, guardar)));

  // Para los textos que escribe otro script (avisos del formulario)
  window.lumioTexto = s => (actual === 'ro' && dic?.[s]) || s;

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-idioma]');
    if (b) poner(b.dataset.idioma, true);
  });
  let guardado = null;
  try { guardado = localStorage.getItem(CLAVE); } catch {}
  if (guardado === 'ro') poner('ro'); else marcar();
})();
