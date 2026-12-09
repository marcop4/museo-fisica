import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import './style.css';

const descriptions = {
  cart: ['Carrito móvil', 'El bastidor oscuro corre sobre cuatro ruedas acanaladas. Al lanzar la esfera hacia la derecha, todo este conjunto retrocede hacia la izquierda.'],
  launcher: ['Tubo impulsor y esfera', 'El tubo rojo en J conduce la esfera hasta la salida horizontal. La palanca superior libera la energía almacenada por la manivela.'],
  track: ['Riel horizontal', 'Dos guías metálicas mantienen el carrito alineado y reducen el rozamiento para que el retroceso sea visible.'],
  targets: ['Canastillas de malla', 'La cesta derecha recibe la esfera del disparo horizontal. La cesta superior y el tubo vertical permiten recuperarla y volver a cargar el equipo.'],
  crank: ['Manivela de rearme', 'La manivela frontal inferior se gira en el sentido de la flecha azul. Mediante el eje y el cable interno tensa el mecanismo antes de soltar la esfera.']
};

const viewport = document.querySelector('#scene');
const fallback = document.querySelector('#fallback');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); }
catch { fallback.hidden = false; }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  viewport.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d0c);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 50);
  camera.position.set(6.8, 4.5, 11.8);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 3.15, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = true;
  controls.panSpeed = 0.55;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.8;
  controls.minDistance = 7;
  controls.maxDistance = 18;
  controls.maxPolarAngle = Math.PI * 0.68;
  controls.update();
  controls.saveState();

  scene.add(new THREE.HemisphereLight(0xfff6d2, 0x202624, 1.55));
  const key = new THREE.DirectionalLight(0xfff2d5, 2.5);
  key.position.set(4, 9, 8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -7; key.shadow.camera.right = 7; key.shadow.camera.top = 8; key.shadow.camera.bottom = -2; key.shadow.bias = -0.0004; scene.add(key);
  const fill = new THREE.DirectionalLight(0x5cc8d4, 1.05);
  fill.position.set(-6, 4, 4); scene.add(fill);
  const warmRim = new THREE.SpotLight(0xffc66d, 8, 18, Math.PI / 5, 0.55, 1.4);
  warmRim.position.set(5, 7, 5); warmRim.target.position.set(0, 2.8, 0); scene.add(warmRim, warmRim.target);

  const mats = {
    yellow: new THREE.MeshPhysicalMaterial({ color: 0xe6cd18, roughness: 0.27, metalness: 0.12, clearcoat: 0.62, clearcoatRoughness: 0.22 }),
    yellowEdge: new THREE.MeshPhysicalMaterial({ color: 0xbca80c, roughness: 0.34, metalness: 0.18, clearcoat: 0.42 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xb92d29, roughness: 0.25, metalness: 0.25, clearcoat: 0.82, clearcoatRoughness: 0.18 }),
    redDark: new THREE.MeshStandardMaterial({ color: 0x761b1c, roughness: 0.43, metalness: 0.32 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc0c8c7, roughness: 0.2, metalness: 0.87 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x6f7573, roughness: 0.27, metalness: 0.78 }),
    black: new THREE.MeshStandardMaterial({ color: 0x241f1d, roughness: 0.48, metalness: 0.48 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x161514, roughness: 0.82 }),
    ball: new THREE.MeshPhysicalMaterial({ color: 0xe7dec4, roughness: 0.2, metalness: 0.08, clearcoat: 0.7 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe9e8e0, roughness: 0.76 }),
    navy: new THREE.MeshStandardMaterial({ color: 0x163c59, roughness: 0.68 }),
    cyan: new THREE.MeshStandardMaterial({ color: 0x2f9eb2, roughness: 0.45 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x181a19, roughness: 0.95 }),
    forceA: new THREE.MeshBasicMaterial({ color: 0x47c4ce }),
    forceB: new THREE.MeshBasicMaterial({ color: 0xf0d42d })
  };

  const assemblies = {};
  for (const id of Object.keys(descriptions)) { assemblies[id] = new THREE.Group(); scene.add(assemblies[id]); }
  const fixed = new THREE.Group(); scene.add(fixed);

  function mesh(parent, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(...position); object.rotation.set(...rotation);
    object.castShadow = true; object.receiveShadow = true; parent.add(object);
    return object;
  }
  function rod(parent, start, end, radius, material, sides = 18) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), delta = b.clone().sub(a);
    const object = mesh(parent, new THREE.CylinderGeometry(radius, radius, delta.length(), sides), material, a.clone().addScaledVector(delta, 0.5).toArray());
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    return object;
  }
  function tube(parent, points, radius, material) {
    return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 64, radius, 24, false), material);
  }
  function arrow(parent, direction, material) {
    const group = new THREE.Group();
    mesh(group, new THREE.CylinderGeometry(0.035, 0.035, 0.85, 12), material, [direction * 0.43, 0, 0], [0, 0, Math.PI / 2]);
    mesh(group, new THREE.ConeGeometry(0.11, 0.25, 18), material, [direction * 0.98, 0, 0], [0, 0, direction > 0 ? -Math.PI / 2 : Math.PI / 2]);
    parent.add(group); return group;
  }

  mesh(scene, new THREE.PlaneGeometry(24, 20), mats.floor, [0, -0.2, 0], [-Math.PI / 2, 0, 0]);
  mesh(fixed, new THREE.BoxGeometry(8.7, 0.24, 2.75), mats.yellow, [0, 0.18, 0]);
  mesh(fixed, new THREE.BoxGeometry(8.7, 6.65, 0.20), mats.yellow, [0, 3.48, -1.25]);
  mesh(fixed, new THREE.BoxGeometry(0.25, 6.7, 2.7), mats.yellowEdge, [-4.23, 3.48, 0]);
  mesh(fixed, new THREE.BoxGeometry(0.25, 6.7, 2.7), mats.yellowEdge, [4.23, 3.48, 0]);
  mesh(fixed, new THREE.BoxGeometry(8.7, 0.28, 2.7), mats.yellowEdge, [0, 6.78, 0]);
  mesh(fixed, new THREE.BoxGeometry(8.6, 0.66, 2.76), mats.yellow, [0, 0.58, 0]);
  mesh(fixed, new THREE.BoxGeometry(8.2, 0.12, 2.35), mats.yellowEdge, [0, 0.92, 0]);
  // Tornillería y topes visibles: pequeños detalles que dan escala al gabinete real.
  for (const [x, y] of [[-3.72,6.35],[3.72,6.35],[-3.72,1.25],[3.72,1.25],[-1.15,5.92],[2.15,5.92]]) {
    mesh(fixed, new THREE.CylinderGeometry(0.075, 0.075, 0.055, 24), mats.steel, [x, y, -1.10], [Math.PI / 2, 0, 0]);
    mesh(fixed, new THREE.BoxGeometry(0.085, 0.012, 0.018), mats.steelDark, [x, y, -1.065]);
  }

  const placard = new THREE.Group(); fixed.add(placard); placard.position.set(-2.15, 4.75, -1.08);
  mesh(placard, new THREE.BoxGeometry(2.22, 2.26, 0.05), mats.white);
  mesh(placard, new THREE.BoxGeometry(2.22, 0.40, 0.06), mats.navy, [0, -0.93, 0.035]);
  mesh(placard, new THREE.BoxGeometry(1.45, 0.47, 0.065), mats.cyan, [0.37, 0.72, 0.04]);
  for (let i = 0; i < 8; i++) mesh(placard, new THREE.BoxGeometry(1.6 - (i % 3) * 0.12, 0.025, 0.07), mats.steelDark, [0, 0.33 - i * 0.13, 0.045]);
  const labelCanvas = document.createElement('canvas'); labelCanvas.width = 512; labelCanvas.height = 180;
  const labelCtx = labelCanvas.getContext('2d'); labelCtx.fillStyle = '#299cb3'; labelCtx.fillRect(0, 0, 512, 180);
  labelCtx.fillStyle = '#f7f5ed'; labelCtx.textAlign = 'center'; labelCtx.font = 'bold 34px Arial'; labelCtx.fillText('Ley de acción y', 256, 73); labelCtx.fillText('reacción de Newton', 256, 119);
  const labelTexture = new THREE.CanvasTexture(labelCanvas); labelTexture.colorSpace = THREE.SRGBColorSpace; labelTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  mesh(placard, new THREE.PlaneGeometry(1.42, 0.46), new THREE.MeshBasicMaterial({ map: labelTexture }), [0.37, 0.72, 0.078]);

  mesh(assemblies.track, new THREE.BoxGeometry(7.15, 0.14, 0.54), mats.black, [0, 2.43, -0.02]);
  rod(assemblies.track, [-3.48, 2.62, -0.31], [3.48, 2.62, -0.31], 0.055, mats.steel);
  rod(assemblies.track, [-3.48, 2.62, 0.31], [3.48, 2.62, 0.31], 0.055, mats.steel);
  for (const x of [-3.55, 3.55]) {
    mesh(assemblies.track, new THREE.BoxGeometry(0.18, 0.68, 0.72), mats.black, [x, 2.25, 0]);
    rod(assemblies.track, [x, 1.93, -0.25], [x, 1.93, 0.25], 0.055, mats.steel);
  }

  const carriage = new THREE.Group(); assemblies.cart.add(carriage);
  mesh(carriage, new THREE.BoxGeometry(3.55, 0.16, 0.74), mats.black, [0.55, 2.78, 0]);
  mesh(carriage, new THREE.BoxGeometry(1.15, 0.22, 0.82), mats.redDark, [0.98, 2.90, 0]);
  const wheels = [];
  for (const x of [-0.83, 1.94]) for (const z of [-0.43, 0.43]) {
    wheels.push(mesh(carriage, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 28), mats.rubber, [x, 2.64, z], [Math.PI / 2, 0, 0]));
    mesh(carriage, new THREE.CylinderGeometry(0.075, 0.075, 0.13, 22), mats.steel, [x, 2.64, z], [Math.PI / 2, 0, 0]);
  }
  tube(carriage, [[0.30,2.58,0],[0.30,1.90,0],[0.58,1.52,0],[1.18,1.38,0],[1.78,1.42,0]], 0.22, mats.red);
  mesh(carriage, new THREE.CylinderGeometry(0.23, 0.23, 0.52, 28), mats.red, [0.30, 2.84, 0]);
  mesh(carriage, new THREE.CylinderGeometry(0.27, 0.27, 0.18, 28), mats.steel, [0.30, 2.51, 0]);
  mesh(carriage, new THREE.CylinderGeometry(0.27, 0.27, 0.18, 28), mats.steel, [1.78, 1.42, 0], [0, 0, Math.PI / 2]);
  rod(carriage, [2.05, 1.43, 0], [2.05, 2.40, 0], 0.045, mats.steelDark);
  mesh(carriage, new THREE.BoxGeometry(0.34, 0.40, 0.22), mats.steelDark, [2.05, 1.62, 0]);
  // Cable de rearme visible entre el conjunto móvil y la transmisión inferior.
  tube(carriage, [[-0.95,2.70,-0.22],[-1.45,2.18,-0.35],[-1.10,1.28,-0.25],[-0.20,0.88,-0.18]], 0.018, mats.steelDark);

  const trigger = new THREE.Group(); carriage.add(trigger); trigger.position.set(0.55, 3.02, 0);
  mesh(trigger, new THREE.BoxGeometry(2.75, 0.13, 0.34), mats.black, [0.48, 0, 0], [0, 0, 0.035]);
  mesh(trigger, new THREE.CylinderGeometry(0.11, 0.11, 0.38, 20), mats.steel, [-0.78, 0, 0], [Math.PI / 2, 0, 0]);

  const launcherMoving = new THREE.Group(); assemblies.launcher.add(launcherMoving);
  const ball = mesh(launcherMoving, new THREE.SphereGeometry(0.16, 28, 22), mats.ball, [2.30, 2.96, 0]);
  mesh(launcherMoving, new THREE.CylinderGeometry(0.10, 0.10, 0.54, 22), mats.steel, [2.03, 2.96, 0], [0, 0, Math.PI / 2]);

  const upper = new THREE.Group(); assemblies.targets.add(upper); upper.position.set(0.62, 5.18, 0);
  mesh(upper, new THREE.CylinderGeometry(0.23, 0.23, 1.45, 30), mats.red, [0, -0.18, 0]);
  mesh(upper, new THREE.CylinderGeometry(0.27, 0.27, 0.17, 30), mats.steel, [0, -0.88, 0]);
  mesh(upper, new THREE.CylinderGeometry(0.27, 0.27, 0.17, 30), mats.steel, [0, 0.52, 0]);
  mesh(upper, new THREE.CylinderGeometry(0.52, 0.26, 0.48, 4), mats.redDark, [0, 0.98, 0], [0, Math.PI / 4, 0]);
  for (let i = -3; i <= 3; i++) {
    rod(upper, [-0.43, 0.76, i * 0.12], [0.43, 1.25, i * 0.12], 0.012, mats.red);
    rod(upper, [i * 0.12, 0.76, -0.43], [i * 0.12, 1.25, 0.43], 0.012, mats.red);
  }

  const rightBasket = new THREE.Group(); assemblies.targets.add(rightBasket); rightBasket.position.set(3.72, 2.44, 0);
  const basketCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0,-0.55,-0.5),new THREE.Vector3(-0.38,0,-0.5),new THREE.Vector3(0,0.55,-0.5)]);
  mesh(rightBasket, new THREE.TubeGeometry(basketCurve, 30, 0.055, 12, false), mats.red);
  for (let i = -4; i <= 4; i++) rod(rightBasket, [0, i * 0.12, -0.48], [-0.35 + Math.abs(i) * 0.045, i * 0.12, 0.48], 0.011, mats.red);
  for (let i = -3; i <= 3; i++) rod(rightBasket, [-0.35, -0.48, i * 0.14], [-0.35, 0.48, i * 0.14], 0.011, mats.red);

  const crankAssembly = assemblies.crank; crankAssembly.position.set(0, 0.72, 1.48);
  const crankRotor = new THREE.Group(); crankAssembly.add(crankRotor);
  const crankHub = mesh(crankRotor, new THREE.CylinderGeometry(0.12, 0.12, 0.34, 24), mats.black, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const crankArm = rod(crankRotor, [0, 0, 0.18], [0.45, -0.40, 0.18], 0.055, mats.steelDark);
  const crankHandle = mesh(crankRotor, new THREE.CylinderGeometry(0.075, 0.075, 0.38, 20), mats.rubber, [0.45, -0.40, 0.35], [Math.PI / 2, 0, 0]);
  mesh(crankRotor, new THREE.TorusGeometry(0.14, 0.025, 12, 32), mats.steel, [0, 0, 0.20]);
  const crankHitArea = mesh(crankRotor, new THREE.CircleGeometry(0.72, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), [0, 0, 0.42]);
  const crankPickables = [crankHitArea, crankHub, crankArm, crankHandle];
  const arrowCurve = new THREE.EllipseCurve(0, 0, 0.52, 0.52, 0.25, 2.45, false, 0);
  const arrowPoints = arrowCurve.getPoints(30).map(p => new THREE.Vector3(p.x, p.y, -0.06));
  mesh(crankAssembly, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arrowPoints), 30, 0.035, 10, false), mats.cyan, [0, 0.12, 0]);

  const vectors = new THREE.Group(); scene.add(vectors); vectors.position.set(1.65, 3.38, 0.65);
  const actionArrow = arrow(vectors, 1, mats.forceA); actionArrow.position.x = 0.25;
  const reactionArrow = arrow(vectors, -1, mats.forceB); reactionArrow.position.x = -0.25;

  const fireButton = document.querySelector('#fire'), crankButton = document.querySelector('#crank'), resetButton = document.querySelector('#reset');
  const chargeBar = document.querySelector('#charge'), chargeOut = document.querySelector('#charge-out'), status = document.querySelector('#status');
  let force = 12, mass = 0.12, charge = 0, crankTarget = 0, firing = false, elapsed = 0;
  const cartMass = 1.25;

  function setCharge(next) {
    charge = Math.min(100, next); if (charge > 99.2) charge = 100;
    const shownCharge = Math.round(charge); chargeBar.value = charge; chargeOut.textContent = `${shownCharge}%`;
    document.querySelector('#charge-mini').textContent = `${shownCharge}%`;
    fireButton.disabled = charge < 100 || firing; crankButton.disabled = charge >= 100 || firing;
    if (charge === 100) status.textContent = 'Mecanismo listo. Suelta la esfera para observar el par acción–reacción.';
    else if (charge > 0) status.textContent = `Resorte cargado al ${charge}%. Continúa girando la manivela.`;
  }

  // Manipulación directa de la manivela en pantalla (mouse, lápiz o dedo).
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const crankWorldCenter = new THREE.Vector3();
  const stageHint = document.querySelector('#stage-hint');
  let draggingCrank = false, lastPointerAngle = 0, dragTravel = 0, chargeAtDragStart = 0;
  function updatePointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
  }
  function angleAroundCrank(event) {
    crankAssembly.getWorldPosition(crankWorldCenter); crankWorldCenter.project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    const centerX = rect.left + (crankWorldCenter.x + 1) * rect.width * 0.5;
    const centerY = rect.top + (1 - crankWorldCenter.y) * rect.height * 0.5;
    return Math.atan2(event.clientY - centerY, event.clientX - centerX);
  }
  renderer.domElement.addEventListener('pointerdown', event => {
    if (firing || charge >= 100) return;
    updatePointer(event);
    if (!raycaster.intersectObjects(crankPickables, false).length) return;
    event.preventDefault(); draggingCrank = true; controls.enabled = false; dragTravel = 0; chargeAtDragStart = charge;
    crankTarget = crankRotor.rotation.z; lastPointerAngle = angleAroundCrank(event);
    renderer.domElement.setPointerCapture(event.pointerId); renderer.domElement.style.cursor = 'grabbing';
    stageHint.textContent = 'Girando manivela · completa una vuelta';
  });
  renderer.domElement.addEventListener('pointermove', event => {
    if (!draggingCrank) {
      updatePointer(event); renderer.domElement.style.cursor = raycaster.intersectObjects(crankPickables, false).length && !firing && charge < 100 ? 'grab' : 'default';
      return;
    }
    event.preventDefault(); const nextAngle = angleAroundCrank(event); let delta = nextAngle - lastPointerAngle;
    if (delta > Math.PI) delta -= Math.PI * 2; if (delta < -Math.PI) delta += Math.PI * 2;
    if (Math.abs(delta) < 1.15) {
      crankTarget += delta; crankRotor.rotation.z = crankTarget; dragTravel += Math.abs(delta);
      setCharge(chargeAtDragStart + (dragTravel / (Math.PI * 2)) * 100);
    }
    lastPointerAngle = nextAngle;
  });
  function finishCrankDrag(event) {
    if (!draggingCrank) return; draggingCrank = false; controls.enabled = true;
    if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
    renderer.domElement.style.cursor = 'grab';
    stageHint.textContent = charge >= 100 ? 'Mecanismo cargado · listo para soltar' : 'Arrastra para explorar · gira la manivela para cargar';
  }
  renderer.domElement.addEventListener('pointerup', finishCrankDrag);
  renderer.domElement.addEventListener('pointercancel', finishCrankDrag);
  function resetSimulation() {
    firing = false; elapsed = 0; charge = 0; crankTarget = 0; crankRotor.rotation.z = 0;
    carriage.position.x = 0; launcherMoving.position.x = 0; vectors.position.x = 1.65; ball.position.set(2.30, 2.96, 0); trigger.rotation.z = 0.035;
    wheels.forEach(wheel => { wheel.rotation.y = 0; }); ball.rotation.set(0, 0, 0);
    document.querySelector('#ball-speed').textContent = '0.00 m/s →'; document.querySelector('#cart-speed').textContent = '← 0.00 m/s';
    status.textContent = 'Gira la manivela del modelo o usa el botón para cargar el mecanismo.'; stageHint.textContent = 'Arrastra para explorar · gira la manivela para cargar'; setCharge(0);
  }
  crankButton.addEventListener('click', () => { crankTarget -= Math.PI / 2; setCharge(charge + 25); });
  fireButton.addEventListener('click', () => {
    if (charge < 100) return; firing = true; elapsed = 0; fireButton.disabled = true; crankButton.disabled = true;
    trigger.rotation.z = -0.10; status.textContent = 'La esfera sale a la derecha y el carrito recibe al mismo tiempo la reacción hacia la izquierda.';
  });
  resetButton.addEventListener('click', resetSimulation);
  const forceInput = document.querySelector('#force');
  const massInput = document.querySelector('#mass');
  function updateForce(value) {
    force = +value; forceInput.value = value; document.querySelector('#force-out').textContent = `${force} N`; document.querySelector('#pair-force').textContent = `± ${force} N`;
    document.querySelectorAll('.force-preset').forEach(button => button.classList.toggle('active', +button.dataset.value === force));
  }
  function updateMass(value) {
    mass = +value / 1000; massInput.value = value; document.querySelector('#mass-out').textContent = `${value} g`;
    document.querySelectorAll('.mass-preset').forEach(button => button.classList.toggle('active', +button.dataset.value === +value));
  }
  forceInput.addEventListener('input', event => updateForce(event.target.value));
  massInput.addEventListener('input', event => updateMass(event.target.value));
  document.querySelectorAll('.force-preset').forEach(button => button.addEventListener('click', () => updateForce(button.dataset.value)));
  document.querySelectorAll('.mass-preset').forEach(button => button.addEventListener('click', () => updateMass(button.dataset.value)));
  const vectorButton = document.querySelector('#vectors');
  vectorButton.addEventListener('click', () => {
    vectors.visible = !vectors.visible; vectorButton.setAttribute('aria-pressed', String(vectors.visible));
    vectorButton.textContent = vectors.visible ? '→ Vectores activados' : '→ Mostrar vectores';
  });
  document.querySelector('#zoom-in').addEventListener('click', () => camera.position.multiplyScalar(0.86));
  document.querySelector('#zoom-out').addEventListener('click', () => camera.position.multiplyScalar(1.14));
  document.querySelector('#reset-view').addEventListener('click', () => controls.reset());

  document.querySelector('#parts').addEventListener('click', event => {
    const button = event.target.closest('button[data-part]'); if (!button) return;
    document.querySelectorAll('#parts button').forEach(item => item.classList.toggle('active', item === button));
    const [name, copy] = descriptions[button.dataset.part]; document.querySelector('#part-name').textContent = name; document.querySelector('#part-description').textContent = copy;
    Object.entries(assemblies).forEach(([id, group]) => group.scale.setScalar(id === button.dataset.part ? 1.025 : 1));
  });

  document.querySelectorAll('.mode-tab').forEach(tab => tab.addEventListener('click', () => {
    document.querySelectorAll('.mode-tab').forEach(item => { item.classList.toggle('active', item === tab); item.setAttribute('aria-selected', String(item === tab)); });
    document.querySelectorAll('.mode-panel').forEach(panel => { panel.hidden = panel.id !== tab.dataset.panel; });
  }));

  const clock = new THREE.Clock();
  function resize() { const width = viewport.clientWidth, height = viewport.clientHeight; renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); }
  window.addEventListener('resize', resize); resize(); resetSimulation();
  function animate() {
    requestAnimationFrame(animate); const dt = Math.min(clock.getDelta(), 0.033);
    crankRotor.rotation.z += (crankTarget - crankRotor.rotation.z) * Math.min(1, dt * 12);
    if (firing) {
      elapsed += dt; const impulse = force * 0.13, ballSpeed = impulse / mass, cartSpeed = impulse / cartMass;
      const ballTravel = Math.min(ballSpeed * elapsed * 0.32, 1.25), cartTravel = Math.min(cartSpeed * elapsed * 0.32, 0.92);
      ball.position.x = 2.30 + ballTravel; carriage.position.x = -cartTravel; vectors.position.x = 1.65 - cartTravel;
      wheels.forEach(wheel => { wheel.rotation.y = -cartTravel / 0.18; }); ball.rotation.z = -ballTravel / 0.16;
      document.querySelector('#ball-speed').textContent = `${ballSpeed.toFixed(2)} m/s →`; document.querySelector('#cart-speed').textContent = `← ${cartSpeed.toFixed(2)} m/s`;
      if (ballTravel >= 1.25) { firing = false; status.textContent = 'La canastilla recibió la esfera. El carrito retrocedió menos porque posee mayor masa. Reinicia para repetir.'; }
    }
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -2.2, 2.2);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.8, 5.8);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1.2, 1.8);
    controls.update(); renderer.render(scene, camera);
  }
  animate();
}
