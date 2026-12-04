/**
 * objeto.js
 * Controlador de la vista dinámica QR (/objeto/:id o /objeto/?id=:id).
 * Lee ../objetos.json, renderiza la maqueta correspondiente y monta MuseumChatbot con su contexto_ia.
 */

import { getEngraving } from '../assets/engravings.js';
import { MuseumChatbot } from '../assets/chatbot.js';

function resolveObjectId() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('id');
  if (fromQuery) return fromQuery.trim().toLowerCase();

  // También soporta rutas limpias /objeto/<id>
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
    loadingEl.textContent = 'No se pudo cargar objetos.json. Abre el proyecto desde un servidor web o GitHub Pages.';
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

  document.title = `${obj.nombre} · Museo Itinerante (CPU — UNSM)`;
  document.getElementById('qr-code-badge').textContent = `${obj.codigo || obj.id.toUpperCase()} · ${obj.sala.toUpperCase()}`;
  document.getElementById('qr-code').textContent = obj.codigo || obj.id.toUpperCase();
  document.getElementById('qr-sala').textContent = obj.sala;
  document.getElementById('qr-nombre').textContent = obj.nombre;
  document.getElementById('qr-descripcion').textContent = obj.descripcion;

  if (obj.formula) {
    document.getElementById('qr-formula').textContent = obj.formula;
    document.getElementById('qr-formula-wrap').hidden = false;
  }

  const visualEl = document.getElementById('qr-visual');
  const thumbEl = document.getElementById('qr-mobile-thumb');
  const imgUrl = resolveAssetPath(obj.imagen);
  const signatureHtml = obj.firma
    ? `<span class="plate-signature" title="Encargado de maqueta">${obj.firma}</span>`
    : '';

  document.getElementById('qr-mobile-kicker').textContent = `${obj.codigo || obj.id.toUpperCase()} · ${obj.sala.toUpperCase()}`;
  document.getElementById('qr-mobile-title').textContent = obj.nombre;

  if (imgUrl) {
    visualEl.innerHTML = `
      <img src="${imgUrl}" alt="Fotografía de ${obj.nombre}" />
      <div class="showcase-vignette" aria-hidden="true"></div>
      ${signatureHtml}
    `;
    if (thumbEl) thumbEl.innerHTML = `<img src="${imgUrl}" alt="${obj.nombre}" />`;
  } else {
    visualEl.innerHTML = `
      <div class="plate-grid-bg" aria-hidden="true"></div>
      ${getEngraving(obj.id)}
      ${signatureHtml}
    `;
    if (thumbEl) thumbEl.innerHTML = getEngraving(obj.id);
  }

  if (obj.ruta_simulador) {
    const simBtn = document.getElementById('qr-sim-btn');
    simBtn.href = resolveAssetPath(obj.ruta_simulador);
    simBtn.hidden = false;
  }

  contentEl.hidden = false;

  // Montar el componente único de Chatbot en modo objeto (inyecta contexto_ia automáticamente)
  new MuseumChatbot({
    container: document.getElementById('qr-chatbot-mount'),
    mode: 'object',
    object: obj,
    allObjects,
    museo: data.museo || {}
  });
}

init();
