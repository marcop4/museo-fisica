import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ============================================================
   Simulador 3D – Generador de Van de Graaff (CONCYTEC)
   Modelo basado en la inspección en sala y la foto de la exhibición.
   ============================================================ */

// --- Opciones ---------------------------------------------------------
const MOSTRAR_ENTORNO = true;     // piso, pared, panel y foto de fondo
const MOSTRAR_ELECTRODO = true;   // esfera de descarga donde salta la chispa

// --- Helpers ----------------------------------------------------------
const $ = (id) => document.getElementById(id);

function canvasTexture(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}

/** Cilindro entre dos puntos (para los tubos inclinados, cables, varillas). */
function cylinderBetween(a, b, radius, material, segments = 24) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, segments), material);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    return m;
}

function roundedRectShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
}

// --- 1. Escena --------------------------------------------------------
const canvas = $('three-canvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(MOSTRAR_ENTORNO ? 0xe9e6df : 0x1a1a1a);

const camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
camera.position.set(0, 4.5, 15);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(canvas.clientWidth, canvas.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.6, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.update();

// Entorno para reflejos metálicos (la cúpula refleja la "sala")
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

scene.add(new THREE.AmbientLight(0xffffff, 0.45));
const dirLight = new THREE.DirectionalLight(0xffffff, 2.2);
dirLight.position.set(5, 11, 7);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
Object.assign(dirLight.shadow.camera, { left: -9, right: 9, top: 10, bottom: -4, near: 1, far: 40 });
dirLight.shadow.bias = -0.0004;
scene.add(dirLight);

// --- 2. Materiales ----------------------------------------------------
const matPlataforma = new THREE.MeshStandardMaterial({ color: 0x1aa3e0, roughness: 0.55 });
const matAzulOscuro = new THREE.MeshStandardMaterial({ color: 0x1c3f94, roughness: 0.45, metalness: 0.3 });
const matCian = new THREE.MeshStandardMaterial({ color: 0x4fd0e8, roughness: 0.5 });
const matTubo = new THREE.MeshStandardMaterial({ color: 0xc3d400, roughness: 0.3, metalness: 0.1 });
const matTela = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.95, transparent: true });
const matMetal = new THREE.MeshStandardMaterial({ color: 0xb9bec5, metalness: 0.9, roughness: 0.25 });
const matCupula = new THREE.MeshStandardMaterial({
    color: 0xffffff, metalness: 1.0, roughness: 0.12, side: THREE.DoubleSide,
    emissive: new THREE.Color(0x00ffff), emissiveIntensity: 0, transparent: true
});

const maquina = new THREE.Group();
scene.add(maquina);

// --- 3. Plataforma azul con huellas, rótulo y ficha -------------------
const plataforma = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.55, 4.6), matPlataforma);
plataforma.position.y = 0.275;
plataforma.receiveShadow = plataforma.castShadow = true;
maquina.add(plataforma);
const Y_TOP = 0.55; // altura de la superficie de la plataforma

// Sendero gris + huellas (lado derecho, como en la exhibición)
const sendero = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRectShape(1.5, 3.3, 0.5)),
    new THREE.MeshStandardMaterial({ color: 0xa9adb3, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1 })
);
sendero.rotation.x = -Math.PI / 2;
sendero.position.set(2.2, Y_TOP + 0.003, 0.1);
maquina.add(sendero);

