/**
 * objeto.js
 * Controlador de la vista dinámica QR (/objeto/:id o /objeto/?id=:id).
 * Lee ../objetos.json, renderiza la maqueta y monta MuseumChatbot con su contexto_ia.
 */

import { getEngraving } from '../assets/engravings.js';
import { MuseumChatbot } from '../assets/chatbot.js';

function resolveObjectId() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('id');
  if (fromQuery) return fromQuery.trim().toLowerCase();

  const match = window.location.pathname.match(/\/objeto\/([^/]+)\/?$/i);
  if (match && match[1] && match[1].toLowerCase() !== 'index.html') {
    return decodeURIComponent(match[1]).trim().toLowerCase();
  }
  return null;
}

function resolveAssetPath(relPath) {
  if (!relPath) return null;
  if (/^https?:\/\//i.test(relPath) || relPath.startsWith('/')) return relPath;
  return `../${relPath.replace(/^\.\//, '')}`;
}

async function init() {
  const loadingEl = document.getElementById('qr-loading');
  const contentEl = document.getElementById('qr-content');
  const notFoundEl = document.getElementById('qr-not-found');

  let data;
  try {
    const res = await fetch('../objetos.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await res.json();
  } catch (err) {
    loadingEl.textContent = 'No se pudo cargar la información del museo.';
    return;
  }

  const allObjects = data.objetos || [];
  const targetId = resolveObjectId();
  const obj = allObjects.find((item) => item.id.toLowerCase() === targetId);

  loadingEl.hidden = true;

  if (!obj) {
    notFoundEl.hidden = false;
    const linksBox = document.getElementById('qr-valid-links');
    linksBox.innerHTML = allObjects
      .map((o) => `<a href="./?id=${encodeURIComponent(o.id)}">${o.nombre}</a>`)
      .join('');
    return;
  }

  document.title = `${obj.nombre} · Museo Itinerante`;
  document.getElementById('qr-code').textContent = obj.codigo || obj.id.toUpperCase();
  document.getElementById('qr-sala').textContent = obj.sala;
  document.getElementById('qr-nombre').textContent = obj.nombre;
  document.getElementById('qr-descripcion').textContent = obj.descripcion;

  if (obj.formula) {
    document.getElementById('qr-formula').textContent = obj.formula;
    document.getElementById('qr-formula-wrap').hidden = false;
  }

  const visualEl = document.getElementById('qr-visual');
  const imgUrl = resolveAssetPath(obj.imagen);
  const signatureHtml = obj.firma
    ? `<span class="plate-signature" title="Encargado">${obj.firma}</span>`
    : '';

  if (imgUrl) {
    visualEl.innerHTML = `
      <img src="${imgUrl}" alt="Fotografía de ${obj.nombre}" />
      <div class="showcase-vignette" aria-hidden="true"></div>
      ${signatureHtml}
    `;
  } else {
    visualEl.innerHTML = `
      <div class="plate-grid-bg" aria-hidden="true"></div>
      ${getEngraving(obj.id)}
      ${signatureHtml}
    `;
  }

  if (obj.ruta_simulador) {
    const simBtn = document.getElementById('qr-sim-btn');
    simBtn.href = resolveAssetPath(obj.ruta_simulador);
    simBtn.hidden = false;
  }

  contentEl.hidden = false;

  // Selector nativo móvil (Curador / Ficha) sin mezclar ambas tarjetas en el mismo scroll
  const vtabs = document.querySelectorAll('.qr-vtab');
  vtabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      document.body.dataset.mobileView = view;
      vtabs.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  });

  // Sincronizar alto exacto del viewport visible (Firefox/Chrome Android + teclado virtual)
  if (window.visualViewport) {
    const baseHeight = window.visualViewport.height;
    const syncViewport = () => {
      const h = window.visualViewport.height;
      document.documentElement.style.setProperty('--vvh', `${Math.round(h)}px`);
      document.body.classList.toggle('kb-open', h < baseHeight - 120);
      if (document.body.dataset.mobileView === 'chat') {
        window.scrollTo(0, 0);
      }
    };
    syncViewport();
    window.visualViewport.addEventListener('resize', syncViewport);
  }

  new MuseumChatbot({
    container: document.getElementById('qr-chatbot-mount'),
    mode: 'object',
    object: obj,
    allObjects,
    museo: data.museo || {},
    thumbUrl: imgUrl
  });
}

init();
