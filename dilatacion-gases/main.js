import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const REFERENCE_C = 20;
const REFERENCE_K = REFERENCE_C + 273.15;

const descriptions = {
  chamber: 'Cilindro transparente y hermético que mantiene fija la cantidad de gas. Sus paredes permiten observar el movimiento molecular sin dejar escapar partículas.',
  gas: 'El aire está representado por partículas en movimiento. Al aumentar la temperatura, crece su rapidez promedio y los choques transfieren más impulso al émbolo.',
  piston: 'Émbolo móvil de baja fricción. Sube o baja hasta que la presión interior vuelve a equilibrarse con la presión atmosférica y el peso aplicado.',
  thermal: 'Baño térmico regulable que transfiere energía a la cámara. El color cambia de azul a ámbar para representar enfriamiento o calentamiento.'
};

const temperatureInput = document.querySelector('#temperature');
const temperatureValue = document.querySelector('#temperature-value');
const kelvinValue = document.querySelector('#kelvin-value');
const volumeRatioValue = document.querySelector('#volume-ratio');
const volumeChangeValue = document.querySelector('#volume-change');
const formulaReadout = document.querySelector('#formula-readout');
const explodeInput = document.querySelector('#explode-range');
const explodeValue = document.querySelector('#explode-value');
const parts = document.querySelector('#parts');
const partTitle = document.querySelector('#part-title');
const partDescription = document.querySelector('#part-description');

let selectedPart = '';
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
  const change = (ratio - 1) * 100;
  temperatureValue.textContent = `${Math.round(targetTemperature)} °C`;
  kelvinValue.textContent = `${formatDecimal(kelvin, 2)} K`;
  volumeRatioValue.textContent = `${formatDecimal(ratio, 3)}×`;
  volumeChangeValue.textContent = `${change >= 0 ? '+' : ''}${formatDecimal(change, 1)} %`;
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
  selectedPart = button.dataset.part;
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
  explodeValue.textContent = explodeAmount === 0
    ? '0% · Armado'
    : `${Math.round(explodeAmount * 100)}% · Despiece`;
}

explodeInput.addEventListener('input', (event) => setExplode(event.target.value));
document.querySelector('#assemble').addEventListener('click', () => setExplode(0));
document.querySelector('#explode').addEventListener('click', () => setExplode(100));