function crearHuella(x, z, rotY) {
    const g = new THREE.Group();
    const suela = new THREE.Shape(); suela.absellipse(0, 0.2, 0.2, 0.33, 0, Math.PI * 2);
    const talon = new THREE.Shape(); talon.absellipse(0, -0.2, 0.14, 0.14, 0, Math.PI * 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
    const m1 = new THREE.Mesh(new THREE.ShapeGeometry(suela), mat);
    const m2 = new THREE.Mesh(new THREE.ShapeGeometry(talon), mat);
    [m1, m2].forEach((m) => { m.rotation.x = -Math.PI / 2; g.add(m); });
    g.position.set(x, Y_TOP + 0.006, z);
    g.rotation.y = rotY;
    return g;
}
maquina.add(crearHuella(2.0, 1.0, 0.15), crearHuella(2.4, -0.5, -0.1));

// Rótulo «VAN DE GRAAFF»
const texRotulo = canvasTexture(1024, 160, (g, w, h) => {
    g.fillStyle = '#143a7a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = 'bold 104px Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('VAN DE GRAAFF', w / 2, h / 2 + 6);
});
const rotulo = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.44), new THREE.MeshBasicMaterial({ map: texRotulo }));
rotulo.rotation.x = -Math.PI / 2;
rotulo.position.set(-0.7, Y_TOP + 0.004, 1.85);
maquina.add(rotulo);

// Ficha informativa (placa blanca pequeña)
const ficha = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.4 })
);
ficha.rotation.set(-Math.PI / 2, 0, 0.2);
ficha.position.set(-2.5, Y_TOP + 0.004, 0.9);
maquina.add(ficha);

// --- 4. Bastidor azul, bandeja y motor --------------------------------
const bastidor = new THREE.Group();
[-0.5, 0.5].forEach((z) => {
    const riel = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.08, 0.1), matAzulOscuro);
    riel.position.set(0, 0.76, z); bastidor.add(riel);
});
[-1.3, 1.3].forEach((x) => {
    const travesano = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.1), matAzulOscuro);
    travesano.position.set(x, 0.76, 0); bastidor.add(travesano);
    [-0.5, 0.5].forEach((z) => {
        const pata = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), matAzulOscuro);
        pata.position.set(x, 0.66, z); bastidor.add(pata);
    });
});
const bandeja = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.9), matCian);
bandeja.position.set(0, 0.84, 0);
bastidor.add(bandeja);
bastidor.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
maquina.add(bastidor);

const Y_RODILLO = 1.15;

// Motor eléctrico (a la izquierda de la polea inferior)
const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.75, 32), matMetal);
motor.rotation.z = Math.PI / 2;
motor.position.set(-0.95, Y_RODILLO, 0.0);
motor.castShadow = true;
maquina.add(motor);

// Eje del motor + polea de transmisión (gira)
const ejeMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 12), matMetal);
ejeMotor.rotation.z = Math.PI / 2;
ejeMotor.position.set(-0.48, Y_RODILLO, 0);
maquina.add(ejeMotor);

const poleaMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8), matMetal);
poleaMotor.rotation.z = Math.PI / 2;
poleaMotor.position.set(-0.5, Y_RODILLO, 0);
maquina.add(poleaMotor);

// Soportes azules del rodillo
[-0.44, 0.44].forEach((x) => {
    const soporte = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.4), matAzulOscuro);
    soporte.position.set(x, Y_RODILLO - 0.1, 0); soporte.castShadow = true;
    maquina.add(soporte);
});

// Rodillo inferior (gira con la correa) – 10 caras para que se note el giro
const rodilloInf = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.8, 10),
    new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.9, roughness: 0.3, flatShading: true }));
rodilloInf.rotation.z = Math.PI / 2;
rodilloInf.position.set(0, Y_RODILLO, 0);
rodilloInf.castShadow = true;
maquina.add(rodilloInf);

// --- 5. Columna aislante con correa -----------------------------------
const Y_CUPULA = 4.75;     // base de la cúpula
const Y_POLEA_SUP = 5.4;   // polea superior (dentro de la cúpula)

const columna = new THREE.Mesh(new THREE.BoxGeometry(0.9, Y_CUPULA + 0.05 - 1.0, 0.38), matTela);
columna.position.y = (1.0 + Y_CUPULA + 0.05) / 2;
columna.castShadow = true;
maquina.add(columna);

