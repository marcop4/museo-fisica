/**
 * AnatomyModel.js
 * Renderizador Isométrico SVG de Alta Precisión del Plano Inclinado Museográfico.
 * Basado en los principios del kit de Anatomy (shading de 4 tonos, painter's order,
 * escala métrica, goniometro de cuadrante, pesas de latón y manivela giratoria).
 */

import * as k from '../kit/iso-kit.mjs';

export class AnatomyModel {
  constructor(containerEl) {
    this.container = containerEl;
    this.width = 880;
    this.height = 560;

    // Configuración de la proyección isométrica del aparato
    this.projection = k.fitProjection(
      [
        [-145, -60, -20],
        [175, 60, -20],
        [-145, -60, 0],
        [175, 60, 0],
        [-100, -42, 215],
        [-70, -30, 215],
        [-60, -25, 22],
        [160, 25, 25],
        [-22, 25, 240],
        [-120, 68, 25]
      ],
      this.width,
      this.height,
      { pad: 38, azimuth: 39, elevation: 25 }
    );

    // Dimensiones fijas de la máquina (mm en espacio 3D)
    this.PIVOT = [-60, 0, 22];
    this.RAMP_L = 220;
    this.RAMP_W = 48; // ancho del vidrio
    this.RAMP_THICK = 5.5; // grosor del vidrio
    this.PULLEY_POS = [-72, -32, 198];
    this.PULLEY_R = 9.5;
    this.WINCH_POS = [-112, 38, 14];

    // Nombres de piezas para el tour guiado
    this.activeHighlight = null;
    this.showVectors = true;

    this.initSvg();
  }

  at(point) {
    return k.iso(point, this.projection);
  }

  formatPt(pt) {
    return `${pt[0].toFixed(1)},${pt[1].toFixed(1)}`;
  }

  initSvg() {
    this.container.innerHTML = `
      <div class="iso-card-wrapper">
        <div class="iso-header-bar">
          <div class="iso-badge-fig">Fig. 1 · Laboratorio de Física</div>
          <div class="iso-header-title">Aparato Demostrador de Plano Inclinado</div>
          <div class="iso-controls-quick">
            <button class="iso-btn-mini" id="btn-toggle-vectors" title="Alternar vectores de fuerza">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              <span>Vectores</span>
            </button>
            <button class="iso-btn-mini" id="btn-reset-pos" title="Reiniciar posición del carrito">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
              <span>Reiniciar</span>
            </button>
          </div>
        </div>

        <div class="iso-stage" id="iso-stage-container" tabindex="0" role="region" aria-label="Maqueta interactiva de plano inclinado">
          <svg class="iso-svg" viewBox="0 0 ${this.width} ${this.height}" id="anatomy-svg" preserveAspectRatio="xMidYMid meet">
            <defs>
              <!-- Gradiente de Vidrio Pulido -->
              <linearGradient id="glass-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#b6e3ed" stop-opacity="0.38" />
                <stop offset="40%" stop-color="#79c5d8" stop-opacity="0.22" />
                <stop offset="100%" stop-color="#b6e3ed" stop-opacity="0.42" />
              </linearGradient>
              <!-- Resplandor de Pieza Activa en Tour -->
              <filter id="part-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
              <!-- Flechas para Vectores de Fuerzas -->
              <marker id="arrow-weight" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#f87171"/>
              </marker>
              <marker id="arrow-normal" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#38bdf8"/>
              </marker>
              <marker id="arrow-parallel" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#fbbf24"/>
              </marker>
              <marker id="arrow-tension" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#34d399"/>
              </marker>
            </defs>

            <!-- Capa 1: Sombra ambiental (Halo) -->
            <g id="layer-halo"></g>

            <!-- Capa 2: Bancada de madera y patas estáticas -->
            <g id="layer-base"></g>

            <!-- Capa 3: Torre vertical y sector graduado (Goniómetro) -->
            <g id="layer-tower"></g>

            <!-- Capa 4: Polea superior y soportes fijos -->
            <g id="layer-pulley"></g>

            <!-- Capa 5: Manivela y husillo de elevación -->
            <g id="layer-winch"></g>

            <!-- Capa 6: Rampa de cristal inclinada y escala milimetrada -->
            <g id="layer-ramp"></g>

            <!-- Capa 7: Carrito de rodamiento y pesas de latón -->
            <g id="layer-cart"></g>

            <!-- Capa 8: Cables y jarcias de tracción -->
            <g id="layer-cables"></g>

            <!-- Capa 9: Vectores de física y cotas pedagógicas -->
            <g id="layer-vectors"></g>
          </svg>

          <!-- Overlay táctil de giro de manivela para móviles -->
          <div class="crank-hotspot" id="crank-hotspot" title="Arrastra para girar la manivela y variar el ángulo">
            <div class="crank-touch-ring">
              <svg viewBox="0 0 40 40" class="crank-arrow-svg">
                <path d="M20 5 A 15 15 0 1 1 5 20" fill="none" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
                <polygon points="5,14 1,22 9,22" fill="#38bdf8" />
              </svg>
            </div>
            <span class="crank-label">Girar</span>
          </div>
        </div>

        <div class="iso-footer-bar">
          <div class="iso-hint" id="iso-hint-text">
            <span class="hint-dot"></span>
            <span>Usa la manivela o el control deslizante para variar el ángulo de la rampa</span>
          </div>
          <div class="iso-readout" id="iso-live-readout" data-readout>
            θ = 24.0° · VM: 2.46 · Carga: 500 g
          </div>
        </div>
      </div>
    `;

    // Cachear elementos SVG de capas
    this.svgEl = this.container.querySelector('#anatomy-svg');
    this.layerHalo = this.container.querySelector('#layer-halo');
    this.layerBase = this.container.querySelector('#layer-base');
    this.layerTower = this.container.querySelector('#layer-tower');
    this.layerPulley = this.container.querySelector('#layer-pulley');
    this.layerWinch = this.container.querySelector('#layer-winch');
    this.layerRamp = this.container.querySelector('#layer-ramp');
    this.layerCart = this.container.querySelector('#layer-cart');
    this.layerCables = this.container.querySelector('#layer-cables');
    this.layerVectors = this.container.querySelector('#layer-vectors');

    this.renderStaticBase();
  }

