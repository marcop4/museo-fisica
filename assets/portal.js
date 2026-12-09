/**
 * portal.js
 * Controlador del Hall Principal del Museo Itinerante de Ciencia y Tecnología (CPU — UNSM).
 * Lee exclusivamente desde ./objetos.json y reutiliza MuseumChatbot en modo guía general.
 */

import { getEngraving } from './engravings.js';
import { MuseumChatbot } from './chatbot.js';

let allObjects = [];
let currentFilter = 'todas';
let searchTerm = '';

const gridEl = document.getElementById('exhibits-grid');
const emptyEl = document.getElementById('empty-state');
const searchInput = document.getElementById('catalog-search');
const filterBtns = document.querySelectorAll('.filter-pill');
const wingJumpBtns = document.querySelectorAll('[data-wing-jump]');
const navCountEl = document.getElementById('nav-active-count');

const modalEl = document.getElementById('dossier-modal');
const modalCloseBtn = document.getElementById('dossier-close');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCard(obj) {
  const hasSim = Boolean(obj.ruta_simulador);
  const badgeHtml = hasSim
    ? `<span class="state-badge active plate-badge-corner"><span class="live-dot" aria-hidden="true"></span>Interactiva 3D</span>`
    : '';

  const visualHtml = obj.imagen
    ? `<img src="${escapeHtml(obj.imagen)}" alt="Maqueta ${escapeHtml(obj.nombre)}" loading="lazy" />
       <div class="showcase-vignette" aria-hidden="true"></div>`
    : `<div class="plate-grid-bg" aria-hidden="true"></div>${getEngraving(obj.id)}`;

  const qrHref = `./objeto/?id=${encodeURIComponent(obj.id)}`;
  const simLinkHtml = hasSim
    ? `<a href="${escapeHtml(obj.ruta_simulador)}" class="exhibit-cta" style="text-decoration:none;" title="Abrir simulador 3D">3D ↗</a>`
    : '';

  return `
    <article class="exhibit-card ${hasSim ? 'is-active' : ''}" data-qr-href="${qrHref}">
      <a href="${qrHref}" class="exhibit-plate" aria-label="Explorar ${escapeHtml(obj.nombre)}">
        <span class="plate-code-corner">${escapeHtml(obj.codigo || obj.id.toUpperCase())}</span>
        ${badgeHtml}
        ${visualHtml}
        ${obj.firma ? `<span class="plate-signature" title="Encargado">${escapeHtml(obj.firma)}</span>` : ''}
      </a>
      <div class="exhibit-body">
        <span class="exhibit-wing">${escapeHtml(obj.sala)}</span>
        <h3 class="exhibit-title">
          <a href="${qrHref}" style="color:inherit;text-decoration:none;">${escapeHtml(obj.nombre)}</a>
        </h3>
        <p class="exhibit-summary">${escapeHtml(obj.descripcion)}</p>
        <div class="exhibit-footer">
          <code class="exhibit-formula">${escapeHtml(obj.formula || '')}</code>
          <div style="display:inline-flex;align-items:center;gap:12px;flex-shrink:0;">
            ${simLinkHtml}
            <a href="${qrHref}" class="exhibit-cta" style="text-decoration:none;">Consultar →</a>
          </div>
        </div>
      </div>
    </article>
  `;
}

function renderCatalog() {
  const q = searchTerm.trim().toLowerCase();
  const filtered = allObjects.filter((obj) => {
    const matchWing = currentFilter === 'todas' || obj.salaId === currentFilter;
    if (!matchWing) return false;
    if (!q) return true;
    const ctxStr = typeof obj.contexto_ia === 'string'
      ? obj.contexto_ia
      : Object.values(obj.contexto_ia || {}).join(' ');
    const aliasStr = Array.isArray(obj.alias) ? obj.alias.join(' ') : '';
    const hay = `${obj.nombre} ${obj.sala} ${obj.descripcion} ${obj.formula || ''} ${obj.firma || ''} ${aliasStr} ${ctxStr}`.toLowerCase();
    return hay.includes(q);
  });

  gridEl.innerHTML = filtered.map(renderCard).join('');
  emptyEl.hidden = filtered.length > 0;
}

if (modalCloseBtn && modalEl) {
  modalCloseBtn.addEventListener('click', () => { modalEl.hidden = true; });
}

function setFilter(wing) {
  currentFilter = wing;
  filterBtns.forEach((btn) => {
    const active = btn.dataset.filter === wing;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  renderCatalog();
}

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => setFilter(btn.dataset.filter));
});

wingJumpBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    setFilter(btn.dataset.wingJump);
    document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

searchInput.addEventListener('input', (ev) => {
  searchTerm = ev.target.value;
  renderCatalog();
});

// Control del drawer flotante del Guía IA General
const openChatBtn = document.getElementById('btn-open-general-chat');
const closeChatBtn = document.getElementById('btn-close-general-chat');
const chatDrawer = document.getElementById('general-chat-drawer');

function toggleGeneralChat(forceOpen) {
  const willOpen = typeof forceOpen === 'boolean' ? forceOpen : chatDrawer.hidden;
  chatDrawer.hidden = !willOpen;
  openChatBtn.setAttribute('aria-expanded', String(willOpen));
}

if (openChatBtn && closeChatBtn && chatDrawer) {
  openChatBtn.addEventListener('click', () => toggleGeneralChat());
  closeChatBtn.addEventListener('click', () => toggleGeneralChat(false));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !chatDrawer.hidden) toggleGeneralChat(false);
  });
}

async function init() {
  let data;
  try {
    const res = await fetch('./objetos.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await res.json();
    allObjects = data.objetos || [];
  } catch (err) {
    console.error('Error cargando objetos.json:', err);
    gridEl.innerHTML = '<p class="empty-state">Ejecuta el sitio desde un servidor local (o GitHub Pages) para cargar el catálogo desde <code>objetos.json</code>.</p>';
    return;
  }

  const countByWing = new Map();
  for (const { salaId } of allObjects) {
    countByWing.set(salaId, (countByWing.get(salaId) ?? 0) + 1);
  }

  wingJumpBtns.forEach((btn) => {
    const count = countByWing.get(btn.dataset.wingJump) ?? 0;
    btn.querySelector('.crest-qty').textContent = `${String(count).padStart(2, '0')} →`;
  });

  filterBtns.forEach((btn) => {
    const wing = btn.dataset.filter;
    const count = wing === 'todas' ? allObjects.length : (countByWing.get(wing) ?? 0);
    btn.querySelector('.pill-n').textContent = count;
  });

  if (navCountEl) {
    navCountEl.innerHTML = `<span class="pill-dot" aria-hidden="true"></span><span>${allObjects.length} Maquetas · QR + IA</span>`;
  }

  renderCatalog();

  // Montar el mismo componente MuseumChatbot en modo guía general del museo
  const mountEl = document.getElementById('general-chatbot-mount');
  if (mountEl) {
    new MuseumChatbot({
      container: mountEl,
      mode: 'general',
      object: null,
      allObjects,
      museo: data.museo || {},
      compact: true
    });
  }
}

init();