// Correa continua: dos tramos (sube por delante, baja por detrás)
function texturaCorrea() {
    const t = canvasTexture(64, 256, (g, w, h) => {
        g.fillStyle = '#1b1b1f'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#44444c';
        for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 6);
        g.fillStyle = '#2c2c32'; g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 8);
    return t;
}
const ALTO_CORREA = Y_POLEA_SUP - Y_RODILLO;
const texSube = texturaCorrea();
const texBaja = texturaCorrea();
const tramoSube = new THREE.Mesh(new THREE.PlaneGeometry(0.7, ALTO_CORREA),
    new THREE.MeshStandardMaterial({ map: texSube, roughness: 0.8, side: THREE.DoubleSide }));
const tramoBaja = tramoSube.clone();
tramoBaja.material = new THREE.MeshStandardMaterial({ map: texBaja, roughness: 0.8, side: THREE.DoubleSide });
tramoSube.position.set(0, (Y_RODILLO + Y_POLEA_SUP) / 2, 0.14);
tramoBaja.position.set(0, (Y_RODILLO + Y_POLEA_SUP) / 2, -0.14);
maquina.add(tramoSube, tramoBaja);

// --- 6. Tubos de soporte amarillo-verdosos ----------------------------
const tuboIzq = cylinderBetween(new THREE.Vector3(-1.3, 0.8, 0), new THREE.Vector3(-0.58, Y_CUPULA + 0.03, 0), 0.17, matTubo);
const tuboDer = cylinderBetween(new THREE.Vector3(1.3, 0.8, 0), new THREE.Vector3(0.58, Y_CUPULA + 0.03, 0), 0.17, matTubo);
maquina.add(tuboIzq, tuboDer);

// --- 7. Cúpula metálica con polea superior y peine --------------------
const cupulaGrupo = new THREE.Group();
cupulaGrupo.position.y = Y_CUPULA;
maquina.add(cupulaGrupo);

// Perfil de revolución: base plana → pared corta → casquete elíptico
const perfil = [
    new THREE.Vector2(0.5, 0), new THREE.Vector2(1.0, 0), new THREE.Vector2(1.07, 0.03),
    new THREE.Vector2(1.1, 0.1), new THREE.Vector2(1.1, 0.55)
];
for (let i = 1; i <= 24; i++) {
    const a = (i / 24) * Math.PI / 2;
    perfil.push(new THREE.Vector2(Math.max(1.1 * Math.cos(a), 0.0001), 0.55 + 1.65 * Math.sin(a)));
}
const cupula = new THREE.Mesh(new THREE.LatheGeometry(perfil, 72), matCupula);
cupula.castShadow = true;
cupulaGrupo.add(cupula);

// Costura de unión de las dos mitades
const costura = new THREE.Mesh(new THREE.TorusGeometry(1.101, 0.012, 8, 72), matMetal);
costura.rotation.x = Math.PI / 2;
costura.position.y = 0.42;
cupulaGrupo.add(costura);

// Polea superior (dentro de la esfera)
const poleaSup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.8, 10),
    new THREE.MeshStandardMaterial({ color: 0x8f949b, metalness: 0.8, roughness: 0.35, flatShading: true }));
poleaSup.rotation.z = Math.PI / 2;
poleaSup.position.set(0, Y_POLEA_SUP - Y_CUPULA, 0);
cupulaGrupo.add(poleaSup);

// Peine metálico que recoge la carga (puntas hacia la correa)
const peine = new THREE.Group();
const regleta = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.04), matMetal);
peine.add(regleta);
for (let i = 0; i < 15; i++) {
    const diente = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.12, 6), matMetal);
    diente.rotation.x = Math.PI / 2;            // punta hacia +z
    diente.position.set(-0.32 + i * 0.0457, 0, 0.06);
    peine.add(diente);
}
peine.position.set(0, 0.35, -0.3);              // junto al tramo trasero (zona de captación)
cupulaGrupo.add(peine);

