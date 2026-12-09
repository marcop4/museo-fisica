/**
 * main.js
 * Orquestador del Simulador 3D de «El Movimiento de los Cuerpos» (MOD-MEC-01).
 * Conecta el modelo físico puro (physics.js) con el renderizador 3D (AnatomyModel3D.js)
 * y la interfaz de laboratorio / despiece.
 */

import { computeTelemetry, OPTICAL_DISCS, MACHINE_PARTS, MACHINE_SPECS } from './physics.js';
import { AnatomyModel3D } from './AnatomyModel3D.js';

const stageEl = document.getElementById('three-stage');
const fallbackEl = document.getElementById('webgl-fallback');

// Estado de simulación suavizado
let targetCrankRps = 0;
let currentCrankRps = 0;
let isSpinning = false;
let activeDiscId = OPTICAL_DISCS[0].id;
let selectedPartId = '';

// Elementos de telemetría
const lblRegime = document.getElementById('lbl-regime');
const lblF1 = document.getElementById('lbl-f1');
const lblF2 = document.getElementById('lbl-f2');
const lblRpm2 = document.getElementById('lbl-rpm2');
const lblTorque = document.getElementById('lbl-torque');
const lblFusionPct = document.getElementById('lbl-fusion-pct');
const fusionBar = document.getElementById('fusion-bar');

// Controles de laboratorio
const btnToggleSpin = document.getElementById('btn-toggle-spin');
const lblSpinBtn = document.getElementById('lbl-spin-btn');
const btnFusionPreset = document.getElementById('btn-fusion-preset');
const btnStop = document.getElementById('btn-stop');
const speedRange = document.getElementById('speed-range');
const speedOut = document.getElementById('speed-out');

// Selector de discos
const discSelectorEl = document.getElementById('disc-selector');
const discTitleEl = document.getElementById('disc-title');
const discPhenomEl = document.getElementById('disc-phenom');
const discEffectEl = document.getElementById('disc-effect');

// Controles de despiece
const explodeRange = document.getElementById('explode-range');
const explodeOut = document.getElementById('explode-out');
const btnAssemble = document.getElementById('btn-assemble');
const btnExplode = document.getElementById('btn-explode');
const partsSelectorEl = document.getElementById('parts-selector');
const partTagEl = document.getElementById('part-tag');
const partNameEl = document.getElementById('part-name');
const partDescEl = document.getElementById('part-desc');

let model = null;

