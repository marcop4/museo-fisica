import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { equilibriumHeight, lampBrightness, stepHeat, stepRing } from './physics.js';
import { GUIDE_STEPS } from './guide.js';
import './style.css';

const descriptions = {
  core: 'Cilindro negro vertical con collares metálicos en la base. Guía el campo magnético de la bobina hacia arriba y sirve de eje por donde sube el anillo.',
  coil: 'Embobinado de alambre de cobre apoyado en un soporte transparente. Se conecta a la red doméstica y produce el campo magnético variable.',
  ring: 'Aro de muchas vueltas de alambre unido a un foco pequeño. No está enchufado: su corriente aparece por inducción.',
  board: 'Tablero rojizo que sostiene el montaje y donde descansa el anillo cuando la bobina está apagada.',
  cabinet: 'Mueble de la vitrina con el rótulo «Anillo de Thomson» y el botón azul de accionamiento.'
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
  description.textContent = descriptions[selectedPart] ?? 'Elige una pieza para conocer su función en el experimento.';
});

// Medidas de la escena, tomadas a ojo de la fotografía (1 unidad ≈ 100 px).
const RING_RADIUS = 1.08;
const RING_REST_Y = 0.1;
const RING_TRAVEL = 3.9;

function mountModel(renderer) {
  const viewport = document.querySelector('#scene');
  viewport.append(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0908);
  scene.fog = new THREE.Fog(0x0b0908, 24, 48);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  camera.position.set(0.8, 7.2, 16);

  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, 1.7, 0);
  orbit.enablePan = false;
  orbit.minDistance = 6;
  orbit.maxDistance = 22;
  orbit.maxPolarAngle = Math.PI * 0.52;
  orbit.update();
  orbit.saveState();

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x3b302a, 1.85));
  const key = new THREE.DirectionalLight(0xffe6c7, 2.5);
  key.position.set(3.5, 7, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x93d4cc, 1.2);
  fill.position.set(-4.5, 3.2, -3.5);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 1.6);
  rim.position.set(5, 4, -6);
  scene.add(rim);

  const mat = (color, roughness = 0.5, metalness = 0.05) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mahogany = mat(0x5e1f1a, 0.28);
  const cabinetGray = mat(0xbfc0bc, 0.6);
  const trim = mat(0xe8e6e0, 0.45);
  const blackTube = mat(0x34373f, 0.2, 0.45);
  const steel = mat(0xb9bec4, 0.26, 0.75);
  const copperCoil = mat(0x7a3426, 0.42, 0.45);
  const copperRing = mat(0x93382a, 0.4, 0.5);
  const tie = mat(0xc98a5c, 0.4, 0.4);
  const darkMetal = mat(0x2b2b2d, 0.5, 0.45);
  const buttonBlue = new THREE.MeshStandardMaterial({ color: 0x1673c4, emissive: 0x06315c, roughness: 0.3 });
  const acrylic = new THREE.MeshPhysicalMaterial({
    color: 0xd5ecee, transparent: true, opacity: 0.38, roughness: 0.1, depthWrite: false
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xeef6f4, transparent: true, opacity: 0.3, roughness: 0.06, depthWrite: false
  });
  const filamentMat = new THREE.MeshStandardMaterial({ color: 0x6b5a48, emissive: 0xffa53a, emissiveIntensity: 0 });
  const highlight = new THREE.MeshStandardMaterial({ color: 0xffcf69, emissive: 0x8a5610, emissiveIntensity: 0.65 });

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
  const cylinder = (parent, radius, height, material, y, x = 0, z = 0) =>
    addMesh(parent, new THREE.CylinderGeometry(radius, radius, height, 48), material, [x, y, z]);
  const box = (parent, size, material, pos, rot) =>
    addMesh(parent, new THREE.BoxGeometry(...size), material, pos, rot);

  // Mueble: cubierta gris, frente con rótulo y botón azul
  const { cabinet, board, coil, core, ring } = assemblies;
  box(cabinet, [9.4, 0.12, 6.1], cabinetGray, [0, -0.24, 0.2]);
  box(cabinet, [9.4, 1.7, 5.9], cabinetGray, [0, -1.15, 0.1]);
  box(cabinet, [9.6, 0.1, 0.14], trim, [0, -0.2, 3.25]);
  box(cabinet, [9.6, 0.12, 0.14], trim, [0, -1.96, 3.1]);
  box(cabinet, [7.6, 0.09, 0.22], trim, [0, -0.13, -2.65]);

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 512;
  labelCanvas.height = 64;
  const pen = labelCanvas.getContext('2d');
  pen.fillStyle = '#e9e4d2';
  pen.fillRect(0, 0, 512, 64);
  pen.fillStyle = '#23201c';
  pen.font = '38px "Comic Sans MS", cursive';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('Anillo de Thomson', 256, 34);
  const labelTexture = new THREE.CanvasTexture(labelCanvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  addMesh(cabinet, new THREE.PlaneGeometry(2.4, 0.3), new THREE.MeshStandardMaterial({ map: labelTexture }), [0, -0.62, 3.06]);

  addMesh(cabinet, new THREE.CylinderGeometry(0.3, 0.3, 0.08, 40), steel, [3.5, -1.2, 3.08], [Math.PI / 2, 0, 0]);
  const pushButton = addMesh(cabinet, new THREE.CylinderGeometry(0.23, 0.23, 0.1, 40), buttonBlue, [3.5, -1.2, 3.14], [Math.PI / 2, 0, 0]);

  // Tablero
  box(board, [7.4, 0.18, 4.3], mahogany, [0, -0.09, 0]);
  for (const x of [-3.5, 3.5]) {
    for (const z of [-1.95, 1.95]) cylinder(board, 0.06, 0.03, darkMetal, 0.01, x, z);
  }

  // Soporte transparente y bobina
  for (let i = 0; i < 3; i++) {
    const angle = (i * 2 * Math.PI) / 3 + Math.PI / 2;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    box(coil, [0.34, 0.46, 0.1], acrylic, [x * 0.42, 0.23, z * 0.42], [0, -angle, 0]);
    box(coil, [0.5, 0.06, 0.13], darkMetal, [x * 0.55, 0.03, z * 0.55], [0, -angle, 0]);
  }
  cylinder(coil, 0.68, 0.1, acrylic, 0.5);
  cylinder(coil, 0.52, 0.66, copperCoil, 0.88);
  for (let i = 0; i < 12; i++) {
    addMesh(coil, new THREE.TorusGeometry(0.515, 0.028, 8, 64), copperCoil, [0, 0.58 + i * 0.054, 0], [Math.PI / 2, 0, 0]);
  }

  // Núcleo cilíndrico con collares y tapa
  cylinder(core, 0.4, 0.14, blackTube, 1.28);
  cylinder(core, 0.45, 0.14, steel, 1.42);
  cylinder(core, 0.45, 0.14, steel, 1.59);
  cylinder(core, 0.35, 2.95, blackTube, 3.1);
  cylinder(core, 0.39, 0.34, blackTube, 4.72);
  cylinder(core, 0.045, 0.08, steel, 4.72, 0.4);

  // Anillo: vueltas de alambre, amarras y foco. Una versión cerrada y otra cortada.
  function windings(arc) {
    const group = new THREE.Group();
    for (const [radial, up] of [[0, 0.035], [0.055, 0], [-0.055, 0], [0, -0.035]]) {
      addMesh(group, new THREE.TorusGeometry(RING_RADIUS + radial, 0.036, 8, 96, arc), copperRing, [0, up, 0], [Math.PI / 2, 0, 0]);
    }
    for (let a = 0.1; a < arc; a += Math.PI / 14) {
      addMesh(group, new THREE.TorusGeometry(0.09, 0.011, 6, 20), tie,
        [Math.cos(a) * RING_RADIUS, 0, Math.sin(a) * RING_RADIUS], [0, -a, 0]);
    }
    ring.add(group);
    return group;
  }
  const closedRing = windings(Math.PI * 2);
  const cutRing = windings(Math.PI * 1.8);
  cutRing.rotation.y = -Math.PI * 0.2; // deja el corte a la vista, delante
  cutRing.visible = false;

  const lampAngle = Math.PI * 0.82;
  const lampX = Math.cos(lampAngle) * (RING_RADIUS + 0.22);
  const lampZ = Math.sin(lampAngle) * (RING_RADIUS + 0.22);
  box(ring, [0.34, 0.16, 0.22], steel, [lampX, 0, lampZ], [0, -lampAngle, 0]);
  const bulbPos = [lampX - 0.28, 0, lampZ + 0.12];
  addMesh(ring, new THREE.SphereGeometry(0.14, 24, 18), glass, bulbPos);
  addMesh(ring, new THREE.TorusGeometry(0.05, 0.012, 8, 20), filamentMat, bulbPos);
  const lampLight = new THREE.PointLight(0xffa53a, 0, 5, 1.6);
  lampLight.position.set(bulbPos[0], 0.2, bulbPos[2]);
  ring.add(lampLight);

  // Corriente inducida: puntos que van y vienen por el anillo (corriente alterna)
  const chargeMat = new THREE.MeshBasicMaterial({ color: 0xffe08a });
  const charges = Array.from({ length: 14 }, () => addMesh(ring, new THREE.SphereGeometry(0.045, 10, 8), chargeMat));
  copperRing.emissive.setHex(0xff3b12);
  copperRing.emissiveIntensity = 0;

  // Líneas de campo: lazos que salen por arriba del núcleo y regresan por fuera
  const field = new THREE.Group();
  scene.add(field);
  const fieldMat = new THREE.MeshBasicMaterial({ color: 0x80d7c3, transparent: true, opacity: 0.3, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    for (const reach of [1.5, 2.4]) {
      const curve = new THREE.CatmullRomCurve3(
        [[0.2, 0.9], [0.25, 3.8], [reach * 0.55, 5.2], [reach, 3.0], [reach * 0.8, 0.7]]
          .map(([r, y]) => new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r)),
        true
      );
      field.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.011, 6, true), fieldMat));
    }
  }

  const ui = Object.fromEntries(
    ['power', 'toggle-ring', 'toggle-field', 'intensity', 'intensity-value', 'height-value', 'height-bar',
      'light-value', 'light-bar', 'heat-value', 'heat-bar', 'status', 'explode-range', 'explode-value',
      'power-stage', 'guide-step', 'guide-text', 'guide-next']
      .map((id) => [id, document.getElementById(id)])
  );

  const state = { power: false, closed: true, intensity: 1 };
  let showField = true;
  let motion = { height: 0, velocity: 0 };
  let explodeTarget = 0;
  let explodeAmount = 0;
  let previousTime = null;
  let heat = 0;
  let guideIndex = 0;
  let guideSolved = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const explodeOffsets = {
    core: [0, 0.9, 0],
    coil: [0, 0.4, 0],
    ring: [-2.6, 0.5, 0.9],
    board: [0, 0, 0],
    cabinet: [0, -0.8, 0]
  };

  function statusText() {
    if (!state.power) return 'Bobina apagada: el anillo descansa sobre el tablero.';
    if (!state.closed) return 'Anillo cortado: no circula corriente inducida, así que no hay fuerza ni luz.';
    if (equilibriumHeight(state) === 0) return 'Hay corriente inducida y el foco brilla, pero la fuerza no supera el peso del anillo.';
    return 'La repulsión supera el peso: el anillo salta y flota. Al alejarse de la bobina, el foco se atenúa.';
  }

  function showGuide() {
    const step = GUIDE_STEPS[guideIndex];
    const last = guideIndex === GUIDE_STEPS.length - 1;
    ui['guide-step'].textContent = guideSolved
      ? `✓ Reto ${guideIndex + 1} de ${GUIDE_STEPS.length} logrado`
      : `Reto ${guideIndex + 1} de ${GUIDE_STEPS.length}`;
    const needsPower = !guideSolved && guideIndex > 0 && !state.power;
    ui['guide-text'].textContent = guideSolved
      ? step.learned
      : `${needsPower ? 'Primero enciende la bobina. ' : ''}${step.task}`;
    for (const id of ['power', 'power-stage', 'intensity', 'toggle-ring']) {
      ui[id].classList.toggle('guide-target', !guideSolved && (needsPower ? id.startsWith('power') : step.targets.includes(id)));
    }
    ui['guide-next'].classList.toggle('guide-target', guideSolved);
    ui['guide-next'].hidden = !guideSolved;
    ui['guide-next'].textContent = last ? 'Repetir retos' : 'Siguiente reto';
  }

  function updateControlsUI() {
    ui.power.textContent = state.power ? 'Apagar bobina' : 'Encender bobina';
    ui.power.setAttribute('aria-pressed', String(state.power));
    ui['power-stage'].textContent = ui.power.textContent;
    ui['power-stage'].setAttribute('aria-pressed', String(state.power));
    ui['toggle-ring'].textContent = state.closed ? 'Anillo: cerrado' : 'Anillo: cortado';
    ui['toggle-ring'].setAttribute('aria-pressed', String(state.closed));
    ui['toggle-field'].textContent = showField ? 'Campo: visible' : 'Campo: oculto';
    ui['toggle-field'].setAttribute('aria-pressed', String(showField));
    ui['intensity-value'].textContent = `${Math.round(state.intensity * 100)}%`;
    ui.status.textContent = statusText();
    closedRing.visible = state.closed;
    cutRing.visible = !state.closed;
    showGuide();
  }

  function setExploded(percent) {
    ui['explode-range'].value = percent;
    explodeTarget = percent / 100;
    ui['explode-value'].textContent = percent === 0 ? '0% (Armado)' : percent === 100 ? '100% (Despiezado)' : `${percent}%`;
    if (percent > 0) {
      state.power = false;
      motion = { height: 0, velocity: 0 };
      updateControlsUI();
    }
  }

  function togglePower() {
    if (!state.power) setExploded(0);
    state.power = !state.power;
    updateControlsUI();
  }

  ui.power.addEventListener('click', togglePower);
  ui['power-stage'].addEventListener('click', togglePower);
  ui['guide-next'].addEventListener('click', () => {
    guideIndex = (guideIndex + 1) % GUIDE_STEPS.length;
    guideSolved = false;
    if (guideIndex === 0) {
      Object.assign(state, { power: false, closed: true, intensity: 1 });
      ui.intensity.value = 100;
    }
    updateControlsUI();
  });
  ui['toggle-ring'].addEventListener('click', () => {
    state.closed = !state.closed;
    updateControlsUI();
  });
  ui['toggle-field'].addEventListener('click', () => {
    showField = !showField;
    updateControlsUI();
  });
  ui.intensity.addEventListener('input', () => {
    state.intensity = Number(ui.intensity.value) / 100;
    updateControlsUI();
  });
  ui['explode-range'].addEventListener('input', () => setExploded(Number(ui['explode-range'].value)));
  document.querySelector('#assemble').addEventListener('click', () => setExploded(0));
  document.querySelector('#explode').addEventListener('click', () => setExploded(100));
  document.querySelector('#closer').addEventListener('click', () => orbit.dollyIn(0.82));
  document.querySelector('#farther').addEventListener('click', () => orbit.dollyOut(0.82));
  document.querySelector('#reset').addEventListener('click', () => orbit.reset());

  // Tocar el botón azul del modelo también energiza la bobina. La zona sensible es
  // más amplia que el botón dibujado para que se pueda acertar con el dedo.
  const hitArea = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshBasicMaterial());
  hitArea.visible = false;
  pushButton.add(hitArea);

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerStart = null;
  let lastPress = -Infinity;
  const overButton = (event) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(hitArea).length > 0;
  };
  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerStart = [event.clientX, event.clientY];
  });
  renderer.domElement.addEventListener('pointermove', (event) => {
    renderer.domElement.style.cursor = overButton(event) ? 'pointer' : '';
  });
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!pointerStart || Math.hypot(event.clientX - pointerStart[0], event.clientY - pointerStart[1]) > 12) return;
    // Un doble clic cuenta como una sola pulsación; si no, enciende y apaga al instante.
    if (!overButton(event) || event.timeStamp - lastPress < 500) return;
    lastPress = event.timeStamp;
    togglePower();
  });

  parts.addEventListener('click', () => {
    for (const [name, group] of Object.entries(assemblies)) {
      group.traverse((piece) => {
        if (piece.isMesh) piece.material = name === selectedPart ? highlight : piece.userData.material;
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

    explodeAmount = THREE.MathUtils.damp(explodeAmount, explodeTarget, 8, elapsed);
    if (Math.abs(explodeAmount - explodeTarget) < 0.001) explodeAmount = explodeTarget;

    const target = equilibriumHeight(state);
    motion = reducedMotion.matches
      ? { height: target, velocity: 0 }
      : stepRing(motion, target, state.power, elapsed);

    for (const [name, group] of Object.entries(assemblies)) {
      group.position.set(...explodeOffsets[name].map((value) => value * explodeAmount));
    }
    ring.position.y += RING_REST_Y + motion.height * RING_TRAVEL;

    const light = lampBrightness(state, motion.height);
    filamentMat.emissiveIntensity = light * 5;
    lampLight.intensity = light * 6;
    pushButton.position.z = state.power ? 3.1 : 3.14;

    heat = stepHeat(heat, light, elapsed);
    copperRing.emissiveIntensity = heat * 0.55;

    const swing = reducedMotion.matches ? 0 : Math.sin(time * 0.006) * 0.22;
    charges.forEach((charge, index) => {
      const angle = (index / charges.length) * Math.PI * 2 + swing;
      charge.visible = light > 0 && explodeAmount === 0;
      charge.position.set(Math.cos(angle) * RING_RADIUS, 0.09, Math.sin(angle) * RING_RADIUS);
      charge.scale.setScalar(0.5 + light * 0.7);
    });

    if (!guideSolved && GUIDE_STEPS[guideIndex].done(state, motion.height)) {
      guideSolved = true;
      showGuide();
    }

    // El campo alterno "late"; se exagera la lentitud para que sea visible
    field.visible = showField && state.power && explodeAmount === 0;
    const pulse = reducedMotion.matches ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(time * 0.006));
    fieldMat.opacity = 0.34 * state.intensity * pulse;

    ui['height-value'].textContent = `${Math.round(motion.height * 100)}%`;
    ui['height-bar'].value = motion.height;
    ui['light-value'].textContent = `${Math.round(light * 100)}%`;
    ui['light-bar'].value = light;
    ui['heat-value'].textContent = `${Math.round(heat * 100)}%`;
    ui['heat-bar'].value = heat;

    orbit.update();
    renderer.render(scene, camera);
  });
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch {
  document.querySelector('#fallback').hidden = false;
  document.querySelectorAll('.model-exhibit input, .controls button, .lab-buttons button, .model-actions button, .stage-power')
    .forEach((control) => { control.disabled = true; });
  document.querySelector('#status').textContent = 'Modelo 3D no disponible en este navegador.';
}
if (renderer) mountModel(renderer);