// --- 8. Cable de alimentación hacia la pared --------------------------
const curvaCable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.32, Y_RODILLO, 0), new THREE.Vector3(-1.9, 0.75, -0.3),
    new THREE.Vector3(-2.7, 0.58, -1.0), new THREE.Vector3(-3.5, 0.12, -1.8),
    new THREE.Vector3(-4.6, 0.02, -2.8), new THREE.Vector3(-5.5, 0.3, -3.65)
]);
const cable = new THREE.Mesh(new THREE.TubeGeometry(curvaCable, 60, 0.03, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a8d92, roughness: 0.7 }));
cable.castShadow = true;
maquina.add(cable);

// --- 9. Entorno de sala (piso, pared, panel y foto) -------------------
if (MOSTRAR_ENTORNO) {
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(26, 16),
        new THREE.MeshStandardMaterial({ color: 0xcfc9c0, roughness: 0.55 }));
    piso.rotation.x = -Math.PI / 2; piso.position.z = -1; piso.receiveShadow = true;
    scene.add(piso);

    const pared = new THREE.Mesh(new THREE.PlaneGeometry(26, 10),
        new THREE.MeshStandardMaterial({ color: 0xf1eee7, roughness: 0.9 }));
    pared.position.set(0, 5, -3.8); pared.receiveShadow = true;
    scene.add(pared);

    const enchufe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.03), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    enchufe.position.set(-5.5, 0.35, -3.78);
    scene.add(enchufe);

    // Panel «El mundo de la electricidad»
    const texPanel = canvasTexture(512, 600, (g, w, h) => {
        g.fillStyle = '#1565c0'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(w * 0.62, h * 0.5, w * 0.42, h * 0.46, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1e88e5'; g.fillRect(w * 0.38, h * 0.1, w * 0.52, 60);
        g.fillStyle = '#fff'; g.font = 'bold 30px Arial'; g.textAlign = 'center';
        g.fillText('El mundo de la electricidad', w * 0.64, h * 0.1 + 40);
        g.fillStyle = '#9aa3ad';
        for (let i = 0; i < 12; i++) g.fillRect(w * 0.4, h * 0.25 + i * 26, w * (0.42 - (i % 3) * 0.04), 7);
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.2), new THREE.MeshBasicMaterial({ map: texPanel }));
    panel.position.set(-3.7, 5.1, -3.77);
    scene.add(panel);

    // Fotografía (marcador de posición; cambiar por TextureLoader().load('/foto.jpg'))
    const texFoto = canvasTexture(400, 300, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d9d2c5'); gr.addColorStop(1, '#a89f90');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = '#7b2d26'; g.fillRect(60, 120, 60, 180);
        g.fillStyle = '#4a4a52'; g.fillRect(250, 60, 90, 240);
    });
    const foto = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: texFoto }));
    foto.position.set(3.6, 5.3, -3.77);
    scene.add(foto);
}

// --- 10. Esfera de descarga y chispa ----------------------------------
const PUNTO_INICIO = new THREE.Vector3(1.07, 5.65, 0);   // superficie de la cúpula
const PUNTO_FIN = new THREE.Vector3(2.2, 5.65, 0.3);     // hacia el electrodo

if (MOSTRAR_ELECTRODO) {
    const varilla = cylinderBetween(new THREE.Vector3(2.4, Y_TOP, 0.3), new THREE.Vector3(2.4, 5.45, 0.3), 0.04, matMetal, 12);
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 32), matMetal);
    bola.position.set(2.4, 5.65, 0.3); bola.castShadow = true;
    scene.add(varilla, bola);
}

const N_PUNTOS_CHISPA = 14;
const posChispa = new Float32Array(N_PUNTOS_CHISPA * 3);
const chispaGeo = new THREE.BufferGeometry();
chispaGeo.setAttribute('position', new THREE.BufferAttribute(posChispa, 3));
const chispa = new THREE.Line(chispaGeo, new THREE.LineBasicMaterial({ color: 0xbff8ff }));
chispa.visible = false;
chispa.frustumCulled = false;
scene.add(chispa);

