import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const descriptions = {
  discs: 'Los discos aislantes giran en sentidos opuestos. Sus sectores metálicos transportan las cargas separadas por inducción.',
  neutralizers: 'Las escobillas conectadas por cada barra permiten redistribuir la carga entre sectores opuestos.',
  collectors: 'Los peines recogen la carga de los discos y la llevan a las botellas de Leyden y a los electrodos.',
  jars: 'Las botellas de Leyden son condensadores. Almacenan carga y energía para la descarga.',
  electrodes: 'La chispa aparece entre las esferas cuando el campo eléctrico permite que el aire conduzca durante un instante.',
  drive: 'La manivela y la transmisión convierten el movimiento de la mano en el giro opuesto de los discos.'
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
  description.textContent = descriptions[selectedPart] ?? 'Elige una pieza para conocer su función en el ciclo de carga y descarga.';
});

function mountModel(renderer) {
  const viewport = document.querySelector('#scene');
  viewport.append(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e0c0b);
  scene.fog = new THREE.Fog(0x0e0c0b, 13, 23);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  camera.position.set(4.5, 3.6, 8.2);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, 1.47, 0);
  orbit.enablePan = false;
  orbit.minDistance = 3.5;
  orbit.maxDistance = 14;
  orbit.maxPolarAngle = Math.PI * 0.52;
  orbit.update();
  orbit.saveState();

  scene.add(new THREE.HemisphereLight(0xffecd0, 0x51425b, 2.1));
  const key = new THREE.DirectionalLight(0xffe4be, 3);
  key.position.set(4, 8, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xaad7ff, 1.8);
  fill.position.set(-4, 3, -5);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshStandardMaterial({ color: 0x5b5148, roughness: 1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.15;
  scene.add(floor);

  const brass = new THREE.MeshStandardMaterial({ color: 0xb88838, metalness: 0.55, roughness: 0.27 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc2d4e1, metalness: 0.52, roughness: 0.25 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x313235, metalness: 0.4, roughness: 0.5 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x482b20, roughness: 0.52 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x292323, roughness: 0.85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x73b7b7, transparent: true, opacity: 0.33, roughness: 0.3, depthWrite: false });
  const acrylic = new THREE.MeshStandardMaterial({ color: 0x6babb2, transparent: true, opacity: 0.38, roughness: 0.36, depthWrite: false });
  const highlight = new THREE.MeshStandardMaterial({ color: 0xffcf69, emissive: 0x895610, emissiveIntensity: 0.65 });
  const assemblies = {};
  for (const name of Object.keys(descriptions)) {
    assemblies[name] = new THREE.Group();
    scene.add(assemblies[name]);
  }

  function mesh(parent, geometry, material, position) {
    const piece = new THREE.Mesh(geometry, material);
    piece.position.set(...position);
    piece.userData.material = material;
    parent.add(piece);
    return piece;
  }

  function rod(parent, start, end, radius, material) {
    const direction = new THREE.Vector3(...end).sub(new THREE.Vector3(...start));
    const midpoint = new THREE.Vector3(...start).addScaledVector(direction, 0.5);
    const piece = mesh(parent, new THREE.CylinderGeometry(radius, radius, direction.length(), 18), material, midpoint.toArray());
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return piece;
  }

  for (const z of [-0.72, 0.72]) {
    mesh(scene, new THREE.BoxGeometry(3.8, 0.19, 0.29), wood, [0, 0.19, z]);
  }
  for (const side of [-1, 1]) {
    mesh(scene, new THREE.BoxGeometry(0.29, 0.19, 1.19), wood, [side * 1.75, 0.19, 0]);
    for (const z of [-0.72, 0.72]) {
      mesh(scene, new THREE.BoxGeometry(0.30, 0.28, 0.30), wood, [side * 1.60, 0, z]);
    }
    for (const z of [-0.58, 0.53]) {
      rod(scene, [side * 0.39, 0.27, z], [side * 0.105, 1.70, z], 0.037, iron);
    }
  }
  for (const z of [-0.58, 0.53]) {
    rod(scene, [-0.105, 1.70, z], [0.105, 1.70, z], 0.037, iron);
  }
  rod(scene, [0, 1.73, -0.72], [0, 1.73, 0.47], 0.065, steel);

  const sectorGeometry = new THREE.CapsuleGeometry(0.048, 0.26, 5, 10);
  sectorGeometry.scale(1, 1, 0.22);
  const discs = [-0.16, 0.16].map((z) => {
    const disc = new THREE.Group();
    disc.position.set(0, 1.73, z);
    assemblies.discs.add(disc);
    mesh(disc, new THREE.CylinderGeometry(1.05, 1.05, 0.045, 72), acrylic, [0, 0, 0]).rotation.x = Math.PI / 2;
    mesh(disc, new THREE.CylinderGeometry(0.16, 0.16, 0.13, 28), brass, [0, 0, 0]).rotation.x = Math.PI / 2;
    for (let i = 0; i < 20; i++) {
      const angle = i * Math.PI / 10;
      const sector = mesh(disc, sectorGeometry, z > 0 ? steel : brass,
        [Math.cos(angle) * 0.85, Math.sin(angle) * 0.85, Math.sign(z) * 0.033]);
      sector.rotation.z = angle - Math.PI / 2;
    }
    return disc;
  });

  for (const side of [-1, 1]) {
    const z = side * 0.30;
    rod(assemblies.neutralizers, [-0.62, 1.73 + 0.60 * side, z], [0.62, 1.73 - 0.60 * side, z], 0.026, brass);
    for (const x of [-1, 1]) {
      rod(assemblies.neutralizers, [x * 0.62, 1.73 - x * side * 0.60, z], [x * 0.62, 1.73 - x * side * 0.60, side * 0.21], 0.017, steel);
    }
    const x = side * 1.36;
    mesh(assemblies.jars, new THREE.CylinderGeometry(0.18, 0.18, 0.53, 36), glass, [x, 0.55, 0.48]);
    mesh(assemblies.jars, new THREE.CylinderGeometry(0.16, 0.16, 0.29, 32), steel, [x, 0.42, 0.48]);
    mesh(assemblies.jars, new THREE.CylinderGeometry(0.19, 0.19, 0.07, 32), brass, [x, 0.82, 0.48]);
    rod(assemblies.collectors, [x, 0.85, 0.48], [x, 1.73, 0], 0.032, brass);
    rod(assemblies.collectors, [x, 1.73, -0.27], [x, 1.73, 0.27], 0.035, brass);
    for (const z of [-0.23, -0.08, 0.08, 0.23]) {
      rod(assemblies.collectors, [x, 1.73, z], [side * 1.09, 1.73, z], 0.014, steel);
    }
    rod(assemblies.electrodes, [x, 1.73, 0], [side * 0.28, 2.78, 0.48], 0.035, brass);
    mesh(assemblies.electrodes, new THREE.SphereGeometry(0.115, 24, 16), steel, [side * 0.28, 2.78, 0.48]);
  }

  const crank = new THREE.Group();
  crank.position.set(0, 0.57, 0.63);
  assemblies.drive.add(crank);
  rod(crank, [0, 0, -0.97], [0, 0, 0.25], 0.045, brass);
  rod(crank, [0, 0, 0.25], [0.24, 0, 0.25], 0.047, brass);
  rod(crank, [0.24, 0, 0.25], [0.24, 0, 0.46], 0.066, wood);
  for (const z of [-0.37, 0.34]) {
    mesh(assemblies.drive, new THREE.CylinderGeometry(0.23, 0.23, 0.07, 32), brass, [0, 0.57, z]).rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      rod(assemblies.drive, [side * 0.21, 0.59, z], [side * Math.sign(z) * 0.10, 1.73, z], 0.022, rubber);
    }
  }

  const spark = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      [-0.17, 2.78, 0.48], [-0.09, 2.82, 0.50], [-0.04, 2.76, 0.49],
      [0.04, 2.81, 0.48], [0.11, 2.76, 0.47], [0.17, 2.78, 0.48]
    ].map((point) => new THREE.Vector3(...point))),
    new THREE.LineBasicMaterial({ color: 0xd8edff })
  );
  spark.visible = false;
  scene.add(spark);

  const run = document.querySelector('#run');
  const progress = document.querySelector('#charge');
  const status = document.querySelector('#status');
  const range = document.querySelector('#explode-range');
  const explodeValue = document.querySelector('#explode-value');
  const explodeOffsets = {
    discs: [[0, 0.2, -0.78], [0, 0.42, 0.76]],
    neutralizers: [-0.35, 0.72, 0.92],
    collectors: [0, 0.35, -1.16],
    jars: [1.05, -0.08, 0.62],
    electrodes: [0.46, 0.66, -0.46],
    drive: [-0.94, 0.02, 0.8]
  };
  const discPositions = discs.map((disc) => disc.position.clone());
  let explodeTarget = 0;
  let explodeAmount = 0;
  let running = false;
  let charge = 0;
  let flash = 0;
  let previousTime = null;
  function setRunning(value) {
    running = value;
    run.textContent = running ? 'Pausar discos' : 'Girar discos';
    run.setAttribute('aria-pressed', String(running));
    flash = 0;
    status.textContent = running ? 'Acumulando carga simulada.' : 'Simulación en pausa.';
  }
  function setExploded(percent) {
    range.value = percent;
    explodeTarget = percent / 100;
    explodeValue.textContent = percent === 0 ? '0% (Armado)' : percent === 100 ? '100% (Despiezado)' : percent + '%';
    if (percent > 0 && running) setRunning(false);
  }
  range.addEventListener('input', () => setExploded(Number(range.value)));
  document.querySelector('#assemble').addEventListener('click', () => setExploded(0));
  document.querySelector('#explode').addEventListener('click', () => setExploded(100));
  run.addEventListener('click', () => {
    if (!running) setExploded(0);
    setRunning(!running);
  });
  document.querySelector('#closer').addEventListener('click', () => orbit.dollyIn(0.82));
  document.querySelector('#farther').addEventListener('click', () => orbit.dollyOut(0.82));
  document.querySelector('#reset').addEventListener('click', () => orbit.reset());
  parts.addEventListener('click', () => {
    for (const [name, group] of Object.entries(assemblies)) {
      group.traverse((piece) => {
        if (piece.isMesh) piece.material = name === selectedPart ? highlight : piece.userData.material;
      });
    }
  });

  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = viewport;
    camera.aspect = clientWidth / clientHeight;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(18)) / Math.min(1, camera.aspect)));
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
  }).observe(viewport);

  renderer.setAnimationLoop((time) => {
    const elapsed = previousTime === null ? 0 : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;
    if (explodeAmount !== explodeTarget) {
      explodeAmount = THREE.MathUtils.damp(explodeAmount, explodeTarget, 8, elapsed);
      if (Math.abs(explodeAmount - explodeTarget) < 0.001) explodeAmount = explodeTarget;
      for (const [name, group] of Object.entries(assemblies)) {
        if (name === 'discs') continue;
        group.position.set(...explodeOffsets[name]).multiplyScalar(explodeAmount);
      }
      discs.forEach((disc, index) => {
        disc.position.set(...explodeOffsets.discs[index]).multiplyScalar(explodeAmount).add(discPositions[index]);
      });
    }
    if (running && explodeAmount === 0) {
      discs[0].rotation.z += elapsed * 2.7;
      discs[1].rotation.z -= elapsed * 2.7;
      crank.rotation.z -= elapsed * 2;
      if (flash > 0) {
        flash = Math.max(0, flash - elapsed);
        if (flash === 0) status.textContent = 'Acumulando carga simulada.';
      } else {
        charge += elapsed / 3.2;
        if (charge >= 1) {
          charge = 0;
          flash = 0.25;
          status.textContent = 'Descarga simulada entre los electrodos.';
        }
        progress.value = charge;
      }
    }
    spark.visible = flash > 0;
    renderer.render(scene, camera);
  });
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch {
  document.querySelector('#fallback').hidden = false;
  document.querySelectorAll('.controls button, #run, #explode-range, #assemble, #explode')
    .forEach((control) => { control.disabled = true; });
  document.querySelector('#status').textContent = 'Modelo 3D no disponible en este navegador.';
}
if (renderer) mountModel(renderer);
