/**
 * Anatomy3D.js
 * Visualizador y Simulador 3D Nivel Keynote (Apple / Nvidia / Samsung)
 * con Three.js, RoomEnvironment para reflejos de estudio fotorrealistas,
 * manipulación 3D directa de la manivela con el puntero, modo "Desarmar"
 * cinemático con despiece de piezas y rotación física del carrito en vidrio.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export class Anatomy3D {
  constructor(containerEl, onAngleChange, onPartSelect) {
    this.container = containerEl;
    this.onAngleChange = onAngleChange;
    this.onPartSelect = onPartSelect;

    this.width = containerEl.clientWidth || 880;
    this.height = containerEl.clientHeight || 560;

    // Estado del despiece ("Desarmar")
    this.explodeProgress = 0;
    this.targetExplodeProgress = 0;
    this.isExploded = false;
    this.lastPhysics = {
      angleRad: 24 * Math.PI / 180,
      cartPos: 115,
      weightCount: 10,
      mode: 'tethered',
      isRunning: false,
      cartVelocity: 0
    };

    // Subensamblajes para el despiece
    this.assemblies = [];

    // Partes interactivas y cinemáticas
    this.rampPivotGroup = null;
    this.cartGroup = null;
    this.cartWheels = [];
    this.brassWeights = [];
    this.crankArmMesh = null;
    this.crankHandleMesh = null;
    this.cablesGroup = null;
    this.vectorsGroup = null;
    this.calloutsGroup = null;

    // Interacción directa en 3D con la manivela
    this.isDraggingCrank = false;
    this.crankCenterScreen = new THREE.Vector2();
    this.crankWorldPos = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    // Cámara cinemática suave
    this.cameraAnimating = false;
    this.cameraStartPos = new THREE.Vector3();
    this.cameraEndPos = new THREE.Vector3();
    this.cameraStartTarget = new THREE.Vector3();
    this.cameraEndTarget = new THREE.Vector3();
    this.cameraAnimAlpha = 0;
    this.cameraDuration = 1.0;

    // Motor de Pose Amortiguada y Encuadre Adaptativo (Mobile-First + Desktop)
    this.isFreeOrbit = false;
    this.focusedPart = null;
    this.isUserInteracting = false;
    this.targetCamPos = new THREE.Vector3(22, 18, 52);
    this.targetLookPos = new THREE.Vector3(0.5, 8.2, 0);
    this.currentChapter = 'lab';

    this.showVectors = false; // Desactivado por defecto para una apariencia museográfica limpia y fidedigna

    this.initScene();
    this.initEnvironmentAndLights();
    this.buildMaterials();
    this.buildMaquetaModel();
    this.setupInteractions();

    // Encuadre inicial exacto adaptado al tamaño real del contenedor
    this.applyKinematics(this.lastPhysics, 0);
    this.resetView(true);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d0b0a);
    this.scene.fog = new THREE.FogExp2(0x0d0b0a, 0.009);

    // FOV 34° de calidad teleobjetivo editorial para evitar distorsiones y zoom excesivo
    this.camera = new THREE.PerspectiveCamera(34, this.width / this.height, 0.1, 1000);
    this.camera.position.copy(this.targetCamPos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.container.appendChild(this.renderer.domElement);

    // OrbitControls con amortiguación suave
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.target.copy(this.targetLookPos);
    this.controls.minDistance = 4;
    this.controls.maxDistance = 120;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.02;

    this.controls.addEventListener('start', () => {
      this.isUserInteracting = true;
      this.isFreeOrbit = true;
      this.cameraAnimating = false;
    });

    this.controls.addEventListener('end', () => {
      this.isUserInteracting = false;
      this.targetCamPos.copy(this.camera.position);
      this.targetLookPos.copy(this.controls.target);
    });

    // Piso de estudio de exhibición continuo y suave (sin cajas CAD que corten la vista)
    const floorGeo = new THREE.PlaneGeometry(160, 160);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x14110f,
      roughness: 0.90,
      metalness: 0.06
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.61;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Sombra de contacto difusa directamente bajo la bancada y las 4 patas
    const shadowGeo = new THREE.PlaneGeometry(30, 15);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.createContactShadowTexture(),
      transparent: true,
      opacity: 0.78
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -0.60, 0);
    this.scene.add(shadowMesh);
  }

  createContactShadowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(256, 128, 40, 256, 128, 240);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.55)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  initEnvironmentAndLights() {
    // 1. Reflejos de estudio HDR fotorrealistas mediante RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;

    // 2. Luz ambiental calibrada
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    this.scene.add(ambientLight);

    // 3. Foco principal de estudio (Key Light)
    const keyLight = new THREE.DirectionalLight(0xfff8ee, 2.8);
    keyLight.position.set(15, 24, 20);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.radius = 2.5;
    this.scene.add(keyLight);

    // 4. Luz de relleno lateral neutra (Fill Light para el cristal)
    const fillLight = new THREE.DirectionalLight(0xf8fafc, 1.2);
    fillLight.position.set(-20, 14, -10);
    this.scene.add(fillLight);

    // 5. Luz de contorno latón bruñido trasera (Rim Light para el latón y la caoba)
    const rimLight = new THREE.DirectionalLight(0xd4a34a, 1.55);
    rimLight.position.set(0, 12, -22);
    this.scene.add(rimLight);

    // 6. Foco cenital museográfico cálido (Gallery Exhibition Spotlight)
    const gallerySpot = new THREE.SpotLight(0xfff5ea, 2.5, 90, Math.PI / 4, 0.45, 1.2);
    gallerySpot.position.set(4, 32, 16);
    gallerySpot.target.position.set(2, 8, 0);
    this.scene.add(gallerySpot);
    this.scene.add(gallerySpot.target);
  }

  generateWoodTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Tono caoba noble barnizado (profundo y cálido)
    ctx.fillStyle = '#3a1a0e';
    ctx.fillRect(0, 0, 512, 512);

    // Vetras de caoba orgánicas
    for (let y = 0; y < 512; y++) {
      const wave = Math.sin(y * 0.035) * 6 + Math.sin(y * 0.09) * 2.5;
      const darkness = 0.5 + 0.5 * Math.sin((y + wave) * 0.075);
      const alpha = 0.12 + darkness * 0.16;
      ctx.fillStyle = `rgba(82, 34, 16, ${alpha})`;
      ctx.fillRect(0, y, 512, 1);
    }

    // Poros longitudinales sutiles
    for (let i = 0; i < 1600; i++) {
      const rx = Math.random() * 512;
      const ry = Math.random() * 512;
      const rlen = 4 + Math.random() * 14;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(95, 42, 20, 0.14)' : 'rgba(22, 9, 4, 0.18)';
      ctx.fillRect(rx, ry, rlen, 1);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 2);
    return texture;
  }

  buildMaterials() {
    // 1. Caoba Noble Barnizada con mapa de vetas procedural
    const woodTex = this.generateWoodTexture();
    this.woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x4a2416,
      roughness: 0.30,
      metalness: 0.04
    });

    // 2. Acero Inoxidable Cromado Pulido
    this.steelMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.12,
      metalness: 0.95
    });

    // 3. Latón Dorado Pulido (Pesas y Chasis)
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.18,
      metalness: 0.94
    });

    // 4. Cristal Templado Óptico de 6 mm (Rampa de deslizamiento)
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0fdfa,
      transmission: 0.96,
      opacity: 1,
      transparent: true,
      roughness: 0.04,
      ior: 1.52,
      reflectivity: 0.92,
      thickness: 1.4,
      specularIntensity: 1.0
    });

    // 5. Ruedas Acrílicas Transparentes con micro-rodamientos
    this.acrylicMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transmission: 0.97,
      opacity: 1,
      transparent: true,
      roughness: 0.05,
      ior: 1.49,
      thickness: 0.8
    });

    // 6. Nylon Industrial Amarillo de Baja Fricción (Polea)
    this.pulleyMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.12
    });

    // 7. Goniómetro de Cuadrante Esmaltado (acabado crema satinado de museo de época)
    this.gonioMat = new THREE.MeshStandardMaterial({
      color: 0xdfceb5, // Base crema cálida que evita que los focos lo sobreexpongan a blanco
      map: this.generateGoniometerTexture(),
      roughness: 0.42,
      metalness: 0.02,
      transparent: true,
      side: THREE.DoubleSide
    });

    // 8. Regla Métrica Milimetrada serigrafiada
    this.rulerMat = new THREE.MeshStandardMaterial({
      map: this.generateRulerTexture(),
      roughness: 0.30,
      metalness: 0.15,
      transparent: true
    });
  }

  // Generador de textura del goniómetro idéntico a la imagen real del museo:
  // Acabado crema/pergamino envejecido con graduación de alto contraste azabache
  generateGoniometerTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // Fondo crema esmaltado cálido (tonos pergamino/marfil de museo para máximo contraste)
    const grad = ctx.createRadialGradient(90, 934, 100, 90, 934, 840);
    grad.addColorStop(0, '#f7efe2');    // Centro crema luminoso
    grad.addColorStop(0.45, '#efe2ce'); // Cuerpo crema clásico de vitrina
    grad.addColorStop(0.85, '#e4d2b7'); // Envejecimiento perimetral
    grad.addColorStop(1.0, '#d6c19f');  // Borde envejecido
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(90, 934);
    ctx.arc(90, 934, 840, -Math.PI / 2, 0, false);
    ctx.closePath();
    ctx.fill();

    // Borde exterior perimetral de acero oscuro
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#05080e';
    ctx.stroke();

    // Arcos concéntricos guía con línea técnica nítida
    [740, 580, 420].forEach(r => {
      ctx.beginPath();
      ctx.arc(90, 934, r, -Math.PI / 2, 0, false);
      ctx.lineWidth = 3.0;
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
      ctx.setLineDash([10, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Graduación de ángulos de 90° a 0° con máxima nitidez tipográfica
    ctx.font = 'bold 46px "Space Mono", monospace, sans-serif';
    ctx.fillStyle = '#020408'; // Negro absoluto azabache
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let deg = 0; deg <= 90; deg += 1) {
      // Ángulo matemático: 0° es horizontal (rad = 0), 90° es vertical (rad = -PI/2)
      const rad = -(deg * Math.PI) / 180;
      const isMajor = deg % 10 === 0;
      const isMid = deg % 5 === 0;
      const tickLen = isMajor ? 64 : isMid ? 42 : 24;

      const x1 = 90 + (840 - tickLen) * Math.cos(rad);
      const y1 = 934 + (840 - tickLen) * Math.sin(rad);
      const x2 = 90 + 840 * Math.cos(rad);
      const y2 = 934 + 840 * Math.sin(rad);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineWidth = isMajor ? 6.5 : isMid ? 4.0 : 2.0;
      ctx.strokeStyle = isMajor ? '#020408' : isMid ? '#0f172a' : '#334155';
      ctx.stroke();

      if (isMajor && deg >= 10) {
        const lx = 90 + 730 * Math.cos(rad);
        const ly = 934 + 730 * Math.sin(rad);
        ctx.fillText(`${deg}°`, lx, ly);
      } else if (deg === 0) {
        const lx = 90 + 730 * Math.cos(rad);
        const ly = 934 + 730 * Math.sin(rad);
        ctx.fillText('0°', lx, ly - 4);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 16;
    return texture;
  }

  generateRulerTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1024, 128);

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#0f172a';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';

    for (let cm = 0; cm <= 10; cm++) {
      const x = 50 + cm * 92;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 60);
      ctx.stroke();
      ctx.fillText(`${cm * 10}`, x, 96);

      if (cm < 10) {
        for (let mm = 1; mm < 10; mm++) {
          const mx = x + mm * 9.2;
          ctx.lineWidth = mm === 5 ? 2.5 : 1.2;
          ctx.beginPath();
          ctx.moveTo(mx, 0);
          ctx.lineTo(mx, mm === 5 ? 38 : 22);
          ctx.stroke();
        }
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    return texture;
  }

  buildMaquetaModel() {
    this.rootModel = new THREE.Group();
    this.scene.add(this.rootModel);

    // ========================================================
    // 1. SUBENSAMBLAJE: BANCADA DE CAOBA MACIZA CON BISELES
    // ========================================================
    const baseGroup = new THREE.Group();
    baseGroup.userData = {
      name: 'Bancada de Caoba Noble',
      spec: 'Madera de caoba seleccionada con bisel perimetral y ranura técnica',
      partKey: 'base',
      originPos: new THREE.Vector3(0, 0, 0),
      explodeVec: new THREE.Vector3(0, 0, 0)
    };
    this.baseGroup = baseGroup;

    // Tablero con esquinas biseladas
    const baseGeo = new THREE.BoxGeometry(25, 1.3, 10.5);
    const baseMesh = new THREE.Mesh(baseGeo, this.woodMat);
    baseMesh.position.y = 0.65;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    baseGroup.add(baseMesh);

    // Regla de acero frontal apoyada en la base
    const rulerGeo = new THREE.BoxGeometry(21, 0.08, 0.9);
    const rulerMesh = new THREE.Mesh(rulerGeo, this.steelMat);
    rulerMesh.position.set(0, 1.34, 4.2);
    rulerMesh.castShadow = true;
    baseGroup.add(rulerMesh);

    this.rootModel.add(baseGroup);
    this.assemblies.push(baseGroup);

    // ========================================================
    // 2. SUBENSAMBLAJE: PATAS ESCALONADAS Y TORNILLOS DE FIJACIÓN
    // ========================================================
    const feetGroup = new THREE.Group();
    feetGroup.userData = {
      name: 'Patas de Bronce y Tornillería de Anclaje',
      spec: '4 patas regulables con discos de goma antivibratoria y pernos superiores',
      partKey: 'base',
      originPos: new THREE.Vector3(0, 0, 0),
      explodeVec: new THREE.Vector3(0, -2.8, 0)
    };
    this.feetGroup = feetGroup;

    const corners = [
      [-11.2, -4.2], [11.2, -4.2], [-11.2, 4.2], [11.2, 4.2]
    ];
    corners.forEach(([fx, fz]) => {
      // Pata de bronce torneada
      const footGeo = new THREE.CylinderGeometry(0.85, 0.95, 0.6, 24);
      const footMesh = new THREE.Mesh(footGeo, this.brassMat);
      footMesh.position.set(fx, -0.3, fz);
      feetGroup.add(footMesh);

      // Pernos de cabeza hexagonal embutidos en la parte superior
      const boltGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.15, 6);
      const boltMesh = new THREE.Mesh(boltGeo, this.steelMat);
      boltMesh.position.set(fx, 1.36, fz);
      feetGroup.add(boltMesh);
    });

    this.rootModel.add(feetGroup);
    this.assemblies.push(feetGroup);

    // ========================================================
    // 3. SUBENSAMBLAJE: TORRE VERTICAL CON RANURA GUÍA
    // ========================================================
    const towerGroup = new THREE.Group();
    towerGroup.userData = {
      name: 'Torre de Elevación de Caoba',
      spec: 'Columna maciza con corona arqueada y ranura fresada para el cable',
      partKey: 'pulley',
      originPos: new THREE.Vector3(-6.8, 1.3, -2.8),
      explodeVec: new THREE.Vector3(0, 0, -5.5)
    };
    this.towerGroup = towerGroup;

    // Columna vertical
    const towerColGeo = new THREE.BoxGeometry(2.6, 17.5, 1.8);
    const towerCol = new THREE.Mesh(towerColGeo, this.woodMat);
    towerCol.position.y = 8.75;
    towerCol.castShadow = true;
    towerGroup.add(towerCol);

    // Corona superior arqueada
    const crownGeo = new THREE.CylinderGeometry(1.3, 1.3, 1.8, 32);
    crownGeo.rotateX(Math.PI / 2);
    const crownMesh = new THREE.Mesh(crownGeo, this.woodMat);
    crownMesh.position.set(0, 17.5, 0);
    crownMesh.castShadow = true;
    towerGroup.add(crownMesh);

    // Ranura oscura fresada por donde pasa el cable de elevación
    const slotGeo = new THREE.BoxGeometry(0.35, 14.5, 0.4);
    const slotMesh = new THREE.Mesh(slotGeo, new THREE.MeshBasicMaterial({ color: 0x070707 }));
    slotMesh.position.set(0, 8.75, 0.91);
    towerGroup.add(slotMesh);

    towerGroup.position.copy(towerGroup.userData.originPos);
    this.rootModel.add(towerGroup);
    this.assemblies.push(towerGroup);

    // ========================================================
    // 4. SUBENSAMBLAJE: POLEA SUPERIOR DE NYLON
    // ========================================================
    const pulleyGroup = new THREE.Group();
    pulleyGroup.userData = {
      name: 'Polea de Reenvío de Nylon Amarillo',
      spec: 'Rueda ranurada de baja fricción montada sobre eje de acero templado',
      partKey: 'pulley',
      originPos: new THREE.Vector3(-6.8, 18.2, -1.8),
      explodeVec: new THREE.Vector3(0, 2.8, 0)
    };
    this.pulleyGroup = pulleyGroup;

    // Rueda de polea ranurada
    const pulleyGeo = new THREE.CylinderGeometry(1.4, 1.4, 0.65, 32);
    pulleyGeo.rotateZ(Math.PI / 2);
    const pulleyMesh = new THREE.Mesh(pulleyGeo, this.pulleyMat);
    pulleyMesh.castShadow = true;
    pulleyGroup.add(pulleyMesh);

    // Pasador central y arandela de fijación
    const pinGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.15, 16);
    pinGeo.rotateZ(Math.PI / 2);
    const pinMesh = new THREE.Mesh(pinGeo, this.steelMat);
    pulleyGroup.add(pinMesh);

    pulleyGroup.position.copy(pulleyGroup.userData.originPos);
    this.rootModel.add(pulleyGroup);
    this.assemblies.push(pulleyGroup);

    // ========================================================
    // 5. SUBENSAMBLAJE: GONIÓMETRO DE CUADRANTE (0° A 90°)
    // ========================================================
    const gonioGroup = new THREE.Group();
    gonioGroup.userData = {
      name: 'Goniómetro / Sector Graduado (0°-90°)',
      spec: 'Cuadrante esmaltado de lectura directa con divisiones al grado',
      partKey: 'goniometer',
      originPos: new THREE.Vector3(-5.4, 2.6, -2.0),
      explodeVec: new THREE.Vector3(-5.5, 1.2, 0)
    };
    this.gonioGroup = gonioGroup;

    const gonioPlaneGeo = new THREE.PlaneGeometry(8.2, 8.2);
    const gonioMesh = new THREE.Mesh(gonioPlaneGeo, this.gonioMat);
    gonioMesh.position.set(4.1, 4.1, 0);
    gonioGroup.add(gonioMesh);

    gonioGroup.position.copy(gonioGroup.userData.originPos);
    this.rootModel.add(gonioGroup);
    this.assemblies.push(gonioGroup);

    // ========================================================
    // 6. SUBENSAMBLAJE: MANIVELA INTERACTIVA Y HUSILLO (GIRABLE)
    // ========================================================
    const winchGroup = new THREE.Group();
    winchGroup.userData = {
      name: 'Mecanismo de Manivela del Visitante y Husillo',
      spec: 'Eje pasante de acero con tambor de enrollamiento y manija interactiva',
      partKey: 'crank',
      originPos: new THREE.Vector3(-8.8, 1.9, 3.4),
      explodeVec: new THREE.Vector3(-4.0, 0, 4.0)
    };
    this.winchGroup = winchGroup;

    // Bloques chumaceras en la base con pernos
    [-1, 1].forEach(offset => {
      const blockGeo = new THREE.BoxGeometry(0.95, 1.5, 0.75);
      const blockMesh = new THREE.Mesh(blockGeo, this.woodMat);
      blockMesh.position.set(0, 0, offset * 1.6);
      blockMesh.castShadow = true;
      winchGroup.add(blockMesh);
    });

    // Tambor de caoba donde enrolla el cable
    const spoolGeo = new THREE.CylinderGeometry(0.75, 0.75, 2.0, 24);
    spoolGeo.rotateX(Math.PI / 2);
    const spoolMesh = new THREE.Mesh(spoolGeo, this.woodMat);
    winchGroup.add(spoolMesh);

    // Eje pasante de acero que sale hacia el usuario
    const shaftGeo = new THREE.CylinderGeometry(0.24, 0.24, 5.8, 16);
    shaftGeo.rotateX(Math.PI / 2);
    const shaftMesh = new THREE.Mesh(shaftGeo, this.steelMat);
    shaftMesh.position.z = 1.3;
    winchGroup.add(shaftMesh);

    // Brazo giratorio de la manivela (interactivo por raycasting)
    this.crankArmGroup = new THREE.Group();
    this.crankArmGroup.position.set(0, 0, 4.2);

    const armGeo = new THREE.BoxGeometry(0.42, 2.4, 0.22);
    const armMesh = new THREE.Mesh(armGeo, this.steelMat);
    armMesh.position.y = 1.1;
    armMesh.castShadow = true;
    this.crankArmGroup.add(armMesh);

    // Pomo / manija de agarre del visitante
    const handleGeo = new THREE.CylinderGeometry(0.36, 0.36, 1.3, 24);
    handleGeo.rotateX(Math.PI / 2);
    this.crankHandleMesh = new THREE.Mesh(handleGeo, this.brassMat);
    this.crankHandleMesh.position.set(0, 2.2, 0.65);
    this.crankHandleMesh.castShadow = true;
    this.crankHandleMesh.userData = { isCrankHandle: true };
    this.crankArmGroup.add(this.crankHandleMesh);

    winchGroup.add(this.crankArmGroup);

    winchGroup.position.copy(winchGroup.userData.originPos);
    this.rootModel.add(winchGroup);
    this.assemblies.push(winchGroup);

    // ========================================================
    // 7. SUBENSAMBLAJE: RAMPA DE CRISTAL TEMPLADO (6 mm)
    // ========================================================
    this.rampAssemblyGroup = new THREE.Group();
    this.rampAssemblyGroup.userData = {
      name: 'Rampa de Cristal Templado con Escala',
      spec: 'Cristal templado de 6 mm de mínima fricción con escala graduada de 0 a 100 cm',
      partKey: 'glass-ramp',
      originPos: new THREE.Vector3(-5.4, 2.6, -0.2),
      explodeVec: new THREE.Vector3(0, 3.2, 0)
    };

    // Pivote de basculación angular
    this.rampPivotGroup = new THREE.Group();
    this.rampAssemblyGroup.add(this.rampPivotGroup);

    // Eje de acero de la articulación
    const hingeAxleGeo = new THREE.CylinderGeometry(0.28, 0.28, 5.4, 20);
    hingeAxleGeo.rotateZ(Math.PI / 2);
    const hingeAxle = new THREE.Mesh(hingeAxleGeo, this.steelMat);
    this.rampPivotGroup.add(hingeAxle);

    // Mordaza metálica inferior de agarre
    const clampGeo = new THREE.BoxGeometry(1.8, 0.7, 4.6);
    const clampMesh = new THREE.Mesh(clampGeo, this.steelMat);
    clampMesh.position.set(0.7, 0, 0);
    this.rampPivotGroup.add(clampMesh);

    // LÁMINA DE CRISTAL TEMPLADO PULIDO (L = 20.5 unidades, W = 4.4, Grosor = 0.45)
    const rampLength = 20.5;
    const rampWidth = 4.4;
    const rampThick = 0.45;
    const glassGeo = new THREE.BoxGeometry(rampLength, rampThick, rampWidth);
    const glassMesh = new THREE.Mesh(glassGeo, this.glassMat);
    glassMesh.position.set(rampLength / 2, rampThick / 2, 0);
    glassMesh.castShadow = true;
    glassMesh.receiveShadow = true;
    this.rampPivotGroup.add(glassMesh);

    // Regla graduada milimetrada serigrafiada en el borde inferior
    const rulerBandGeo = new THREE.PlaneGeometry(rampLength, 0.55);
    const rulerBand = new THREE.Mesh(rulerBandGeo, this.rulerMat);
    rulerBand.rotation.x = -Math.PI / 2;
    rulerBand.position.set(rampLength / 2, rampThick + 0.01, rampWidth / 2 - 0.4);
    this.rampPivotGroup.add(rulerBand);

    // Tope final superior metálico con almohadilla de freno
    const endStopGeo = new THREE.BoxGeometry(0.85, 1.0, rampWidth + 0.4);
    const endStop = new THREE.Mesh(endStopGeo, this.steelMat);
    endStop.position.set(rampLength + 0.45, rampThick / 2, 0);
    this.rampPivotGroup.add(endStop);
    this.rampEndBracket = endStop;

    // ========================================================
    // 8. SUBENSAMBLAJE: CARRITO DE RODAMIENTO CON 10 PESAS
    // ========================================================
    this.cartGroup = new THREE.Group();
    this.cartGroup.userData = {
      name: 'Carrito de Baja Fricción con 10 Pesas',
      spec: 'Chasis de latón mecanizado, 4 ruedas acrílicas con rodamientos y pesas de 50g',
      partKey: 'cart-weights',
      originPos: new THREE.Vector3(10, rampThick + 0.65, 0),
      explodeVec: new THREE.Vector3(0, 4.0, 0)
    };

    // Chasis de latón macizo
    const cartBodyGeo = new THREE.BoxGeometry(4.8, 0.75, 3.4);
    const cartBody = new THREE.Mesh(cartBodyGeo, this.brassMat);
    cartBody.castShadow = true;
    this.cartGroup.add(cartBody);

    // 4 Ruedas acrílicas transparentes con rodamientos
    const wheelR = 0.7;
    const wheelOffsets = [
      [-1.7, -1.9], [1.7, -1.9], [-1.7, 1.9], [1.7, 1.9]
    ];
    this.cartWheels = [];
    wheelOffsets.forEach(([wx, wz]) => {
      const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.24, 28);
      wheelGeo.rotateX(Math.PI / 2);
      const wheelMesh = new THREE.Mesh(wheelGeo, this.acrylicMat);
      wheelMesh.position.set(wx, -0.1, wz);
      wheelMesh.castShadow = true;
      this.cartGroup.add(wheelMesh);
      this.cartWheels.push(wheelMesh);

      // Tapa de rodamiento central de acero
      const axleCapGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.32, 16);
      axleCapGeo.rotateX(Math.PI / 2);
      const axleCap = new THREE.Mesh(axleCapGeo, this.steelMat);
      axleCap.position.set(wx, -0.1, wz);
      this.cartGroup.add(axleCap);
    });

    // 10 Pesas Cilíndricas de Latón (2 filas de 5)
    this.brassWeights = [];
    const rows = [-0.9, 0.9];
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 2; r++) {
        const weightSubGroup = new THREE.Group();
        weightSubGroup.userData = {
          name: `Pesa de Latón Cilíndrica (${c * 2 + r + 1})`,
          partKey: 'cart-weights',
          originPos: new THREE.Vector3(-1.6 + c * 0.8, 0.38, rows[r]),
          explodeVec: new THREE.Vector3(0, 3.2 + c * 0.25, rows[r] * 0.75)
        };

        // Cilindro torneado de latón
        const weightCylGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.95, 24);
        const weightCyl = new THREE.Mesh(weightCylGeo, this.brassMat);
        weightCyl.castShadow = true;
        weightSubGroup.add(weightCyl);

        // Perilla de agarre moleteada
        const knobGeo = new THREE.SphereGeometry(0.19, 16, 16);
        const knobMesh = new THREE.Mesh(knobGeo, this.steelMat);
        knobMesh.position.y = 0.58;
        weightSubGroup.add(knobMesh);

        weightSubGroup.position.copy(weightSubGroup.userData.originPos);
        this.cartGroup.add(weightSubGroup);
        this.brassWeights.push(weightSubGroup);
      }
    }

    // Cáncamo de tiro frontal para la cuerda
    const eyeletGeo = new THREE.TorusGeometry(0.24, 0.05, 12, 24);
    eyeletGeo.rotateY(Math.PI / 2);
    const eyeletMesh = new THREE.Mesh(eyeletGeo, this.steelMat);
    eyeletMesh.position.set(2.5, 0, 0);
    this.cartGroup.add(eyeletMesh);

    this.rampPivotGroup.add(this.cartGroup);

    this.rampAssemblyGroup.position.copy(this.rampAssemblyGroup.userData.originPos);
    this.rootModel.add(this.rampAssemblyGroup);
    this.assemblies.push(this.rampAssemblyGroup);

    // ========================================================
    // GUÍAS TÉCNICAS DE ACOPLE Y DESPIECE CINEMÁTICO (TRACERS)
    // ========================================================
    this.tracerMat = new THREE.LineDashedMaterial({
      color: 0xdfb15b,
      dashSize: 0.32,
      gapSize: 0.20,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });

    // 1. Guías de desacople en la bancada (Torre, Polea, Goniómetro, Husillo, Rampa Hinge y Rampa Cuerpo)
    this.chassisTracersGeo = new THREE.BufferGeometry();
    const cPos = new Float32Array(6 * 2 * 3);
    this.chassisTracersGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
    this.chassisTracers = new THREE.LineSegments(this.chassisTracersGeo, this.tracerMat);
    this.chassisTracers.visible = false;
    this.rootModel.add(this.chassisTracers);

    // 2. Guía de sustentación del carrito sobre la rampa de cristal
    this.cartTracerGeo = new THREE.BufferGeometry();
    const kPos = new Float32Array(1 * 2 * 3);
    this.cartTracerGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    this.cartTracer = new THREE.LineSegments(this.cartTracerGeo, this.tracerMat);
    this.cartTracer.visible = false;
    this.rampPivotGroup.add(this.cartTracer);

    // 3. Guías de extracción de las 10 pesas cilíndricas sobre el chasis del carrito
    this.weightsTracersGeo = new THREE.BufferGeometry();
    const wPos = new Float32Array(10 * 2 * 3);
    this.weightsTracersGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    this.weightsTracers = new THREE.LineSegments(this.weightsTracersGeo, this.tracerMat);
    this.weightsTracers.visible = false;
    this.cartGroup.add(this.weightsTracers);

    // ========================================================
    // 9. CABLES DE TRACCIÓN DINÁMICOS
    // ========================================================
    this.cablesGroup = new THREE.Group();
    this.scene.add(this.cablesGroup);

    // ========================================================
    // 10. VECTORES DE FUERZA 3D
    // ========================================================
    this.vectorsGroup = new THREE.Group();
    this.scene.add(this.vectorsGroup);

    this.weightArrow = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 0), 4, 0xd96b5b, 0.9, 0.45);
    this.normalArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0), 4, 0x84cfc1, 0.9, 0.45);
    this.parallelArrow = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 0), 4, 0xe38664, 0.8, 0.4);
    this.tensionArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), 4, 0xd4a34a, 0.8, 0.4);

    this.vectorsGroup.add(this.weightArrow);
    this.vectorsGroup.add(this.normalArrow);
    this.vectorsGroup.add(this.parallelArrow);
    this.vectorsGroup.add(this.tensionArrow);
  }

  // Interacción directa con el puntero: Raycasting, Arrastre 3D y Tap limpio en móvil
  setupInteractions() {
    const canvas = this.renderer.domElement;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let pendingPartKey = null;

    const getPointerCoords = (e) => {
      const rect = canvas.getBoundingClientRect();
      const touch = e.touches && e.touches.length > 0
        ? e.touches[0]
        : (e.changedTouches && e.changedTouches.length > 0 ? e.changedTouches[0] : null);
      const clientX = touch ? touch.clientX : e.clientX;
      const clientY = touch ? touch.clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * 2 - 1,
        y: -((clientY - rect.top) / rect.height) * 2 + 1,
        screenX: clientX,
        screenY: clientY
      };
    };

    const onPointerDown = (e) => {
      // Si es gesto multi-dedo (pinch zoom / pan), ceder por completo a OrbitControls
      if (e.touches && e.touches.length > 1) {
        this.isDraggingCrank = false;
        this.isDraggingCart = false;
        pendingPartKey = null;
        this.controls.enabled = true;
        return;
      }

      const coords = getPointerCoords(e);
      pointerDownX = coords.screenX;
      pointerDownY = coords.screenY;
      pendingPartKey = null;

      this.mouse.set(coords.x, coords.y);
      this.raycaster.setFromCamera(this.mouse, this.camera);

      // 1. Verificar si se agarró directamente la manivela (solo ensamblado)
      if (this.crankHandleMesh && this.explodeProgress < 0.2) {
        const intersects = this.raycaster.intersectObject(this.crankArmGroup, true);
        if (intersects.length > 0) {
          this.isDraggingCrank = true;
          this.controls.enabled = false;
          this.lastDragY = coords.screenY;
          canvas.style.cursor = 'grabbing';
          return;
        }
      }

      // 2. Verificar si se agarró directamente el carrito para arrastrarlo por el cristal
      if (this.cartGroup && this.explodeProgress < 0.2) {
        const cartIntersects = this.raycaster.intersectObject(this.cartGroup, true);
        if (cartIntersects.length > 0) {
          this.isDraggingCart = true;
          this.controls.enabled = false;
          this.lastCartDragX = coords.screenX;
          this.lastCartDragY = coords.screenY;
          canvas.style.cursor = 'ew-resize';
          return;
        }
      }

      // 3. Registrar posible tap sobre pieza en modo despiece (se confirma al soltar sin arrastrar)
      if (this.currentChapter === 'teardown' || this.explodeProgress > 0.25) {
        const allIntersects = this.raycaster.intersectObjects(this.rootModel.children, true);
        if (allIntersects.length > 0) {
          let obj = allIntersects[0].object;
          while (obj && obj !== this.rootModel) {
            if (obj.userData && obj.userData.partKey) {
              pendingPartKey = obj.userData.partKey;
              break;
            }
            obj = obj.parent;
          }
        }
      }
    };

    const onPointerMove = (e) => {
      if (e.touches && e.touches.length > 1) return;
      const coords = getPointerCoords(e);

      if (pendingPartKey) {
        const moved = Math.hypot(coords.screenX - pointerDownX, coords.screenY - pointerDownY);
        if (moved > 8) {
          pendingPartKey = null;
        }
      }

      if (this.isDraggingCrank) {
        const dy = this.lastDragY - coords.screenY;
        this.lastDragY = coords.screenY;

        if (this.onAngleChange) {
          this.onAngleChange(dy * 0.4);
        }
        return;
      }

      if (this.isDraggingCart) {
        const dx = coords.screenX - this.lastCartDragX;
        const dy = coords.screenY - this.lastCartDragY;
        this.lastCartDragX = coords.screenX;
        this.lastCartDragY = coords.screenY;

        const delta = (dx - dy * 0.6) * 0.9;
        if (this.onCartDrag) {
          this.onCartDrag(delta);
        }
        return;
      }

      // Feedback visual de cursor hover solo para mouse
      if (e.touches) return;

      this.mouse.set(coords.x, coords.y);
      this.raycaster.setFromCamera(this.mouse, this.camera);

      let isHover = false;
      if (this.crankArmGroup && this.explodeProgress < 0.2) {
        const intersects = this.raycaster.intersectObject(this.crankArmGroup, true);
        if (intersects.length > 0) {
          canvas.style.cursor = 'grab';
          isHover = true;
        }
      }

      if (!isHover && this.cartGroup && this.explodeProgress < 0.2) {
        const cartIntersects = this.raycaster.intersectObject(this.cartGroup, true);
        if (cartIntersects.length > 0) {
          canvas.style.cursor = 'grab';
          isHover = true;
        }
      }

      if (!isHover && (this.currentChapter === 'teardown' || this.explodeProgress > 0.25)) {
        const allIntersects = this.raycaster.intersectObjects(this.rootModel.children, true);
        if (allIntersects.length > 0) {
          let obj = allIntersects[0].object;
          let foundKey = null;
          while (obj && obj !== this.rootModel) {
            if (obj.userData && obj.userData.partKey) {
              foundKey = obj.userData.partKey;
              break;
            }
            obj = obj.parent;
          }
          if (foundKey) {
            canvas.style.cursor = 'pointer';
            isHover = true;
          }
        }
      }

      if (!isHover) {
        canvas.style.cursor = 'grab';
      }
    };

    const onPointerUp = () => {
      if (this.isDraggingCrank) {
        this.isDraggingCrank = false;
        this.controls.enabled = true;
        canvas.style.cursor = 'grab';
      }

      if (this.isDraggingCart) {
        this.isDraggingCart = false;
        this.controls.enabled = true;
        canvas.style.cursor = 'grab';
        if (this.onCartDragEnd) {
          this.onCartDragEnd();
        }
      }

      if (pendingPartKey && this.onPartSelect) {
        const key = pendingPartKey;
        pendingPartKey = null;
        this.onPartSelect(key);
      }
    };

    canvas.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);

    canvas.addEventListener('touchstart', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('touchend', onPointerUp);

    const handleResize = () => {
      const nextW = this.container.clientWidth;
      const nextH = this.container.clientHeight;
      if (!nextW || !nextH) return;
      if (nextW === this.width && nextH === this.height) return;
      this.width = nextW;
      this.height = nextH;
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width, this.height);
      if (!this.isFreeOrbit && !this.isUserInteracting) {
        const framing = this.focusedPart
          ? this.computePartFraming(this.focusedPart)
          : this.computeOverviewFraming(this.currentChapter === 'teardown');
        if (framing) {
          this.targetCamPos.copy(framing.targetPos);
          this.targetLookPos.copy(framing.targetLook);
        }
      }
    };

    window.addEventListener('resize', handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(handleResize);
      this.resizeObserver.observe(this.container);
    }
  }

  // Aplicar cinemática demostrativa exacta a todas las partes en tiempo real
  applyKinematics(physics = this.lastPhysics, exp = this.explodeProgress) {
    if (!physics) {
      physics = { angleRad: 24 * Math.PI / 180, cartPos: 115, weightCount: 10, mode: 'tethered', isRunning: false, cartVelocity: 0 };
    }
    this.lastPhysics = physics;

    // Cinemática demostrativa por ensamble funcional
    if (this.baseGroup) {
      this.baseGroup.position.set(0, 0, 0);
    }

    if (this.feetGroup) {
      this.feetGroup.position.set(0, -1.8 * exp, 0);
    }

    if (this.towerGroup) {
      this.towerGroup.position.set(-6.8, 1.3, -2.8 - 3.8 * exp);
    }

    if (this.pulleyGroup) {
      this.pulleyGroup.position.set(-6.8, 18.2 + 2.2 * exp, -1.8 + 1.2 * exp);
      this.pulleyGroup.rotation.y = 0.15 * exp;
    }

    if (this.gonioGroup) {
      this.gonioGroup.position.set(-5.4 - 3.8 * exp, 2.6 + 0.4 * exp, -2.0 + 3.0 * exp);
      this.gonioGroup.rotation.y = 0.32 * exp;
      this.gonioGroup.rotation.z = 0.06 * exp;
    }

    if (this.winchGroup) {
      this.winchGroup.position.set(-8.8 - 3.4 * exp, 1.9 + 0.3 * exp, 3.4 + 2.2 * exp);
    }

    if (this.rampAssemblyGroup) {
      this.rampAssemblyGroup.position.set(-5.4, 2.6 + 2.6 * exp, -0.2);
    }

    // Basculación del plano inclinado por ángulo θ
    if (this.rampPivotGroup) {
      this.rampPivotGroup.rotation.z = physics.angleRad;
    }

    // Posición cinemática del carrito en el vidrio con elevación anatómica y pitch demostrativo
    const cartPosUnits = (physics.cartPos / 220) * 18.5 + 1.2;
    if (this.cartGroup) {
      const cartExplodeY = 3.8 * exp;
      this.cartGroup.position.set(cartPosUnits, 0.45 + 0.8 + cartExplodeY, 0);
      this.cartGroup.rotation.x = -0.25 * exp;

      // Rotación angular de las ruedas por contacto con el vidrio (v = w * r)
      if (physics.mode === 'free' && physics.isRunning) {
        const dRot = (physics.cartVelocity * 0.05) / 0.7;
        this.cartWheels.forEach(w => {
          w.rotation.z -= dRot;
          w.rotation.x = 0;
          w.rotation.y = 0;
        });
      }
    }

    // Extracción de las 10 pesas cilíndricas en onda escalonada armónica
    const weightRows = [-0.9, 0.9];
    if (this.brassWeights) {
      this.brassWeights.forEach((weight, idx) => {
        const c = Math.floor(idx / 2);
        const r = idx % 2;
        const origX = -1.6 + c * 0.8;
        const origY = 0.38;
        const origZ = weightRows[r];

        const stepH = (1.5 + c * 0.38 + (r === 1 ? 0.70 : 0.0)) * exp;
        const spreadZ = (r === 0 ? -0.28 : 0.28) * exp;

        weight.position.set(origX, origY + stepH, origZ + spreadZ);
        weight.visible = (this.currentChapter === 'teardown' || idx < physics.weightCount);
      });
    }

    if (this.rootModel) {
      this.rootModel.updateMatrixWorld(true);
    }
  }

  // Actualización dinámica continua
  update(physics) {
    this.lastPhysics = physics;
    // 1. Interpolación suave de despiece anatómico ("Desarmar")
    this.explodeProgress += (this.targetExplodeProgress - this.explodeProgress) * 0.12;
    const exp = this.explodeProgress;

    // Aplicar cinemática calculada
    this.applyKinematics(physics, exp);

    const cartPosUnits = (physics.cartPos / 220) * 18.5 + 1.2;
    const weightRows = [-0.9, 0.9];

    // 5. Actualización dinámica de líneas de proyección técnicas (Tracers dorados)
    if (this.tracerMat && this.chassisTracersGeo && this.cartTracerGeo && this.weightsTracersGeo) {
      const showTracers = exp > 0.03;
      this.chassisTracers.visible = showTracers;
      this.cartTracer.visible = showTracers;
      this.weightsTracers.visible = showTracers;
      this.tracerMat.opacity = Math.min(0.70, exp * 0.95);

      if (showTracers) {
        // A) Tracers de la Bancada (6 líneas técnicas)
        const cPos = this.chassisTracersGeo.attributes.position.array;
        let ci = 0;
        const setCLine = (x1, y1, z1, x2, y2, z2) => {
          cPos[ci++] = x1; cPos[ci++] = y1; cPos[ci++] = z1;
          cPos[ci++] = x2; cPos[ci++] = y2; cPos[ci++] = z2;
        };
        // Línea 0: Base -> Patas
        setCLine(0, 0, 0, 0, -1.8 * exp, 0);
        // Línea 1: Base -> Torre
        setCLine(-6.8, 1.3, -2.8, -6.8, 1.3, -2.8 - 3.8 * exp);
        // Línea 2: Torre -> Polea
        setCLine(-6.8, 18.2, -1.8 - 3.8 * exp, -6.8, 18.2 + 2.2 * exp, -1.8 + 1.2 * exp);
        // Línea 3: Base -> Goniómetro
        setCLine(-5.4, 2.6, -2.0, -5.4 - 3.8 * exp, 2.6 + 0.4 * exp, -2.0 + 3.0 * exp);
        // Línea 4: Base -> Manivela
        setCLine(-8.8, 1.9, 3.4, -8.8 - 3.4 * exp, 1.9 + 0.3 * exp, 3.4 + 2.2 * exp);
        // Línea 5: Base -> Hinge Rampa
        setCLine(-5.4, 2.6, -0.2, -5.4, 2.6 + 2.6 * exp, -0.2);
        this.chassisTracersGeo.attributes.position.needsUpdate = true;
        this.chassisTracers.computeLineDistances();

        // B) Tracer del Carrito sobre la Rampa de Cristal
        const kPos = this.cartTracerGeo.attributes.position.array;
        kPos[0] = cartPosUnits; kPos[1] = 1.25; kPos[2] = 0;
        kPos[3] = cartPosUnits; kPos[4] = 1.25 + 3.8 * exp; kPos[5] = 0;
        this.cartTracerGeo.attributes.position.needsUpdate = true;
        this.cartTracer.computeLineDistances();

        // C) Tracers de las 10 pesas en el chasis del carrito
        const wPos = this.weightsTracersGeo.attributes.position.array;
        let wi = 0;
        for (let idx = 0; idx < 10; idx++) {
          const c = Math.floor(idx / 2);
          const r = idx % 2;
          const origX = -1.6 + c * 0.8;
          const origY = 0.38;
          const origZ = weightRows[r];
          const stepH = (1.5 + c * 0.38 + (r === 1 ? 0.70 : 0.0)) * exp;
          const spreadZ = (r === 0 ? -0.28 : 0.28) * exp;

          wPos[wi++] = origX; wPos[wi++] = origY; wPos[wi++] = origZ;
          wPos[wi++] = origX; wPos[wi++] = origY + stepH; wPos[wi++] = origZ + spreadZ;
        }
        this.weightsTracersGeo.attributes.position.needsUpdate = true;
        this.weightsTracers.computeLineDistances();
      }
    }

    // 6. Rotación de la manivela del visitante
    if (this.crankArmGroup) {
      this.crankArmGroup.rotation.z = -physics.crankAngle;
    }

    // 7. Cables dinámicos
    this.updateCables(physics);

    // 8. Vectores de fuerza en 3D (visibles en modo laboratorio cuando el modelo está armado)
    if (this.showVectors && this.explodeProgress < 0.25) {
      this.vectorsGroup.visible = true;
      this.updateVectors(physics);
    } else {
      this.vectorsGroup.visible = false;
    }

    // 8. Transición cinematográfica de cámara
    if (this.cameraAnimating) {
      const step = 0.016 / Math.max(0.2, this.cameraDuration || 0.85);
      this.cameraAnimAlpha += step;
      const ease = this.easeInOutCubic(Math.min(1, this.cameraAnimAlpha));
      this.camera.position.lerpVectors(this.cameraStartPos, this.cameraEndPos, ease);
      this.controls.target.lerpVectors(this.cameraStartTarget, this.cameraEndTarget, ease);

      if (this.cameraAnimAlpha >= 1) {
        this.cameraAnimating = false;
        this.camera.position.copy(this.cameraEndPos);
        this.controls.target.copy(this.cameraEndTarget);
        this.targetCamPos.copy(this.cameraEndPos);
        this.targetLookPos.copy(this.cameraEndTarget);
      }
    } else if (!this.isUserInteracting && !this.isFreeOrbit) {
      // Si hay una pieza anatómica enfocada, actualizar dinámicamente el encuadre para rastrear su posición real (armada o despiezada)
      if (this.focusedPart && this.focusedPart !== 'all') {
        const framing = this.computePartFraming(this.focusedPart);
        if (framing) {
          this.targetCamPos.copy(framing.targetPos);
          this.targetLookPos.copy(framing.targetLook);
        }
      }
      // Amortiguación continua suave hacia la pose del capítulo o de la pieza enfocada
      const damp = 0.065;
      this.camera.position.lerp(this.targetCamPos, damp);
      this.controls.target.lerp(this.targetLookPos, damp);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  updateCables(physics) {
    this.cablesGroup.clear();
    if (this.explodeProgress > 0.3) return;

    // Cúspide de la polea de nylon amarilla
    const pulleyWorld = new THREE.Vector3(-6.8, 18.2, -1.8);
    // Tambor de la manivela
    const winchWorld = new THREE.Vector3(-8.8, 1.9, 3.4);

    // Extremo superior de la rampa de cristal (donde está anclado el cáncamo de elevación real)
    const rampTipWorld = new THREE.Vector3();
    if (this.rampEndBracket) {
      this.rampEndBracket.getWorldPosition(rampTipWorld);
      rampTipWorld.y += 0.45;
    }

    // Cuerda 1: Polea de nylon -> Soporte superior de la rampa (eleva o desciende la rampa)
    if (rampTipWorld.length() > 0) {
      const line1Geo = new THREE.BufferGeometry().setFromPoints([pulleyWorld, rampTipWorld]);
      const line1Mat = new THREE.LineBasicMaterial({ color: 0xf1f5f9, linewidth: 2 });
      this.cablesGroup.add(new THREE.Line(line1Geo, line1Mat));
    }

    // Cuerda 2: Polea de nylon -> Tambor de la manivela
    const line2Geo = new THREE.BufferGeometry().setFromPoints([pulleyWorld, winchWorld]);
    const line2Mat = new THREE.LineBasicMaterial({ color: 0xe2e8f0, linewidth: 2 });
    this.cablesGroup.add(new THREE.Line(line2Geo, line2Mat));

    // Si está en modo retención/equilibrio, mostrar línea de tensión/dinamómetro entre el carrito y la cúspide
    if (physics.mode === 'tethered' && this.cartGroup && rampTipWorld.length() > 0) {
      const cartWorld = new THREE.Vector3();
      this.cartGroup.getWorldPosition(cartWorld);
      cartWorld.y += 0.6;
      const tetherGeo = new THREE.BufferGeometry().setFromPoints([cartWorld, rampTipWorld]);
      const tetherMat = new THREE.LineDashedMaterial({ color: 0xd4a34a, dashSize: 0.5, gapSize: 0.3, linewidth: 1.5 });
      const tetherLine = new THREE.Line(tetherGeo, tetherMat);
      tetherLine.computeLineDistances();
      this.cablesGroup.add(tetherLine);
    }
  }

  updateVectors(physics) {
    if (!this.cartGroup) return;

    const cm = new THREE.Vector3();
    this.cartGroup.getWorldPosition(cm);
    cm.y += 0.65;

    const scale = 0.88;

    // 1. Peso W (hacia abajo -Y)
    this.weightArrow.position.copy(cm);
    this.weightArrow.setDirection(new THREE.Vector3(0, -1, 0));
    this.weightArrow.setLength(Math.max(1.5, physics.weightForce * scale), 0.85, 0.4);

    // 2. Normal N (perpendicular al vidrio)
    const normalDir = new THREE.Vector3(-Math.sin(physics.angleRad), Math.cos(physics.angleRad), 0);
    this.normalArrow.position.copy(cm);
    this.normalArrow.setDirection(normalDir);
    this.normalArrow.setLength(Math.max(1.2, physics.normalForce * scale), 0.85, 0.4);

    // 3. Paralela F∥ (cuesta abajo por la rampa)
    const parDir = new THREE.Vector3(-Math.cos(physics.angleRad), -Math.sin(physics.angleRad), 0);
    this.parallelArrow.position.copy(cm);
    this.parallelArrow.setDirection(parDir);
    this.parallelArrow.setLength(Math.max(0.8, physics.parallelForce * scale), 0.75, 0.35);

    // 4. Tensión T (cuesta arriba)
    const tensDir = new THREE.Vector3(Math.cos(physics.angleRad), Math.sin(physics.angleRad), 0);
    this.tensionArrow.position.copy(cm);
    this.tensionArrow.setDirection(tensDir);
    const tLen = physics.cableTension * scale;
    this.tensionArrow.setLength(Math.max(0.5, tLen), 0.75, 0.35);
    this.tensionArrow.visible = physics.mode === 'tethered';
  }

  // Encuadre adaptativo por aspecto real del canvas (garantiza maqueta 100% completa en móvil y escritorio)
  computeOverviewFraming(isExploded = false) {
    const aspect = Math.max(0.65, (this.width || 360) / Math.max(1, this.height || 300));
    const vFov = THREE.MathUtils.degToRad(this.camera ? this.camera.fov : 34);
    const tanHalfV = Math.tan(vFov / 2);
    const tanHalfH = tanHalfV * aspect;

    // Dimensiones reales de la maqueta armada vs despiezada
    const center = isExploded
      ? new THREE.Vector3(-0.6, 8.8, 0.2)
      : new THREE.Vector3(0.4, 8.2, 0.4);
    const halfW = isExploded ? 16.2 : 14.4;
    const halfH = isExploded ? 13.8 : 11.4;
    const pad = 1.15;

    const distV = (halfH * pad) / tanHalfV;
    const distH = (halfW * pad) / tanHalfH;
    const dist = Math.max(distV, distH);

    // Dirección 3/4 editorial que exhibe manivela, goniómetro, rampa de cristal, carrito y polea
    const dir = new THREE.Vector3(0.36, 0.27, 0.89).normalize();
    const targetPos = center.clone().addScaledVector(dir, dist);
    return { targetPos, targetLook: center };
  }

  // Cambiar modo interactivo principal ('lab' | 'teardown')
  setMode(mode, explodeVal = null, immediate = false) {
    const isTeardown = mode === 'teardown';
    this.currentChapter = isTeardown ? 'teardown' : 'lab';
    this.focusedPart = null;
    this.isFreeOrbit = false;

    const targetExp = explodeVal !== null ? Math.max(0, Math.min(1, explodeVal)) : (isTeardown ? 1.0 : 0.0);
    this.targetExplodeProgress = targetExp;
    this.isExploded = targetExp > 0.05;

    if (immediate) {
      this.explodeProgress = targetExp;
      this.applyKinematics(this.lastPhysics, this.explodeProgress);
    }

    const { targetPos, targetLook } = this.computeOverviewFraming(isTeardown);
    this.targetCamPos.copy(targetPos);
    this.targetLookPos.copy(targetLook);

    if (immediate) {
      this.camera.position.copy(targetPos);
      this.controls.target.copy(targetLook);
      this.cameraAnimating = false;
      this.controls.update();
    } else {
      this.flyToCamera(targetPos, targetLook, 0.75);
    }
  }

  // Compatibilidad con llamadas previas
  setChapter(chapterId, progress = 0, immediate = false) {
    this.setMode(chapterId === 'teardown' ? 'teardown' : 'lab', chapterId === 'teardown' ? progress : 0, immediate);
  }

  // Restablecer vista completa centrada para el estado actual
  resetView(immediate = false) {
    this.focusedPart = null;
    this.isFreeOrbit = false;
    const { targetPos, targetLook } = this.computeOverviewFraming(this.targetExplodeProgress > 0.25);
    this.targetCamPos.copy(targetPos);
    this.targetLookPos.copy(targetLook);
    if (immediate) {
      this.camera.position.copy(targetPos);
      this.controls.target.copy(targetLook);
      this.cameraAnimating = false;
      this.controls.update();
    } else {
      this.flyToCamera(targetPos, targetLook, 0.65);
    }
  }

  // Acercar o alejar cámara con botones táctiles (+ / -)
  zoomBy(scaleFactor) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const currentDist = offset.length();
    const nextDist = THREE.MathUtils.clamp(currentDist * scaleFactor, 12, 105);
    offset.setLength(nextDist);
    const nextPos = this.controls.target.clone().add(offset);
    this.isFreeOrbit = true;
    this.cameraAnimating = false;
    this.camera.position.copy(nextPos);
    this.targetCamPos.copy(nextPos);
    this.targetLookPos.copy(this.controls.target);
    this.controls.update();
  }

  // Activar o desactivar el modo "Desarmar"
  toggleExplode() {
    this.isExploded = !this.isExploded;
    this.targetExplodeProgress = this.isExploded ? 1.0 : 0.0;
    return this.isExploded;
  }

  setExplodeSlider(val) {
    this.targetExplodeProgress = Math.max(0, Math.min(1, val));
    this.isExploded = this.targetExplodeProgress > 0.05;
  }

  // Vuelo cinemático de cámara
  flyToCamera(pos, target, duration = 0.75) {
    this.cameraStartPos.copy(this.camera.position);
    this.cameraEndPos.copy(pos);
    this.cameraStartTarget.copy(this.controls.target);
    this.cameraEndTarget.copy(target);
    this.cameraAnimAlpha = 0;
    this.cameraDuration = duration;
    this.cameraAnimating = true;
    this.isFreeOrbit = false;
  }

  computePartFraming(partName) {
    if (!partName || partName === 'all') {
      return this.computeOverviewFraming(this.targetExplodeProgress > 0.25);
    }

    if (!this.rootModel) return null;
    this.rootModel.updateMatrixWorld(true);

    const bbox = new THREE.Box3();
    let dir = new THREE.Vector3(0.42, 0.30, 0.86).normalize();
    let pad = 1.55;

    switch (partName) {
      case 'cart-weights':
        if (this.cartGroup) bbox.setFromObject(this.cartGroup);
        dir.set(0.45, 0.38, 0.81).normalize();
        pad = 1.6;
        break;

      case 'goniometer':
        if (this.gonioGroup) bbox.setFromObject(this.gonioGroup);
        dir.set(0.18, 0.16, 0.97).normalize();
        pad = 1.45;
        break;

      case 'glass-ramp':
        if (this.rampAssemblyGroup) bbox.setFromObject(this.rampAssemblyGroup);
        dir.set(0.40, 0.34, 0.85).normalize();
        pad = 1.32;
        break;

      case 'pulley':
        if (this.towerGroup && this.pulleyGroup) {
          bbox.setFromObject(this.towerGroup);
          bbox.expandByObject(this.pulleyGroup);
        } else if (this.pulleyGroup) {
          bbox.setFromObject(this.pulleyGroup);
        }
        dir.set(0.44, 0.18, 0.88).normalize();
        pad = 1.38;
        break;

      case 'crank':
        if (this.winchGroup) bbox.setFromObject(this.winchGroup);
        dir.set(0.36, 0.28, 0.89).normalize();
        pad = 1.65;
        break;

      case 'base':
        if (this.baseGroup) {
          bbox.setFromObject(this.baseGroup);
          if (this.feetGroup) bbox.expandByObject(this.feetGroup);
        }
        dir.set(0.36, 0.40, 0.84).normalize();
        pad = 1.32;
        break;

      default:
        return this.computeOverviewFraming(this.targetExplodeProgress > 0.25);
    }

    if (bbox.isEmpty()) {
      return this.computeOverviewFraming(this.targetExplodeProgress > 0.25);
    }

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    bbox.getCenter(center);
    bbox.getSize(size);

    const aspect = Math.max(0.65, (this.width || 360) / Math.max(1, this.height || 300));
    const vFov = THREE.MathUtils.degToRad(this.camera ? this.camera.fov : 34);
    const tanHalfV = Math.tan(vFov / 2);
    const tanHalfH = tanHalfV * aspect;

    const halfW = Math.max(size.x * 0.52 + size.z * 0.28, 2.2);
    const halfH = Math.max(size.y * 0.55 + size.z * 0.18, 2.2);
    const dist = Math.max((halfH * pad) / tanHalfV, (halfW * pad) / tanHalfH, 13);

    const targetPos = center.clone().addScaledVector(dir, dist);
    return { targetPos, targetLook: center };
  }

  focusPart(partName, immediate = false) {
    this.focusedPart = (partName === 'all') ? null : partName;
    this.applyKinematics(this.lastPhysics, this.explodeProgress);
    const framing = this.computePartFraming(partName);
    if (!framing) return;

    const { targetPos, targetLook } = framing;
    this.targetCamPos.copy(targetPos);
    this.targetLookPos.copy(targetLook);

    if (immediate) {
      this.camera.position.copy(targetPos);
      this.controls.target.copy(targetLook);
      this.cameraAnimating = false;
      this.controls.update();
    } else {
      this.flyToCamera(targetPos, targetLook, 0.75);
    }
  }

  easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
}