const luzChispa = new THREE.PointLight(0x66ffff, 0, 15);
luzChispa.position.copy(PUNTO_INICIO).lerp(PUNTO_FIN, 0.5);
scene.add(luzChispa);

/** Genera un rayo en zigzag entre cúpula y electrodo (se llama cada fotograma). */
function actualizarChispa() {
    const dir = new THREE.Vector3().subVectors(PUNTO_FIN, PUNTO_INICIO);
    for (let i = 0; i < N_PUNTOS_CHISPA; i++) {
        const t = i / (N_PUNTOS_CHISPA - 1);
        const amp = Math.sin(t * Math.PI) * 0.2;
        const p = new THREE.Vector3().copy(PUNTO_INICIO).addScaledVector(dir, t);
        p.x += (Math.random() - 0.5) * amp * 0.5;
        p.y += (Math.random() - 0.5) * amp * 2;
        p.z += (Math.random() - 0.5) * amp * 2;
        posChispa.set([p.x, p.y, p.z], i * 3);
    }
    chispaGeo.attributes.position.needsUpdate = true;
}

// --- 11. Partículas de carga sobre la correa (vista interior) ---------
const N_CARGAS = 24;
const cargasGeo = new THREE.BufferGeometry();
cargasGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_CARGAS * 3), 3));
const cargas = new THREE.Points(cargasGeo, new THREE.PointsMaterial({ color: 0xffd54f, size: 0.09 }));
cargas.visible = false;
cargas.frustumCulled = false;
scene.add(cargas);
let faseCargas = 0;

// --- 12. Vista interior (cúpula y columna translúcidas) ---------------
let interior = false;
function setInterior(on) {
    interior = on;
    const o = on ? 0.18 : 1;
    [matCupula, matTela].forEach((m) => { m.opacity = o; m.depthWrite = !on; m.needsUpdate = true; });
    cargas.visible = on;
    const btn = $('btn-interior');
    if (btn) btn.innerText = on ? 'Ocultar interior' : 'Ver interior';
}
const btnInterior = $('btn-interior');
if (btnInterior) btnInterior.addEventListener('click', () => setInterior(!interior));
window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'i') setInterior(!interior); });

// --- 13. Interfaz y física básica -------------------------------------
const uiVoltaje = $('ui-voltaje');
const uiEstado = $('ui-estado');
const uiArco = $('ui-arco');
const btnMotor = $('btn-motor');
const btnChispa = $('btn-chispa');
const sliderVelocidad = $('slider-velocidad');

let motorEncendido = false;
let voltajeActual = 0;
const VOLTAJE_MAX = 300; // kV (valor didáctico; el aire se rompe a ~3 MV/m)
let velActual = 0;       // velocidad real de la correa (0..1), con inercia
let tiempoChispa = 0;    // segundos restantes de chispa visible

// document.querySelectorAll('.tab').forEach((tab) => {
//     tab.addEventListener('click', () => {
//         document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
//         document.querySelectorAll('.content-section').forEach((s) => s.classList.remove('active'));
//         tab.classList.add('active');
//         $(tab.dataset.target).classList.add('active');
//     });
// });

document.querySelectorAll('.section-nav-link').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.section-nav-link').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.target).classList.add('active');
    });
});


btnMotor.addEventListener('click', () => {
    motorEncendido = !motorEncendido;
    if (motorEncendido) {
        btnMotor.innerText = 'Apagar Motor';
        btnMotor.classList.remove('btn-primary');
        btnChispa.disabled = false;
        uiEstado.innerText = 'Cargando...';
        uiEstado.style.color = 'var(--gold)';
    } else {
        btnMotor.innerText = 'Encender Motor';
        btnMotor.classList.add('btn-primary');
        btnChispa.disabled = true;
    }
});

btnChispa.addEventListener('click', () => {
    if (voltajeActual > 50) dispararChispa();
});

