import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- 1. Configuración de la Escena 3D ---
const canvas = document.getElementById('three-canvas');
const scene = new THREE.Scene();
// Fondo oscuro para que resalte el metal
scene.background = new THREE.Color(0x1a1a1a); 

const camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
camera.position.set(0, 5, 14);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(canvas.clientWidth, canvas.clientHeight);
renderer.shadowMap.enabled = true;

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.5, 0);
controls.enableDamping = true;
controls.update();

// Entorno para reflejos metálicos
const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

// Luces
scene.add(new THREE.AmbientLight(0xffffff, 1));
const dirLight = new THREE.DirectionalLight(0xffffff, 2);
dirLight.position.set(5, 10, 5);
dirLight.castShadow = true;
scene.add(dirLight);

// --- 2. Construcción del Modelo 3D ---
const maquina = new THREE.Group();

// Base Azul
const base = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.6, 5.5), new THREE.MeshStandardMaterial({ color: 0x00bcd4, roughness: 0.5 }));
base.position.y = 0.3; base.receiveShadow = true; maquina.add(base);

// Huellas
const huellaGeo = new THREE.CircleGeometry(0.4, 32);
const huellaMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const huella1 = new THREE.Mesh(huellaGeo, huellaMat);
huella1.rotation.x = -Math.PI / 2; huella1.position.set(1.5, 0.61, 1.5);
const huella2 = new THREE.Mesh(huellaGeo, huellaMat);
huella2.rotation.x = -Math.PI / 2; huella2.position.set(1.2, 0.61, 2.2);
maquina.add(huella1, huella2);

// Columna Central
const columna = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4 }));
columna.position.y = 3.35; columna.castShadow = true; maquina.add(columna);

// Patas Amarillas
const pataGeo = new THREE.CylinderGeometry(0.15, 0.15, 6.5, 16);
const pataMat = new THREE.MeshStandardMaterial({ color: 0xc0d600, roughness: 0.3 });
const pataIzq = new THREE.Mesh(pataGeo, pataMat);
pataIzq.position.set(-1.3, 3.25, 0); pataIzq.rotation.z = 0.22; pataIzq.castShadow = true;
const pataDer = new THREE.Mesh(pataGeo, pataMat);
pataDer.position.set(1.3, 3.25, 0); pataDer.rotation.z = -0.22; pataDer.castShadow = true;
maquina.add(pataIzq, pataDer);

// Cúpula Plateada
const cupula = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 64, 64, 0, Math.PI * 2, 0, Math.PI / 1.8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1.0, roughness: 0.1 })
);
cupula.position.y = 6.1; cupula.castShadow = true; maquina.add(cupula);

scene.add(maquina);

// --- 3. Efectos (Chispa y Luz) ---
const puntosChispa = new Float32Array([0.5, 6.5, 1.5, 1.0, 6.8, 2.5, 0.8, 7.0, 3.5, 1.5, 7.5, 5.0]);
const chispaGeo = new THREE.BufferGeometry();
chispaGeo.setAttribute('position', new THREE.BufferAttribute(puntosChispa, 3));
const chispaMat = new THREE.LineBasicMaterial({ color: 0x00ffff, linewidth: 3 });
const chispa = new THREE.Line(chispaGeo, chispaMat);
chispa.visible = false;
scene.add(chispa);

const luzChispa = new THREE.PointLight(0x00ffff, 0, 15);
luzChispa.position.set(1, 7, 3);
scene.add(luzChispa);

// --- 4. Lógica de la Interfaz (UI) y Física Básica ---
const uiVoltaje = document.getElementById('ui-voltaje');
const uiEstado = document.getElementById('ui-estado');
const uiArco = document.getElementById('ui-arco');
const btnMotor = document.getElementById('btn-motor');
const btnChispa = document.getElementById('btn-chispa');
const sliderVelocidad = document.getElementById('slider-velocidad');

let motorEncendido = false;
let voltajeActual = 0;
const VOLTAJE_MAX = 300; // kV
let tiempoChispa = 0;

// Tabs de navegación
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.target).classList.add('active');
    });
});

// Botón Encender/Apagar
btnMotor.addEventListener('click', () => {
    motorEncendido = !motorEncendido;
    if (motorEncendido) {
        btnMotor.innerText = "Apagar Motor";
        btnMotor.classList.remove('btn-primary');
        btnChispa.disabled = false;
        uiEstado.innerText = "Cargando...";
        uiEstado.style.color = "var(--gold)";
    } else {
        btnMotor.innerText = "Encender Motor";
        btnMotor.classList.add('btn-primary');
        btnChispa.disabled = true;
    }
});

// Botón de Chispa Manual
btnChispa.addEventListener('click', () => {
    if (voltajeActual > 50) {
        dispararChispa();
    }
});

function dispararChispa() {
    chispa.visible = true;
    luzChispa.intensity = 8;
    uiArco.innerText = "¡CHISPA!";
    uiArco.style.color = "var(--cyan)";
    
    // Descargar la esfera
    voltajeActual = 0;
    
    setTimeout(() => {
        chispa.visible = false;
        luzChispa.intensity = 0;
        uiArco.innerText = "Inactivo";
        uiArco.style.color = "var(--text-muted)";
    }, 150);
}

// --- 5. Bucle de Animación ---
let reloj = new THREE.Clock();

function animar() {
    requestAnimationFrame(animar);
    const delta = reloj.getDelta();
    controls.update();

    if (motorEncendido) {
        // Rotación del motor
        const velocidad = sliderVelocidad.value / 100; // de 0 a 1
        maquina.rotation.y += velocidad * delta * 2;
        
        // Aumento de voltaje gradual
        voltajeActual += velocidad * delta * 150; // Sube más rápido si el motor va rápido
        
        // Auto-descarga si llega al máximo (ruptura dieléctrica automática)
        if (voltajeActual >= VOLTAJE_MAX) {
            dispararChispa();
        }
        
        // Actualizar UI
        uiVoltaje.innerText = Math.floor(voltajeActual) + " kV";
        
        // Efecto visual de carga (la cúpula brilla un poco más)
        cupula.material.emissive = new THREE.Color(0x00ffff);
        cupula.material.emissiveIntensity = voltajeActual / VOLTAJE_MAX * 0.2;

    } else {
        // Si apaga el motor, el voltaje baja lentamente
        if (voltajeActual > 0) {
            voltajeActual -= delta * 50;
            if (voltajeActual < 0) voltajeActual = 0;
            uiVoltaje.innerText = Math.floor(voltajeActual) + " kV";
            cupula.material.emissiveIntensity = voltajeActual / VOLTAJE_MAX * 0.2;
            
            if (voltajeActual === 0) {
                uiEstado.innerText = "En reposo";
                uiEstado.style.color = "var(--text-muted)";
            }
        }
    }

    // Efecto de vibración de la chispa
    if (chispa.visible) {
        tiempoChispa += 1;
        // Mover un poco el rayo para que parezca que salta
        chispaGeo.attributes.position.array[1] = 6.5 + Math.random() * 0.5;
        chispaGeo.attributes.position.array[4] = 7.0 + Math.random() * 0.5;
        chispaGeo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
}

animar();

// Ajustar al redimensionar
window.addEventListener('resize', () => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
});