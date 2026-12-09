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

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeImages(obj) {
  if (Array.isArray(obj.imagenes) && obj.imagenes.length > 0) {
    return obj.imagenes
      .map((entry) => {
        if (typeof entry === 'string') {
          return { src: resolveAssetPath(entry), caption: '' };
        }
        return {
          src: resolveAssetPath(entry?.src),
          caption: entry?.caption || ''
        };
      })
      .filter((item) => Boolean(item.src));
  }
  const single = resolveAssetPath(obj.imagen);
  return single ? [{ src: single, caption: '' }] : [];
}

function setupGallery(visualEl, obj, images, signatureHtml) {
  let currentIndex = 0;

  visualEl.classList.add('has-gallery');
  visualEl.innerHTML = `
    <img class="qr-gallery-img" src="${escapeHtml(images[0].src)}" alt="${escapeHtml(images[0].caption || `Fotografía de ${obj.nombre}`)}" />
    <div class="showcase-vignette" aria-hidden="true"></div>
    <span class="qr-gallery-counter" id="qr-gallery-counter">1 / ${images.length}</span>
    <button type="button" class="qr-gallery-nav prev" id="qr-gal-prev" aria-label="Foto anterior">‹</button>
    <button type="button" class="qr-gallery-nav next" id="qr-gal-next" aria-label="Siguiente foto">›</button>
    <button type="button" class="qr-gallery-zoom" id="qr-gal-zoom" aria-label="Ampliar fotografía" title="Ver en tamaño completo">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>
    </button>
    ${signatureHtml}
  `;

  const bar = document.createElement('div');
  bar.className = 'qr-gallery-bar';
  bar.innerHTML = `
    <p class="qr-gallery-caption" id="qr-gallery-caption">${escapeHtml(images[0].caption)}</p>
    <div class="qr-gallery-thumbs" role="tablist" aria-label="Fotografías de ${escapeHtml(obj.nombre)}">
      ${images.map((img, i) => `
        <button type="button" class="qr-thumb ${i === 0 ? 'active' : ''}" data-idx="${i}" role="tab" aria-selected="${i === 0}" aria-label="Ver foto ${i + 1}${img.caption ? `: ${escapeHtml(img.caption)}` : ''}">
          <img src="${escapeHtml(img.src)}" alt="" loading="lazy" />
        </button>
      `).join('')}
    </div>
  `;
  visualEl.insertAdjacentElement('afterend', bar);

  const lightbox = document.createElement('div');
  lightbox.className = 'qr-lightbox';
  lightbox.hidden = true;
  lightbox.setAttribute('role', 'dialog');
  lightbox.setAttribute('aria-modal', 'true');
  lightbox.setAttribute('aria-label', `Galería ampliada de ${obj.nombre}`);
  lightbox.innerHTML = `
    <button type="button" class="qr-lightbox-close" id="qr-lb-close" aria-label="Cerrar vista ampliada">✕</button>
    <button type="button" class="qr-gallery-nav prev" id="qr-lb-prev" aria-label="Foto anterior">‹</button>
    <figure class="qr-lightbox-figure">
      <img id="qr-lb-img" src="" alt="" />
      <figcaption id="qr-lb-caption"></figcaption>
    </figure>
    <button type="button" class="qr-gallery-nav next" id="qr-lb-next" aria-label="Siguiente foto">›</button>
  `;
  document.body.appendChild(lightbox);

  const mainImg = visualEl.querySelector('.qr-gallery-img');
  const counterEl = document.getElementById('qr-gallery-counter');
  const captionEl = document.getElementById('qr-gallery-caption');
  const thumbs = bar.querySelectorAll('.qr-thumb');
  const lbImg = document.getElementById('qr-lb-img');
  const lbCaption = document.getElementById('qr-lb-caption');

  function showSlide(idx) {
    currentIndex = (idx + images.length) % images.length;
    const item = images[currentIndex];
    mainImg.src = item.src;
    mainImg.alt = item.caption || `Fotografía ${currentIndex + 1} de ${obj.nombre}`;
    counterEl.textContent = `${currentIndex + 1} / ${images.length}`;
    captionEl.textContent = item.caption || '';
    captionEl.hidden = !item.caption;
    thumbs.forEach((btn, i) => {
      const active = i === currentIndex;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (!lightbox.hidden) {
      lbImg.src = item.src;
      lbImg.alt = mainImg.alt;
      lbCaption.textContent = `${currentIndex + 1} / ${images.length}${item.caption ? ` — ${item.caption}` : ''}`;
    }
  }

  function openLightbox() {
    lightbox.hidden = false;
    showSlide(currentIndex);
  }

  function closeLightbox() {
    lightbox.hidden = true;
  }

  document.getElementById('qr-gal-prev').addEventListener('click', () => showSlide(currentIndex - 1));
  document.getElementById('qr-gal-next').addEventListener('click', () => showSlide(currentIndex + 1));
  document.getElementById('qr-gal-zoom').addEventListener('click', openLightbox);
  mainImg.addEventListener('click', openLightbox);

  thumbs.forEach((btn) => {
    btn.addEventListener('click', () => showSlide(Number(btn.dataset.idx)));
  });

  document.getElementById('qr-lb-close').addEventListener('click', closeLightbox);
  document.getElementById('qr-lb-prev').addEventListener('click', () => showSlide(currentIndex - 1));
  document.getElementById('qr-lb-next').addEventListener('click', () => showSlide(currentIndex + 1));
  lightbox.addEventListener('click', (ev) => {
    if (ev.target === lightbox) closeLightbox();
  });

  document.addEventListener('keydown', (ev) => {
    if (lightbox.hidden) return;
    if (ev.key === 'Escape') closeLightbox();
    if (ev.key === 'ArrowLeft') showSlide(currentIndex - 1);
    if (ev.key === 'ArrowRight') showSlide(currentIndex + 1);
  });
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
  const images = normalizeImages(obj);
  const imgUrl = images[0]?.src || null;
  const signatureHtml = obj.firma
    ? `<span class="plate-signature" title="Encargado">${escapeHtml(obj.firma)}</span>`
    : '';

  if (images.length > 1) {
    setupGallery(visualEl, obj, images, signatureHtml);
  } else if (imgUrl) {
    visualEl.innerHTML = `
      <img src="${escapeHtml(imgUrl)}" alt="Fotografía de ${escapeHtml(obj.nombre)}" />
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
