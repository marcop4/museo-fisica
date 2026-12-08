import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const descriptions = {
  bird: 'Tubo capilar y dos bulbos de vidrio sellados al vacío parcial. La cabeza lleva recubrimiento absorbente y un pico de fieltro naranja que retiene agua del vaso.',
  fluid: 'Fluido volátil de bajo punto de ebullición (diclorometano teñido) en equilibrio con su propio vapor. Sube por el capilar cuando la cabeza se enfría por evaporación.',
  stand: 'Base metálica con cúpula y eje transversal de baja fricción. Permite que el pájaro pivote suavemente cuando cambia su centro de masa.',
  cup: 'Vaso de vidrio con agua apoyado sobre pedestal de acrílico y cuatro columnas metálicas. Mantiene el fieltro húmedo mientras haya agua disponible.',
  lamp: 'Lámpara incandescente con interruptor y caja de control presente en la maqueta UNSM. Aporta calor adicional al bulbo inferior para acelerar el ciclo térmico.'
};

const parts = document.querySelector('#parts');
const partTitle = document.querySelector('#part-title');
const description = document.querySelector('#part-description');
let selectedPart = '';

parts.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-part]');
  if (!button) return;
  selectedPart = button.dataset.part;
  for (const option of parts.querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  partTitle.textContent = selectedPart ? button.textContent : 'Ensamble completo';
  description.textContent = descriptions[selectedPart] ?? 'Elige una pieza para conocer su función en el ciclo termodinámico.';
});

