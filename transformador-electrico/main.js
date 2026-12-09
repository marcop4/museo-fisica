/**
 * main.js — Transformador Eléctrico (MOD-ELE-07 / EXP. 07)
 * Simulador 3D interactivo con despiece, animación de flujo magnético y controles de laboratorio
 * Stack: Three.js (ESM) + Vite · Estética museográfica coherente con Plano Inclinado y Pájaro Bebedor
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import './style.css';

// ============================================================
// DATOS TÉCNICOS Y PEDAGÓGICOS DEL MÓDULO (fuente: objetos.json + ficha museográfica)
// ============================================================
const MODULE_ID = 'MOD-ELE-07';
const MODULE_CODE = 'EXP. 07';
const MODULE_TITLE = 'Transformador Eléctrico';
const MODULE_AREA = 'Electromagnetismo / Electrotecnia';

const descriptions = {
  core: 'Núcleo ferromagnético laminado: marco rectangular cerrado de chapas de acero al silicio aisladas entre sí. Canaliza el flujo magnético y reduce corrientes parásitas de Foucault y calentamiento por histéresis.',
  primary: 'Devanado primario (N₁): Bobina en tono cian/verde azulado enrollada en la columna izquierda. Recibe tensión alterna Vₚ y genera el flujo magnético variable a 60 Hz. Mayor número de espiras para transformador reductor por defecto.',
  secondary: 'Devanado secundario (N₂): Bobina en tono dorado/cobre enrollada en la columna derecha. Aislada eléctricamente del primario; recibe el flujo variable y entrega el voltaje inducido Vₛ a la carga. Menor número de espiras en modo reductor.',
  flux: 'Flujo magnético (Φ): Campo magnético alterno confinado dentro del núcleo que acopla ambas bobinas sin partes móviles. Animado como partículas cian pulsantes a 60 Hz representando dΦ/dt.',
  terminals: 'Bornes e instrumentación: Terminales de alta y baja tensión, puntos de medición para voltímetros y amperímetros en ambos lados.'
};

const formulas = {
  main: 'a = Vₚ / Vₛ = N₁ / N₂ = Iₛ / Iₚ',
  faraday: 'ε = -N · dΦ/dt',
  power: 'Pₛ = η · Pₚ  (η ≈ 0.95–0.99 en transformadores de potencia)'
};

const faq = [
  { q: '¿De qué trata el módulo «Transformador Eléctrico»?', a: 'Demuestra cómo un núcleo ferromagnético laminado con dos bobinas (primario y secundario) eleva o reduce el voltaje alterno sin partes móviles mediante magnetismo.' },
  { q: '¿Cómo funciona exactamente el transformador?', a: 'La corriente alterna en el primario (N₁) crea un campo magnético variable que el núcleo guía hasta el secundario (N₂), induciendo un nuevo voltaje sin contacto eléctrico entre bobinas.' },
  { q: '¿Por qué las dos bobinas tienen distinto número de vueltas?', a: 'Porque la relación Vₚ/Vₛ = N₁/N₂ define el voltaje de salida: menos vueltas en el secundario reduce el voltaje; más vueltas lo eleva.' },
  { q: 'Si el transformador sube el voltaje, ¿significa que crea energía?', a: 'No. La energía se conserva (Pₛ = η · Pₚ): al subir el voltaje, la corriente baja en proporción inversa.' },
  { q: '¿Por qué el núcleo es de hierro y está hecho de láminas?', a: 'El acero al silicio concentra el flujo magnético y las láminas aisladas reducen las corrientes parásitas de Foucault y el calentamiento por histéresis.' },
  { q: '¿Funciona con una pila o con corriente continua?', a: 'No. La corriente continua genera un flujo constante (dΦ/dt = 0), por lo que no induce voltaje en el secundario; solo opera con corriente alterna.' },
  { q: '¿Qué tiene que ver Faraday con este módulo?', a: 'Michael Faraday descubrió en 1831 la ley de inducción electromagnética (ε = -N · dΦ/dt), principio físico base del transformador.' },
  { q: '¿Dónde encontramos transformadores en la vida diaria?', a: 'En cargadores de celular y laptop, postes eléctricos, subestaciones, televisores, microondas y soldadoras.' },
  { q: '¿Puedo tocar o conectar el transformador de la exhibición?', a: 'No. Por seguridad y conservación del equipo no debe manipularse ni conectarse a la red eléctrica.' },
  { q: '¿Qué leyes y conceptos de la física demuestra este experimento en conjunto?', a: 'Inducción electromagnética (ley de Faraday), ley de Lenz, relación de transformación, conservación de la energía y función del núcleo ferromagnético laminado.' },
];

const explanationLevels = {
  escolar: 'Analogía visual: imagina que la bobina primaria «empuja» la electricidad a través del marco de metal hacia la secundaria sin tocarse, como si fueran dos engranajes magnéticos invisibles que suben o bajan el voltaje.',
  general: 'Un transformador es un aparato estático que cambia el voltaje de la corriente alterna usando inducción electromagnética. Es el mismo principio que usan los postes eléctricos para bajar el voltaje de la red a tu casa, y el cargador de tu celular para reducir 220 V a 5 V.',
  tecnico: 'Ley de Faraday: ε = -N·dΦ/dt. Relación de transformación ideal a = N₁/N₂ = Vₚ/Vₛ = Iₛ/Iₚ. Núcleo laminado de acero al silicio (Fe-Si) para minimizar pérdidas por corrientes de Foucault (∝ f²B²t²/ρ) e histéresis. Conservación de potencia aparente: Sₚ ≈ Sₛ. Factor de potencia y regulación de tensión bajo carga.'
};

// ============================================================
// ESTADO DE LA SIMULACIÓN
// ============================================================
let explodeTarget = 0;
let explodeAmount = 0;
let running = true;
let showFlux = true;
let showLabels = true;
let isStepUp = false; // false = reductor (N₁ > N₂), true = elevador (N₂ > N₁)
let primaryTurns = 400;  // N₁ base
let secondaryTurns = 100; // N₂ base (relación 4:1 reductor)
let inputVoltage = 220; // Vₚ RMS
let frequency = 60; // Hz
let loadResistance = 100; // Ω en secundario
let time = 0;

// Estados de simulación electromagnética
let simRunning = false;        // Simulación principal (iniciar/detener)
let simStage = 0;              // 0=inactivo, 1=corriente primario, 2=flujo, 3=inducción secundaria
let simProgress = 0;           // 0-100 progreso visual
let currentType = 'AC';        // 'AC' o 'DC'
let simStageProgress = 0;      // Progreso dentro de cada etapa (0-1)
let simStageTimer = 0;         // Timer para transición entre etapas
const SIM_STAGE_DURATION = 2.0; // Segundos por etapa
const SIM_TOTAL_DURATION = 6.0; // Duración total del ciclo

// Referencias globales a objetos 3D para la simulación
let fluxParticles = null;      // { particles, segments, ... }
let primaryGroup = null;       // Grupo del devanado primario
let secondaryGroup = null;     // Grupo del devanado secundario
let terminalsGroup = null;     // Grupo de bornes/terminales
let primaryWireMat = null;     // Material del alambre primario
let secondaryWireMat = null;   // Material del alambre secundario
let terminalRedMat = null;     // Material borne rojo
let terminalBlueMat = null;    // Material borne azul
let materialsRef = null;       // Referencia a materiales para rebuild

// Elementos visuales de simulación
let fluxRings = [];            // Anillos de flujo visibles fuera del núcleo
let currentWaveParticles = { primary: [], secondary: [] }; // Partículas de onda de corriente
let loadIndicator = null;      // Bombilla/LED de carga
let loadLight = null;          // PointLight de la bombilla
let coreDimensions = { leftX: 0, rightX: 0, centerY: 0, coreHeight: 0, coreWidth: 0, limbWidth: 0, yokeHeight: 0, coreDepth: 0 };

// Offsets para despiece (explode)
const explodeOffsets = {
  core: [0, 0.6, 0],
  primary: [-0.8, 0.6, -0.5],
  secondary: [0.8, 0.6, 0.5],
  flux: [0, 0.6, 0],
  terminals: [0, -0.4, -0.7]
};

// ============================================================
// UI ELEMENTS
// ============================================================
const parts = document.querySelector('#parts');
const partTitle = document.querySelector('#part-title');
const description = document.querySelector('#part-description');
const range = document.querySelector('#explode-range');
const explodeValue = document.querySelector('#explode-value');
const fluxBtn = document.querySelector('#toggle-flux');
const labelsBtn = document.querySelector('#toggle-labels');
const modeBtn = document.querySelector('#toggle-mode');
const primaryInput = document.querySelector('#primary-turns');
const secondaryInput = document.querySelector('#secondary-turns');
const voltageInput = document.querySelector('#input-voltage');
const freqInput = document.querySelector('#frequency');
const loadInput = document.querySelector('#load-resistance');
const vpOut = document.querySelector('#vp-out');
const vsOut = document.querySelector('#vs-out');
const ipOut = document.querySelector('#ip-out');
const isOut = document.querySelector('#is-out');
const ratioOut = document.querySelector('#ratio-out');
const powerOut = document.querySelector('#power-out');
const statusEl = document.querySelector('#status');
let selectedPart = '';

const closerBtn = document.querySelector('#closer');
const fartherBtn = document.querySelector('#farther');
const resetBtn = document.querySelector('#reset');

// Nuevos elementos de simulación
const simRunBtn = document.querySelector('#sim-run');
const currentTypeBtn = document.querySelector('#toggle-current');
const simStatusEl = document.querySelector('#sim-status');
const simStageEl = document.querySelector('#sim-stage');
const simProgressEl = document.querySelector('#sim-progress');

// ============================================================
// THREE.JS SETUP
// ============================================================
function mountModel(renderer) {
  const viewport = document.querySelector('#scene');
  viewport.append(renderer.domElement);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // Get correct initial aspect ratio from viewport
  const { clientWidth, clientHeight } = viewport;
  const initialAspect = clientWidth / clientHeight || 1;

  // Set initial size
  renderer.setSize(clientWidth, clientHeight, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0908);
  scene.fog = new THREE.Fog(0x0b0908, 10, 22);

  const camera = new THREE.PerspectiveCamera(32, initialAspect, 0.1, 50);
  camera.position.set(0.4, 2.2, 7.2);

  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0.1, 1.2, 0);
  orbit.enablePan = false;
  orbit.minDistance = 3.0;
  orbit.maxDistance = 14;
  orbit.maxPolarAngle = Math.PI * 0.5;
  orbit.update();
  orbit.saveState();

  // Iluminación museográfica (coherente con Pájaro Bebedor y Plano Inclinado)
  // Usar RoomEnvironment para reflejos fotorrealistas (igual que Plano Inclinado)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;

  // Iluminación museográfica mejorada
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffe6c7, 2.8);
  keyLight.position.set(4, 8, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.radius = 2.5;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x84cfc1, 1.2);
  fillLight.position.set(-5, 3.5, -4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xd4a34a, 1.3);
  rimLight.position.set(0, 5, -8);
  scene.add(rimLight);

  // Sombra de contacto suave bajo la maqueta
  const shadowGeo = new THREE.PlaneGeometry(4, 2.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.25,
    depthWrite: false
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, -1.5, 0);
  scene.add(shadowMesh);

  // Materiales
  const materials = createMaterials();
  materialsRef = materials;

  // Ensambles para despiece
  const assemblies = {};
  for (const name of Object.keys(descriptions)) {
    assemblies[name] = new THREE.Group();
    scene.add(assemblies[name]);
  }

  // Construir modelo
  buildTransformer(assemblies, materials, scene);

  // Guardar referencias globales para la simulación
  primaryGroup = assemblies.primary;
  secondaryGroup = assemblies.secondary;
  terminalsGroup = assemblies.terminals;
  primaryWireMat = materials.primaryWire;
  secondaryWireMat = materials.secondaryWire;
  terminalRedMat = materials.terminalRed;
  terminalBlueMat = materials.terminalBlue;

  // Partículas de flujo magnético (fondo)
  fluxParticles = createFluxParticles(scene, materials);

  // ANILLOS DE FLUJO VISIBLES (para simulación) - INLINEADO PARA EVITAR TREE-SHAKING
  (() => {
    const rings = [];
    const { leftX, rightX, centerY, coreHeight, coreWidth, limbWidth, yokeHeight, coreDepth } = coreDimensions;
    const outerRadius = limbWidth / 2 + 0.15;
    const ringThickness = 0.08;
    const ringSegments = 64;
    const fluxRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ringPositions = [
      { x: leftX + (rightX - leftX) * 0.25, y: centerY + coreHeight/2 - yokeHeight/2, z: 0, rot: new THREE.Euler(0, 0, 0) },
      { x: leftX + (rightX - leftX) * 0.75, y: centerY + coreHeight/2 - yokeHeight/2, z: 0, rot: new THREE.Euler(0, 0, 0) },
      { x: rightX, y: centerY + coreHeight/2 - yokeHeight/2 - (coreHeight - yokeHeight*2) * 0.33, z: 0, rot: new THREE.Euler(Math.PI/2, 0, 0) },
      { x: rightX, y: centerY - coreHeight/2 + yokeHeight/2 + (coreHeight - yokeHeight*2) * 0.33, z: 0, rot: new THREE.Euler(Math.PI/2, 0, 0) },
      { x: leftX + (rightX - leftX) * 0.75, y: centerY - coreHeight/2 + yokeHeight/2, z: 0, rot: new THREE.Euler(0, 0, 0) },
      { x: leftX + (rightX - leftX) * 0.25, y: centerY - coreHeight/2 + yokeHeight/2, z: 0, rot: new THREE.Euler(0, 0, 0) },
      { x: leftX, y: centerY - coreHeight/2 + yokeHeight/2 + (coreHeight - yokeHeight*2) * 0.33, z: 0, rot: new THREE.Euler(Math.PI/2, 0, 0) },
      { x: leftX, y: centerY + coreHeight/2 - yokeHeight/2 - (coreHeight - yokeHeight*2) * 0.33, z: 0, rot: new THREE.Euler(Math.PI/2, 0, 0) }
    ];
    ringPositions.forEach((pos, i) => {
      const ringGeo = new THREE.TorusGeometry(outerRadius, ringThickness, 16, ringSegments);
      const ring = new THREE.Mesh(ringGeo, fluxRingMat.clone());
      ring.position.set(pos.x, pos.y, pos.z);
      ring.rotation.copy(pos.rot);
      ring.userData = { index: i, baseOpacity: 0.85, baseScale: 1.0 };
      ring.visible = false;
      scene.add(ring);
      rings.push(ring);
    });
    fluxRings = rings;
  })();

  // PARTÍCULAS DE ONDA DE CORRIENTE EN ESPIRAS - INLINEADO PARA EVITAR TREE-SHAKING
  (() => {
    const particles = { primary: [], secondary: [] };
    const { leftX, rightX, centerY, coreHeight, limbWidth, yokeHeight } = coreDimensions;
    const geo = new THREE.SphereGeometry(0.025, 8, 6);
    const primaryMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee, transparent: true, opacity: 1.0, depthWrite: false
    });
    const secondaryMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24, transparent: true, opacity: 1.0, depthWrite: false
    });
    const coilHeight = coreHeight - yokeHeight*2 - 0.1;
    for (let i = 0; i < 12; i++) {
      const p = new THREE.Mesh(geo, primaryMat.clone());
      p.userData = { coil: 'primary', progress: i / 12, speed: 0.5 + Math.random() * 0.3, layer: Math.floor(Math.random() * 3) };
      p.visible = false;
      scene.add(p);
      particles.primary.push(p);
    }
    for (let i = 0; i < 12; i++) {
      const p = new THREE.Mesh(geo, secondaryMat.clone());
      p.userData = { coil: 'secondary', progress: i / 12, speed: 0.5 + Math.random() * 0.3, layer: Math.floor(Math.random() * 3) };
      p.visible = false;
      scene.add(p);
      particles.secondary.push(p);
    }
    currentWaveParticles = particles;
  })();

  // INDICADOR DE CARGA (BOMBILLA CON POINTLIGHT) - INLINEADO PARA EVITAR TREE-SHAKING
  (() => {
    const { rightX, centerY, coreHeight, coreDepth } = coreDimensions;
    const bulbGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.08, 12);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.04;
    bulbGroup.add(base);
    const bulbGeo = new THREE.SphereGeometry(0.06, 16, 12);
    const bulbMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff8e7, transparent: true, opacity: 0.3, metalness: 0.0, roughness: 0.0,
      transmission: 0.9, thickness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.0
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.y = 0.12;
    bulbGroup.add(bulb);
    const filamentGeo = new THREE.TorusGeometry(0.02, 0.005, 8, 16);
    const filamentMat = new THREE.MeshBasicMaterial({
      color: 0xffd700, transparent: true, opacity: 0.0, depthWrite: false
    });
    const filament = new THREE.Mesh(filamentGeo, filamentMat);
    filament.position.y = 0.12;
    filament.rotation.x = Math.PI/2;
    bulbGroup.add(filament);
    const light = new THREE.PointLight(0xffd700, 0, 1.5, 2.0);
    light.position.set(0, 0.12, 0);
    light.visible = false;
    bulbGroup.add(light);
    bulbGroup.position.set(rightX, centerY - coreHeight/2 - 0.05, -coreDepth/2 - 0.55);
    bulbGroup.userData = { bulb, filament, light, isLoadIndicator: true, baseIntensity: 0 };
    bulbGroup.visible = true;
    scene.add(bulbGroup);
    loadIndicator = bulbGroup;
    loadLight = light;
  })();

  // Etiquetas/hotspots 3D
  const labels = createLabels(scene, assemblies);

  // Resize handler
  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = viewport;
    if (!clientWidth || !clientHeight) return;
    camera.aspect = clientWidth / clientHeight;
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(16)) / Math.min(1, camera.aspect))
    );
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
  }).observe(viewport);

  // UI bindings
  bindUI(assemblies, labels, fluxParticles, orbit, materials);

  // Animation loop
  let previousTime = null;
  renderer.setAnimationLoop((t) => {
    const elapsed = previousTime === null ? 0 : Math.min((t - previousTime) / 1000, 0.05);
    previousTime = t;

    // Interpolación suave del despiece
    if (explodeAmount !== explodeTarget) {
      explodeAmount = THREE.MathUtils.damp(explodeAmount, explodeTarget, 8, elapsed);
      if (Math.abs(explodeAmount - explodeTarget) < 0.001) explodeAmount = explodeTarget;
      for (const [name, group] of Object.entries(assemblies)) {
        const off = explodeOffsets[name] || [0, 0, 0];
        const basePos = [0, 0, 0];
        group.position.set(
          basePos[0] + off[0] * explodeAmount,
          basePos[1] + off[1] * explodeAmount,
          basePos[2] + off[2] * explodeAmount
        );
      }
      // Etiquetas siguen a sus ensambles
      updateLabelPositions(labels, assemblies, explodeAmount);
    }

    // Animación de flujo magnético (60 Hz) - SOLO cuando NO hay simulación activa
    if (running && explodeAmount === 0 && !simRunning) {
      time += elapsed;
      animateFlux(fluxParticles, time, frequency, isStepUp, elapsed);
      updateTelemetry();
      updateStatusText();
    }

    // Etiquetas siempre enfrentan a la cámara
    if (showLabels) {
      labels.forEach(label => label.lookAt(camera.position));
    }

    // Simulación electromagnética (continua en bucle)
    updateSimulation(elapsed);

    renderer.render(scene, camera);
  });
}

// ============================================================
// MATERIALES
// ============================================================
function createMaterials() {
  // Núcleo: acero al silicio laminado - acabado metálico oscuro/dorado
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x2a2620,
    roughness: 0.35,
    metalness: 0.75,
    envMapIntensity: 1.2
  });

  // Laminaciones visibles (textura procedural)
  const laminationMat = new THREE.MeshStandardMaterial({
    color: 0x1a1815,
    roughness: 0.45,
    metalness: 0.85
  });

  // Devanado primario: cian/verde azulado metálico
  const primaryWireMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    roughness: 0.25,
    metalness: 0.7,
    emissive: 0x004d40,
    emissiveIntensity: 0.15
  });

  // Devanado secundario: dorado/cobre
  const secondaryWireMat = new THREE.MeshStandardMaterial({
    color: 0xcd7f32,
    roughness: 0.2,
    metalness: 0.85,
    emissive: 0x5d2b00,
    emissiveIntensity: 0.18
  });

  // Aislamiento entre bobinas y núcleo
  const insulationMat = new THREE.MeshStandardMaterial({
    color: 0x1a1510,
    roughness: 0.6,
    metalness: 0.1
  });

  // Bornes y terminales
  const terminalMat = new THREE.MeshStandardMaterial({
    color: 0xc9d3dc,
    metalness: 0.8,
    roughness: 0.2
  });

  const terminalRedMat = new THREE.MeshStandardMaterial({
    color: 0xc92a2a,
    emissive: 0x2b0505,
    emissiveIntensity: 0.15,
    roughness: 0.3,
    metalness: 0.7
  });

  const terminalBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1e88e5,
    emissive: 0x05102b,
    emissiveIntensity: 0.15,
    roughness: 0.3,
    metalness: 0.7
  });

  // Base de madera
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3823,
    roughness: 0.55,
    metalness: 0.05
  });

  // Placa de identificación
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x1a1815,
    roughness: 0.4,
    metalness: 0.7
  });

  const plateTextMat = new THREE.MeshBasicMaterial({
    color: 0xd4a34a,
    transparent: true,
    opacity: 0.9
  });

  // Highlight para selección de piezas
  const highlightMat = new THREE.MeshStandardMaterial({
    color: 0xffcf69,
    emissive: 0x8a5610,
    emissiveIntensity: 0.7,
    roughness: 0.3,
    metalness: 0.5
  });

  return {
    core: coreMat,
    lamination: laminationMat,
    primaryWire: primaryWireMat,
    secondaryWire: secondaryWireMat,
    insulation: insulationMat,
    terminal: terminalMat,
    terminalRed: terminalRedMat,
    terminalBlue: terminalBlueMat,
    wood: woodMat,
    plate: plateMat,
    plateText: plateTextMat,
    highlight: highlightMat
  };
}

// ============================================================
// CONSTRUCCIÓN DEL TRANSFORMADOR 3D
// ============================================================
function buildTransformer(assemblies, mats, scene) {
  // Dimensiones del núcleo (marco rectangular cerrado)
  const coreWidth = 1.8;   // ancho total (eje X)
  const coreDepth = 1.0;   // profundidad (eje Z)
  const coreHeight = 2.6;  // altura total (eje Y)
  const limbWidth = 0.35;  // ancho de cada columna
  const yokeHeight = 0.35; // altura de los yugos sup/inf

  // Guardar dimensiones para simulación
  coreDimensions = {
    coreWidth, coreDepth, coreHeight, limbWidth, yokeHeight,
    leftX: -coreWidth / 2 + limbWidth / 2,
    rightX: coreWidth / 2 - limbWidth / 2,
    centerY: 0
  };

  // Centro del núcleo en (0, 0, 0)
  const centerY = 0;
  const leftX = coreDimensions.leftX;
  const rightX = coreDimensions.rightX;

  // ---------- NÚCLEO FERROMAGNÉTICO LAMINADO ----------
  const coreGroup = assemblies.core;

  // Función auxiliar para crear lámina individual
  function addLaminations(parent, x, y, z, w, h, d, count, offset) {
    for (let i = 0; i < count; i++) {
      const lamGeo = new THREE.BoxGeometry(w, h, d);
      const lam = new THREE.Mesh(lamGeo, mats.lamination);
      lam.position.set(x, y + offset * i, z);
      lam.castShadow = true;
      lam.receiveShadow = true;
      parent.add(lam);
    }
  }

  // Yugo superior
  addLaminations(coreGroup, 0, centerY + coreHeight/2 - yokeHeight/2, 0, coreWidth, yokeHeight, coreDepth, 8, 0.025);

  // Yugo inferior
  addLaminations(coreGroup, 0, centerY - coreHeight/2 + yokeHeight/2, 0, coreWidth, yokeHeight, coreDepth, 8, 0.025);

  // Columna izquierda (N₁)
  addLaminations(coreGroup, leftX, centerY, 0, limbWidth, coreHeight - yokeHeight*2, coreDepth, 20, 0.025);

  // Columna derecha (N₂)
  addLaminations(coreGroup, rightX, centerY, 0, limbWidth, coreHeight - yokeHeight*2, coreDepth, 20, 0.025);

  // Marco exterior sólido (para sombra y solidez visual)
  const frameGeo = new THREE.BoxGeometry(coreWidth, coreHeight, coreDepth);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x181614,
    roughness: 0.5,
    metalness: 0.6,
    transparent: true,
    opacity: 0.3,
    depthWrite: false
  });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.position.y = centerY;
  coreGroup.add(frame);

  // Placa de identificación en el yugo superior
  const plateGeo = new THREE.PlaneGeometry(1.2, 0.35);
  const plate = new THREE.Mesh(plateGeo, mats.plate);
  plate.position.set(0, centerY + coreHeight/2 + 0.02, coreDepth/2 + 0.01);
  plate.rotation.x = -Math.PI/2;
  coreGroup.add(plate);

  // Texto de la placa (MOD-ELE-07)
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a1815';
  ctx.fillRect(0, 0, 512, 160);
  ctx.font = 'bold 48px "Space Mono", monospace';
  ctx.fillStyle = '#d4a34a';
  ctx.textAlign = 'center';
  ctx.fillText('MOD-ELE-07', 256, 65);
  ctx.font = '28px "IBM Plex Sans", sans-serif';
  ctx.fillText('TRANSFORMADOR MONOFÁSICO', 256, 105);
  ctx.font = '20px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = '#a8a094';
  ctx.fillText('CPU-UNSM · EXP. 07', 256, 135);
  const plateTex = new THREE.CanvasTexture(canvas);
  const plateTextMesh = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({
    map: plateTex, transparent: true, opacity: 0.95, depthWrite: false
  }));
  plateTextMesh.position.set(0, centerY + coreHeight/2 + 0.021, coreDepth/2 + 0.011);
  plateTextMesh.rotation.x = -Math.PI/2;
  coreGroup.add(plateTextMesh);

  // ---------- AISLAMIENTO ENTRE NÚCLEO Y DEVANADOS ----------
  const insulationGroup = new THREE.Group();
  assemblies.core.add(insulationGroup);

  // Bobinas sobre aislamiento (separación ~0.03 del núcleo - más ajustado)
  const coilOffset = limbWidth/2 + 0.03;

  // ---------- CONSTRUIR DEVANADOS (REUTILIZABLE) ----------
  buildCoils(assemblies, mats, leftX, rightX, centerY, coreHeight, coreDepth, limbWidth, yokeHeight);

  // ---------- BORNES E INSTRUMENTACIÓN ----------
  const terminalsGroup = assemblies.terminals;

  // Base de madera
  const baseGeo = new THREE.BoxGeometry(coreWidth + 0.8, 0.18, coreDepth + 0.6);
  const base = new THREE.Mesh(baseGeo, mats.wood);
  base.position.set(0, centerY - coreHeight/2 - 0.15, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  terminalsGroup.add(base);

  // Bornes primarios en base
  [-0.3, 0.3].forEach((x, i) => {
    const borne = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.35, 12), i===0 ? mats.terminalBlue : mats.terminalRed);
    borne.position.set(leftX + x, centerY - coreHeight/2 + 0.05, coreDepth/2 + 0.35);
    terminalsGroup.add(borne);
  });

  // Bornes secundarios en base
  [-0.3, 0.3].forEach((x, i) => {
    const borne = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.4, 12), i===0 ? mats.terminalBlue : mats.terminalRed);
    borne.position.set(rightX + x, centerY - coreHeight/2 + 0.05, -coreDepth/2 - 0.35);
    terminalsGroup.add(borne);
  });

  // Cables de conexión simulados (curvas sutiles)
  addConnectionCables(terminalsGroup, mats, leftX, rightX, centerY, coreHeight, coreDepth);

  // ---------- SOMBRA DE CONTACTO ----------
  const shadowGeo = new THREE.PlaneGeometry(coreWidth + 0.6, coreDepth + 0.4);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI/2;
  shadow.position.set(0, centerY - coreHeight/2 - 0.05, 0);
  scene.add(shadow);
}

// ============================================================
// FUNCIÓN REUTILIZABLE: CONSTRUIR DEVANADOS
// ============================================================
function buildCoils(assemblies, mats, leftX, rightX, centerY, coreHeight, coreDepth, limbWidth, yokeHeight) {
  // Limpiar grupos existentes
  ['primary', 'secondary'].forEach(key => {
    const group = assemblies[key];
    while (group.children.length > 0) group.remove(group.children[0]);
  });

  const primaryGroup = assemblies.primary;
  const secondaryGroup = assemblies.secondary;

  const primaryTurnsCount = primaryTurns;
  const secondaryTurnsCount = secondaryTurns;
  const primaryLayers = Math.ceil(primaryTurnsCount / 18);
  const secondaryLayers = Math.ceil(secondaryTurnsCount / 18);
  const wireRadius = 0.016;
  const secWireRadius = 0.020;
  const coilHeight = coreHeight - yokeHeight*2 - 0.1;
  const coilWidth = limbWidth + 0.04;
  const coilDepth = coreDepth + 0.05;

  // Aislamiento primario
  const primInsulGeo = new THREE.BoxGeometry(coilWidth + 0.02, coilHeight + 0.02, coilDepth + 0.02);
  const primInsul = new THREE.Mesh(primInsulGeo, mats.insulation);
  primInsul.position.set(leftX, centerY, 0);
  assemblies.core.children.find(c => c.name === 'insulation' || c.type === 'Group')?.add(primInsul);

  // Aislamiento secundario
  const secInsulGeo = new THREE.BoxGeometry(coilWidth + 0.02, coilHeight + 0.02, coilDepth + 0.02);
  const secInsul = new THREE.Mesh(secInsulGeo, mats.insulation);
  secInsul.position.set(rightX, centerY, 0);
  assemblies.core.children.find(c => c.name === 'insulation' || c.type === 'Group')?.add(secInsul);

  // ---------- DEVANADO PRIMARIO (N₁) - COLUMNA IZQUIERDA - CIAN ----------
  for (let layer = 0; layer < primaryLayers; layer++) {
    const turnsInLayer = Math.min(18, primaryTurnsCount - layer * 18);
    const layerRadius = (limbWidth/2 - 0.02) + wireRadius + layer * wireRadius * 2.0;
    const layerZOffset = (layer - (primaryLayers-1)/2) * wireRadius * 2.2;

    for (let t = 0; t < turnsInLayer; t++) {
      const wireGeo = new THREE.TorusGeometry(layerRadius, wireRadius, 8, 16, Math.PI * 2);
      const wire = new THREE.Mesh(wireGeo, mats.primaryWire);
      wire.position.set(leftX, centerY + coilHeight/2 - (t / turnsInLayer) * coilHeight, layerZOffset);
      wire.rotation.x = Math.PI/2;
      primaryGroup.add(wire);
    }
  }

  // Terminales primarias
  const termPrimTop = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 12), mats.terminalRed);
  termPrimTop.position.set(leftX - 0.25, centerY + coreHeight/2 - 0.1, coreDepth/2 + 0.15);
  primaryGroup.add(termPrimTop);

  const termPrimBot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 12), mats.terminalBlue);
  termPrimBot.position.set(leftX - 0.25, centerY - coreHeight/2 + 0.1, coreDepth/2 + 0.15);
  primaryGroup.add(termPrimBot);

  // Etiquetas N₁ en terminales
  addTerminalLabel(primaryGroup, 'N₁', leftX - 0.25, centerY + coreHeight/2 + 0.05, coreDepth/2 + 0.25);
  addTerminalLabel(primaryGroup, 'N₁', leftX - 0.25, centerY - coreHeight/2 - 0.15, coreDepth/2 + 0.25);

  // ---------- DEVANADO SECUNDARIO (N₂) - COLUMNA DERECHA - COBRE/DORADO ----------
  for (let layer = 0; layer < secondaryLayers; layer++) {
    const turnsInLayer = Math.min(18, secondaryTurnsCount - layer * 18);
    const layerRadius = (limbWidth/2 - 0.02) + secWireRadius + layer * secWireRadius * 2.0;
    const layerZOffset = (layer - (secondaryLayers-1)/2) * secWireRadius * 2.4;

    for (let t = 0; t < turnsInLayer; t++) {
      const wireGeo = new THREE.TorusGeometry(layerRadius, secWireRadius, 8, 16, Math.PI * 2);
      const wire = new THREE.Mesh(wireGeo, mats.secondaryWire);
      wire.position.set(rightX, centerY + coilHeight/2 - (t / turnsInLayer) * coilHeight, layerZOffset);
      wire.rotation.x = Math.PI/2;
      secondaryGroup.add(wire);
    }
  }

  // Terminales secundarias
  const termSecTop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12), mats.terminalRed);
  termSecTop.position.set(rightX + 0.3, centerY + coreHeight/2 - 0.1, coreDepth/2 + 0.15);
  secondaryGroup.add(termSecTop);

  const termSecBot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12), mats.terminalBlue);
  termSecBot.position.set(rightX + 0.3, centerY - coreHeight/2 + 0.1, coreDepth/2 + 0.15);
  secondaryGroup.add(termSecBot);

  addTerminalLabel(secondaryGroup, 'N₂', rightX + 0.3, centerY + coreHeight/2 + 0.05, coreDepth/2 + 0.3);
  addTerminalLabel(secondaryGroup, 'N₂', rightX + 0.3, centerY - coreHeight/2 - 0.15, coreDepth/2 + 0.3);
}

// ============================================================
// RECONSTRUIR DEVANADOS AL CAMBIAR N₁/N₂
// ============================================================
function rebuildWindings(assemblies) {
  if (!materialsRef) return;
  
  const { leftX, rightX, centerY, coreHeight, coreDepth, limbWidth, yokeHeight } = coreDimensions;
  buildCoils(assemblies, materialsRef, leftX, rightX, centerY, coreHeight, coreDepth, limbWidth, yokeHeight);
  
  // Recrear partículas de onda de corriente para las nuevas bobinas
  if (currentWaveParticles.primary.length > 0) {
    // Limpiar partículas antiguas de la escena
    currentWaveParticles.primary.forEach(p => {
      if (p.parent) p.parent.remove(p);
      p.geometry?.dispose();
      p.material?.dispose();
    });
    currentWaveParticles.secondary.forEach(p => {
      if (p.parent) p.parent.remove(p);
      p.geometry?.dispose();
      p.material?.dispose();
    });
    currentWaveParticles = { primary: [], secondary: [] };
  }
  // Las nuevas partículas se crearán en el próximo frame de simulación
  updateTelemetry();
}

// ============================================================
// PARTÍCULAS DE FLUJO MAGNÉTICO (Φ) - ANIMACIÓN 60 Hz (FONDO)
// ============================================================
function createFluxParticles(scene, mats) {
  const particles = [];
  const particleCount = 180;
  const { coreWidth, coreHeight, limbWidth, yokeHeight, leftX, rightX } = coreDimensions;

  const geo = new THREE.SphereGeometry(0.035, 10, 8);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.95,
    depthWrite: false
  });

  const segments = [
    { start: new THREE.Vector3(leftX, coreHeight/2 - yokeHeight/2, 0), end: new THREE.Vector3(rightX, coreHeight/2 - yokeHeight/2, 0), count: 35 },
    { start: new THREE.Vector3(rightX, coreHeight/2 - yokeHeight/2, 0), end: new THREE.Vector3(rightX, -coreHeight/2 + yokeHeight/2, 0), count: 55 },
    { start: new THREE.Vector3(rightX, -coreHeight/2 + yokeHeight/2, 0), end: new THREE.Vector3(leftX, -coreHeight/2 + yokeHeight/2, 0), count: 35 },
    { start: new THREE.Vector3(leftX, -coreHeight/2 + yokeHeight/2, 0), end: new THREE.Vector3(leftX, coreHeight/2 - yokeHeight/2, 0), count: 55 }
  ];

  segments.forEach(seg => {
    for (let i = 0; i < seg.count; i++) {
      const p = new THREE.Mesh(geo, mat.clone());
      p.userData = { segmentIndex: segments.indexOf(seg), progress: i / seg.count, segment: seg };
      p.position.lerpVectors(seg.start, seg.end, p.userData.progress);
      scene.add(p);
      particles.push(p);
    }
  });

  return { particles, segments };
}

function animateFlux(fluxData, time, frequency, isStepUp, elapsed) {
  const { particles, segments } = fluxData;
  const omega = 2 * Math.PI * frequency;
  const phase = omega * time;
  const direction = isStepUp ? -1 : 1;

  particles.forEach(p => {
    const ud = p.userData;
    const seg = segments[ud.segmentIndex];
    const circuitSpeed = 1 / frequency;
    ud.progress += direction * circuitSpeed * elapsed;
    if (ud.progress > 1) ud.progress -= 1;
    if (ud.progress < 0) ud.progress += 1;
    p.position.lerpVectors(seg.start, seg.end, ud.progress);
    const localPhase = phase + ud.progress * Math.PI * 2;
    const intensity = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(localPhase));
    p.material.opacity = intensity * 0.95;
    p.scale.setScalar(0.7 + 0.6 * intensity);
  });
}

// ============================================================
// ANILLOS DE FLUJO VISIBLES (RODEAN EL NÚCLEO POR FUERA)
// ============================================================
function createFluxRings(scene) {
  const rings = [];
  const { leftX, rightX, centerY, coreHeight, coreWidth, limbWidth, yokeHeight, coreDepth } = coreDimensions;
  
  // Radio externo ligeramente mayor que el núcleo
  const outerRadius = limbWidth / 2 + 0.15; // 15cm fuera del núcleo
  const ringThickness = 0.08;
  const ringSegments = 64;
  
  // Material para anillos de flujo - BRILLANTE Y VISIBLE
  const fluxRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  
  // 8 anillos distribuidos alrededor del marco rectangular
  // 2 en yugo superior, 2 en columna derecha, 2 en yugo inferior, 2 en columna izquierda
  const ringPositions = [
    // Yugo superior (2 anillos)
    { x: leftX + (rightX - leftX) * 0.25, y: centerY + coreHeight/2 - yokeHeight/2, z: 0, rot: new THREE.Euler(0, 0, 0) },
    { x: leftX + (rightX - leftX) * 0.75, y: centerY + coreHeight/2 - yokeHeight/2, z: 0, rot: new THREE.Euler(0, 0, 0) },
    // Columna derecha (2 anillos)
    { x: rightX, y: centerY + coreHeight/2 - yokeHeight/2 - (coreHeight - yokeHeight*2) * 0.33, z: 0, rot: new THREE.Euler(Math.PI/2, 0, 0) },
    { x: rightX, y: centerY - coreHeight/2 + yokeHeight/2 + (coreHeight - yokeHeight*2) * 0.33, z: 0, rot: new THREE.Euler(Math.PI/2, 0, 0) },
    // Yugo inferior (2 anillos)
    { x: leftX + (rightX - leftX) * 0.75, y: centerY - coreHeight/2 + yokeHeight/2, z: 0, rot: new THREE.Euler(0, 0, 0) },
    { x: leftX + (rightX - leftX) * 0.25, y: centerY - coreHeight/2 + yokeHeight/2, z: 0, rot: new THREE.Euler(0, 0, 0) },
    // Columna izquierda (2 anillos)
    { x: leftX, y: centerY - coreHeight/2 + yokeHeight/2 + (coreHeight - yokeHeight*2) * 0.33, z: 0, rot: new THREE.Euler(Math.PI/2, 0, 0) },
    { x: leftX, y: centerY + coreHeight/2 - yokeHeight/2 - (coreHeight - yokeHeight*2) * 0.33, z: 0, rot: new THREE.Euler(Math.PI/2, 0, 0) }
  ];
  
  ringPositions.forEach((pos, i) => {
    const ringGeo = new THREE.TorusGeometry(outerRadius, ringThickness, 16, ringSegments);
    const ring = new THREE.Mesh(ringGeo, fluxRingMat.clone());
    ring.position.set(pos.x, pos.y, pos.z);
    ring.rotation.copy(pos.rot);
    ring.userData = { 
      index: i, 
      baseOpacity: 0.85,
      baseScale: 1.0,
      position: ringPositions.indexOf(pos)
    };
    ring.visible = false; // Solo visible durante simulación
    scene.add(ring);
    rings.push(ring);
  });
  
  return rings;
}

function animateFluxRings(elapsed) {
  // Animar anillos de flujo: pulsan y rotan en dirección del flujo
  const direction = isStepUp ? -1 : 1;
  const speed = frequency * 0.5; // Velocidad visual
  
  fluxRings.forEach((ring, i) => {
    if (!ring.visible) return;
    
    // Pulso de brillo
    const phase = (time * speed * Math.PI * 2 + i * Math.PI / 4) % (Math.PI * 2);
    const intensity = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(phase));
    
    ring.material.opacity = intensity * 0.95;
    ring.scale.setScalar(0.8 + 0.4 * intensity);
    
    // Rotación sutil en la dirección del flujo
    ring.rotation.z += direction * speed * elapsed * 0.5;
  });
}

// ============================================================
// PARTÍCULAS DE ONDA DE CORRIENTE EN ESPIRAS
// ============================================================
function createCurrentWaveParticles(scene) {
  const particles = { primary: [], secondary: [] };
  const { leftX, rightX, centerY, coreHeight, limbWidth, yokeHeight } = coreDimensions;
  
  // Geometría para partículas de corriente
  const geo = new THREE.SphereGeometry(0.025, 8, 6);
  
  // Materiales
  const primaryMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 1.0,
    depthWrite: false
  });
  
  const secondaryMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 1.0,
    depthWrite: false
  });
  
  // Altura de la bobina
  const coilHeight = coreHeight - yokeHeight*2 - 0.1;
  
  // Crear partículas para PRIMARIO (izquierda)
  for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(geo, primaryMat.clone());
    p.userData = { 
      coil: 'primary', 
      progress: i / 12, 
      speed: 0.5 + Math.random() * 0.3,
      layer: Math.floor(Math.random() * 3)
    };
    p.visible = false;
    scene.add(p);
    particles.primary.push(p);
  }
  
  // Crear partículas para SECUNDARIO (derecha)
  for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(geo, secondaryMat.clone());
    p.userData = { 
      coil: 'secondary', 
      progress: i / 12, 
      speed: 0.5 + Math.random() * 0.3,
      layer: Math.floor(Math.random() * 3)
    };
    p.visible = false;
    scene.add(p);
    particles.secondary.push(p);
  }
  
  return particles;
}

function animateCurrentWave(particles, coilX, coilCenterY, coilHeight, isPrimary, elapsed) {
  const direction = isStepUp ? -1 : 1;
  const speed = frequency * 2; // Velocidad de la onda
  
  particles.forEach(p => {
    if (!p.visible) return;
    
    // Mover partícula a lo largo de la bobina (arriba-abajo-arriba)
    p.userData.progress += direction * p.userData.speed * speed * elapsed;
    
    // Rebote en los extremos
    if (p.userData.progress > 1) {
      p.userData.progress = 2 - p.userData.progress;
      p.userData.speed = 0.5 + Math.random() * 0.3;
    } else if (p.userData.progress < 0) {
      p.userData.progress = -p.userData.progress;
      p.userData.speed = 0.5 + Math.random() * 0.3;
    }
    
    // Posición en la bobina
    const y = coilCenterY + coilHeight/2 - p.userData.progress * coilHeight;
    const layerOffset = (p.userData.layer - 1) * 0.05; // Offset Z por capa
    p.position.set(coilX, y, layerOffset);
    
    // Pulso de brillo
    const phase = (time * speed * Math.PI * 2) % (Math.PI * 2);
    const intensity = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(phase + p.userData.progress * Math.PI * 2));
    p.material.opacity = intensity;
    p.scale.setScalar(0.6 + 0.8 * intensity);
  });
}

// ============================================================
// INDICADOR DE CARGA (BOMBILLA CON POINTLIGHT)
// ============================================================
function createLoadIndicator(scene) {
  const { rightX, centerY, coreHeight, coreDepth } = coreDimensions;
  
  // Grupo para la bombilla
  const bulbGroup = new THREE.Group();
  
  // Base de la bombilla (casquillo)
  const baseGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.08, 12);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.04;
  bulbGroup.add(base);
  
  // Bombilla de vidrio
  const bulbGeo = new THREE.SphereGeometry(0.06, 16, 12);
  const bulbMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8e7,
    transparent: true,
    opacity: 0.3,
    metalness: 0.0,
    roughness: 0.0,
    transmission: 0.9,
    thickness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.0
  });
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.position.y = 0.12;
  bulbGroup.add(bulb);
  
  // Filamento interno
  const filamentGeo = new THREE.TorusGeometry(0.02, 0.005, 8, 16);
  const filamentMat = new THREE.MeshBasicMaterial({
    color: 0xffd700,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  const filament = new THREE.Mesh(filamentGeo, filamentMat);
  filament.position.y = 0.12;
  filament.rotation.x = Math.PI/2;
  bulbGroup.add(filament);
  
  // PointLight para iluminar la escena
  const light = new THREE.PointLight(0xffd700, 0, 1.5, 2.0);
  light.position.set(0, 0.12, 0);
  light.visible = false;
  bulbGroup.add(light);
  
  // Posicionar en la base frontal derecha
  bulbGroup.position.set(rightX, centerY - coreHeight/2 - 0.05, -coreDepth/2 - 0.55);
  bulbGroup.userData = { 
    bulb, 
    filament, 
    light, 
    isLoadIndicator: true,
    baseIntensity: 0
  };
  bulbGroup.visible = true;
  
  scene.add(bulbGroup);
  
  // Guardar referencias globales
  loadIndicator = bulbGroup;
  loadLight = light;
  
  return bulbGroup;
}

function animateLoadIndicator(elapsed) {
  if (!loadIndicator || !loadLight) return;
  
  const vs = inputVoltage / (primaryTurns / secondaryTurns);
  const is = vs / loadResistance;
  const loadIntensity = Math.min(1, is / 2); // Normalizar
  
  if (simRunning && currentType === 'AC') {
    // Encender bombilla con parpadeo a 60 Hz
    const phase = (time * frequency * 2 * Math.PI) % (Math.PI * 2);
    const flicker = 0.85 + 0.15 * Math.sin(phase);
    const intensity = loadIntensity * flicker;
    
    // Filamento
    loadIndicator.userData.filament.material.opacity = intensity;
    loadIndicator.userData.filament.material.color.setHex(intensity > 0.5 ? 0xffd700 : 0xff8800);
    
    // Vidrio
    loadIndicator.userData.bulb.material.opacity = 0.2 + 0.6 * intensity;
    loadIndicator.userData.bulb.material.color.setHex(intensity > 0.5 ? 0xfff8e7 : 0xffcc88);
    
    // PointLight
    loadLight.intensity = intensity * 15.0;
    light.visible = true;
    loadLight.color.setHex(intensity > 0.5 ? 0xffd700 : 0xff8800);
    
    // Escalar ligeramente
    const scale = 1.0 + 0.15 * intensity;
    loadIndicator.userData.bulb.scale.setScalar(scale);
    loadIndicator.userData.filament.scale.setScalar(scale);
    
  } else {
    // Apagado
    loadIndicator.userData.filament.material.opacity = 0.0;
    loadIndicator.userData.bulb.material.opacity = 0.15;
    loadIndicator.userData.bulb.material.color.setHex(0x444444);
    loadLight.intensity = 0;
    loadLight.visible = false;
    loadIndicator.userData.bulb.scale.setScalar(1.0);
    loadIndicator.userData.filament.scale.setScalar(1.0);
  }
}

// ============================================================
// ETIQUETAS / HOTSPOTS 3D
// ============================================================
function createLabels(scene, assemblies) {
  const labels = [];

  // Posiciones recalculadas para evitar que queden tapadas por las bobinas/núcleo
  // Usamos coordenadas que quedan FUERA del volumen del modelo:
  // - Núcleo: y ≈ 1.7 (arriba del travesaño superior)
  // - Primario: x ≈ -1.8 (izquierda, fuera del radio exterior de bobina), z ≈ 1.0 (adelante)
  // - Secundario: x ≈ 1.8 (derecha, fuera del radio exterior), z ≈ 1.0 (adelante)
  // - Flujo Φ: x ≈ 0, y ≈ 0, z ≈ 1.3 (centro hueco, adelantado)
  // - Bornes: x ≈ 0, y ≈ -1.8 (debajo), z ≈ -1.2 (atrás)
  const labelData = [
    { key: 'core', text: 'Núcleo laminado\nFe-Si', pos: [0, 1.85, 0.8] },
    { key: 'primary', text: 'Primario N₁\n(Cian)', pos: [-1.9, 0.3, 1.1] },
    { key: 'secondary', text: 'Secundario N₂\n(Cobre)', pos: [1.9, 0.3, 1.1] },
    { key: 'flux', text: 'Flujo Φ\n60 Hz', pos: [0, 0, 1.35] },
    { key: 'terminals', text: 'Bornes\nVₚ / Vₛ', pos: [0, -1.85, -1.1] }
  ];

  labelData.forEach(ld => {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(11,9,8,0.9)';
    ctx.fillRect(0,0,256,128);
    ctx.strokeStyle = '#d4a34a';
    ctx.lineWidth = 2;
    ctx.strokeRect(2,2,252,124);
    ctx.font = 'bold 18px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = '#d4a34a';
    ctx.textAlign = 'center';
    ld.text.split('\n').forEach((line, i) => {
      ctx.fillText(line, 128, 40 + i * 28);
    });

    const tex = new THREE.CanvasTexture(canvas);
    // IMPORTANTE: depthTest: false y renderOrder alto para que NUNCA queden detrás de geometría
    const mat = new THREE.MeshBasicMaterial({ 
      map: tex, 
      transparent: true, 
      depthWrite: false,
      depthTest: false,
      renderOrder: 999
    });
    const geo = new THREE.PlaneGeometry(1.1, 0.55);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...ld.pos);
    mesh.userData = { assemblyKey: ld.key, basePos: ld.pos };
    scene.add(mesh);
    labels.push(mesh);
  });

  return labels;
}

function updateLabelPositions(labels, assemblies, explodeAmount) {
  labels.forEach(label => {
    const key = label.userData.assemblyKey;
    const basePos = label.userData.basePos;
    const off = explodeOffsets[key] || [0,0,0];
    const assembly = assemblies[key];
    if (assembly) {
      label.position.set(
        basePos[0] + off[0] * explodeAmount,
        basePos[1] + off[1] * explodeAmount,
        basePos[2] + off[2] * explodeAmount
      );
    }
  });
}

// ============================================================
// UI BINDINGS
// ============================================================
function bindUI(assemblies, labels, fluxData, orbit, materials) {
  // Helper: Clear all highlights and restore original materials
  function clearHighlights() {
    for (const [name, group] of Object.entries(assemblies)) {
      group.traverse((piece) => {
        if (piece.isMesh && piece.material && !piece.material.isHighlight) {
          const originalMat = piece.userData.originalMaterial;
          if (originalMat) {
            piece.material = originalMat;
          } else if (piece.userData.defaultMaterial) {
            piece.material = piece.userData.defaultMaterial;
          }
        }
      });
    }
  }

  // Selector de piezas
  parts.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-part]');
    if (!button) return;
    selectedPart = button.dataset.part;
    for (const option of parts.querySelectorAll('button')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    partTitle.textContent = selectedPart ? button.textContent : 'Ensamble completo';
    description.textContent = descriptions[selectedPart] ?? 'Elige una pieza para conocer su función en el transformador.';

    clearHighlights();

    for (const [name, group] of Object.entries(assemblies)) {
      group.traverse((piece) => {
        if (piece.isMesh && piece.material && !piece.material.isHighlight) {
          if (!piece.userData.originalMaterial && !piece.userData.defaultMaterial) {
            piece.userData.defaultMaterial = piece.material;
          }
          piece.material = name === selectedPart ? materials.highlight : (piece.userData.originalMaterial || piece.userData.defaultMaterial || piece.material);
        }
      });
    }
    if (selectedPart && assemblies[selectedPart]) {
      assemblies[selectedPart].traverse(p => {
        if (p.isMesh && !p.userData.defaultMaterial) {
          p.userData.defaultMaterial = p.material;
        }
      });
    }
  });

  // Despiece slider
  function setExploded(percent) {
    range.value = percent;
    explodeTarget = percent / 100;
    explodeValue.textContent = percent === 0 ? '0% (Armado)' : percent === 100 ? '100% (Despiezado)' : `${percent}%`;
    if (percent > 0 && running) {
      running = false;
      updateControlsUI();
      statusEl.textContent = 'Simulación en pausa durante el despiece.';
    }
  }
  range.addEventListener('input', () => setExploded(Number(range.value)));
  document.querySelector('#assemble').addEventListener('click', () => setExploded(0));
  document.querySelector('#explode').addEventListener('click', () => setExploded(100));

  // Toggle flujo magnético (animación de fondo)
  fluxBtn.addEventListener('click', () => {
    showFlux = !showFlux;
    if (fluxData && fluxData.particles) {
      fluxData.particles.forEach(p => p.visible = showFlux && explodeAmount === 0);
    }
    fluxBtn.textContent = showFlux ? 'Flujo Φ: ON' : 'Flujo Φ: OFF';
    fluxBtn.setAttribute('aria-pressed', String(showFlux));
  });

  // Toggle etiquetas
  labelsBtn.addEventListener('click', () => {
    showLabels = !showLabels;
    labels.forEach(l => l.visible = showLabels && explodeAmount === 0);
    labelsBtn.textContent = showLabels ? 'Etiquetas: ON' : 'Etiquetas: OFF';
    labelsBtn.setAttribute('aria-pressed', String(showLabels));
  });

  // Toggle modo reductor/elevador
  modeBtn.addEventListener('click', () => {
    isStepUp = !isStepUp;
    // Intercambiar N₁ y N₂ visualmente
    [primaryTurns, secondaryTurns] = [secondaryTurns, primaryTurns];
    primaryInput.value = primaryTurns;
    secondaryInput.value = secondaryTurns;
    rebuildWindings(assemblies);
    modeBtn.textContent = isStepUp ? 'Modo: ELEVADOR (N₂ > N₁)' : 'Modo: REDUCTOR (N₁ > N₂)';
    modeBtn.setAttribute('aria-pressed', String(isStepUp));
    updateTelemetry();
  });

  // Inputs numéricos
  primaryInput.addEventListener('change', () => {
    primaryTurns = Math.max(50, Math.min(2000, parseInt(primaryInput.value) || 400));
    primaryInput.value = primaryTurns;
    rebuildWindings(assemblies);
    updateTelemetry();
  });
  secondaryInput.addEventListener('change', () => {
    secondaryTurns = Math.max(50, Math.min(2000, parseInt(secondaryInput.value) || 100));
    secondaryInput.value = secondaryTurns;
    rebuildWindings(assemblies);
    updateTelemetry();
  });
  voltageInput.addEventListener('change', () => {
    inputVoltage = Math.max(10, Math.min(10000, parseFloat(voltageInput.value) || 220));
    voltageInput.value = inputVoltage;
    updateTelemetry();
  });
  freqInput.addEventListener('change', () => {
    frequency = Math.max(10, Math.min(400, parseFloat(freqInput.value) || 60));
    freqInput.value = frequency;
  });
  loadInput.addEventListener('change', () => {
    loadResistance = Math.max(1, Math.min(10000, parseFloat(loadInput.value) || 100));
    loadInput.value = loadResistance;
    updateTelemetry();
  });

  // Cámara
  closerBtn.addEventListener('click', () => orbit.dollyIn(0.82));
  fartherBtn.addEventListener('click', () => orbit.dollyOut(0.82));
  resetBtn.addEventListener('click', () => orbit.reset());

  // Event listeners para simulación
  if (simRunBtn) {
    simRunBtn.addEventListener('click', toggleSimulation);
  }
  if (currentTypeBtn) {
    currentTypeBtn.addEventListener('click', toggleCurrentType);
  }

  updateControlsUI();
}

// ============================================================
// TELEMETRÍA Y CÁLCULOS ELÉCTRICOS
// ============================================================
function updateTelemetry() {
  const ratio = primaryTurns / secondaryTurns;
  const vs = inputVoltage / ratio;
  const is = vs / loadResistance;
  const ps = vs * is;
  const pp = ps / 0.97;
  const ip = pp / inputVoltage;

  vpOut.textContent = `${inputVoltage.toFixed(0)} V`;
  vsOut.textContent = `${vs.toFixed(1)} V`;
  ipOut.textContent = `${ip.toFixed(3)} A`;
  isOut.textContent = `${is.toFixed(3)} A`;
  ratioOut.textContent = `${ratio.toFixed(2)} : 1`;
  powerOut.textContent = `${ps.toFixed(1)} W`;
}

function updateStatusText() {
  const ratio = primaryTurns / secondaryTurns;
  const vs = inputVoltage / ratio;
  const modeText = isStepUp ? 'ELEVADOR' : 'REDUCTOR';
  const fluxText = showFlux ? 'Flujo magnético Φ circulando a 60 Hz en el núcleo laminado.' : '';
  statusEl.textContent = `Modo ${modeText} (a = ${ratio.toFixed(2)}): Vₚ = ${inputVoltage} V → Vₛ = ${vs.toFixed(1)} V. ${fluxText} Ley de Faraday: ε = -N·dΦ/dt. Potencia conservada (Pₛ ≈ η·Pₚ).`;
}

function updateControlsUI() {
  fluxBtn.textContent = showFlux ? 'Flujo Φ: ON' : 'Flujo Φ: OFF';
  fluxBtn.setAttribute('aria-pressed', String(showFlux));
  labelsBtn.textContent = showLabels ? 'Etiquetas: ON' : 'Etiquetas: OFF';
  labelsBtn.setAttribute('aria-pressed', String(showLabels));
  modeBtn.textContent = isStepUp ? 'Modo: ELEVADOR (N₂ > N₁)' : 'Modo: REDUCTOR (N₁ > N₂)';
  modeBtn.setAttribute('aria-pressed', String(isStepUp));

  if (simRunBtn) {
    simRunBtn.textContent = simRunning ? 'Detener simulación' : 'Iniciar simulación';
    simRunBtn.setAttribute('aria-pressed', String(simRunning));
    simRunBtn.classList.toggle('primary', !simRunning);
    simRunBtn.classList.toggle('danger', simRunning);
  }
  if (currentTypeBtn) {
    currentTypeBtn.textContent = `Corriente: ${currentType === 'AC' ? 'CA (Alterna)' : 'DC (Continua)'}`;
    currentTypeBtn.setAttribute('aria-pressed', String(currentType === 'AC'));
  }
  updateSimUI();
}

// ============================================================
// LÓGICA DE SIMULACIÓN ELECTROMAGNÉTICA (CONTINUA EN BUCLE)
// ============================================================

function updateSimUI() {
  if (!simStageEl || !simProgressEl || !simStatusEl) return;

  if (!simRunning) {
    simStageEl.textContent = 'Simulación detenida';
    simProgressEl.value = 0;
    simProgressEl.style.display = 'none';
    // Actualizar #sim-status global cuando se detiene
    if (statusEl) {
      statusEl.textContent = 'Simulación detenida. Pulse "Iniciar simulación" para visualizar la inducción electromagnética.';
    }
    return;
  }

  simProgressEl.style.display = 'block';
  simProgressEl.value = simProgress;

  // Texto de estado global #sim-status según modo y etapa
  if (currentType === 'DC') {
    // Modo DC: mostrar advertencia en ámbar/rojo
    simStageEl.textContent = '⚠️ MODO DC: Corriente continua - Flujo magnético constante (dΦ/dt = 0)';
    simProgressEl.style.background = 'linear-gradient(90deg, #c0392b 0%, #e74c3c 100%)';
    if (statusEl) {
      statusEl.style.color = '#fbbf24'; // ámbar
      statusEl.textContent = '⚠️ Corriente Continua (DC): Flujo magnético constante (dΦ/dt = 0). No hay inducción en N₂ (Vs = 0 V) y el primario N₁ se sobrecalienta.';
    }
    // Forzar Vs = 0 en telemetría
    if (vsOut) vsOut.textContent = '0.0 V';
    if (isOut) isOut.textContent = '0.000 A';
    if (powerOut) powerOut.textContent = '0.0 W';
  } else {
    // Modo CA: mostrar progreso por etapas
    const stageNames = [
      'Etapa 1: Corriente en Primario (N₁)',
      'Etapa 2: Flujo Magnético (Φ) en el Núcleo',
      'Etapa 3: Inducción en Secundario (N₂) y Carga'
    ];

    simStageEl.textContent = stageNames[simStage] || 'Simulación activa';
    simProgressEl.style.background = 'linear-gradient(90deg, #22d3ee 0%, #fbbf24 100%)';
    if (statusEl) {
      statusEl.style.color = '#22d3ee'; // cian
      statusEl.textContent = `⚡ CA (60 Hz) activo: ${stageNames[simStage] || 'Ciclo continuo CA'}. Ley de Faraday: ε = -N·dΦ/dt.`;
    }
    // Restaurar telemetría normal (se actualiza en updateTelemetry)
    updateTelemetry();
  }
}

function updateSimulation(elapsed) {
  if (!simRunning) return;

  const { leftX, rightX, centerY, coreHeight, limbWidth, yokeHeight } = coreDimensions;
  const coilHeight = coreHeight - yokeHeight*2 - 0.1;

  // En modo DC: simulación de calentamiento en primario, sin flujo ni inducción
  if (currentType === 'DC') {
    if (simStage === 0) {
      simStage = 1;
      simStageProgress = 0;
      simStageTimer = 0;
    }
    // Primario se calienta (brillo rojo/naranja)
    animatePrimaryHeating(elapsed);
    // Flujo detenido - ocultar anillos y partículas
    fluxRings.forEach(r => r.visible = false);
    if (fluxParticles && fluxParticles.particles) {
      fluxParticles.particles.forEach(p => p.visible = false);
    }
    // Ondas de corriente ocultas
    currentWaveParticles.primary.forEach(p => p.visible = false);
    currentWaveParticles.secondary.forEach(p => p.visible = false);
    // Secundario apagado
    if (secondaryGroup && secondaryWireMat) {
      secondaryGroup.traverse(p => {
        if (p.isMesh && p.material === secondaryWireMat) {
          p.material.emissiveIntensity = 0;
          p.material.opacity = 0.3;
        }
      });
    }
    // Indicador de carga apagado
    animateLoadIndicator(elapsed);
    return;
  }

  // MODO AC: Ciclo continuo de 3 etapas
  simStageTimer += elapsed;
  simStageProgress = simStageTimer / SIM_STAGE_DURATION;

  // Progreso total (0-100) - ciclo continuo
  const cycleProgress = (simStage * SIM_STAGE_DURATION + simStageTimer) % SIM_TOTAL_DURATION;
  simProgress = Math.min(100, (cycleProgress / SIM_TOTAL_DURATION) * 100);

  if (simStage === 0) {
    // Iniciar ciclo: Etapa 1
    simStage = 1;
    simStageTimer = 0;
    simStageProgress = 0;
    // Mostrar anillos de flujo
    fluxRings.forEach(r => r.visible = true);
    // Mostrar partículas de onda
    currentWaveParticles.primary.forEach(p => p.visible = true);
    currentWaveParticles.secondary.forEach(p => p.visible = true);
  } else if (simStage === 1) {
    // Etapa 1: Corriente en primario - pulsos cian brillantes
    animatePrimaryCurrent(elapsed);
    animateCurrentWave(currentWaveParticles.primary, leftX, centerY, coilHeight, true, elapsed);
    // Flujo comienza a aparecer - anillos pulsan
    animateFluxRings(elapsed);
    if (fluxParticles) {
      animateFlux(fluxParticles, time, frequency, isStepUp, elapsed);
    }
    if (simStageProgress >= 1) {
      simStage = 2;
      simStageTimer = 0;
      simStageProgress = 0;
    }
  } else if (simStage === 2) {
    // Etapa 2: Flujo magnético en el núcleo - visible y pulsante
    animatePrimaryCurrent(elapsed);
    animateCurrentWave(currentWaveParticles.primary, leftX, centerY, coilHeight, true, elapsed);
    animateFluxRings(elapsed);
    if (fluxParticles) {
      animateFlux(fluxParticles, time, frequency, isStepUp, elapsed);
    }
    if (simStageProgress >= 1) {
      simStage = 3;
      simStageTimer = 0;
      simStageProgress = 0;
    }
  } else if (simStage === 3) {
    // Etapa 3: Inducción en secundario - pulsos dorados + indicador de carga
    animateSecondaryInduction(elapsed);
    animateCurrentWave(currentWaveParticles.secondary, rightX, centerY, coilHeight, false, elapsed);
    animateCurrentWave(currentWaveParticles.primary, leftX, centerY, coilHeight, true, elapsed);
    animateFluxRings(elapsed);
    if (fluxParticles) {
      animateFlux(fluxParticles, time, frequency, isStepUp, elapsed);
    }
    animateLoadIndicator(elapsed);
    if (simStageProgress >= 1) {
      // Reiniciar ciclo continuo (volver a etapa 1)
      simStage = 1;
      simStageTimer = 0;
      simStageProgress = 0;
    }
  }

  // Actualizar tiempo global para animaciones
  time += elapsed;
}

// Animación de corriente en primario (pulsos cian brillantes #22d3ee)
function animatePrimaryCurrent(elapsed) {
  if (!primaryGroup || !primaryWireMat) return;
  primaryGroup.traverse((piece) => {
    if (piece.isMesh && piece.material === primaryWireMat) {
      const phase = (time * frequency * 2 * Math.PI) % (2 * Math.PI);
      const intensity = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(phase));
      piece.material.emissive.setHex(0x004d40);
      piece.material.emissiveIntensity = 0.15 + 1.2 * intensity;
      piece.material.color.setHex(0x22d3ee);
      piece.material.opacity = 0.7 + 0.3 * intensity;
    }
  });
}

// Animación de calentamiento en primario (DC) - rojo/naranja
function animatePrimaryHeating(elapsed) {
  if (!primaryGroup || !primaryWireMat) return;
  primaryGroup.traverse((piece) => {
    if (piece.isMesh && piece.material === primaryWireMat) {
      const intensity = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(time * 10));
      piece.material.emissive.setHex(0x8b0000);
      piece.material.emissiveIntensity = 0.5 + 0.8 * intensity;
      piece.material.color.setHex(0xff4400);
      piece.material.opacity = 1.0;
    }
  });
}

// Animación de inducción en secundario (pulsos dorados brillantes)
function animateSecondaryInduction(elapsed) {
  if (!secondaryGroup || !secondaryWireMat) return;
  secondaryGroup.traverse((piece) => {
    if (piece.isMesh && piece.material === secondaryWireMat) {
      const phase = (time * frequency * 2 * Math.PI) % (2 * Math.PI);
      const intensity = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(phase + Math.PI/2));
      piece.material.emissive.setHex(0x8b5e00);
      piece.material.emissiveIntensity = 0.18 + 1.5 * intensity;
      piece.material.color.setHex(0xfbbf24);
      piece.material.opacity = 0.7 + 0.3 * intensity;
    }
  });

  // Bornes secundarios también pulsan
  const vs = inputVoltage / (primaryTurns / secondaryTurns);
  const is = vs / loadResistance;
  const loadIntensity = Math.min(1, is / 2);
  if (terminalsGroup) {
    terminalsGroup.traverse((piece) => {
      if (piece.isMesh && (piece.material === terminalRedMat || piece.material === terminalBlueMat)) {
        piece.material.emissiveIntensity = 0.15 + 1.0 * loadIntensity;
      }
    });
  }
}

// Función para alternar tipo de corriente
function toggleCurrentType() {
  currentType = currentType === 'AC' ? 'DC' : 'AC';
  currentTypeBtn.textContent = `Corriente: ${currentType === 'AC' ? 'CA (Alterna)' : 'DC (Continua)'}`;
  currentTypeBtn.setAttribute('aria-pressed', String(currentType === 'AC'));

  if (currentType === 'DC') {
    showFlux = false;
    fluxRings.forEach(r => r.visible = false);
    if (fluxParticles && fluxParticles.particles) {
      fluxParticles.particles.forEach(p => p.visible = false);
    }
    fluxBtn.textContent = 'Flujo Φ: OFF (DC)';
    fluxBtn.setAttribute('aria-pressed', 'false');
    if (simRunning) {
      simRunning = false;
      simStage = 0;
      simStageTimer = 0;
      simStageProgress = 0;
      simProgress = 0;
    }
    // Actualizar UI completa para modo DC
    updateSimUI();
    updateControlsUI();
  } else {
    showFlux = true;
    if (simRunning) {
      fluxRings.forEach(r => r.visible = true);
    }
    if (fluxParticles && fluxParticles.particles) {
      fluxParticles.particles.forEach(p => p.visible = true);
    }
    fluxBtn.textContent = 'Flujo Φ: ON';
    fluxBtn.setAttribute('aria-pressed', 'true');
    // Restaurar materiales primario/secundario
    if (primaryGroup && primaryWireMat) {
      primaryGroup.traverse(p => {
        if (p.isMesh && p.material === primaryWireMat) {
          p.material.emissive.setHex(0x004d40);
          p.material.emissiveIntensity = 0.15;
          p.material.color.setHex(0x2dd4bf);
          p.material.opacity = 1.0;
        }
      });
    }
    if (secondaryGroup && secondaryWireMat) {
      secondaryGroup.traverse(p => {
        if (p.isMesh && p.material === secondaryWireMat) {
          p.material.emissive.setHex(0x5d2b00);
          p.material.emissiveIntensity = 0.18;
          p.material.color.setHex(0xcd7f32);
          p.material.opacity = 1.0;
        }
      });
    }
    if (terminalsGroup) {
      terminalsGroup.traverse(p => {
        if (p.isMesh && (p.material === terminalRedMat || p.material === terminalBlueMat)) {
          p.material.emissiveIntensity = 0.15;
        }
      });
    }
    // Actualizar UI completa para modo CA
    updateSimUI();
    updateControlsUI();
  }
}

// Función para iniciar/detener simulación
function toggleSimulation() {
  simRunning = !simRunning;
  if (simRunning) {
    simStage = 0;
    simStageTimer = 0;
    simStageProgress = 0;
    simProgress = 0;
    time = 0;
    updateSimUI();
    statusEl.textContent = 'Simulación iniciada: Ciclo continuo CA - Etapa 1: Corriente en Primario (N₁)';
  } else {
    simStage = 0;
    simStageTimer = 0;
    simStageProgress = 0;
    simProgress = 0;
    updateSimUI();
    statusEl.textContent = 'Simulación detenida. Pulse "Iniciar simulación" para visualizar la inducción electromagnética.';
    // Restaurar estado base
    if (primaryGroup && primaryWireMat) {
      primaryGroup.traverse(p => {
        if (p.isMesh && p.material === primaryWireMat) {
          p.material.emissiveIntensity = 0.15;
          p.material.opacity = 1.0;
        }
      });
    }
    if (secondaryGroup && secondaryWireMat) {
      secondaryGroup.traverse(p => {
        if (p.isMesh && p.material === secondaryWireMat) {
          p.material.emissiveIntensity = 0.18;
          p.material.opacity = 1.0;
        }
      });
    }
    if (terminalsGroup) {
      terminalsGroup.traverse(p => {
        if (p.isMesh && (p.material === terminalRedMat || p.material === terminalBlueMat)) {
          p.material.emissiveIntensity = 0.15;
        }
      });
    }
    // Ocultar elementos de simulación
    fluxRings.forEach(r => r.visible = false);
    currentWaveParticles.primary.forEach(p => p.visible = false);
    currentWaveParticles.secondary.forEach(p => p.visible = false);
    // Reactivar flujo de fondo si no hay despiece
    if (fluxParticles && fluxParticles.particles && explodeAmount === 0 && showFlux) {
      fluxParticles.particles.forEach(p => p.visible = true);
    }
    // Apagar bombilla
    animateLoadIndicator(0);
  }
  updateControlsUI();
}

// Helper: etiquetas de terminales en 3D
function addTerminalLabel(group, text, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0)';
  ctx.fillRect(0,0,128,64);
  ctx.font = 'bold 28px "Space Mono", monospace';
  ctx.fillStyle = '#d4a34a';
  ctx.textAlign = 'center';
  ctx.fillText(text, 64, 40);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const geo = new THREE.PlaneGeometry(0.35, 0.18);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.x = -Math.PI/2;
  group.add(mesh);
  return mesh;
}

// Helper: cables de conexión
function addConnectionCables(group, mats, leftX, rightX, centerY, coreHeight, coreDepth) {
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x191818, roughness: 0.75, metalness: 0.1 });

  const cable1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(leftX - 0.25, centerY - coreHeight/2 + 0.1, coreDepth/2 + 0.15),
    new THREE.Vector3(leftX - 0.25, centerY - coreHeight/2 - 0.2, coreDepth/2 + 0.15),
    new THREE.Vector3(leftX - 0.1, centerY - coreHeight/2 - 0.35, coreDepth/2 + 0.3),
    new THREE.Vector3(leftX, centerY - coreHeight/2 - 0.1, coreDepth/2 + 0.35)
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(cable1, 20, 0.012, 8, false), cableMat));

  const cable2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(rightX + 0.3, centerY - coreHeight/2 + 0.1, coreDepth/2 + 0.15),
    new THREE.Vector3(rightX + 0.3, centerY - coreHeight/2 - 0.2, coreDepth/2 + 0.15),
    new THREE.Vector3(rightX + 0.2, centerY - coreHeight/2 - 0.35, coreDepth/2),
    new THREE.Vector3(rightX + 0.1, centerY - coreHeight/2 - 0.1, coreDepth/2 + 0.35)
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(cable2, 20, 0.012, 8, false), cableMat));
}

// ============================================================
// FUNCIÓN DE ERROR EN OVERLAY DE CARGA
// ============================================================
function showLoadingError(message) {
  const loadingEl = document.getElementById('app-loading');
  if (loadingEl) {
    loadingEl.innerHTML = `
      <div style="color: #e74c3c; font-family: var(--font-mono); font-size: 0.85rem; text-align: center; max-width: 90%; line-height: 1.6;">
        <strong>Error al cargar la maqueta 3D</strong><br>
        ${message}<br><br>
        <button onclick="location.reload()" style="margin-top: 12px; padding: 8px 16px; background: var(--accent-gold); color: #14100c; border: none; border-radius: 6px; font-weight: 600; cursor: pointer;">
          Reintentar
        </button>
      </div>
    `;
    loadingEl.classList.remove('hidden');
    loadingEl.style.background = 'var(--bg-deep)';
  }
}

// ============================================================
// ENTRY POINT - wrapped in async init() to avoid top-level return
// ============================================================
async function init() {
  let renderer;
  try {
    const viewport = document.querySelector('#scene');
    const { clientWidth, clientHeight } = viewport;
    const aspect = clientWidth / clientHeight || 1;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setSize(viewport.clientWidth, viewport.clientHeight, false);
  } catch (err) {
    console.error('Error inicializando Three.js:', err);
    showLoadingError('Error al inicializar WebGL/Three.js: ' + err.message);
    return;
  }

  if (!renderer) return;

  const viewport = document.querySelector('#scene');
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';

  // Manejar errores durante mountModel
  try {
    mountModel(renderer);
  } catch (err) {
    console.error('Error montando modelo 3D:', err);
    showLoadingError('Error al cargar la maqueta 3D: ' + err.message);
    return;
  }

  // Ocultar overlay de carga tras el primer frame renderizado
  requestAnimationFrame(() => {
    const loadingEl = document.getElementById('app-loading');
    if (loadingEl) {
      loadingEl.classList.add('hidden');
      // Eliminar del DOM tras la transición
      setTimeout(() => loadingEl.remove(), 500);
    }
  });
}

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}