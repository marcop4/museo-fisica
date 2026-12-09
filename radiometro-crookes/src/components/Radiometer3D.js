/**
 * Radiometer3D.js
 * Modelo 3D del Radiómetro de Crookes con Three.js:
 * ampolla de vidrio, rotor de 4 paletas bicolores sobre aguja pivote,
 * base de madera y linterna con haz de luz regulable.
 * Incluye despiece animado por piezas, selección con el puntero
 * y moléculas de gas opcionales que se agitan junto a las caras negras.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const BULB_CENTER = new THREE.Vector3(0, 11, 0);
const BULB_RADIUS = 6;
const ROTOR_Y = 11;
const ARM_LENGTH = 2.1;
const VANE_W = 1.9;
const VANE_H = 2.3;
const MOLECULES = 260;
// Tablero de la vitrina (el radiómetro en x = 0 y el foco reflector a su izquierda)
const BOARD = { w: 40, d: 20, cx: -10 };
const LAMP_POS = new THREE.Vector3(-21, 6.2, 0);
const LAMP_SCALE = 1.55;

// Desplazamiento de cada subensamble al desarmar
const EXPLODE_OFFSETS = {
  bulb: new THREE.Vector3(0, 15, 0),
  rotor: new THREE.Vector3(0, 7, 0),
  pivot: new THREE.Vector3(0, 2.5, 0),
  base: new THREE.Vector3(0, 0, 0),
  lamp: new THREE.Vector3(-4, 3, 0)
};

export class Radiometer3D {
  constructor(containerEl, onPartSelect, onLampClick) {
    this.container = containerEl;
    this.onPartSelect = onPartSelect;
    this.onLampClick = onLampClick;

    this.width = containerEl.clientWidth || 880;
    this.height = containerEl.clientHeight || 560;

    this.mode = 'lab';
    this.explodeProgress = 0;
    this.targetExplode = 0;
    this.showMolecules = false;
    this.assemblies = {};
    this.pickables = [];

    this.camAnim = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.initScene();
    this.buildMaterials();
    this.buildModel();
    this.buildMolecules();
    this.setupInteractions();
    this.resetView(true);
  }

  /* ---------------- Escena, cámara y luces ---------------- */
  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d0b0a);
    this.scene.fog = new THREE.FogExp2(0x0d0b0a, 0.014);

    this.camera = new THREE.PerspectiveCamera(34, this.width / this.height, 0.1, 1000);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    this.container.appendChild(canvas);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 110;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.05;
    this.controls.addEventListener('start', () => {
      this.camAnim = null;
    });

    // Piso de exhibición
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(400, 64),
      new THREE.MeshStandardMaterial({ color: 0x14110f, roughness: 0.92, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.4;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Iluminación de sala tenue (para que destaque la linterna)
    this.scene.add(new THREE.HemisphereLight(0xfff1dc, 0x1a1410, 0.35));
    const key = new THREE.DirectionalLight(0xfff4e6, 0.55);
    key.position.set(14, 30, 18);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -30;
    key.shadow.camera.right = 30;
    key.shadow.camera.top = 30;
    key.shadow.camera.bottom = -30;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fd6cc, 0.25);
    rim.position.set(-10, 14, -20);
    this.scene.add(rim);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  handleResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /* ---------------- Materiales ---------------- */
  buildMaterials() {
    this.mat = {
      glass: new THREE.MeshPhysicalMaterial({
        color: 0xe9f3f2,
        metalness: 0,
        roughness: 0.04,
        transparent: true,
        opacity: 0.16,
        envMapIntensity: 2.2,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        side: THREE.DoubleSide,
        depthWrite: false
      }),
      glassSolid: new THREE.MeshPhysicalMaterial({
        color: 0xd8ebe8,
        roughness: 0.08,
        transparent: true,
        opacity: 0.45,
        envMapIntensity: 1.8,
        clearcoat: 1
      }),
      wood: new THREE.MeshPhysicalMaterial({ color: 0xb05a44, map: this.makeWoodTexture(), roughness: 0.38, metalness: 0.02, clearcoat: 0.45, clearcoatRoughness: 0.2 }),
      felt: new THREE.MeshStandardMaterial({ color: 0x79bcd6, roughness: 1, metalness: 0 }),
      lampInner: new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.55, side: THREE.BackSide }),
      brass: new THREE.MeshStandardMaterial({ color: 0xc9a050, metalness: 0.9, roughness: 0.28 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.95, roughness: 0.18 }),
      aluminum: new THREE.MeshStandardMaterial({ color: 0xbfc3c6, metalness: 0.85, roughness: 0.3 }),
      vaneBlack: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.95, metalness: 0 }),
      vaneSilver: new THREE.MeshStandardMaterial({ color: 0xf5f4ef, metalness: 0.15, roughness: 0.45 }),
      vaneEdge: new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 0.6 }),
      lampBody: new THREE.MeshStandardMaterial({ color: 0x1b1b1d, metalness: 0.35, roughness: 0.42, side: THREE.FrontSide }),
      lampLens: new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffd58a, emissiveIntensity: 1.5, roughness: 0.2 }),
      beam: new THREE.MeshBasicMaterial({
        color: 0xffe3a6,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      }),
      highlight: new THREE.MeshBasicMaterial({ color: 0xd4a34a, wireframe: true, transparent: true, opacity: 0.35 })
    };
  }

  makeWoodTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#5a1d14');
    grad.addColorStop(1, '#3d110b');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${100 + Math.random() * 40}, ${30 + Math.random() * 15}, 20, ${0.1 + Math.random() * 0.15})`;
      g.lineWidth = 0.6 + Math.random() * 1.6;
      g.beginPath();
      const y = Math.random() * 128;
      g.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* ---------------- Geometría de la maqueta ---------------- */
  makeAssembly(key) {
    const group = new THREE.Group();
    group.userData.part = key;
    this.assemblies[key] = group;
    this.scene.add(group);
    return group;
  }

  addMesh(group, geo, mat, { pos, rot, cast = true, receive = false, pickable = true } = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    if (pos) mesh.position.set(...pos);
    if (rot) mesh.rotation.set(...rot);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.userData.part = group.userData.part;
    if (pickable) this.pickables.push(mesh);
    group.add(mesh);
    return mesh;
  }

  buildModel() {
    this.buildBase();
    this.buildBulb();
    this.buildPivot();
    this.buildRotor();
    this.buildLamp();
  }

  buildBase() {
    const base = this.makeAssembly('base');
    // Tablero lacado color caoba (como en la vitrina del museo)
    this.addMesh(base, new THREE.BoxGeometry(BOARD.w, 1.0, BOARD.d), this.mat.wood, {
      pos: [BOARD.cx, -0.5, 0],
      receive: true
    });
    // Moldura inferior un poco más ancha
    this.addMesh(base, new THREE.BoxGeometry(BOARD.w + 1.2, 0.4, BOARD.d + 1.2), this.mat.wood, {
      pos: [BOARD.cx, -1.2, 0],
      receive: true
    });
    // Peana redonda de madera del radiómetro
    const profile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(3.3, 0),
      new THREE.Vector2(3.4, 0.15),
      new THREE.Vector2(3.4, 0.75),
      new THREE.Vector2(3.2, 0.95),
      new THREE.Vector2(0, 0.95)
    ];
    this.addMesh(base, new THREE.LatheGeometry(profile, 64), this.mat.wood, { receive: true });
    // Fieltro celeste sobre la peana
    this.addMesh(base, new THREE.CylinderGeometry(2.75, 2.75, 0.1, 64), this.mat.felt, { pos: [0, 1.0, 0], receive: true });
  }

  buildBulb() {
    const bulb = this.makeAssembly('bulb');
    // Ampolla esférica con cuello (un solo perfil de revolución)
    const pts = [];
    pts.push(new THREE.Vector2(0.001, BULB_CENTER.y + BULB_RADIUS + 0.9)); // punta de sellado
    pts.push(new THREE.Vector2(0.18, BULB_CENTER.y + BULB_RADIUS + 0.85));
    pts.push(new THREE.Vector2(0.3, BULB_CENTER.y + BULB_RADIUS + 0.3));
    for (let i = 4; i <= 64; i++) {
      const a = (i / 70) * Math.PI;
      pts.push(new THREE.Vector2(Math.sin(a) * BULB_RADIUS, BULB_CENTER.y + Math.cos(a) * BULB_RADIUS));
    }
    // Cuello angosto y pie ensanchado que se apoya en el fieltro
    pts.push(new THREE.Vector2(0.95, 4.3));
    pts.push(new THREE.Vector2(0.75, 3.4));
    pts.push(new THREE.Vector2(0.9, 2.6));
    pts.push(new THREE.Vector2(1.5, 1.7));
    pts.push(new THREE.Vector2(2.1, 1.15));
    pts.push(new THREE.Vector2(2.2, 1.05));
    const bulbMesh = this.addMesh(bulb, new THREE.LatheGeometry(pts, 96), this.mat.glass, { cast: false });
    bulbMesh.renderOrder = 10;
  }

  buildPivot() {
    const pivot = this.makeAssembly('pivot');
    // Varilla interior de vidrio que sube desde el cuello
    const rodH = ROTOR_Y - 0.6 - 1.2;
    this.addMesh(pivot, new THREE.CylinderGeometry(0.16, 0.28, rodH, 24), this.mat.glassSolid, {
      pos: [0, 1.2 + rodH / 2, 0]
    });
    // Aguja de acero
    this.addMesh(pivot, new THREE.ConeGeometry(0.07, 0.9, 16), this.mat.steel, { pos: [0, ROTOR_Y - 0.25, 0] });
  }

  buildRotor() {
    const rotor = this.makeAssembly('rotor');
    this.rotorSpin = new THREE.Group();
    this.rotorSpin.position.y = ROTOR_Y;
    rotor.add(this.rotorSpin);

    const fakeGroup = { userData: { part: 'rotor' }, add: (m) => this.rotorSpin.add(m) };

    // Capuchón (cojinete de vidrio) que descansa sobre la aguja
    this.addMesh(fakeGroup, new THREE.ConeGeometry(0.28, 0.7, 24, 1, true), this.mat.glassSolid, { pos: [0, 0.35, 0] });
    this.addMesh(fakeGroup, new THREE.SphereGeometry(0.16, 16, 12), this.mat.aluminum, { pos: [0, 0.72, 0] });

    const vaneGeo = new THREE.BoxGeometry(VANE_W, VANE_H, 0.05);
    // Orden de caras de BoxGeometry: +x, -x, +y, -y, +z, -z
    const vaneMats = [
      this.mat.vaneEdge,
      this.mat.vaneEdge,
      this.mat.vaneEdge,
      this.mat.vaneEdge,
      this.mat.vaneBlack, // +z: cara negra (queda atrás al girar)
      this.mat.vaneSilver // -z: cara plateada (avanza)
    ];
    this.vanes = [];
    for (let i = 0; i < 4; i++) {
      const phi = (i * Math.PI) / 2;
      const arm = new THREE.Group();
      arm.rotation.y = phi;
      this.rotorSpin.add(arm);
      const armFake = { userData: { part: 'rotor' }, add: (m) => arm.add(m) };
      // Brazo de alambre fino
      this.addMesh(armFake, new THREE.CylinderGeometry(0.035, 0.035, ARM_LENGTH, 8), this.mat.aluminum, {
        pos: [ARM_LENGTH / 2 + 0.15, 0.4, 0],
        rot: [0, 0, Math.PI / 2]
      });
      const vane = this.addMesh(armFake, vaneGeo, vaneMats, { pos: [ARM_LENGTH + 0.15 + VANE_W / 2 - 0.3, 0.4, 0] });
      this.vanes.push(vane);
    }
  }

  buildLamp() {
    const lamp = this.makeAssembly('lamp');
    const L = LAMP_POS;

    // Base redonda negra atornillada al tablero
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.9, 0.9, 48), this.mat.lampBody);
    foot.position.set(L.x, 0.45, L.z);
    const yokePost = new THREE.Mesh(new THREE.BoxGeometry(0.7, L.y - 0.8, 0.5), this.mat.lampBody);
    yokePost.position.set(L.x - 0.4, 0.8 + (L.y - 0.8) / 2, L.z);
    [foot, yokePost].forEach((m) => {
      m.castShadow = true;
      m.userData.part = 'lamp';
      this.pickables.push(m);
      lamp.add(m);
    });

    // Reflector: cuerpo cilíndrico + campana abierta, apuntando a la ampolla
    this.lampGroup = new THREE.Group();
    this.lampGroup.position.copy(L);
    this.lampGroup.lookAt(BULB_CENTER);
    this.lampGroup.scale.setScalar(LAMP_SCALE);
    lamp.add(this.lampGroup);
    const lampFake = { userData: { part: 'lamp' }, add: (m) => this.lampGroup.add(m) };

    this.addMesh(lampFake, new THREE.CylinderGeometry(1.25, 1.25, 3.4, 40), this.mat.lampBody, {
      pos: [0, 0, -1.9],
      rot: [Math.PI / 2, 0, 0]
    });
    this.addMesh(lampFake, new THREE.TorusGeometry(1.27, 0.08, 10, 40), this.mat.lampBody, { pos: [0, 0, -0.9] });
    // Campana (cono truncado abierto): exterior negro, interior blanco
    const bellGeo = new THREE.CylinderGeometry(2.55, 1.3, 3.2, 48, 1, true);
    this.addMesh(lampFake, bellGeo, this.mat.lampBody, { pos: [0, 0, 1.4], rot: [Math.PI / 2, 0, 0] });
    this.addMesh(lampFake, bellGeo, this.mat.lampInner, { pos: [0, 0, 1.4], rot: [Math.PI / 2, 0, 0], cast: false });
    // Foco visible dentro de la campana
    this.lens = this.addMesh(lampFake, new THREE.SphereGeometry(0.85, 24, 16), this.mat.lampLens, { pos: [0, 0, 0.6] });
    // Eje del soporte en U
    this.addMesh(lampFake, new THREE.CylinderGeometry(0.22, 0.22, 3.2, 12), this.mat.steel, {
      pos: [0, 0, -1.6],
      rot: [0, 0, Math.PI / 2]
    });

    // Haz visible (cono aditivo)
    const dist = (L.distanceTo(BULB_CENTER) - 5.5) / LAMP_SCALE;
    const beamGeo = new THREE.CylinderGeometry(5.4, 2.4, dist, 48, 1, true);
    beamGeo.translate(0, dist / 2, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.beam = new THREE.Mesh(beamGeo, this.mat.beam);
    this.beam.position.z = 3.0;
    this.beam.renderOrder = 20;
    this.lampGroup.add(this.beam);

    // Luz real que ilumina el radiómetro
    this.spot = new THREE.SpotLight(0xffe2a8, 0, 70, Math.PI / 8, 0.45, 1.2);
    this.spot.position.copy(L);
    this.spot.target.position.copy(BULB_CENTER);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.spot);
    this.scene.add(this.spot.target);
  }

  /* ---------------- Moléculas de gas ---------------- */
  buildMolecules() {
    const positions = new Float32Array(MOLECULES * 3);
    const colors = new Float32Array(MOLECULES * 3);
    this.molVel = new Float32Array(MOLECULES * 3);
    for (let i = 0; i < MOLECULES; i++) {
      const p = randomInSphere(BULB_RADIUS - 0.6);
      positions.set([p.x, p.y, p.z], i * 3);
      const v = randomInSphere(1).normalize().multiplyScalar(3);
      this.molVel.set([v.x, v.y, v.z], i * 3);
      colors.set([0.6, 0.85, 0.8], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.3,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    this.molecules = new THREE.Points(geo, mat);
    this.molecules.visible = false;
    this.molecules.renderOrder = 15;
    this.assemblies.bulb.add(this.molecules);
    // Las moléculas viven dentro de la ampolla (coordenadas relativas a su centro)
    this.molecules.position.copy(BULB_CENTER);
  }

  updateMolecules(dt, physics) {
    if (!this.molecules.visible) return;
    const pos = this.molecules.geometry.attributes.position;
    const col = this.molecules.geometry.attributes.color;
    const logP = Math.log10(physics.pressurePa);
    const visible = Math.round(THREE.MathUtils.clamp(THREE.MathUtils.mapLinear(logP, -3, 2, 6, MOLECULES), 6, MOLECULES));
    this.molecules.geometry.setDrawRange(0, visible);

    const hot = physics.deltaT;
    const rotorAngle = this.rotorSpin.rotation.y;
    const tmp = new THREE.Vector3();
    const r2 = (BULB_RADIUS - 0.5) ** 2;
    const rotorLocalY = ROTOR_Y - BULB_CENTER.y + 0.4;

    for (let i = 0; i < visible; i++) {
      const ix = i * 3;
      let x = pos.array[ix];
      let y = pos.array[ix + 1];
      let z = pos.array[ix + 2];
      let vx = this.molVel[ix];
      let vy = this.molVel[ix + 1];
      let vz = this.molVel[ix + 2];

      // Calentamiento junto a las caras negras: rebote más energético
      let heat = 0;
      if (hot > 0.2 && Math.abs(y - rotorLocalY) < VANE_H / 2 + 0.3) {
        tmp.set(x, 0, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -rotorAngle);
        const ang = Math.atan2(-tmp.z, tmp.x);
        const sector = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2);
        const local = tmp.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, -sector);
        const radial = local.x;
        const tangential = local.z;
        if (radial > ARM_LENGTH - 0.3 && radial < ARM_LENGTH + VANE_W + 0.2 && tangential > 0 && tangential < 0.6) {
          heat = Math.min(1, hot / 8);
          const kick = new THREE.Vector3(0, 0, 1).applyAxisAngle(THREE.Object3D.DEFAULT_UP, sector + rotorAngle);
          vx += kick.x * heat * 4;
          vz += kick.z * heat * 4;
        }
      }

      // Relajación hacia la velocidad térmica
      const speed = Math.hypot(vx, vy, vz) || 1;
      const target = 3 + heat * 3;
      const f = 1 + (target / speed - 1) * Math.min(1, dt * 2);
      vx *= f;
      vy *= f;
      vz *= f;

      x += vx * dt;
      y += vy * dt;
      z += vz * dt;
      if (x * x + y * y + z * z > r2) {
        // Rebote especular en la pared de vidrio
        const n = new THREE.Vector3(x, y, z).normalize();
        const d = vx * n.x + vy * n.y + vz * n.z;
        vx -= 2 * d * n.x;
        vy -= 2 * d * n.y;
        vz -= 2 * d * n.z;
        const s = Math.sqrt(r2) * 0.99;
        x = n.x * s;
        y = n.y * s;
        z = n.z * s;
      }
      // Evitar el cuello inferior
      if (y < -BULB_RADIUS + 1.2 && x * x + z * z < 2) vy = Math.abs(vy);

      pos.array[ix] = x;
      pos.array[ix + 1] = y;
      pos.array[ix + 2] = z;
      this.molVel[ix] = vx;
      this.molVel[ix + 1] = vy;
      this.molVel[ix + 2] = vz;

      const s = Math.min(1, (Math.hypot(vx, vy, vz) - 2.5) / 4);
      col.array[ix] = 0.55 + 0.45 * s;
      col.array[ix + 1] = 0.85 - 0.45 * s;
      col.array[ix + 2] = 0.8 - 0.6 * s;
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  setMoleculesVisible(v) {
    this.showMolecules = v;
    this.molecules.visible = v;
  }

  /* ---------------- Interacción ---------------- */
  setupInteractions() {
    const canvas = this.renderer.domElement;
    let downX = 0;
    let downY = 0;
    canvas.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return; // fue un arrastre
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickables, false);
      // Priorizar piezas interiores sobre el vidrio de la ampolla
      const inner = hits.find((h) => h.object.userData.part !== 'bulb');
      const hit = this.mode === 'teardown' ? hits[0] : inner || hits[0];
      if (!hit) return;
      const part = hit.object.userData.part;
      if (this.mode === 'lab' && part === 'lamp') {
        if (this.onLampClick) this.onLampClick();
        return;
      }
      if (this.onPartSelect) this.onPartSelect(part);
    });
  }

  /* ---------------- Cámara ---------------- */
  overviewFraming() {
    const exploded = this.explodeProgress > 0.3 || this.targetExplode > 0.3;
    const aspect = this.width / this.height;
    const portrait = aspect < 1;
    const dist = (exploded ? 66 : 58) * (portrait ? 1.45 : 1);
    const target = new THREE.Vector3(-9, exploded ? 12 : 7.5, 0);
    const dir = new THREE.Vector3(0.38, 0.32, 1).normalize();
    return { pos: target.clone().add(dir.multiplyScalar(dist)), target };
  }

  resetView(immediate = false) {
    const f = this.overviewFraming();
    this.flyTo(f.pos, f.target, immediate ? 0 : 0.8);
    this.clearHighlight();
  }

  zoomBy(factor) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const len = THREE.MathUtils.clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance);
    offset.setLength(len);
    this.flyTo(this.controls.target.clone().add(offset), this.controls.target.clone(), 0.35);
  }

  flyTo(pos, target, duration = 0.8) {
    if (!duration) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.camAnim = null;
      this.controls.update();
      return;
    }
    this.camAnim = {
      fromPos: this.camera.position.clone(),
      toPos: pos.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      t: 0,
      duration
    };
  }

  focusPart(part, immediate = false) {
    this.clearHighlight();
    if (!part || part === 'all' || !this.assemblies[part]) {
      this.resetView(immediate);
      return;
    }
    // Encuadre según la posición desarmada final
    const group = this.assemblies[part];
    const prev = group.position.clone();
    group.position.copy(EXPLODE_OFFSETS[part]).multiplyScalar(this.targetExplode);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    group.position.copy(prev);
    group.updateMatrixWorld(true);

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const portrait = this.width / this.height < 1;
    const dist = Math.max(10, size * (portrait ? 2.3 : 1.7));
    const dir = new THREE.Vector3(0.45, 0.35, 1).normalize();
    this.flyTo(center.clone().add(dir.multiplyScalar(dist)), center, immediate ? 0 : 0.85);
    this.highlight(part);
  }

  highlight(part) {
    this.highlighted = part;
    Object.entries(this.assemblies).forEach(([key, g]) => {
      g.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m.userData.baseOpacity === undefined) {
            m.userData.baseOpacity = m.opacity;
            m.userData.baseTransparent = m.transparent;
          }
        });
        o.userData.dimmed = key !== part;
      });
    });
    this.applyDimming();
  }

  clearHighlight() {
    this.highlighted = null;
    Object.values(this.assemblies).forEach((g) =>
      g.traverse((o) => {
        if (o.isMesh) o.userData.dimmed = false;
      })
    );
    this.applyDimming();
  }

  applyDimming() {
    // Atenúa las piezas no seleccionadas sin clonar materiales compartidos
    Object.values(this.assemblies).forEach((g) =>
      g.traverse((o) => {
        if (!o.isMesh) return;
        if (o.userData.dimmed) {
          if (!o.userData.originalMaterial) {
            o.userData.originalMaterial = o.material;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            const dimmed = mats.map((m) => {
              const c = m.clone();
              c.transparent = true;
              c.opacity = Math.min(m.opacity, 0.12);
              c.depthWrite = false;
              return c;
            });
            o.material = Array.isArray(o.material) ? dimmed : dimmed[0];
          }
        } else if (o.userData.originalMaterial) {
          o.material = o.userData.originalMaterial;
          o.userData.originalMaterial = null;
        }
      })
    );
  }

  /* ---------------- Modos ---------------- */
  setMode(mode, explodeVal = 0, immediate = false) {
    this.mode = mode === 'teardown' ? 'teardown' : 'lab';
    this.targetExplode = this.mode === 'teardown' ? explodeVal : 0;
    if (immediate) this.explodeProgress = this.targetExplode;
    this.clearHighlight();
    this.resetView(immediate);
  }

  setExplodeSlider(v) {
    this.targetExplode = THREE.MathUtils.clamp(v, 0, 1);
    if (this.highlighted) this.focusPart(this.highlighted);
  }

  /* ---------------- Ciclo por cuadro ---------------- */
  update(dt, physics) {
    // Despiece suave
    this.explodeProgress += (this.targetExplode - this.explodeProgress) * Math.min(1, dt * 5);
    const e = easeInOutCubic(this.explodeProgress);
    Object.entries(this.assemblies).forEach(([key, g]) => {
      g.position.copy(EXPLODE_OFFSETS[key]).multiplyScalar(e);
    });

    // Rotor
    this.rotorSpin.rotation.y = physics.angle;

    // Linterna y haz según intensidad
    const I = physics.effectiveIntensity / 1000;
    this.spot.intensity = I * 2600;
    this.spot.position.copy(this.lampGroup.getWorldPosition(new THREE.Vector3()));
    this.mat.lampLens.emissiveIntensity = 0.05 + I * 2.4;
    this.mat.beam.opacity = I * 0.1;
    this.beam.visible = I > 0.005 && this.explodeProgress < 0.05;

    // Moléculas
    this.updateMolecules(dt, physics);

    // Cámara animada
    if (this.camAnim) {
      const a = this.camAnim;
      a.t += dt / a.duration;
      const k = easeInOutCubic(Math.min(1, a.t));
      this.camera.position.lerpVectors(a.fromPos, a.toPos, k);
      this.controls.target.lerpVectors(a.fromTarget, a.toTarget, k);
      if (a.t >= 1) this.camAnim = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

function randomInSphere(r) {
  const v = new THREE.Vector3();
  do {
    v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
  } while (v.lengthSq() > 1);
  return v.multiplyScalar(r);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