function updateDiscUI(discId) {
  activeDiscId = discId;
  const disc = OPTICAL_DISCS.find((d) => d.id === discId) || OPTICAL_DISCS[0];
  discTitleEl.textContent = disc.name;
  discPhenomEl.textContent = disc.phenomenon;
  discEffectEl.textContent = disc.effect;

  discSelectorEl.querySelectorAll('.disc-btn').forEach((btn) => {
    const active = btn.dataset.disc === discId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function updatePartUI(partId) {
  selectedPartId = partId || '';
  const part = MACHINE_PARTS.find((p) => p.id === selectedPartId) || MACHINE_PARTS[0];
  partTagEl.textContent = part.tag;
  partNameEl.textContent = part.name;
  partDescEl.textContent = part.desc;

  partsSelectorEl.querySelectorAll('.part-btn').forEach((btn) => {
    const active = btn.dataset.part === selectedPartId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function renderSelectors() {
  discSelectorEl.innerHTML = OPTICAL_DISCS.map((d) => `
    <button type="button" class="disc-btn ${d.id === activeDiscId ? 'active' : ''}" data-disc="${d.id}" aria-pressed="${d.id === activeDiscId}">
      ${d.shortName}
    </button>
  `).join('');

  partsSelectorEl.innerHTML = MACHINE_PARTS.map((p) => `
    <button type="button" class="part-btn ${p.id === selectedPartId ? 'active' : ''}" data-part="${p.id}" aria-pressed="${p.id === selectedPartId}">
      ${p.name}
    </button>
  `).join('');

  discSelectorEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.disc-btn');
    if (!btn) return;
    const id = btn.dataset.disc;
    updateDiscUI(id);
    model?.setDisc(id);
  });

  partsSelectorEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.part-btn');
    if (!btn) return;
    const id = btn.dataset.part;
    updatePartUI(id);
    model?.selectPart(id);
  });

  updateDiscUI(activeDiscId);
  updatePartUI('');
}

function setSpeed(rps) {
  targetCrankRps = Math.max(0, Math.min(MACHINE_SPECS.maxCrankRps, rps));
  isSpinning = targetCrankRps > 0.05;
  speedRange.value = targetCrankRps.toFixed(1);
  speedOut.textContent = `${targetCrankRps.toFixed(1)} RPS (${Math.round(targetCrankRps * 60)} RPM)`;
  btnToggleSpin.setAttribute('aria-pressed', String(isSpinning));
  lblSpinBtn.textContent = isSpinning ? 'Pausar giro' : 'Girar manivela';
}

function setExplodePct(pct) {
  const clamped = Math.max(0, Math.min(100, pct));
  explodeRange.value = String(clamped);
  const label = clamped === 0 ? 'Armado' : clamped === 100 ? 'Despiezado' : 'Parcial';
  explodeOut.textContent = `${clamped}% (${label})`;
  model?.setExplode(clamped / 100);
}

function switchTab(mode) {
  const isLab = mode === 'lab';
  document.getElementById('tab-lab').classList.toggle('active', isLab);
  document.getElementById('tab-lab').setAttribute('aria-selected', String(isLab));
  document.getElementById('tab-teardown').classList.toggle('active', !isLab);
  document.getElementById('tab-teardown').setAttribute('aria-selected', String(!isLab));
  document.getElementById('panel-lab').hidden = !isLab;
  document.getElementById('panel-teardown').hidden = isLab;

  if (isLab) {
    setExplodePct(0);
    updatePartUI('');
    model?.selectPart('');
  } else {
    setSpeed(0);
    setExplodePct(65);
  }
}

function bindControls() {
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchTab(tab.dataset.mode));
  });

  btnToggleSpin.addEventListener('click', () => {
    if (isSpinning) setSpeed(0);
    else setSpeed(3.6); // 3.6 RPS en manivela = 16.2 RPS en disco (activa fusión)
  });

  btnFusionPreset.addEventListener('click', () => setSpeed(4.5)); // 4.5 * 4.5 = 20.25 RPS
  btnStop.addEventListener('click', () => setSpeed(0));

  speedRange.addEventListener('input', () => {
    setSpeed(parseFloat(speedRange.value) || 0);
  });

  explodeRange.addEventListener('input', () => {
    setExplodePct(parseInt(explodeRange.value, 10) || 0);
  });
  btnAssemble.addEventListener('click', () => setExplodePct(0));
  btnExplode.addEventListener('click', () => setExplodePct(100));

  document.getElementById('btn-cam-in').addEventListener('click', () => model?.zoomBy(0.84));
  document.getElementById('btn-cam-out').addEventListener('click', () => model?.zoomBy(1.18));
  document.getElementById('btn-cam-reset').addEventListener('click', () => model?.resetCamera());
}

function updateTelemetryDOM(t) {
  lblF1.textContent = `${t.f1.toFixed(1)} RPS`;
  lblF2.textContent = `${t.f2.toFixed(1)} RPS`;
  lblRpm2.textContent = `${Math.round(t.rpm2)} RPM`;
  const ratioPct = ((MACHINE_SPECS.D2_cm / MACHINE_SPECS.D1_cm) * MACHINE_SPECS.eta * 100).toFixed(1);
  lblTorque.textContent = t.f1 > 0.05 ? `${t.tau2.toFixed(2)} N·m (${ratioPct}%)` : `${ratioPct}%`;

  const fusionPct = Math.round(t.fusion * 100);
  lblFusionPct.textContent = `${fusionPct}%`;
  fusionBar.style.width = `${fusionPct}%`;
  lblRegime.textContent = t.opticalRegime;
  lblRegime.classList.toggle('fused', t.fusion >= 0.5);
}

function init() {
  renderSelectors();
  bindControls();

  try {
    model = new AnatomyModel3D(stageEl, {
      onPartSelect: (partId) => {
        switchTab('teardown');
        updatePartUI(partId);
        model.selectPart(partId);
      },
      onDiscSelect: (discId) => {
        updateDiscUI(discId);
      }
    });
  } catch (err) {
    console.error('Error inicializando WebGL:', err);
    fallbackEl.hidden = false;
    return;
  }

  // Arrancar con un giro suave demostrativo (respetando prefers-reduced-motion)
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) {
    setSpeed(2.2);
  }

  let lastTime = performance.now();
  function tick(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    // Inercia física suave al acelerar / frenar la rueda volante de madera
    const rate = targetCrankRps > currentCrankRps ? 3.2 : 1.8;
    currentCrankRps += (targetCrankRps - currentCrankRps) * Math.min(1, dt * rate);
    if (Math.abs(currentCrankRps - targetCrankRps) < 0.01) currentCrankRps = targetCrankRps;

    const telemetry = computeTelemetry(currentCrankRps);
    updateTelemetryDOM(telemetry);
    model.update(dt, telemetry);

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

init();
