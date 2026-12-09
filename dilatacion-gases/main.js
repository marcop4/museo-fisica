import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const REFERENCE_C = 20;
const REFERENCE_K = REFERENCE_C + 273.15;
const descriptions = {
  reservoir: 'Bulbo esférico de vidrio que encierra el aire del experimento. Es la pieza más visible de la maqueta real y actúa como depósito del gas que se calienta.',
  connection: 'Mangueras flexibles y uniones herméticas que comunican el bulbo con el tubo de medición sin permitir que el aire escape.',
  capillary: 'Tubo capilar horizontal montado sobre una regla graduada. Su pequeño diámetro transforma una expansión de volumen en un desplazamiento fácil de observar.',
  indicator: 'Pequeña gota de líquido coloreado dentro del capilar. Avanza cuando el aire se calienta y retrocede cuando se enfría.'
};

const $ = (selector) => document.querySelector(selector);
const temperatureInput = $('#temperature');
const temperatureValue = $('#temperature-value');
const kelvinValue = $('#kelvin-value');
const volumeRatioValue = $('#volume-ratio');
const indicatorPositionValue = $('#indicator-position');
const formulaReadout = $('#formula-readout');
const explodeInput = $('#explode-range');
const explodeValue = $('#explode-value');
const parts = $('#parts');
const partTitle = $('#part-title');
const partDescription = $('#part-description');

let targetTemperature = REFERENCE_C;
let displayedTemperature = REFERENCE_C;
let explodeAmount = 0;
let modelApi = null;

const formatDecimal = (value, digits = 1) => value.toLocaleString('es-PE', {
  minimumFractionDigits: digits,
  maximumFractionDigits: digits
});

function updateReadouts() {
  const kelvin = displayedTemperature + 273.15;
  const ratio = kelvin / REFERENCE_K;
  const positionCm = 10 + (ratio - 1) * 150;
  temperatureValue.textContent = `${Math.round(targetTemperature)} °C`;
  kelvinValue.textContent = `${formatDecimal(kelvin, 2)} K`;
  volumeRatioValue.textContent = `${formatDecimal(ratio, 3)}×`;
  indicatorPositionValue.textContent = `${formatDecimal(positionCm, 1)} cm`;
  formulaReadout.textContent = `V₂ = V₁ × ${formatDecimal(kelvin, 2)} / ${formatDecimal(REFERENCE_K, 2)}`;
}

function setTemperature(value) {
  targetTemperature = THREE.MathUtils.clamp(Number(value), 0, 100);
  temperatureInput.value = String(targetTemperature);
  temperatureValue.textContent = `${Math.round(targetTemperature)} °C`;
  document.querySelectorAll('[data-temperature]').forEach((button) => {
    button.classList.toggle('active', Number(button.dataset.temperature) === targetTemperature);
  });
}

temperatureInput.addEventListener('input', (event) => setTemperature(event.target.value));
document.querySelectorAll('[data-temperature]').forEach((button) => {
  button.addEventListener('click', () => setTemperature(button.dataset.temperature));
});

parts.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-part]');
  if (!button) return;
  const selectedPart = button.dataset.part;
  parts.querySelectorAll('button').forEach((option) => {
    option.setAttribute('aria-pressed', String(option === button));
  });
  partTitle.textContent = selectedPart ? button.textContent : 'Ensamble completo';
  partDescription.textContent = descriptions[selectedPart] ?? 'Selecciona una pieza para conocer su función en el experimento.';
  modelApi?.selectPart(selectedPart);
});

function setExplode(value) {
  explodeAmount = THREE.MathUtils.clamp(Number(value) / 100, 0, 1);
  explodeInput.value = String(Math.round(explodeAmount * 100));
  explodeValue.textContent = explodeAmount === 0 ? '0% · Armado' : `${Math.round(explodeAmount * 100)}% · Despiece`;
}

explodeInput.addEventListener('input', (event) => setExplode(event.target.value));
$('#assemble').addEventListener('click', () => setExplode(0));
$('#explode').addEventListener('click', () => setExplode(100));