  // Renderizado único de la bancada de madera noble y torre estática
  renderStaticBase() {
    const P = this.projection;
    const S = (paths, style) => k.solidSvg(paths, style);
    const L = (d, style) => k.lineSvg(d, style);
    const D = (points, style) => k.dotsSvg(points, style);

    // 1. Halo suave bajo la peana
    const BASE_PLAN = { x: -140, y: -52, w: 310, d: 104, r: 8 };
    this.layerHalo.innerHTML = `<path class="iso-halo" d="${k.haloOf(BASE_PLAN, -18, 14, P)}"/>`;

    // 2. Patas de goma/bronce escalonadas en 4 esquinas
    const feetOut = [];
    const footCorners = k.corners(BASE_PLAN, 20);
    const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
    
    for (const [x, y] of byDepth(footCorners)) {
      feetOut.push(S(k.cylinder(x, y, 7.5, -18, 2.5, P, 28), { tone: "lo" }));
      feetOut.push(S(k.cylinder(x, y, 5.8, -15.5, 3.5, P, 28), { tone: "mid" }));
    }

    // 3. Tablero principal de madera noble barnizada
    feetOut.push(S(k.slabOf(BASE_PLAN, -12, 12, P, 8, 1.8), { tone: "mid" }));
    // Ranura decorativa fresada
    feetOut.push(L(k.planOutline(k.insetPlan(BASE_PLAN, 4.5), 0, P), { tone: "lo" }));
    // Tornillos de anclaje con arandelas en las 4 esquinas
    const screws = k.corners(BASE_PLAN, 9);
    feetOut.push(L(screws.map(([x, y]) => k.ring(x, y, 2.6, 0, P, 16)).join(""), { tone: "lo" }));
    feetOut.push(D(screws.map(([x, y]) => this.at([x, y, 0])), { size: 0.55 }));

    // 4. Regla frontal milimetrada de acero en la base
    const frontRuler = { x: -115, y: BASE_PLAN.y + BASE_PLAN.d - 14, w: 240, d: 8, r: 1 };
    feetOut.push(S(k.slabOf(frontRuler, 0, 0.7, P, 3), { tone: "lo", crease: "none" }));
    const t = k.topTicks(frontRuler.x + 4, frontRuler.x + frontRuler.w - 4, 3, 5, frontRuler.y + 1, 0.7, [2, 3.8], P);
    feetOut.push(L(t.minor, { tone: "lo" }), L(t.major, { tone: "mid" }));
    feetOut.push(D([this.at([frontRuler.x + 2, frontRuler.y + 4, 0.7]), this.at([frontRuler.x + frontRuler.w - 2, frontRuler.y + 4, 0.7])], { size: 0.45 }));

    this.layerBase.innerHTML = feetOut.join("");

    // 5. Torre vertical de madera y goniómetro blanco
    this.renderStaticTower();
  }