function dispararChispa() {
    chispa.visible = true;
    luzChispa.intensity = 8;
    tiempoChispa = 0.18;
    uiArco.innerText = '¡CHISPA!';
    uiArco.style.color = 'var(--cyan)';
    voltajeActual = 0; // la esfera se descarga
}

function terminarChispa() {
    chispa.visible = false;
    luzChispa.intensity = 0;
    uiArco.innerText = 'Inactivo';
    uiArco.style.color = 'var(--text-muted)';
}

// --- 14. Bucle de animación -------------------------------------------
const reloj = new THREE.Clock();
const R_RODILLO = 0.17, R_POLEA_SUP = 0.2;
const UNIDADES_CORREA_POR_S = 3.2; // velocidad lineal de la correa a 100 %
const REPETICIONES = 8;

function animar() {
    requestAnimationFrame(animar);
    const delta = Math.min(reloj.getDelta(), 0.05);
    controls.update();

    // La correa acelera / frena con inercia (el motor no cambia de régimen al instante)
    const objetivo = motorEncendido ? (sliderVelocidad ? sliderVelocidad.value / 100 : 0.5) : 0;
    velActual += (objetivo - velActual) * Math.min(1, delta * 1.5);
    if (velActual < 0.002) velActual = 0;

    // Movimiento mecánico: correa, rodillos y polea del motor (la máquina NO rota)
    const vLineal = velActual * UNIDADES_CORREA_POR_S;
    const dTex = (vLineal * delta * REPETICIONES) / ALTO_CORREA;
    texSube.offset.y += dTex;   // tramo delantero sube
    texBaja.offset.y -= dTex;   // tramo trasero baja
    rodilloInf.rotation.x -= (vLineal / R_RODILLO) * delta;
    poleaSup.rotation.x -= (vLineal / R_POLEA_SUP) * delta;
    poleaMotor.rotation.x -= (vLineal / 0.1) * delta * 0.5;
    ejeMotor.rotation.x = poleaMotor.rotation.x;

    // Carga y descarga
    if (motorEncendido) {
        voltajeActual += velActual * delta * 150;
        if (voltajeActual >= VOLTAJE_MAX) dispararChispa(); // ruptura dieléctrica automática
    } else if (voltajeActual > 0) {
        voltajeActual = Math.max(0, voltajeActual - delta * 50); // fuga lenta
        if (voltajeActual === 0 && !chispa.visible) {
            uiEstado.innerText = 'En reposo';
            uiEstado.style.color = 'var(--text-muted)';
        }
    }
    uiVoltaje.innerText = Math.floor(voltajeActual) + ' kV';
    matCupula.emissiveIntensity = (voltajeActual / VOLTAJE_MAX) * 0.25;

    // Chispa con zigzag aleatorio
    if (chispa.visible) {
        actualizarChispa();
        luzChispa.intensity = 5 + Math.random() * 5;
        tiempoChispa -= delta;
        if (tiempoChispa <= 0) terminarChispa();
    }

    // Cargas subiendo por el tramo delantero (solo visibles en vista interior)
    if (cargas.visible) {
        faseCargas = (faseCargas + (vLineal * delta) / ALTO_CORREA) % 1;
        const pos = cargasGeo.attributes.position.array;
        const visibles = Math.round(N_CARGAS * Math.min(1, voltajeActual / VOLTAJE_MAX + 0.15));
        for (let i = 0; i < N_CARGAS; i++) {
            const t = (i / N_CARGAS + faseCargas) % 1;
            pos[i * 3] = ((i * 7) % 5 - 2) * 0.12;
            pos[i * 3 + 1] = Y_RODILLO + t * ALTO_CORREA;
            pos[i * 3 + 2] = i < visibles ? 0.16 : 100; // las "ocultas" se mandan fuera de vista
        }
        cargasGeo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
}

animar();

window.addEventListener('resize', () => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
});