function mountModel(renderer) {
  const viewport = $('#scene');
  viewport.prepend(renderer.domElement);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0908);
  scene.fog = new THREE.Fog(0x0b0908, 13, 27);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(4.8, 4.3, 9.8);

  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, 0.85, 0);
  orbit.enablePan = false;
  orbit.minDistance = 5;
  orbit.maxDistance = 15;
  orbit.maxPolarAngle = Math.PI * 0.52;
  orbit.update();
  orbit.saveState();

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x27211d, 1.75));
  const key = new THREE.DirectionalLight(0xffe0b9, 3.2);
  key.position.set(3, 7, 5);
  key.castShadow = true;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x72aeca, 1.25);
  fill.position.set(-5, 3, -4);
  scene.add(fill);

  const materials = {
    mahogany: new THREE.MeshStandardMaterial({ color: 0x5a211a, roughness: 0.46, metalness: 0.04 }),
    edgeWood: new THREE.MeshStandardMaterial({ color: 0x2e1511, roughness: 0.68 }),
    ruler: new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.58 }),
    ink: new THREE.MeshStandardMaterial({ color: 0x171716, roughness: 0.78 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9ea5a8, metalness: 0.78, roughness: 0.27 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x242424, metalness: 0.62, roughness: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xcce7e9, transparent: true, opacity: 0.23, roughness: 0.06, transmission: 0.36, thickness: 0.08, depthWrite: false }),
    tubeGlass: new THREE.MeshPhysicalMaterial({ color: 0xc7e6e9, transparent: true, opacity: 0.42, roughness: 0.04, transmission: 0.3, depthWrite: false }),
    hose: new THREE.MeshStandardMaterial({ color: 0x63a7a0, roughness: 0.52 }),
    whiteHose: new THREE.MeshStandardMaterial({ color: 0xd8d5cb, roughness: 0.65 }),
    liquid: new THREE.MeshStandardMaterial({ color: 0x2679ba, emissive: 0x0a2947, emissiveIntensity: 0.8, roughness: 0.2 }),
    hot: new THREE.MeshStandardMaterial({ color: 0xef7440, emissive: 0x661b08, emissiveIntensity: 0.6 })
  };

  const groups = {
    reservoir: new THREE.Group(),
    connection: new THREE.Group(),
    capillary: new THREE.Group(),
    indicator: new THREE.Group()
  };
  Object.values(groups).forEach((group) => scene.add(group));

  function addMesh(parent, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geometry, material.clone());
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.baseOpacity = mesh.material.opacity;
    parent.add(mesh);
    return mesh;
  }

  function addRod(parent, start, end, radius, material, segments = 18) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const direction = b.clone().sub(a);
    const mesh = addMesh(parent, new THREE.CylinderGeometry(radius, radius, direction.length(), segments), material, a.clone().addScaledVector(direction, 0.5).toArray());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return mesh;
  }

  function addTube(parent, points, radius, material) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    return addMesh(parent, new THREE.TubeGeometry(curve, 64, radius, 12, false), material);
  }

  addMesh(scene, new THREE.PlaneGeometry(24, 16), new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.96 }), [0, -0.09, 0], [-Math.PI / 2, 0, 0]);

  // Bases de madera: una pequeña para el bulbo y una larga para el capilar.
  addMesh(groups.reservoir, new THREE.BoxGeometry(1.72, 0.13, 1.48), materials.edgeWood, [-3.35, 0.02, 0]);
  addMesh(groups.reservoir, new THREE.BoxGeometry(1.62, 0.10, 1.38), materials.mahogany, [-3.35, 0.11, 0]);
  addMesh(groups.capillary, new THREE.BoxGeometry(7.2, 0.13, 1.95), materials.edgeWood, [0.85, 0.02, 0]);
  addMesh(groups.capillary, new THREE.BoxGeometry(7.08, 0.10, 1.83), materials.mahogany, [0.85, 0.11, 0]);

  // Soporte metálico del depósito.
  addMesh(groups.reservoir, new THREE.BoxGeometry(0.56, 0.09, 0.48), materials.steel, [-3.0, 0.22, 0]);
  addMesh(groups.reservoir, new THREE.BoxGeometry(0.17, 1.15, 0.17), materials.steel, [-3.0, 0.78, 0]);
  addMesh(groups.reservoir, new THREE.BoxGeometry(0.68, 0.17, 0.17), materials.steel, [-3.3, 1.27, 0]);
  addMesh(groups.reservoir, new THREE.CylinderGeometry(0.19, 0.19, 0.35, 28), materials.darkSteel, [-3.65, 1.08, 0]);
  addMesh(groups.reservoir, new THREE.CylinderGeometry(0.13, 0.16, 0.28, 28), materials.darkSteel, [-3.65, 0.79, 0]);

  // Bulbo de vidrio con cuello y boquilla lateral.
  const bulb = addMesh(groups.reservoir, new THREE.SphereGeometry(0.56, 48, 32), materials.glass, [-3.65, 1.78, 0]);
  bulb.scale.set(1.04, 0.96, 1);
  addMesh(groups.reservoir, new THREE.CylinderGeometry(0.17, 0.21, 0.34, 28, 1, true), materials.glass, [-3.65, 1.30, 0]);
  addRod(groups.reservoir, [-4.12, 1.98, 0], [-4.32, 2.08, 0], 0.065, materials.glass);

  const molecules = [];
  for (let i = 0; i < 34; i++) {
    const direction = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
    const particle = addMesh(groups.reservoir, new THREE.SphereGeometry(0.018, 8, 6), i % 6 === 0 ? materials.hot : materials.hose);
    particle.userData.local = direction.multiplyScalar(Math.cbrt(Math.random()) * 0.43);
    particle.userData.velocity = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
    molecules.push(particle);
  }

  // Lazo verde y manguera clara de conexión observados en la foto.
  addTube(groups.connection, [[-4.3, 2.08, 0], [-4.72, 2.32, 0], [-5.02, 2.13, 0], [-5.05, 1.72, 0], [-4.72, 1.52, 0], [-4.35, 1.67, 0]], 0.035, materials.hose);
  addTube(groups.connection, [[-3.65, 0.72, 0], [-3.5, 0.44, 0], [-2.72, 0.45, 0], [-2.4, 0.66, 0]], 0.035, materials.whiteHose);

  // Escala graduada y capilar horizontal.
  addMesh(groups.capillary, new THREE.BoxGeometry(5.9, 0.07, 0.66), materials.ruler, [0.7, 0.34, 0]);
  for (let i = 0; i <= 50; i++) {
    const x = -2.2 + i * 0.116;
    const major = i % 5 === 0;
    const length = major ? 0.58 : i % 2 === 0 ? 0.36 : 0.25;
    addMesh(groups.capillary, new THREE.BoxGeometry(0.014, 0.022, length), materials.ink, [x, 0.39, -0.31 + length / 2]);
  }
  addMesh(groups.capillary, new THREE.CylinderGeometry(0.055, 0.055, 6.25, 20, 1, true), materials.tubeGlass, [0.78, 0.58, 0], [0, 0, Math.PI / 2]);

  // Abrazaderas de los extremos.
  [-2.35, 3.86].forEach((x) => {
    addMesh(groups.capillary, new THREE.BoxGeometry(0.36, 0.12, 0.55), materials.steel, [x, 0.29, 0]);
    addRod(groups.capillary, [x, 0.34, -0.22], [x, 0.74, -0.22], 0.027, materials.darkSteel);
    addRod(groups.capillary, [x, 0.34, 0.22], [x, 0.74, 0.22], 0.027, materials.darkSteel);
  });

  // Depósito pequeño y codo azul del extremo derecho.
  addMesh(groups.capillary, new THREE.SphereGeometry(0.15, 28, 20), materials.glass, [4.02, 1.03, 0]);
  addTube(groups.connection, [[3.85, 0.58, 0], [4.02, 0.68, 0], [4.02, 0.92, 0]], 0.04, materials.hose);

  const indicator = addMesh(groups.indicator, new THREE.CapsuleGeometry(0.043, 0.16, 8, 14), materials.liquid, [-1.55, 0.58, 0], [0, 0, Math.PI / 2]);
  const indicatorHalo = new THREE.PointLight(0x2c8fe0, 1.2, 1.1, 2);
  indicatorHalo.position.copy(indicator.position);
  groups.indicator.add(indicatorHalo);

  const basePositions = Object.fromEntries(Object.keys(groups).map((name) => [name, new THREE.Vector3()]));
  const explodedPositions = {
    reservoir: new THREE.Vector3(-1.0, 0.45, 0.7),
    connection: new THREE.Vector3(-0.15, 1.1, 0.9),
    capillary: new THREE.Vector3(0.7, -0.05, -0.4),
    indicator: new THREE.Vector3(0, 0.8, 0.3)
  };

  function selectPart(part) {
    Object.entries(groups).forEach(([name, group]) => {
      const active = !part || name === part;
      group.traverse((object) => {
        if (!object.isMesh) return;
        object.material.transparent = object.material.transparent || !active;
        object.material.opacity = active ? object.userData.baseOpacity : Math.min(object.userData.baseOpacity, 0.12);
      });
    });
  }
  modelApi = { selectPart };

  const clock = new THREE.Clock();
  let indicatorX = -1.55;

  function updateMolecules(dt, kelvin) {
    const speed = 0.3 * Math.sqrt(kelvin / REFERENCE_K);
    for (const particle of molecules) {
      const position = particle.userData.local;
      const velocity = particle.userData.velocity;
      position.addScaledVector(velocity, speed * dt);
      if (position.length() > 0.46) {
        const normal = position.clone().normalize();
        velocity.reflect(normal);
        position.copy(normal.multiplyScalar(0.455));
      }
      particle.position.set(-3.65 + position.x, 1.78 + position.y, position.z);
    }
  }

  function resize() {
    const rect = viewport.getBoundingClientRect();
    renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false);
    camera.aspect = Math.max(1, rect.width) / Math.max(1, rect.height);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(viewport);
  window.addEventListener('resize', resize);
  resize();

  $('#closer').addEventListener('click', () => { camera.position.lerp(orbit.target, 0.14); orbit.update(); });
  $('#farther').addEventListener('click', () => { camera.position.sub(orbit.target).multiplyScalar(1.16).add(orbit.target); orbit.update(); });
  $('#reset').addEventListener('click', () => orbit.reset());

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.04);
    displayedTemperature += (targetTemperature - displayedTemperature) * (1 - Math.exp(-dt * 2.1));
    const kelvin = displayedTemperature + 273.15;
    const ratio = kelvin / REFERENCE_K;
    const targetIndicatorX = THREE.MathUtils.clamp(-1.55 + (ratio - 1) * 15, -2.0, 3.45);
    indicatorX += (targetIndicatorX - indicatorX) * (1 - Math.exp(-dt * 4.5));
    indicator.position.x = indicatorX;
    indicatorHalo.position.x = indicatorX;
    updateMolecules(dt, kelvin);

    const heat = THREE.MathUtils.clamp((displayedTemperature - 5) / 75, 0, 1);
    indicator.material.color.setRGB(THREE.MathUtils.lerp(0.08, 0.93, heat), THREE.MathUtils.lerp(0.46, 0.28, heat), THREE.MathUtils.lerp(0.78, 0.08, heat));
    indicatorHalo.color.set(heat > 0.45 ? 0xff642b : 0x2c8fe0);

    Object.entries(groups).forEach(([name, group]) => {
      const target = basePositions[name].clone().lerp(explodedPositions[name], explodeAmount);
      group.position.lerp(target, 1 - Math.exp(-dt * 6));
    });
    updateReadouts();
    orbit.update();
    renderer.render(scene, camera);
  }
  animate();
}

try {
  mountModel(new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }));
} catch (error) {
  console.error('No se pudo iniciar WebGL:', error);
  $('#fallback').hidden = false;
}

updateReadouts();