  renderStaticTower() {
    const P = this.projection;
    const S = (paths, style) => k.solidSvg(paths, style);
    const L = (d, style) => k.lineSvg(d, style);
    const D = (points, style) => k.dotsSvg(points, style);
    const towerOut = [];

    // Bloque zócalo de la torre
    const TOWER_BASE = { x: -105, y: -45, w: 50, d: 24, r: 3 };
    towerOut.push(S(k.slabOf(TOWER_BASE, 0, 10, P, 4, 0.8), { tone: "mid" }));
    towerOut.push(D([
      this.at([-101, -41, 10]), this.at([-59, -41, 10]),
      this.at([-101, -25, 10]), this.at([-59, -25, 10])
    ], { size: 0.45 }));

    // Columna vertical de la torre
    const TOWER_POST = { x: -100, y: -42, w: 42, d: 18, r: 3 };
    towerOut.push(S(k.slabOf(TOWER_POST, 10, 185, P, 4, 0.8), { tone: "mid" }));
    // Corona redondeada superior
    towerOut.push(S(k.cylinder(-79, -33, 16, 195, 6, P, 36, 0.6), { tone: "mid" }));
    // Ranura de paso del cable fresada en la torre
    const slotPts = [
      this.at([-85, -23.5, 30]),
      this.at([-85, -23.5, 175]),
      this.at([-82, -23.5, 175]),
      this.at([-82, -23.5, 30])
    ];
    towerOut.push(L(`M${this.formatPt(slotPts[0])} L${this.formatPt(slotPts[1])} L${this.formatPt(slotPts[2])} L${this.formatPt(slotPts[3])} Z`, { tone: "faint" }));

    // 6. El GONIÓMETRO / TRANSPORTADOR DE ÁNGULOS (Sector blanco de 0° a 90°)
    // Situado en la cara frontal de la torre
    const gonioOut = [];
    const pivot = this.PIVOT;
    const R_gonio = 92;
    const arcPoints = [];
    const numSteps = 36;
    for (let i = 0; i <= numSteps; i++) {
      const a = (i / numSteps) * (Math.PI / 2);
      arcPoints.push(this.at([pivot[0] + R_gonio * Math.cos(a), -23.2, pivot[2] + R_gonio * Math.sin(a)]));
    }
    const centerScreen = this.at([pivot[0], -23.2, pivot[2]]);
    
    // Placa blanca del cuadrante
    let sectorPath = `M${this.formatPt(centerScreen)}`;
    for (const pt of arcPoints) {
      sectorPath += ` L${this.formatPt(pt)}`;
    }
    sectorPath += " Z";
    gonioOut.push(`<path class="iso-gonio-face" d="${sectorPath}" fill="#fafaf9" stroke="var(--anatomy-lo)" stroke-width="0.8"/>`);

    // Arcos concéntricos guía en el goniómetro
    [75, 55, 35].forEach(r => {
      let arcD = "";
      for (let i = 0; i <= numSteps; i++) {
        const a = (i / numSteps) * (Math.PI / 2);
        const pt = this.at([pivot[0] + r * Math.cos(a), -23.1, pivot[2] + r * Math.sin(a)]);
        arcD += (i === 0 ? "M" : "L") + this.formatPt(pt);
      }
      gonioOut.push(`<path d="${arcD}" fill="none" stroke="#a8a29e" stroke-width="0.5" stroke-dasharray="2,2"/>`);
    });

    // Rayas radiales y números de grado (10°, 20°, ..., 90°)
    for (let deg = 10; deg <= 90; deg += 10) {
      const rad = (deg * Math.PI) / 180;
      const innerPt = this.at([pivot[0] + 45 * Math.cos(rad), -23.1, pivot[2] + 45 * Math.sin(rad)]);
      const outerPt = this.at([pivot[0] + R_gonio * Math.cos(rad), -23.1, pivot[2] + R_gonio * Math.sin(rad)]);
      const labelPt = this.at([pivot[0] + (R_gonio + 7) * Math.cos(rad), -23.1, pivot[2] + (R_gonio + 7) * Math.sin(rad)]);

      gonioOut.push(L(`M${this.formatPt(innerPt)} L${this.formatPt(outerPt)}`, { tone: deg % 30 === 0 ? "hi" : "mid" }));
      gonioOut.push(`<text x="${labelPt[0].toFixed(1)}" y="${labelPt[1].toFixed(1)}" class="iso-gonio-text" font-size="8.5" font-family="ui-monospace, monospace" font-weight="600" fill="#292524" text-anchor="middle" dominant-baseline="central">${deg}°</text>`);
    }

    // Ticks menores cada 2° en el goniómetro
    for (let deg = 2; deg < 90; deg += 2) {
      if (deg % 10 === 0) continue;
      const rad = (deg * Math.PI) / 180;
      const tickLen = deg % 5 === 0 ? 8 : 4;
      const p1 = this.at([pivot[0] + (R_gonio - tickLen) * Math.cos(rad), -23.1, pivot[2] + (R_gonio - tickLen) * Math.sin(rad)]);
      const p2 = this.at([pivot[0] + R_gonio * Math.cos(rad), -23.1, pivot[2] + R_gonio * Math.sin(rad)]);
      gonioOut.push(L(`M${this.formatPt(p1)} L${this.formatPt(p2)}`, { tone: "lo" }));
    }

    towerOut.push(`<g class="iso-part" data-part="goniometer">${gonioOut.join("")}</g>`);

    // Soportes de giro de la rampa en la base (Chumaceras)
    for (const y of [-24, 16]) {
      towerOut.push(S(k.slabOf({ x: pivot[0] - 5, y, w: 10, d: 8, r: 2 }, 0, pivot[2] + 2, P, 3, 0.5), { tone: "mid" }));
      towerOut.push(D([this.at([pivot[0], y + 4, pivot[2] + 2])], { size: 0.45 }));
    }
    // Eje transversal de acero
    towerOut.push(S(k.cylinder(pivot[0], -26, 2.5, pivot[2], 44, P, 20), { tone: "hi" }));

    this.layerTower.innerHTML = towerOut.join("");

    // Polea superior amarilla
    this.renderTopPulley();
  }

