/**
 * AnatomyModel3D.js
 * Modelo 3D interactivo de precisión museográfica para «El Movimiento de los Cuerpos» (MOD-MEC-01).
 * Construido con principios de Anatomy: piezas sólidas detalladas con tornillería,
 * chumaceras, manivela en «L» con flecha azul, polea motriz de madera, correa tangente
 * animada, polea superior multiplicadora, 7 discos ópticos intercambiables con fusión
 * retiniana en vivo y despiece cinemático de 8 subensamblajes.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OPTICAL_DISCS, TRANSMISSION_RATIO } from './physics.js';
import { getDiscTextures, createMahoganyTexture } from './discs.js';

// Geometría principal en cm (Y arriba, Z hacia el visitante/manivela)
const SHAFT_Y = 8.4;
const LOWER_R = 8.1;
const UPPER_Y = 19.6;
const UPPER_R = 1.85;
const PULLEY_Z = -10.5;
const DISC_Z = -7.9;
const DISC_R = 5.2;

function createBeltTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1a1c';
  ctx.fillRect(0, 0, 256, 32);
  ctx.fillStyle = '#333036';
  for (let x = 0; x < 256; x += 24) {
    ctx.fillRect(x, 3, 10, 26);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  return tex;
}

function createArrowBadgeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  // Flecha azul curva igual a la pegatina de la vitrina real
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 22;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(128, 118, 76, Math.PI * 1.15, Math.PI * 1.82);
  ctx.stroke();

  // Punta derecha de la flecha
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(212, 76);
  ctx.lineTo(174, 48);
  ctx.lineTo(192, 92);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBeltGeometry(r1, y1, r2, y2, zPlane) {
  // Tangentes exteriores exactas entre la polea inferior (0, y1, r1) y superior (0, y2, r2)
  const dy = y2 - y1;
  const sinAlpha = (r1 - r2) / dy;
  const alpha = Math.asin(Math.max(-0.95, Math.min(0.95, sinAlpha)));

  const pts = [];
  const segsBottom = 28;
  const segsTop = 20;

  // Arco inferior (desde lado izquierdo hacia lado derecho pasando por abajo)
  const aStartBottom = Math.PI + alpha;
  const aEndBottom = Math.PI * 2 - alpha;
  for (let i = 0; i <= segsBottom; i++) {
    const a = aStartBottom + (i / segsBottom) * (aEndBottom - aStartBottom);
    pts.push(new THREE.Vector3(Math.cos(a) * r1, y1 + Math.sin(a) * r1, zPlane));
  }

  // Arco superior (desde lado derecho hacia lado izquierdo pasando por arriba)
  const aStartTop = -alpha;
  const aEndTop = Math.PI + alpha;
  for (let i = 0; i <= segsTop; i++) {
    const a = aStartTop + (i / segsTop) * (aEndTop - aStartTop);
    pts.push(new THREE.Vector3(Math.cos(a) * r2, y2 + Math.sin(a) * r2, zPlane));
  }

  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.15);
  return new THREE.TubeGeometry(curve, 96, 0.24, 10, true);
}

export class AnatomyModel3D {
  constructor(containerEl, { onPartSelect, onDiscSelect } = {}) {
    this.container = containerEl;
    this.onPartSelect = onPartSelect || (() => {});
    this.onDiscSelect = onDiscSelect || (() => {});

    this.explodeProgress = 0;
    this.targetExplode = 0;
    this.selectedPart = '';
    this.activeDiscId = OPTICAL_DISCS[0].id;

    this.angle1 = 0; // rad manivela / polea motriz
    this.angle2 = 0; // rad polea superior / disco óptico
    this.beltOffset = 0;

    this.assemblies = new Map();
    this.spareDiscMeshes = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = new THREE.Vector2();

    // Cámara suave
    this.defaultCamPos = new THREE.Vector3(24, 21, 35);
    this.defaultTarget = new THREE.Vector3(-1.2, 9.5, 0.5);
    this.camLerp = null;

    this.initRenderer();
    this.initLights();
    this.initMaterials();
    this.buildWorkbenchFloor();
    this.buildMachine();
    this.buildSpareDiscs();
    this.bindInteractions();
  }

  initRenderer() {
    const w = this.container.clientWidth || 720;
    const h = this.container.clientHeight || 480;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c0a09');

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.5, 220);
    this.camera.position.copy(this.defaultCamPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 16;
    this.controls.maxDistance = 72;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  initLights() {
    const key = new THREE.DirectionalLight('#fff5e4', 2.1);
    key.position.set(22, 36, 26);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 6;
    key.shadow.camera.far = 95;
    const d = 26;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight('#93c5fd', 0.65);
    fill.position.set(-24, 16, 12);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight('#e7bf73', 0.8);
    rim.position.set(-10, 22, -28);
    this.scene.add(rim);

    const hemi = new THREE.HemisphereLight('#f5efe6', '#1c1816', 0.45);
    this.scene.add(hemi);
  }

  initMaterials() {
    const mahoganyTex = createMahoganyTexture();
    this.beltTex = createBeltTexture();

    this.mat = {
      mahogany: new THREE.MeshStandardMaterial({
        map: mahoganyTex,
        color: '#6e341c',
        roughness: 0.34,
        metalness: 0.05
      }),
      mahoganyDark: new THREE.MeshStandardMaterial({
        map: mahoganyTex,
        color: '#4a2112',
        roughness: 0.42,
        metalness: 0.05
      }),
      blackIron: new THREE.MeshStandardMaterial({
        color: '#202124',
        roughness: 0.48,
        metalness: 0.72
      }),
      steel: new THREE.MeshStandardMaterial({
        color: '#d4d8df',
        roughness: 0.22,
        metalness: 0.92
      }),
      brushedSteel: new THREE.MeshStandardMaterial({
        color: '#adb5bd',
        roughness: 0.34,
        metalness: 0.85
      }),
      brass: new THREE.MeshStandardMaterial({
        color: '#d4a34a',
        roughness: 0.28,
        metalness: 0.88
      }),
      rubber: new THREE.MeshStandardMaterial({
        color: '#19191b',
        roughness: 0.86,
        metalness: 0.05
      }),
      belt: new THREE.MeshStandardMaterial({
        map: this.beltTex,
        color: '#2b292d',
        roughness: 0.78,
        metalness: 0.08
      }),
      vitrineFloor: new THREE.MeshStandardMaterial({
        color: '#171412',
        roughness: 0.85,
        metalness: 0.05
      }),
      discBack: new THREE.MeshStandardMaterial({
        color: '#252322',
        roughness: 0.65,
        metalness: 0.1
      })
    };
  }

  buildWorkbenchFloor() {
    // Base museográfica sutil con cuadrícula radial discreta
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(32, 34, 0.5, 64),
      this.mat.vitrineFloor
    );
    floor.position.set(-2, -0.25, 2);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(31.5, 31.85, 64),
      new THREE.MeshBasicMaterial({ color: '#d4a34a', transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-2, 0.02, 2);
    this.scene.add(ring);
  }

  registerAssembly(id, group, explodeOffset) {
    group.userData.partId = id;
    group.userData.restPos = group.position.clone();
    group.userData.explodeOffset = explodeOffset;
    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.userData.partId = id;
      }
    });
    this.assemblies.set(id, group);
    this.scene.add(group);
  }

  addBolt(parent, x, y, z, radius = 0.26, height = 0.24, mat = this.mat.blackIron) {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 6), mat);
    head.position.set(x, y, z);
    parent.add(head);
    return head;
  }

  buildMachine() {
    // 1. BASE Y BANCADA DE MADERA
    const baseGroup = new THREE.Group();

    // 4 patas de apoyo
    const footCoords = [[-8.2, -13.2], [8.2, -13.2], [-8.2, 13.2], [8.2, 13.2]];
    for (const [fx, fz] of footCoords) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.45, 20), this.mat.rubber);
      foot.position.set(fx, 0.225, fz);
      baseGroup.add(foot);
    }

    // Plancha rectangular principal de caoba
    const baseBoard = new THREE.Mesh(new THREE.BoxGeometry(19, 1.4, 30), this.mat.mahogany);
    baseBoard.position.set(0, 1.15, 0);
    baseGroup.add(baseBoard);

    // Bisel superior perimetral
    const baseBevel = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.22, 29.4), this.mat.mahoganyDark);
    baseBevel.position.set(0, 1.92, 0);
    baseGroup.add(baseBevel);

    // Tornillos de latón en las 4 esquinas
    for (const [sx, sz] of [[-8.4, -13.6], [8.4, -13.6], [-8.4, 13.6], [8.4, 13.6]]) {
      this.addBolt(baseGroup, sx, 2.08, sz, 0.24, 0.16, this.mat.brass);
    }

    // Viga elevada central de la bancada (fiel a la foto lateral)
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.6, 20.5), this.mat.mahogany);
    beam.position.set(0, 5.1, 1.5);
    baseGroup.add(beam);

    // Dos patas metálicas/madera que elevan la viga sobre la base
    for (const pz of [-7.2, 10.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.0, 1.2), this.mat.blackIron);
      leg.position.set(0, 3.3, pz);
      baseGroup.add(leg);

      // Escuadras en L atornilladas
      const footBracket = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 2.1), this.mat.blackIron);
      footBracket.position.set(0, 2.1, pz);
      baseGroup.add(footBracket);
      this.addBolt(baseGroup, -2.6, 2.34, pz, 0.25, 0.2, this.mat.steel);
      this.addBolt(baseGroup, 2.6, 2.34, pz, 0.25, 0.2, this.mat.steel);
    }

    // Pequeña placa identificadora de latón en esquina frontal derecha
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 1.5), this.mat.brass);
    plaque.position.set(5.8, 2.08, 12.6);
    baseGroup.add(plaque);

    this.registerAssembly('base', baseGroup, new THREE.Vector3(0, -4.5, 0));

    // 2. EJE HORIZONTAL Y CHUMACERAS
    const shaftGroup = new THREE.Group();

    // Dos chumaceras / soportes del eje horizontal
    for (const cz of [-7.2, 9.6]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.9, 1.15), this.mat.mahoganyDark);
      pillar.position.set(0, 7.2, cz);
      shaftGroup.add(pillar);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.3, 24), this.mat.blackIron);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(0, SHAFT_Y, cz);
      shaftGroup.add(cap);

      const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.48, 24), this.mat.brass);
      bushing.rotation.x = Math.PI / 2;
      bushing.position.set(0, SHAFT_Y, cz);
      shaftGroup.add(bushing);

      this.addBolt(shaftGroup, -0.55, 6.02, cz, 0.22, 0.18, this.mat.steel);
      this.addBolt(shaftGroup, 0.55, 6.02, cz, 0.22, 0.18, this.mat.steel);
    }

    // Eje giratorio de acero pulido
    this.shaftSpinner = new THREE.Group();
    this.shaftSpinner.position.set(0, SHAFT_Y, 0);

    const mainShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 33.5, 24), this.mat.steel);
    mainShaft.rotation.x = Math.PI / 2;
    mainShaft.position.z = 5.2;
    this.shaftSpinner.add(mainShaft);

    // Anillos collarines de sujeción
    for (const rz of [-8.2, -6.2, 8.6, 10.6, 16.5]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.55, 20), this.mat.brushedSteel);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = rz;
      this.shaftSpinner.add(collar);
    }

    shaftGroup.add(this.shaftSpinner);
    this.registerAssembly('shaft', shaftGroup, new THREE.Vector3(0, 2.2, 4.5));

    // 3. MANIVELA EN «L» CON FLECHA AZUL
    const crankGroup = new THREE.Group();
    crankGroup.position.set(0, SHAFT_Y, 21.6);

    // Flecha azul fija sobre el cuello del eje (indicando el sentido de giro como en la foto)
    const arrowMat = new THREE.MeshBasicMaterial({
      map: createArrowBadgeTexture(),
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const arrowPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), arrowMat);
    arrowPlane.position.set(0, 1.35, -4.4);
    crankGroup.add(arrowPlane);

    // Parte rotatoria de la manivela
    this.crankSpinner = new THREE.Group();

    const crankHub = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 1.15, 20), this.mat.brushedSteel);
    crankHub.rotation.x = Math.PI / 2;
    this.crankSpinner.add(crankHub);

    // Brazo en L
    const crankArm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 5.4, 0.55), this.mat.brushedSteel);
    crankArm.position.set(0, -2.35, 0.25);
    this.crankSpinner.add(crankArm);

    // Empuñadura giratoria horizontal
    const handlePin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.8, 16), this.mat.steel);
    handlePin.rotation.x = Math.PI / 2;
    handlePin.position.set(0, -4.65, 2.1);
    this.crankSpinner.add(handlePin);

    const handleGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.54, 3.2, 24), this.mat.steel);
    handleGrip.rotation.x = Math.PI / 2;
    handleGrip.position.set(0, -4.65, 2.25);
    this.crankSpinner.add(handleGrip);

    const handleCap = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 12), this.mat.brass);
    handleCap.position.set(0, -4.65, 3.85);
    this.crankSpinner.add(handleCap);

    crankGroup.add(this.crankSpinner);
    this.registerAssembly('crank', crankGroup, new THREE.Vector3(0, 0, 9.5));

    // 4. POLEA MOTRIZ GRANDE DE MADERA (D1)
    const flywheelGroup = new THREE.Group();
    flywheelGroup.position.set(0, SHAFT_Y, PULLEY_Z);

    this.flywheelSpinner = new THREE.Group();

    // Dos flancos exteriores y garganta interior para la correa
    const wheelBody = new THREE.Mesh(
      new THREE.CylinderGeometry(LOWER_R + 0.35, LOWER_R + 0.35, 1.65, 56),
      this.mat.mahogany
    );
    wheelBody.rotation.x = Math.PI / 2;
    this.flywheelSpinner.add(wheelBody);

    const grooveRing = new THREE.Mesh(
      new THREE.TorusGeometry(LOWER_R + 0.12, 0.22, 12, 56),
      this.mat.mahoganyDark
    );
    this.flywheelSpinner.add(grooveRing);

    // Brida metálica central + 4 pernos de latón
    const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.1, 24), this.mat.blackIron);
    wheelHub.rotation.x = Math.PI / 2;
    this.flywheelSpinner.add(wheelHub);

    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.25, 8), this.mat.brass);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
      this.flywheelSpinner.add(b);
    }

    // Marca radial sutil para apreciar el giro de la polea motriz
    const radialPin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.82, 12), this.mat.brass);
    radialPin.rotation.x = Math.PI / 2;
    radialPin.position.set(0, LOWER_R * 0.72, 0);
    this.flywheelSpinner.add(radialPin);

    flywheelGroup.add(this.flywheelSpinner);
    this.registerAssembly('flywheel', flywheelGroup, new THREE.Vector3(0, -1.5, -6.5));

    // 5. CORREA DE TRANSMISIÓN
    const beltGroup = new THREE.Group();
    const beltGeo = buildBeltGeometry(LOWER_R + 0.16, SHAFT_Y, UPPER_R + 0.16, UPPER_Y, PULLEY_Z);
    const beltMesh = new THREE.Mesh(beltGeo, this.mat.belt);
    beltGroup.add(beltMesh);
    this.registerAssembly('belt', beltGroup, new THREE.Vector3(7.5, 2.5, -2.0));

    // 6. TORRE VERTICAL Y POLEA CONDUCIDA SUPERIOR (D2)
    const towerGroup = new THREE.Group();

    // Columna vertical de madera detrás de la polea motriz
    const mast = new THREE.Mesh(new THREE.BoxGeometry(2.6, 19.2, 2.2), this.mat.mahoganyDark);
    mast.position.set(0, 11.4, -12.8);
    towerGroup.add(mast);

    // Base metálica en L que ancla la torre a la plataforma
    const mastBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 3.6), this.mat.blackIron);
    mastBase.position.set(0, 2.15, -12.6);
    towerGroup.add(mastBase);
    this.addBolt(towerGroup, -1.8, 2.42, -12.6, 0.24, 0.2, this.mat.brass);
    this.addBolt(towerGroup, 1.8, 2.42, -12.6, 0.24, 0.2, this.mat.brass);

    // Cabezal / chumacera superior
    const headHousing = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 2.9, 24), this.mat.blackIron);
    headHousing.rotation.x = Math.PI / 2;
    headHousing.position.set(0, UPPER_Y, -12.4);
    towerGroup.add(headHousing);

    // Eje superior + polea conducida pequeña (D2)
    this.upperPulleySpinner = new THREE.Group();
    this.upperPulleySpinner.position.set(0, UPPER_Y, PULLEY_Z);

    const upperAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 6.2, 20), this.mat.steel);
    upperAxle.rotation.x = Math.PI / 2;
    upperAxle.position.z = -0.35;
    this.upperPulleySpinner.add(upperAxle);

    const upperPulley = new THREE.Mesh(
      new THREE.CylinderGeometry(UPPER_R + 0.22, UPPER_R + 0.22, 1.25, 36),
      this.mat.brushedSteel
    );
    upperPulley.rotation.x = Math.PI / 2;
    this.upperPulleySpinner.add(upperPulley);

    const upperGroove = new THREE.Mesh(
      new THREE.TorusGeometry(UPPER_R + 0.08, 0.16, 10, 36),
      this.mat.blackIron
    );
    this.upperPulleySpinner.add(upperGroove);

    towerGroup.add(this.upperPulleySpinner);
    this.registerAssembly('upper-pulley', towerGroup, new THREE.Vector3(0, 5.8, -7.5));

    // 7. DISCO ÓPTICO MONTADO EN EL ROTOR SUPERIOR
    const rotorDiscGroup = new THREE.Group();
    rotorDiscGroup.position.set(0, UPPER_Y, DISC_Z);

    this.discSpinner = new THREE.Group();

    const discRim = new THREE.Mesh(
      new THREE.CylinderGeometry(DISC_R, DISC_R, 0.26, 64),
      this.mat.discBack
    );
    discRim.rotation.x = Math.PI / 2;
    this.discSpinner.add(discRim);

    const initialTex = getDiscTextures(this.activeDiscId);

    // Cara frontal nítida
    this.activeDiscMat = new THREE.MeshStandardMaterial({
      map: initialTex.sharp,
      roughness: 0.45,
      metalness: 0.04
    });
    const frontFace = new THREE.Mesh(new THREE.CircleGeometry(DISC_R - 0.04, 64), this.activeDiscMat);
    frontFace.position.z = 0.145;
    this.discSpinner.add(frontFace);

    // Capa de fusión retiniana (aparece suavemente entre 10 y 20 RPS)
    this.fusionDiscMat = new THREE.MeshStandardMaterial({
      map: initialTex.fused,
      transparent: true,
      opacity: 0,
      roughness: 0.4,
      metalness: 0.02,
      depthWrite: false
    });
    const fusionFace = new THREE.Mesh(new THREE.CircleGeometry(DISC_R - 0.03, 64), this.fusionDiscMat);
    fusionFace.position.z = 0.165;
    this.discSpinner.add(fusionFace);

    // Tuerca moleteada central de latón
    const thumbNut = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.55, 24), this.mat.brass);
    thumbNut.rotation.x = Math.PI / 2;
    thumbNut.position.z = 0.34;
    this.discSpinner.add(thumbNut);

    rotorDiscGroup.add(this.discSpinner);
    this.registerAssembly('rotor-disc', rotorDiscGroup, new THREE.Vector3(0, 7.2, 6.5));
  }

  buildSpareDiscs() {
    // 8. COLECCIÓN DE 6 DISCOS INTERCAMBIABLES EN LA BASE (fiel a la disposición en vitrina)
    const spareGroup = new THREE.Group();

    const layout = [
      { x: -13.5, z: 5.5, rot: 0.2 },
      { x: -17.2, z: 10.2, rot: -0.4 },
      { x: -12.6, z: 12.6, rot: 0.6 },
      { x: -18.5, z: 15.8, rot: 0.1 },
      { x: -11.4, z: 17.5, rot: -0.25 },
      { x: -15.2, z: 19.2, rot: 0.5 }
    ];

    const spares = OPTICAL_DISCS.filter((d) => d.id !== this.activeDiscId);
    this.spareDiscMeshes = [];

    spares.forEach((disc, idx) => {
      const slot = layout[idx] || { x: -14, z: 5 + idx * 3, rot: 0 };
      const holder = new THREE.Group();
      holder.position.set(slot.x, 0.22, slot.z);
      holder.rotation.y = slot.rot;

      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(2.85, 2.85, 0.24, 48),
        this.mat.discBack
      );
      holder.add(body);

      const { sharp } = getDiscTextures(disc.id);
      const faceMat = new THREE.MeshStandardMaterial({
        map: sharp,
        roughness: 0.45,
        metalness: 0.04
      });
      const face = new THREE.Mesh(new THREE.CircleGeometry(2.82, 48), faceMat);
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.13;
      face.userData.discId = disc.id;
      body.userData.discId = disc.id;
      holder.add(face);

      this.spareDiscMeshes.push({ holder, faceMat, discId: disc.id });
      spareGroup.add(holder);
    });

    this.registerAssembly('spare-discs', spareGroup, new THREE.Vector3(-6.5, 1.5, 4.5));
  }

  setDisc(discId) {
    if (!OPTICAL_DISCS.some((d) => d.id === discId)) return;
    this.activeDiscId = discId;

    const { sharp, fused } = getDiscTextures(discId);
    this.activeDiscMat.map = sharp;
    this.activeDiscMat.needsUpdate = true;
    this.fusionDiscMat.map = fused;
    this.fusionDiscMat.needsUpdate = true;

    // Actualizar los 6 discos de repuesto en la base
    const spares = OPTICAL_DISCS.filter((d) => d.id !== discId);
    this.spareDiscMeshes.forEach((entry, idx) => {
      const next = spares[idx];
      if (!next) return;
      entry.discId = next.id;
      entry.faceMat.map = getDiscTextures(next.id).sharp;
      entry.faceMat.needsUpdate = true;
      entry.holder.traverse((ch) => {
        if (ch.isMesh) ch.userData.discId = next.id;
      });
    });
  }

  setExplode(value01) {
    this.targetExplode = Math.max(0, Math.min(1, value01));
  }

  selectPart(partId) {
    this.selectedPart = partId || '';

    // Enfoque suave de cámara sobre la pieza seleccionada
    const camPresets = {
      '': { pos: [24, 21, 35], target: [-1.2, 9.5, 0.5] },
      base: { pos: [22, 16, 28], target: [0, 3.2, 1] },
      crank: { pos: [14, 13, 34], target: [0, 7.8, 19.5] },
      shaft: { pos: [22, 14, 18], target: [0, 8.4, 3] },
      flywheel: { pos: [22, 14, -2], target: [0, 8.4, -10.5] },
      belt: { pos: [20, 17, 4], target: [0, 14.0, -10.5] },
      'upper-pulley': { pos: [17, 24, 4], target: [0, 18.8, -11.5] },
      'rotor-disc': { pos: [10, 22, 12], target: [0, 19.6, -7.5] },
      'spare-discs': { pos: [-8, 18, 28], target: [-14.5, 1.5, 13.5] }
    };
    const preset = camPresets[this.selectedPart] || camPresets[''];
    this.animateCamera(
      new THREE.Vector3(...preset.pos),
      new THREE.Vector3(...preset.target)
    );
  }

  animateCamera(pos, target) {
    this.camLerp = {
      startPos: this.camera.position.clone(),
      endPos: pos,
      startTarget: this.controls.target.clone(),
      endTarget: target,
      t: 0
    };
  }

  zoomBy(factor) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.multiplyScalar(factor);
    const len = offset.length();
    if (len < this.controls.minDistance) offset.setLength(this.controls.minDistance);
    if (len > this.controls.maxDistance) offset.setLength(this.controls.maxDistance);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  resetCamera() {
    this.animateCamera(this.defaultCamPos.clone(), this.defaultTarget.clone());
  }

  bindInteractions() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      this.camLerp = null;
      this.pointerDownPos.set(e.clientX, e.clientY);
    });

    dom.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 6) return; // fue órbita, no clic

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.scene.children, true);
      for (const hit of hits) {
        if (hit.object.userData.discId) {
          const picked = hit.object.userData.discId;
          this.setDisc(picked);
          this.onDiscSelect(picked);
          return;
        }
        if (hit.object.userData.partId) {
          this.onPartSelect(hit.object.userData.partId);
          return;
        }
      }
    });
  }

  update(dt, telemetry) {
    const safeDt = Math.min(dt, 0.05);

    // Rotación física acoplada (ω₂ = i · ω₁)
    const dAngle1 = telemetry.omega1 * safeDt;
    this.angle1 -= dAngle1; // sentido horario visto desde el frente (flecha azul)
    this.angle2 -= dAngle1 * TRANSMISSION_RATIO;

    if (this.crankSpinner) this.crankSpinner.rotation.z = this.angle1;
    if (this.shaftSpinner) this.shaftSpinner.rotation.z = this.angle1;
    if (this.flywheelSpinner) this.flywheelSpinner.rotation.z = this.angle1;
    if (this.upperPulleySpinner) this.upperPulleySpinner.rotation.z = this.angle2;
    if (this.discSpinner) this.discSpinner.rotation.z = this.angle2;

    // Desplazamiento visual de la correa sincronizado con velocidad tangencial
    if (this.beltTex && telemetry.beltSpeed > 0.001) {
      this.beltOffset = (this.beltOffset + telemetry.beltSpeed * safeDt * 1.4) % 1;
      this.beltTex.offset.x = this.beltOffset;
    }

    // Fusión retiniana progresiva en el disco óptico (10 -> 20 RPS)
    if (this.fusionDiscMat) {
      const targetOpacity = telemetry.fusion * 0.90;
      this.fusionDiscMat.opacity += (targetOpacity - this.fusionDiscMat.opacity) * Math.min(1, safeDt * 8);
    }

    // Despiece suave con amortiguación exponencial
    this.explodeProgress += (this.targetExplode - this.explodeProgress) * Math.min(1, safeDt * 7.5);
    for (const group of this.assemblies.values()) {
      const rest = group.userData.restPos;
      const off = group.userData.explodeOffset;
      group.position.set(
        rest.x + off.x * this.explodeProgress,
        rest.y + off.y * this.explodeProgress,
        rest.z + off.z * this.explodeProgress
      );
    }

    // Transición suave de cámara
    if (this.camLerp) {
      this.camLerp.t = Math.min(1, this.camLerp.t + safeDt * 2.1);
      const ease = 1 - Math.pow(1 - this.camLerp.t, 3);
      this.camera.position.lerpVectors(this.camLerp.startPos, this.camLerp.endPos, ease);
      this.controls.target.lerpVectors(this.camLerp.startTarget, this.camLerp.endTarget, ease);
      if (this.camLerp.t >= 1) this.camLerp = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  handleResize() {
    const w = this.container.clientWidth || 720;
    const h = this.container.clientHeight || 480;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  dispose() {
    this.resizeObserver?.disconnect();
    this.controls?.dispose();
    this.renderer?.dispose();
  }
}
