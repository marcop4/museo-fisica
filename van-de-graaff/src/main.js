import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Elementos del DOM
const canvas = document.getElementById('three-canvas');
const uiVoltaje = document.getElementById('lbl-voltaje');
const uiEstado = document.getElementById('lbl-estado');
const uiArco = document.getElementById('lbl-arco');
const btnMotor = document.getElementById('btn-motor');
const btnChispa = document.getElementById('btn-chispa');
const sliderVelocidad = document.getElementById('slider-velocidad');

// 1. Configuración Three.js
const scene = new THREE.Scene();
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

const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

// Luces
scene.add(new THREE.AmbientLight(0xffffff, 0.8));
const dirLight = new THREE.DirectionalLight(0xffffff, 2);
dirLight.position.set(5, 10, 5);
dirLight.castShadow = true;
scene.add(dirLight);

// 2. Modelo 3D (Van de Graaff)
const maquina = new THREE.Group();

// Base
const base = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.6, 5.5), new THREE.MeshStandardMaterial({ color: 0x00bcd4, roughness: 0.5 }));
base.position.y = 0.3; base.receiveShadow = true; maquina.add(base);

// Columna y Patas
const columna = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4 }));
columna.position.y = 3.35; columna.castShadow = true; maquina.add(columna);

const pataGeo = new THREE.CylinderGeometry(0.15, 0.15, 6.5, 16);
const pataMat = new THREE.MeshStandardMaterial({ color: 0xc0d600, roughness: 0.3 });
const pataIzq = new THREE.Mesh(pataGeo, pataMat); pataIzq.position.set(-1.3, 3.25, 0); pataIzq.rotation.z = 0.22;
const pataDer = new THREE.Mesh(pataGeo, pataMat); pataDer.position.set(1.3, 3.25, 0); pataDer.rotation.z = -0.22;
maquina.add(pataIzq, pataDer);

// Cúpula
const cupula = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 64, 64, 0, Math.PI * 2, 0, Math.PI / 1.8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1.0, roughness: 0.1 })
);
cupula.position.y = 6.1; cupula.castShadow = true; maquina.add(cupula);
scene.add(maquina);

// Chispa
const chispaGeo = new THREE.BufferGeometry();
chispaGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0.5, 6.5, 1.5, 1.5, 7.5, 4.0]), 3));
const chispa = new THREE.Line(chispaGeo, new THREE.LineBasicMaterial({ color: 0x00ffff, linewidth: 3 }));
chispa.visible = false; scene.add(chispa);

const luzChispa = new THREE.PointLight(0x00ffff, 0, 15);
luzChispa.position.set(1, 7, 3); scene.add(luzChispa);

// 3. Lógica de Física y UI
let motorEncendido = false;
let voltaje = 0;
const VOLTAJE_MAX = 300; // kV
let sparkTimer = null;

btnMotor.addEventListener('click', () => {
    motorEncendido = !motorEncendido;
    btnMotor.innerText = motorEncendido ? "Apagar Motor" : "Encender Motor";
    btnMotor.classList.toggle('btn-primary');
    btnChispa.disabled = !motorEncendido;
    uiEstado.innerText = motorEncendido ? "Cargando..." : "En reposo";
    uiEstado.style.color = motorEncendido ? "var(--gold)" : "var(--text-muted)";
});

btnChispa.addEventListener('click', () => { if (voltaje > 30) dispararChispa(); });

function dispararChispa() {
    chispa.visible = true;
    luzChispa.intensity = 8;
    uiArco.innerText = "¡CHISPA!";
    uiArco.style.color = "var(--cyan)";
    voltaje = 0;
    
    clearTimeout(sparkTimer);
    sparkTimer = setTimeout(() => {
        chispa.visible = false;
        luzChispa.intensity = 0;
        uiArco.innerText = "Inactivo";
        uiArco.style.color = "var(--text-muted)";
    }, 150);
}

// Bucle de animación
const reloj = new THREE.Clock();
function animar() {
    requestAnimationFrame(animar);
    const delta = reloj.getDelta();
    controls.update();

    if (motorEncendido) {
        const vel = sliderVelocidad.value / 100;
        maquina.rotation.y += vel * delta * 2;
        voltaje += vel * delta * 120;

        if (voltaje >= VOLTAJE_MAX) dispararChispa();

        uiVoltaje.innerText = Math.floor(voltaje) + " kV";
        cupula.material.emissive = new THREE.Color(0x00ffff);
        cupula.material.emissiveIntensity = (voltaje / VOLTAJE_MAX) * 0.3;
    } else if (voltaje > 0) {
        voltaje -= delta * 50;
        if (voltaje < 0) voltaje = 0;
        uiVoltaje.innerText = Math.floor(voltaje) + " kV";
        cupula.material.emissiveIntensity = (voltaje / VOLTAJE_MAX) * 0.3;
        if (voltaje === 0) { uiEstado.innerText = "En reposo"; uiEstado.style.color = "var(--text-muted)"; }
    }

    if (chispa.visible) {
        chispaGeo.attributes.position.array[1] = 6.5 + Math.random() * 0.5;
        chispaGeo.attributes.position.array[4] = 7.5 + Math.random() * 0.5;
        chispaGeo.attributes.position.needsUpdate = true;
    }
    renderer.render(scene, camera);
}
animar();

window.addEventListener('resize', () => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
});
// ==========================================
// LÓGICA DE LAS PESTAÑAS (TABS)
// ==========================================
document.querySelectorAll('.section-nav-link').forEach(tab => {
    tab.addEventListener('click', (e) => {
        e.preventDefault();
        
        // Quitar clase active de todas las pestañas y secciones
        document.querySelectorAll('.section-nav-link').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
        
        // Agregar clase active a la pestaña clickeada y a su sección correspondiente
        tab.classList.add('active');
        const targetId = tab.getAttribute('data-target');
        document.getElementById(targetId).classList.add('active');
    });
});