  renderTopPulley() {
    const P = this.projection;
    const S = (paths, style) => k.solidSvg(paths, style);
    const L = (d, style) => k.lineSvg(d, style);
    const D = (points, style) => k.dotsSvg(points, style);
    const p = this.PULLEY_POS;
    const r = this.PULLEY_R;

    const pulleyOut = [];
    // Soporte / escuadra de la polea fijado a la torre
    pulleyOut.push(S(k.slabOf({ x: p[0] - 4, y: p[1] - 4, w: 8, d: 8, r: 1.5 }, p[2] - 12, 12, P, 3, 0.4), { tone: "mid" }));
    
    // Rueda de la polea (Nylon amarillo de baja fricción)
    // Se dibuja orientada en el plano X-Z
    const center = this.at(p);
    pulleyOut.push(`
      <g class="iso-part iso-pulley-assembly" data-part="pulley">
        <!-- Rueda de polea con llanta ranurada -->
        <circle cx="${center[0].toFixed(1)}" cy="${center[1].toFixed(1)}" r="14.5" fill="#facc15" stroke="#ca8a04" stroke-width="1.2"/>
        <circle cx="${center[0].toFixed(1)}" cy="${center[1].toFixed(1)}" r="11" fill="#fde047" stroke="#ca8a04" stroke-width="0.6"/>
        <circle cx="${center[0].toFixed(1)}" cy="${center[1].toFixed(1)}" r="4.2" fill="#71717a" stroke="#27272a" stroke-width="0.8"/>
        <circle cx="${center[0].toFixed(1)}" cy="${center[1].toFixed(1)}" r="1.8" fill="#e4e4e7"/>
      </g>
    `);

    this.layerPulley.innerHTML = pulleyOut.join("");
  }

  // Actualización dinámica según el estado físico (Ángulo, Posición del Carrito, Pesas)
  renderDynamic(physics, highlightPart = null, showVectors = true) {
    this.activeHighlight = highlightPart;
    this.showVectors = showVectors;

    this.renderWinch(physics.crankAngle);
    this.renderRamp(physics.angleRad, physics.angleDeg);
    this.renderCart(physics.angleRad, physics.cartPos, physics.weightCount);
    this.renderCables(physics.angleRad, physics.cartPos);

    if (showVectors) {
      this.renderVectors(physics);
    } else {
      this.layerVectors.innerHTML = '';
    }

    this.updateReadoutAndHints(physics);
    this.applyHighlights();
  }

  renderWinch(crankAngle) {
    const P = this.projection;
    const S = (paths, style) => k.solidSvg(paths, style);
    const D = (points, style) => k.dotsSvg(points, style);
    const w = this.WINCH_POS;

    const winchOut = [];
    // 2 bloques de soporte del eje de la manivela
    for (const y of [w[1] - 14, w[1] + 8]) {
      winchOut.push(S(k.slabOf({ x: w[0] - 5, y, w: 10, d: 8, r: 1.5 }, 0, w[2] + 4, P, 3, 0.4), { tone: "mid" }));
      winchOut.push(D([this.at([w[0], y + 4, w[2] + 4])], { size: 0.4 }));
    }

    // Tambor de enrollamiento de madera / bronce
    winchOut.push(S(k.cylinder(w[0], w[1] - 8, 5.5, w[2] - 3, 14, P, 24), { tone: "mid" }));

    // Eje pasante de acero cromado que sale hacia el visitante
    const shaftStart = [w[0], w[1] - 16, w[2]];
    const shaftEnd = [w[0], w[1] + 28, w[2]];
    const p1 = this.at(shaftStart);
    const p2 = this.at(shaftEnd);
    winchOut.push(`<path d="M${this.formatPt(p1)} L${this.formatPt(p2)}" stroke="#e4e4e7" stroke-width="3" stroke-linecap="round"/>`);

    // Brazo de la manivela girando según crankAngle
    const crankRadius = 18;
    const armEnd3D = [
      w[0] + crankRadius * Math.sin(crankAngle),
      w[1] + 28,
      w[2] + crankRadius * Math.cos(crankAngle)
    ];
    const armPivot = this.at(shaftEnd);
    const armTip = this.at(armEnd3D);

    winchOut.push(`
      <g class="iso-part iso-crank-assembly" data-part="crank">
        <!-- Brazo de la manivela -->
        <line x1="${armPivot[0].toFixed(1)}" y1="${armPivot[1].toFixed(1)}" x2="${armTip[0].toFixed(1)}" y2="${armTip[1].toFixed(1)}" stroke="#71717a" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="${armPivot[0].toFixed(1)}" y1="${armPivot[1].toFixed(1)}" x2="${armTip[0].toFixed(1)}" y2="${armTip[1].toFixed(1)}" stroke="#e4e4e7" stroke-width="2.5" stroke-linecap="round"/>
        <!-- Pomo giratorio / manija -->
        <circle cx="${armTip[0].toFixed(1)}" cy="${armTip[1].toFixed(1)}" r="5.5" fill="#a1a1aa" stroke="#27272a" stroke-width="1.2"/>
        <circle cx="${armTip[0].toFixed(1)}" cy="${armTip[1].toFixed(1)}" r="2.5" fill="#f4f4f5"/>
      </g>
    `);

    this.layerWinch.innerHTML = winchOut.join("");
  }