function mountModel(renderer) {
  const viewport = document.querySelector('#scene');
  viewport.prepend(renderer.domElement);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0908);
  scene.fog = new THREE.Fog(0x0b0908, 10, 22);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(4.4, 3.25, 6.8);

  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, 1.45, 0);
  orbit.enablePan = false;
  orbit.minDistance = 3.6;
  orbit.maxDistance = 11;
  orbit.maxPolarAngle = Math.PI * 0.52;
  orbit.update();
  orbit.saveState();

  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x29221e, 1.75));
  const key = new THREE.DirectionalLight(0xffdfb9, 2.8);
  key.position.set(4, 7, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x76bcd2, 1.4);
  fill.position.set(-5, 3, -4);
  scene.add(fill);

  const materials = {
    wood: new THREE.MeshStandardMaterial({ color: 0x5a351f, roughness: 0.58 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb88b3e, metalness: 0.72, roughness: 0.25 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xbfc8cf, metalness: 0.76, roughness: 0.22 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x282421, metalness: 0.4, roughness: 0.55 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbfe5ee, transparent: true, opacity: 0.2, roughness: 0.08, transmission: 0.25, depthWrite: false }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x4b91a7, transparent: true, opacity: 0.58, roughness: 0.18, depthWrite: false }),
    piston: new THREE.MeshStandardMaterial({ color: 0xd8c28e, metalness: 0.38, roughness: 0.32 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd85b35, emissive: 0x5d1608, emissiveIntensity: 0.3 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x4eb5d0, emissive: 0x123b4b, emissiveIntensity: 0.35 })
  };

  const groups = {
    chamber: new THREE.Group(),
    gas: new THREE.Group(),
    piston: new THREE.Group(),
    thermal: new THREE.Group()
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

  function addRod(parent, start, end, radius, material) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const direction = b.clone().sub(a);
    const mesh = addMesh(parent, new THREE.CylinderGeometry(radius, radius, direction.length(), 18), material, a.clone().addScaledVector(direction, 0.5).toArray());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return mesh;
  }

  addMesh(scene, new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x16120f, roughness: 0.96 }), [0, -0.08, 0], [-Math.PI / 2, 0, 0]);
  addMesh(scene, new THREE.BoxGeometry(4.6, 0.18, 2.75), materials.wood, [0, 0, 0]);

  const chamberRadius = 0.86;
  const chamberBottom = 0.53;
  const minimumGasHeight = 1.55;

  // Cámara transparente y abrazaderas.
  addMesh(groups.chamber, new THREE.CylinderGeometry(chamberRadius, chamberRadius, 2.55, 64, 1, true), materials.glass, [0, 1.75, 0]);
  addMesh(groups.chamber, new THREE.CylinderGeometry(chamberRadius, chamberRadius, 0.08, 64), materials.brass, [0, chamberBottom, 0]);
  addMesh(groups.chamber, new THREE.TorusGeometry(chamberRadius, 0.035, 14, 64), materials.brass, [0, 0.55, 0], [Math.PI / 2, 0, 0]);
  addMesh(groups.chamber, new THREE.TorusGeometry(chamberRadius, 0.035, 14, 64), materials.brass, [0, 3.0, 0], [Math.PI / 2, 0, 0]);
  [-1, 1].forEach((side) => addRod(groups.chamber, [side * 1.04, 0.25, 0], [side * 1.04, 3.15, 0], 0.035, materials.steel));

  // Émbolo, vástago, carga y escala.
  const pistonAssembly = new THREE.Group();
  groups.piston.add(pistonAssembly);
  const pistonDisk = addMesh(pistonAssembly, new THREE.CylinderGeometry(0.82, 0.82, 0.16, 64), materials.piston, [0, 0, 0]);
  addMesh(pistonAssembly, new THREE.TorusGeometry(0.79, 0.035, 12, 64), materials.dark, [0, 0, 0], [Math.PI / 2, 0, 0]);
  addRod(pistonAssembly, [0, 0.06, 0], [0, 1.03, 0], 0.055, materials.steel);
  addMesh(pistonAssembly, new THREE.CylinderGeometry(0.34, 0.34, 0.16, 40), materials.brass, [0, 1.04, 0]);

  const scaleX = 1.22;
  addRod(groups.piston, [scaleX, 0.45, 0], [scaleX, 3.35, 0], 0.025, materials.steel);
  for (let i = 0; i <= 10; i++) {
    const y = 0.67 + i * 0.235;
    const length = i % 5 === 0 ? 0.22 : 0.12;
    addMesh(groups.piston, new THREE.BoxGeometry(length, 0.018, 0.025), materials.brass, [scaleX - length / 2, y, 0]);
  }
  const indicator = addMesh(pistonAssembly, new THREE.ConeGeometry(0.09, 0.24, 20), materials.red, [1.02, 0, 0], [0, 0, -Math.PI / 2]);
  indicator.castShadow = false;

  // Baño térmico y serpentín.
  const bath = addMesh(groups.thermal, new THREE.CylinderGeometry(1.18, 1.18, 0.7, 64, 1, true), materials.water, [0, 0.42, 0]);
  addMesh(groups.thermal, new THREE.TorusGeometry(1.18, 0.035, 14, 64), materials.steel, [0, 0.76, 0], [Math.PI / 2, 0, 0]);
  const coil = new THREE.Group();
  groups.thermal.add(coil);
  for (let i = 0; i < 5; i++) {
    addMesh(coil, new THREE.TorusGeometry(0.98 - i * 0.11, 0.025, 10, 48), materials.red, [0, 0.29 + i * 0.05, 0], [Math.PI / 2, 0, 0]);
  }
  const thermalLight = new THREE.PointLight(0xff7b35, 0.5, 4.5, 1.7);
  thermalLight.position.set(0, 0.65, 0);
  groups.thermal.add(thermalLight);

  // Partículas del gas en coordenadas normalizadas dentro del cilindro.
  const particles = [];
  const particleCount = 58;
  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(Math.random()) * 0.72;
    const material = i % 5 === 0 ? materials.red : materials.blue;
    const particle = addMesh(groups.gas, new THREE.SphereGeometry(i % 5 === 0 ? 0.035 : 0.026, 10, 8), material);
    particle.userData.normalized = new THREE.Vector3(
      Math.cos(angle) * radius,
      Math.random(),
      Math.sin(angle) * radius
    );
    particle.userData.velocity = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5
    ).normalize();
    particles.push(particle);
  }

  const basePositions = {
    chamber: new THREE.Vector3(0, 0, 0),
    gas: new THREE.Vector3(0, 0, 0),
    piston: new THREE.Vector3(0, 0, 0),
    thermal: new THREE.Vector3(0, 0, 0)
  };
  const explodedPositions = {
    chamber: new THREE.Vector3(-1.85, 0.15, 0),
    gas: new THREE.Vector3(0, 0.2, 0.6),
    piston: new THREE.Vector3(1.75, 0.5, 0),
    thermal: new THREE.Vector3(0, -0.12, 1.75)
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
  let currentPistonY = 2.1;

  function updateParticles(dt, gasTop, temperatureK) {
    const speed = 0.34 * Math.sqrt(temperatureK / REFERENCE_K);
    for (const particle of particles) {
      const pos = particle.userData.normalized;
      const velocity = particle.userData.velocity;
      pos.addScaledVector(velocity, speed * dt);
      const radial = Math.hypot(pos.x, pos.z);
      if (radial > 0.74) {
        const normal = new THREE.Vector3(pos.x, 0, pos.z).normalize();
        velocity.reflect(normal);
        pos.x = normal.x * 0.73;
        pos.z = normal.z * 0.73;
      }
      if (pos.y < 0 || pos.y > 1) {
        pos.y = THREE.MathUtils.clamp(pos.y, 0, 1);
        velocity.y *= -1;
      }
      particle.position.set(pos.x, chamberBottom + 0.16 + pos.y * Math.max(0.2, gasTop - chamberBottom - 0.25), pos.z);
    }
  }

  function resize() {
    const rect = viewport.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(viewport);
  window.addEventListener('resize', resize);
  resize();

  document.querySelector('#closer').addEventListener('click', () => {
    camera.position.lerp(orbit.target, 0.14);
    orbit.update();
  });
  document.querySelector('#farther').addEventListener('click', () => {
    camera.position.sub(orbit.target).multiplyScalar(1.16).add(orbit.target);
    orbit.update();
  });
  document.querySelector('#reset').addEventListener('click', () => orbit.reset());

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.04);
    displayedTemperature += (targetTemperature - displayedTemperature) * (1 - Math.exp(-dt * 2.2));

    const kelvin = displayedTemperature + 273.15;
    const volumeRatio = kelvin / REFERENCE_K;
    const targetPistonY = minimumGasHeight + volumeRatio * 0.56;
    currentPistonY += (targetPistonY - currentPistonY) * (1 - Math.exp(-dt * 4));
    pistonAssembly.position.y = currentPistonY;
    updateParticles(dt, currentPistonY, kelvin);

    const heat = THREE.MathUtils.clamp((displayedTemperature - 5) / 75, 0, 1);
    bath.material.color.setRGB(
      THREE.MathUtils.lerp(0.12, 0.72, heat),
      THREE.MathUtils.lerp(0.48, 0.22, heat),
      THREE.MathUtils.lerp(0.68, 0.08, heat)
    );
    bath.material.emissive?.setRGB(heat * 0.22, heat * 0.045, 0);
    thermalLight.intensity = 0.2 + heat * 2.2;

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
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  mountModel(renderer);
} catch (error) {
  console.error('No se pudo iniciar WebGL:', error);
  document.querySelector('#fallback').hidden = false;
}

updateReadouts();