function mountModel(renderer) {
  const viewport = document.querySelector('#scene');
  viewport.append(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0908);
  scene.fog = new THREE.Fog(0x0b0908, 12, 24);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0.3, 2.8, 6.9);

  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0.1, 1.15, 0);
  orbit.enablePan = false;
  orbit.minDistance = 3.2;
  orbit.maxDistance = 12;
  orbit.maxPolarAngle = Math.PI * 0.52;
  orbit.update();
  orbit.saveState();

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x3b302a, 1.85));
  const key = new THREE.DirectionalLight(0xffe6c7, 2.5);
  key.position.set(3.5, 7, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x93d4cc, 1.35);
  fill.position.set(-4.5, 3.2, -3.5);
  scene.add(fill);

  // Materiales museográficos coherentes con la vitrina real de la UNSM
  const wood = new THREE.MeshStandardMaterial({ color: 0x5c3823, roughness: 0.55, metalness: 0.05 });
  const stageMat = new THREE.MeshStandardMaterial({ color: 0x1a1613, roughness: 0.92 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9d3dc, metalness: 0.72, roughness: 0.24 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2d2c2b, metalness: 0.45, roughness: 0.48 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xd8eff0,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false
  });
  const acrylic = new THREE.MeshPhysicalMaterial({
    color: 0xbde0e3,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    depthWrite: false
  });
  const fluidMat = new THREE.MeshStandardMaterial({
    color: 0xd84c32,
    emissive: 0x591509,
    emissiveIntensity: 0.45,
    roughness: 0.2
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x56a8a0,
    transparent: true,
    opacity: 0.48,
    roughness: 0.12,
    depthWrite: false
  });
  const beakMat = new THREE.MeshStandardMaterial({
    color: 0xf06529,
    roughness: 0.85
  });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x191818, roughness: 0.75 });
  const plugGreen = new THREE.MeshStandardMaterial({ color: 0x278a4e, roughness: 0.4 });
  const boxWhite = new THREE.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.45 });
  const switchRed = new THREE.MeshStandardMaterial({ color: 0xc92a2a, emissive: 0x2b0505, roughness: 0.35 });
  const filamentMat = new THREE.MeshStandardMaterial({
    color: 0x6b5a48,
    emissive: 0xff9b2f,
    emissiveIntensity: 0.1
  });
  const highlight = new THREE.MeshStandardMaterial({
    color: 0xffcf69,
    emissive: 0x8a5610,
    emissiveIntensity: 0.65
  });

  const assemblies = {};
  for (const name of Object.keys(descriptions)) {
    assemblies[name] = new THREE.Group();
    scene.add(assemblies[name]);
  }

  function addMesh(parent, geometry, material, pos = [0, 0, 0], rot = [0, 0, 0]) {
    const piece = new THREE.Mesh(geometry, material);
    piece.position.set(...pos);
    piece.rotation.set(...rot);
    piece.userData.material = material;
    parent.add(piece);
    return piece;
  }

  function addRod(parent, start, end, radius, material) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const dir = b.clone().sub(a);
    const mid = a.clone().addScaledVector(dir, 0.5);
    const piece = addMesh(parent, new THREE.CylinderGeometry(radius, radius, dir.length(), 18), material, mid.toArray());
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return piece;
  }

  // Piso y tablero de madera de nogal
  addMesh(scene, new THREE.PlaneGeometry(20, 20), stageMat, [0, -0.08, 0], [-Math.PI / 2, 0, 0]);
  addMesh(scene, new THREE.BoxGeometry(4.6, 0.16, 2.05), wood, [0.15, 0, 0]);

  // 1. VASO Y PEDESTAL ACRÍLICO (izquierda: x = -1.18)
  const cupX = -1.18;
  addMesh(assemblies.cup, new THREE.CylinderGeometry(0.52, 0.52, 0.05, 48), acrylic, [cupX, 0.105, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const lx = cupX + Math.cos(a) * 0.36;
    const lz = Math.sin(a) * 0.36;
    addMesh(assemblies.cup, new THREE.CylinderGeometry(0.036, 0.036, 0.72, 20), steel, [lx, 0.49, lz]);
  }
  addMesh(assemblies.cup, new THREE.CylinderGeometry(0.52, 0.52, 0.05, 48), acrylic, [cupX, 0.875, 0]);

  // Vaso cilíndrico abierto
  addMesh(assemblies.cup, new THREE.CylinderGeometry(0.41, 0.41, 0.56, 48, 1, true), glass, [cupX, 1.18, 0]);
  addMesh(assemblies.cup, new THREE.CylinderGeometry(0.41, 0.41, 0.02, 48), glass, [cupX, 0.91, 0]);
  addMesh(assemblies.cup, new THREE.TorusGeometry(0.41, 0.015, 12, 48), glass, [cupX, 1.46, 0], [Math.PI / 2, 0, 0]);

  // Agua dentro del vaso (superficie a y = 1.32 cuando está lleno)
  const waterMesh = addMesh(assemblies.cup, new THREE.CylinderGeometry(0.385, 0.385, 0.40, 44), waterMat, [cupX, 1.12, 0]);
  const waterSurface = addMesh(assemblies.cup, new THREE.CircleGeometry(0.385, 44), waterMat, [cupX, 1.32, 0], [-Math.PI / 2, 0, 0]);

  // 2. SOPORTE Y EJE PIVOTE (centro: x = -0.22, pivote y = 1.48)
  const pivotX = -0.22;
  const pivotY = 1.48;
  addMesh(assemblies.stand, new THREE.CylinderGeometry(0.25, 0.27, 0.05, 36), steel, [pivotX, 0.105, 0]);
  addMesh(assemblies.stand, new THREE.SphereGeometry(0.19, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), steel, [pivotX, 0.13, 0]);
  addRod(assemblies.stand, [pivotX, 0.28, 0], [pivotX, pivotY + 0.04, 0], 0.022, steel);
  addRod(assemblies.stand, [pivotX, pivotY, -0.14], [pivotX, pivotY, 0.14], 0.016, steel);
  addMesh(assemblies.stand, new THREE.SphereGeometry(0.032, 16, 12), steel, [pivotX, pivotY, -0.14]);
  addMesh(assemblies.stand, new THREE.SphereGeometry(0.032, 16, 12), steel, [pivotX, pivotY, 0.14]);

  // 3. PÁJARO BEBEDOR PIVOTANTE (anclado en [pivotX, pivotY, 0] para despiece y rotación limpios)
  assemblies.bird.position.set(pivotX, pivotY, 0);
  assemblies.fluid.position.set(pivotX, pivotY, 0);

  const birdGlassGroup = new THREE.Group();
  const fluidGroup = new THREE.Group();
  assemblies.bird.add(birdGlassGroup);
  assemblies.fluid.add(fluidGroup);

  // Bulbo inferior y superior + tubo capilar (en coordenadas locales relativas al pivote)
  const lowerBulbY = -0.56;
  const upperBulbY = 0.74;
  addMesh(birdGlassGroup, new THREE.SphereGeometry(0.23, 32, 24), glass, [0, lowerBulbY, 0]);
  addMesh(birdGlassGroup, new THREE.CylinderGeometry(0.044, 0.044, 1.12, 24, 1, true), glass, [0, 0.10, 0]);
  addMesh(birdGlassGroup, new THREE.SphereGeometry(0.185, 32, 24), glass, [0, upperBulbY, 0]);
  // Collar metálico de pivote sobre el tubo
  addMesh(birdGlassGroup, new THREE.CylinderGeometry(0.056, 0.056, 0.11, 24), steel, [0, 0, 0]);
  addMesh(birdGlassGroup, new THREE.CylinderGeometry(0.014, 0.014, 0.26, 12), steel, [0, 0, 0], [Math.PI / 2, 0, 0]);

  // Pico naranja de fieltro apuntando hacia -X (el vaso)
  addMesh(birdGlassGroup, new THREE.ConeGeometry(0.072, 0.30, 20), beakMat, [-0.28, upperBulbY - 0.04, 0], [0, 0, Math.PI / 2 + 0.16]);

  // Fluido volátil en el bulbo inferior + columna móvil dentro del tubo capilar
  const lowerFluid = addMesh(fluidGroup, new THREE.SphereGeometry(0.195, 28, 20), fluidMat, [0, lowerBulbY - 0.02, 0]);
  const columnHeight = 1.12;
  const fluidColumnGeo = new THREE.CylinderGeometry(0.029, 0.029, 1, 18);
  fluidColumnGeo.translate(0, 0.5, 0); // Crece hacia arriba desde y = 0
  const fluidColumn = addMesh(fluidGroup, fluidColumnGeo, fluidMat, [0, lowerBulbY + 0.08, 0]);
  fluidColumn.scale.set(1, 0.05, 1);

  // Burbujas sutiles de vapor dentro del capilar (visibles al igualar presiones)
  const bubbles = [];
  for (let i = 0; i < 4; i++) {
    const b = addMesh(fluidGroup, new THREE.SphereGeometry(0.018, 12, 10), glass, [0, lowerBulbY + 0.25 + i * 0.22, 0]);
    b.visible = false;
    bubbles.push(b);
  }

  // Partículas de evaporación en el pico (en espacio mundo)
  const vaporGroup = new THREE.Group();
  scene.add(vaporGroup);
  const vaporDots = [];
  const vaporMat = new THREE.MeshBasicMaterial({ color: 0x84cfc1, transparent: true, opacity: 0.45 });
  for (let i = 0; i < 6; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), vaporMat.clone());
    dot.userData.phase = i / 6;
    vaporGroup.add(dot);
    vaporDots.push(dot);
  }

  // 4. FOCO TÉRMICO + CAJA DE CONTROL (derecha: x = +0.92 y x = +1.74)
  const lampX = 0.92;
  addMesh(assemblies.lamp, new THREE.CylinderGeometry(0.15, 0.17, 0.22, 28), steel, [lampX, 0.25, 0]);
  addMesh(assemblies.lamp, new THREE.CylinderGeometry(0.17, 0.17, 0.05, 28), steel, [lampX, 0.16, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + 0.4;
    addRod(assemblies.lamp, [lampX, 0.14, 0], [lampX + Math.cos(a) * 0.34, 0.10, Math.sin(a) * 0.34], 0.025, steel);
  }
  addMesh(assemblies.lamp, new THREE.CylinderGeometry(0.11, 0.12, 0.12, 24), steel, [lampX, 0.42, 0]);
  addMesh(assemblies.lamp, new THREE.SphereGeometry(0.23, 32, 24), glass, [lampX, 0.67, 0]);
  const filament = addMesh(assemblies.lamp, new THREE.TorusGeometry(0.065, 0.011, 10, 24), filamentMat, [lampX, 0.67, 0]);
  addMesh(assemblies.lamp, new THREE.CylinderGeometry(0.032, 0.032, 0.09, 12), plugGreen, [lampX - 0.18, 0.17, 0.16], [0, 0, Math.PI / 2]);

  // Luz puntual cálida del foco (se enciende al activar el foco térmico)
  const lampLight = new THREE.PointLight(0xff9d3b, 0, 5.5, 1.6);
  lampLight.position.set(lampX, 0.72, 0);
  assemblies.lamp.add(lampLight);

  // Caja de control blanca/negra con conectores banana e interruptor rojo
  const boxX = 1.78;
  const boxZ = 0.14;
  addMesh(assemblies.lamp, new THREE.BoxGeometry(0.46, 0.22, 0.62), boxWhite, [boxX, 0.19, boxZ]);
  addMesh(assemblies.lamp, new THREE.BoxGeometry(0.47, 0.04, 0.63), darkMetal, [boxX, 0.30, boxZ]);
  addMesh(assemblies.lamp, new THREE.CylinderGeometry(0.028, 0.028, 0.10, 14), plugGreen, [boxX - 0.08, 0.36, boxZ - 0.16]);
  addMesh(assemblies.lamp, new THREE.CylinderGeometry(0.028, 0.028, 0.10, 14), plugGreen, [boxX - 0.08, 0.36, boxZ + 0.14]);
  const rocker = addMesh(assemblies.lamp, new THREE.BoxGeometry(0.06, 0.05, 0.11), switchRed, [boxX + 0.09, 0.33, boxZ - 0.02], [-0.25, 0, 0]);

  // Cables curvos negros entre el portalámpara y la caja de control
  const cable1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(lampX - 0.21, 0.17, 0.16),
    new THREE.Vector3(lampX + 0.15, 0.11, 0.56),
    new THREE.Vector3(boxX - 0.35, 0.13, boxZ + 0.32),
    new THREE.Vector3(boxX - 0.08, 0.41, boxZ + 0.14)
  ]);
  addMesh(assemblies.lamp, new THREE.TubeGeometry(cable1, 28, 0.015, 10, false), wireMat);

  const cable2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(lampX + 0.14, 0.22, -0.06),
    new THREE.Vector3(lampX + 0.42, 0.12, -0.34),
    new THREE.Vector3(boxX - 0.32, 0.18, boxZ - 0.34),
    new THREE.Vector3(boxX - 0.08, 0.41, boxZ - 0.16)
  ]);
  addMesh(assemblies.lamp, new THREE.TubeGeometry(cable2, 28, 0.015, 10, false), wireMat);

  // Controles de UI y estado de la simulación
  const runBtn = document.querySelector('#run');
  const lampBtn = document.querySelector('#toggle-lamp');
  const waterBtn = document.querySelector('#toggle-water');
  const pressureBar = document.querySelector('#pressure-bar');
  const deltaPOut = document.querySelector('#delta-p');
  const statusEl = document.querySelector('#status');
  const range = document.querySelector('#explode-range');
  const explodeValue = document.querySelector('#explode-value');

  const explodeOffsets = {
    bird: [0, 0.55, 0.35],
    fluid: [0, 0.55, -0.68],
    stand: [0, -0.05, -0.42],
    cup: [-0.72, 0.18, 0.25],
    lamp: [0.68, 0.15, 0.22]
  };

  let explodeTarget = 0;
  let explodeAmount = 0;
  let running = true;
  let lampOn = false;
  let hasWater = true;
  let cycle = 0.15; // 0..1 del ciclo termodinámico
  let previousTime = null;

  function updateControlsUI() {
    runBtn.textContent = running ? 'Pausar ciclo' : 'Reanudar ciclo';
    runBtn.setAttribute('aria-pressed', String(running));
    lampBtn.textContent = lampOn ? 'Foco térmico: ON' : 'Foco térmico: OFF';
    lampBtn.setAttribute('aria-pressed', String(lampOn));
    waterBtn.textContent = hasWater ? 'Vaso con agua: SÍ' : 'Vaso vacío';
    waterBtn.setAttribute('aria-pressed', String(hasWater));
  }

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

  runBtn.addEventListener('click', () => {
    if (!running) setExploded(0);
    running = !running;
    updateControlsUI();
  });

  lampBtn.addEventListener('click', () => {
    lampOn = !lampOn;
    updateControlsUI();
  });

  waterBtn.addEventListener('click', () => {
    hasWater = !hasWater;
    waterMesh.visible = hasWater;
    waterSurface.visible = hasWater;
    if (!hasWater) {
      statusEl.textContent = 'Sin agua en el vaso: el fieltro se seca, cesa la evaporación y el pájaro se detiene.';
    }
    updateControlsUI();
  });

  document.querySelector('#closer').addEventListener('click', () => orbit.dollyIn(0.82));
  document.querySelector('#farther').addEventListener('click', () => orbit.dollyOut(0.82));
  document.querySelector('#reset').addEventListener('click', () => orbit.reset());

  parts.addEventListener('click', () => {
    for (const [name, group] of Object.entries(assemblies)) {
      group.traverse((piece) => {
        if (piece.isMesh) {
          piece.material = name === selectedPart ? highlight : piece.userData.material;
        }
      });
    }
  });

  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = viewport;
    if (!clientWidth || !clientHeight) return;
    camera.aspect = clientWidth / clientHeight;
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) / Math.min(1, camera.aspect))
    );
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
  }).observe(viewport);

  updateControlsUI();

  renderer.setAnimationLoop((time) => {
    const elapsed = previousTime === null ? 0 : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;

    // Interpolación suave del despiece
    if (explodeAmount !== explodeTarget) {
      explodeAmount = THREE.MathUtils.damp(explodeAmount, explodeTarget, 8, elapsed);
      if (Math.abs(explodeAmount - explodeTarget) < 0.001) explodeAmount = explodeTarget;
      for (const [name, group] of Object.entries(assemblies)) {
        const off = explodeOffsets[name];
        const basePos = name === 'bird' || name === 'fluid' ? [pivotX, pivotY, 0] : [0, 0, 0];
        group.position.set(
          basePos[0] + off[0] * explodeAmount,
          basePos[1] + off[1] * explodeAmount,
          basePos[2] + off[2] * explodeAmount
        );
      }
    }

    // Intensidad del foco térmico y posición del interruptor 3D
    const targetIntensity = lampOn ? 4.2 : 0;
    lampLight.intensity = THREE.MathUtils.damp(lampLight.intensity, targetIntensity, 8, elapsed);
    filamentMat.emissiveIntensity = THREE.MathUtils.damp(filamentMat.emissiveIntensity, lampOn ? 3.5 : 0.1, 8, elapsed);
    rocker.rotation.x = THREE.MathUtils.damp(rocker.rotation.x, lampOn ? 0.25 : -0.25, 12, elapsed);

    // Avance del ciclo termodinámico cuando está armado y corriendo
    if (running && explodeAmount === 0) {
      if (hasWater) {
        const rate = lampOn ? 0.185 : 0.095;
        cycle = (cycle + elapsed * rate) % 1;
      } else {
        // Si no hay agua, se drena suavemente y queda en reposo
        cycle = THREE.MathUtils.damp(cycle > 0.7 ? 0.04 : cycle, 0.04, 2.5, elapsed);
      }
    }

    // Cálculo de ángulo del pájaro (radianes positivos = inclinación hacia el vaso -X) y nivel de fluido
    let angleDeg = 14;
    let fluidLevel = 0.04;
    let showBubbles = false;
    let statusText = '';

    if (!hasWater) {
      angleDeg = 12;
      fluidLevel = 0.04;
      statusText = 'Sin agua en el vaso: sin evaporación no hay ΔP y el pájaro permanece en equilibrio.';
    } else if (cycle < 0.70) {
      // Fase 1: evaporación y ascenso del fluido
      const t = cycle / 0.70;
      const ease = t * t * (1.4 - 0.4 * t);
      fluidLevel = 0.05 + ease * 0.90;
      angleDeg = 12 + ease * 19; // sube centro de masa: 12° -> 31°
      statusText = lampOn
        ? 'Foco encendido: mayor gradiente térmico ΔP; el líquido asciende rápido por el capilar.'
        : 'Evaporación en el pico húmedo: la presión superior cae y el líquido sube al cuello.';
    } else if (cycle < 0.80) {
      // Fase 2: inclinación rápida hasta sumergir el pico en el agua
      const t = (cycle - 0.70) / 0.10;
      const smooth = t * t * (3 - 2 * t);
      fluidLevel = 0.95 - smooth * 0.15;
      angleDeg = 31 + smooth * 43; // 31° -> 74° (pico sumergido en y ≈ 1.26)
      statusText = 'Centro de masa superado: el pájaro se inclina para humedecer nuevamente el pico.';
    } else if (cycle < 0.88) {
      // Fase 3: igualación de presiones, drenaje y retorno
      const t = (cycle - 0.80) / 0.08;
      const smooth = t * t * (3 - 2 * t);
      fluidLevel = 0.80 * (1 - smooth) + 0.05;
      angleDeg = 74 * (1 - smooth) + 12 * smooth;
      showBubbles = true;
      statusText = 'Presiones igualadas: el vapor sube, el fluido regresa al bulbo inferior y el pico bebe.';
    } else {
      // Fase 4: oscilación pendular amortiguada al erguirse
      const t = (cycle - 0.88) / 0.12;
      const wobble = Math.sin(t * Math.PI * 3.5) * Math.exp(-t * 3.5) * 9;
      angleDeg = 12 - wobble;
      fluidLevel = 0.05;
      statusText = 'El pájaro se yergue oscilando e inicia un nuevo ciclo de evaporación.';
    }

    if (running && explodeAmount === 0) {
      statusEl.textContent = statusText;
    }

    const angleRad = THREE.MathUtils.degToRad(angleDeg);
    birdGlassGroup.rotation.z = angleRad;
    fluidGroup.rotation.z = angleRad;

    // Actualizar columna de fluido y volumen remanente en el bulbo inferior
    fluidColumn.scale.y = Math.max(0.03, fluidLevel * columnHeight);
    const bulbScale = 1 - fluidLevel * 0.28;
    lowerFluid.scale.setScalar(bulbScale);

    // Burbujas de igualación de presión
    bubbles.forEach((b, idx) => {
      b.visible = showBubbles && explodeAmount === 0;
      if (b.visible) {
        const p = ((time * 0.0022 + idx * 0.25) % 1);
        b.position.y = lowerBulbY + 0.12 + p * 0.95;
      }
    });

    // Partículas de evaporación subiendo desde la posición mundial actual de la cabeza/pico
    const headLocal = new THREE.Vector3(-0.24, upperBulbY + 0.06, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), angleRad);
    vaporGroup.position.set(
      assemblies.bird.position.x + headLocal.x,
      assemblies.bird.position.y + headLocal.y,
      assemblies.bird.position.z
    );
    const showVapor = hasWater && running && explodeAmount === 0 && cycle < 0.72;
    vaporDots.forEach((dot) => {
      dot.visible = showVapor;
      if (showVapor) {
        const p = (time * 0.00045 + dot.userData.phase) % 1;
        dot.position.set(
          Math.sin(p * Math.PI * 2 + dot.userData.phase * 6) * 0.06,
          p * 0.42,
          Math.cos(dot.userData.phase * 8) * 0.04
        );
        dot.material.opacity = Math.sin(p * Math.PI) * 0.45;
      }
    });

    // Telemetría de presión
    const dpRatio = hasWater ? Math.max(0, Math.min(1, fluidLevel)) : 0;
    pressureBar.value = dpRatio;
    deltaPOut.textContent = `${Math.round(dpRatio * 100)}%`;

    renderer.render(scene, camera);
  });
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch {
  document.querySelector('#fallback').hidden = false;
  document.querySelectorAll('.controls button, #run, #toggle-lamp, #toggle-water, #explode-range, #assemble, #explode')
    .forEach((control) => { control.disabled = true; });
  document.querySelector('#status').textContent = 'Modelo 3D no disponible en este navegador.';
}
if (renderer) mountModel(renderer);