  renderRamp(angleRad, angleDeg) {
    const P = this.projection;
    const pivot = this.PIVOT;
    const L = this.RAMP_L;
    const W = this.RAMP_W;
    const thick = this.RAMP_THICK;

    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);

    // Vector dirección a lo largo del plano: u = (cos, 0, sin)
    // Vector normal perpendicular hacia arriba: n = (-sin, 0, cos)
    const yMin = -W / 2;
    const yMax = W / 2;

    // 8 esquinas del prisma de vidrio templado
    // Cara inferior (en contacto con eje):
    const p00 = [pivot[0], yMin, pivot[2]];
    const p01 = [pivot[0], yMax, pivot[2]];
    const p10 = [pivot[0] + L * cos, yMin, pivot[2] + L * sin];
    const p11 = [pivot[0] + L * cos, yMax, pivot[2] + L * sin];

    // Cara superior (elevada por el grosor del vidrio 'thick'):
    const q00 = [p00[0] - thick * sin, yMin, p00[2] + thick * cos];
    const q01 = [p01[0] - thick * sin, yMax, p01[2] + thick * cos];
    const q10 = [p10[0] - thick * sin, yMin, p10[2] + thick * cos];
    const q11 = [p11[0] - thick * sin, yMax, p11[2] + thick * cos];

    const sP00 = this.at(p00);
    const sP01 = this.at(p01);
    const sP10 = this.at(p10);
    const sP11 = this.at(p11);
    const sQ00 = this.at(q00);
    const sQ01 = this.at(q01);
    const sQ10 = this.at(q10);
    const sQ11 = this.at(q11);

    const rampOut = [];

    // Mordaza metálica inferior de fijación con pernos
    const clampPts = [
      this.at([pivot[0] - 6, yMin - 3, pivot[2] - 4]),
      this.at([pivot[0] + 10 * cos, yMin - 3, pivot[2] + 10 * sin - 4]),
      this.at([pivot[0] + 10 * cos, yMax + 3, pivot[2] + 10 * sin - 4]),
      this.at([pivot[0] - 6, yMax + 3, pivot[2] - 4])
    ];
    rampOut.push(`
      <polygon points="${clampPts.map(this.formatPt).join(' ')}" fill="#52525b" stroke="#27272a" stroke-width="0.8"/>
    `);

    // Caras del Vidrio Pulido (Con orden de profundidad)
    // 1. Cara lateral frontal de vidrio
    const frontFace = [sP01, sP11, sQ11, sQ01];
    rampOut.push(`
      <polygon points="${frontFace.map(this.formatPt).join(' ')}" fill="#67b0c2" fill-opacity="0.35" stroke="#22d3ee" stroke-width="0.7"/>
    `);

    // 2. Cara superior del vidrio (donde rueda el carrito)
    const topFace = [sQ00, sQ01, sQ11, sQ10];
    rampOut.push(`
      <polygon points="${topFace.map(this.formatPt).join(' ')}" fill="url(#glass-grad)" stroke="#a5f3fc" stroke-width="0.9"/>
    `);

    // Reflejo especular biselado en el canto del vidrio
    rampOut.push(`
      <line x1="${sQ01[0]}" y1="${sQ01[1]}" x2="${sQ11[0]}" y2="${sQ11[1]}" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.85"/>
    `);

    // 3. Regla graduada milimetrada a lo largo del canto inferior del vidrio (0 a 100 cm)
    for (let cm = 0; cm <= 10; cm++) {
      const dist = (cm / 10) * (L - 25) + 12;
      const tickP1 = this.at([pivot[0] + dist * cos, yMax + 0.2, pivot[2] + dist * sin + 1]);
      const tickP2 = this.at([pivot[0] + dist * cos - (cm % 5 === 0 ? 3.5 : 2) * sin, yMax + 0.2, pivot[2] + dist * sin + (cm % 5 === 0 ? 3.5 : 2) * cos + 1]);
      rampOut.push(`
        <line x1="${tickP1[0].toFixed(1)}" y1="${tickP1[1].toFixed(1)}" x2="${tickP2[0].toFixed(1)}" y2="${tickP2[1].toFixed(1)}" stroke="#0f172a" stroke-width="${cm % 5 === 0 ? '0.9' : '0.5'}"/>
      `);
      if (cm % 2 === 0) {
        rampOut.push(`
          <text x="${tickP2[0].toFixed(1)}" y="${(tickP2[1] - 3).toFixed(1)}" font-size="6.5" font-family="ui-monospace, monospace" font-weight="bold" fill="#0f172a" text-anchor="middle">${cm * 10}</text>
        `);
      }
    }

    // 4. Tope final y polea de retorno en el extremo superior
    const endStopPts = [
      this.at([pivot[0] + L * cos - 3, yMin - 2, pivot[2] + L * sin]),
      this.at([pivot[0] + (L + 6) * cos, yMin - 2, pivot[2] + (L + 6) * sin]),
      this.at([pivot[0] + (L + 6) * cos, yMax + 2, pivot[2] + (L + 6) * sin]),
      this.at([pivot[0] + L * cos - 3, yMax + 2, pivot[2] + L * sin])
    ];
    rampOut.push(`
      <polygon points="${endStopPts.map(this.formatPt).join(' ')}" fill="#71717a" stroke="#27272a" stroke-width="0.8"/>
    `);

    this.layerRamp.innerHTML = `<g class="iso-part iso-ramp-assembly" data-part="glass-ramp">${rampOut.join("")}</g>`;
  }

  renderCart(angleRad, cartPos, weightCount) {
    const P = this.projection;
    const pivot = this.PIVOT;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const thick = this.RAMP_THICK;

    // Centro del carrito a distancia cartPos a lo largo de la rampa
    const cartCenter3D = [
      pivot[0] + cartPos * cos - (thick + 8) * sin,
      0,
      pivot[2] + cartPos * sin + (thick + 8) * cos
    ];

    const wheelR = 7.5;
    const cartL = 46;
    const cartW = 32;
    const cartH = 7.5;

    const cartOut = [];

    // 4 Ruedas acrílicas transparentes con rodamientos
    // 2 traseras y 2 delanteras
    const wheelOffsets = [
      { ds: -cartL / 2 + 6, dy: -cartW / 2 - 2 },
      { ds: cartL / 2 - 6, dy: -cartW / 2 - 2 },
      { ds: -cartL / 2 + 6, dy: cartW / 2 + 2 },
      { ds: cartL / 2 - 6, dy: cartW / 2 + 2 }
    ];

    for (const w of wheelOffsets) {
      const wheelPos = [
        pivot[0] + (cartPos + w.ds) * cos - (thick + wheelR) * sin,
        w.dy,
        pivot[2] + (cartPos + w.ds) * sin + (thick + wheelR) * cos
      ];
      const screenWheel = this.at(wheelPos);
      cartOut.push(`
        <g class="iso-cart-wheel">
          <!-- Llanta acrílica transparente -->
          <circle cx="${screenWheel[0].toFixed(1)}" cy="${screenWheel[1].toFixed(1)}" r="8.5" fill="#e0f2fe" fill-opacity="0.5" stroke="#38bdf8" stroke-width="1"/>
          <circle cx="${screenWheel[0].toFixed(1)}" cy="${screenWheel[1].toFixed(1)}" r="6" fill="none" stroke="#7dd3fc" stroke-width="0.5"/>
          <!-- Eje de rodamiento de bolas -->
          <circle cx="${screenWheel[0].toFixed(1)}" cy="${screenWheel[1].toFixed(1)}" r="2.4" fill="#64748b" stroke="#0f172a" stroke-width="0.6"/>
          <circle cx="${screenWheel[0].toFixed(1)}" cy="${screenWheel[1].toFixed(1)}" r="0.9" fill="#f8fafc"/>
        </g>
      `);
    }

    // Chasis de latón mecanizado
    const halfL = cartL / 2;
    const halfW = cartW / 2;
    const ch00 = [cartCenter3D[0] - halfL * cos, -halfW, cartCenter3D[2] - halfL * sin];
    const ch01 = [cartCenter3D[0] - halfL * cos, halfW, cartCenter3D[2] - halfL * sin];
    const ch11 = [cartCenter3D[0] + halfL * cos, halfW, cartCenter3D[2] + halfL * sin];
    const ch10 = [cartCenter3D[0] + halfL * cos, -halfW, cartCenter3D[2] + halfL * sin];

    const sCh00 = this.at(ch00);
    const sCh01 = this.at(ch01);
    const sCh11 = this.at(ch11);
    const sCh10 = this.at(ch10);

    cartOut.push(`
      <!-- Cuerpo del chasis de latón -->
      <polygon points="${[sCh00, sCh01, sCh11, sCh10].map(this.formatPt).join(' ')}" fill="#d97706" stroke="#78350f" stroke-width="1"/>
      <polygon points="${[sCh01, sCh11, [sCh11[0], sCh11[1] + 3], [sCh01[0], sCh01[1] + 3]].map(this.formatPt).join(' ')}" fill="#b45309" stroke="#78350f" stroke-width="0.8"/>
    `);

    // 10 Pesas Cilíndricas de Latón (2 filas de 5)
    // Se dibujan según weightCount
    const rows = [-halfW + 7, halfW - 7];
    let drawnWeights = 0;
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 2; r++) {
        const isPresent = drawnWeights < weightCount;
        const ds = -halfL + 7 + c * 8;
        const dy = rows[r];
        const weightPos = [
          cartCenter3D[0] + ds * cos - 3 * sin,
          dy,
          cartCenter3D[2] + ds * sin + 3 * cos
        ];
        const sW = this.at(weightPos);

        if (isPresent) {
          cartOut.push(`
            <g class="iso-brass-weight">
              <!-- Pesa cilíndrica de latón pulido con perilla moleteada -->
              <ellipse cx="${sW[0].toFixed(1)}" cy="${(sW[1] - 4).toFixed(1)}" rx="3.6" ry="2.2" fill="#fbbf24" stroke="#92400e" stroke-width="0.7"/>
              <rect x="${(sW[0] - 3.6).toFixed(1)}" y="${(sW[1] - 4).toFixed(1)}" width="7.2" height="5.5" fill="#f59e0b" stroke="#92400e" stroke-width="0.7"/>
              <!-- Botón moleteado de agarre -->
              <circle cx="${sW[0].toFixed(1)}" cy="${(sW[1] - 5.5).toFixed(1)}" r="1.6" fill="#fef08a" stroke="#78350f" stroke-width="0.5"/>
            </g>
          `);
        } else {
          // Alojamiento / alveolo vacío en el chasis
          cartOut.push(`
            <ellipse cx="${sW[0].toFixed(1)}" cy="${sW[1].toFixed(1)}" rx="3.2" ry="1.8" fill="#92400e" stroke="#451a03" stroke-width="0.6"/>
          `);
        }
        drawnWeights++;
      }
    }

    // Cáncamo de tiro frontal para el cable
    const hookPos = [
      cartCenter3D[0] + (halfL + 3) * cos,
      0,
      cartCenter3D[2] + (halfL + 3) * sin
    ];
    const sHook = this.at(hookPos);
    cartOut.push(`
      <circle cx="${sHook[0].toFixed(1)}" cy="${sHook[1].toFixed(1)}" r="2.2" fill="none" stroke="#e4e4e7" stroke-width="1"/>
    `);

    this.layerCart.innerHTML = `<g class="iso-part iso-cart-assembly" data-part="cart-weights">${cartOut.join("")}</g>`;
  }

  renderCables(angleRad, cartPos) {
    const pivot = this.PIVOT;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const thick = this.RAMP_THICK;

    // Cable 1: Cable de tracción del carrito a la polea superior
    const cartHook = [
      pivot[0] + (cartPos + 26) * cos - (thick + 5) * sin,
      0,
      pivot[2] + (cartPos + 26) * sin + (thick + 5) * cos
    ];
    const pulleyPoint = [this.PULLEY_POS[0] + 5, this.PULLEY_POS[1], this.PULLEY_POS[2]];

    const sHook = this.at(cartHook);
    const sPulley = this.at(pulleyPoint);

    // Cable 2: Cable de elevación de la rampa que baja al tambor de la manivela
    const rampEndLiftPt = [
      pivot[0] + this.RAMP_L * cos,
      0,
      pivot[2] + this.RAMP_L * sin
    ];
    const sRampEnd = this.at(rampEndLiftPt);
    const sWinch = this.at([this.WINCH_POS[0], this.WINCH_POS[1] - 8, this.WINCH_POS[2]]);

    const cableOut = `
      <!-- Cable de tracción del carrito -->
      <line x1="${sHook[0].toFixed(1)}" y1="${sHook[1].toFixed(1)}" x2="${sPulley[0].toFixed(1)}" y2="${sPulley[1].toFixed(1)}" stroke="#f4f4f5" stroke-width="1.1" stroke-dasharray="3,1.5"/>
      <!-- Cable de elevación hacia el tambor de manivela -->
      <line x1="${sRampEnd[0].toFixed(1)}" y1="${sRampEnd[1].toFixed(1)}" x2="${sPulley[0].toFixed(1)}" y2="${sPulley[1].toFixed(1)}" stroke="#cbd5e1" stroke-width="0.9"/>
      <line x1="${sPulley[0].toFixed(1)}" y1="${sPulley[1].toFixed(1)}" x2="${sWinch[0].toFixed(1)}" y2="${sWinch[1].toFixed(1)}" stroke="#cbd5e1" stroke-width="0.9"/>
    `;

    this.layerCables.innerHTML = cableOut;
  }

  renderVectors(physics) {
    const pivot = this.PIVOT;
    const cos = Math.cos(physics.angleRad);
    const sin = Math.sin(physics.angleRad);
    const thick = this.RAMP_THICK;

    // Centro de masa del carrito
    const cm = [
      pivot[0] + physics.cartPos * cos - (thick + 14) * sin,
      0,
      pivot[2] + physics.cartPos * sin + (thick + 14) * cos
    ];
    const sCM = this.at(cm);

    // Escala gráfica de vectores (1 Newton = 16 píxeles)
    const scaleN = 16;
    const lenW = Math.max(18, physics.weightForce * scaleN);
    const lenN = Math.max(14, physics.normalForce * scaleN);
    const lenP = Math.max(10, physics.parallelForce * scaleN);

    // 1. Vector Peso W (hacia abajo, -Z en 3D)
    const pW = this.at([cm[0], cm[1], cm[2] - lenW / 2]);

    // 2. Vector Fuerza Normal N (perpendicular al vidrio hacia arriba)
    const pN = this.at([cm[0] - lenN * sin, cm[1], cm[2] + lenN * cos]);

    // 3. Vector Fuerza Paralela F_paralela (hacia abajo por la pendiente)
    const pP = this.at([cm[0] - lenP * cos, cm[1], cm[2] - lenP * sin]);

    // 4. Vector Tensión T (hacia arriba por la pendiente)
    const lenT = physics.cableTension * scaleN;
    const pT = this.at([cm[0] + lenT * cos, cm[1], cm[2] + lenT * sin]);

    const vectorsOut = `
      <g class="iso-vectors-layer">
        <!-- Vector Peso (W = mg) -->
        <line x1="${sCM[0]}" y1="${sCM[1]}" x2="${pW[0]}" y2="${pW[1]}" stroke="#ef4444" stroke-width="2.2" marker-end="url(#arrow-weight)"/>
        <text x="${pW[0] + 8}" y="${pW[1] + 4}" fill="#ef4444" font-size="11" font-weight="700" font-family="ui-monospace, monospace">W = ${physics.weightForce.toFixed(2)}N</text>

        <!-- Vector Fuerza Normal (N) -->
        <line x1="${sCM[0]}" y1="${sCM[1]}" x2="${pN[0]}" y2="${pN[1]}" stroke="#38bdf8" stroke-width="2.2" marker-end="url(#arrow-normal)"/>
        <text x="${pN[0] - 12}" y="${pN[1] - 8}" fill="#38bdf8" font-size="11" font-weight="700" font-family="ui-monospace, monospace">N = ${physics.normalForce.toFixed(2)}N</text>

        <!-- Vector Componente Paralela (F_paralela) -->
        <line x1="${sCM[0]}" y1="${sCM[1]}" x2="${pP[0]}" y2="${pP[1]}" stroke="#fbbf24" stroke-width="2.2" marker-end="url(#arrow-parallel)"/>
        <text x="${pP[0] - 14}" y="${pP[1] + 16}" fill="#fbbf24" font-size="11" font-weight="700" font-family="ui-monospace, monospace">F∥ = ${physics.parallelForce.toFixed(2)}N</text>

        <!-- Vector Tensión de la cuerda -->
        ${physics.mode === 'tethered' ? `
          <line x1="${sCM[0]}" y1="${sCM[1]}" x2="${pT[0]}" y2="${pT[1]}" stroke="#34d399" stroke-width="2" marker-end="url(#arrow-tension)"/>
          <text x="${pT[0] + 12}" y="${pT[1] - 6}" fill="#34d399" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace">T = ${physics.cableTension.toFixed(2)}N</text>
        ` : ''}

        <!-- Centro de masa punto de origen -->
        <circle cx="${sCM[0]}" cy="${sCM[1]}" r="3.5" fill="#f8fafc" stroke="#0f172a" stroke-width="1.2"/>
      </g>
    `;

    this.layerVectors.innerHTML = vectorsOut;
  }

  updateReadoutAndHints(physics) {
    const readoutEl = this.container.querySelector('#iso-live-readout');
    if (readoutEl) {
      const summary = physics.getSummary();
      readoutEl.textContent = `θ = ${summary.angleDeg}° · VM = ${summary.mechanicalAdvantage} · Masa = ${summary.massGrams}g · F∥ = ${summary.parallelN} N`;
    }
  }

  applyHighlights() {
    // Quitar iluminación previa
    const allParts = this.svgEl.querySelectorAll('.iso-part');
    allParts.forEach(part => {
      part.removeAttribute('data-lit');
      part.style.filter = '';
    });

    if (this.activeHighlight) {
      const target = this.svgEl.querySelector(`[data-part="${this.activeHighlight}"]`);
      if (target) {
        target.setAttribute('data-lit', 'true');
        target.style.filter = 'url(#part-glow)';
      }
    }
  }
}
