import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const BOARD_TOP = 0.22;
const DIAL_HEIGHT = 1.12;
const LAB_WIRE_LENGTH = 4.75;
const UP = new THREE.Vector3(0, 1, 0);

function material(color, metalness = 0, roughness = 0.55) {
    return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function addMesh(parent, geometry, surface, x = 0, y = 0, z = 0) {
    const object = new THREE.Mesh(geometry, surface);
    object.position.set(x, y, z);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
}

function cylinder(parent, radius, height, surface, x, y, z, segments = 32) {
    return addMesh(parent, new THREE.CylinderGeometry(radius, radius, height, segments), surface, x, y, z);
}

function box(parent, width, height, depth, surface, x, y, z) {
    return addMesh(parent, new THREE.BoxGeometry(width, height, depth), surface, x, y, z);
}

function roundedSlab(parent, width, depth, thickness, y, radius, surface, x = 0, z = 0) {
    const w = width / 2;
    const d = depth / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-w + radius, -d);
    shape.lineTo(w - radius, -d);
    shape.quadraticCurveTo(w, -d, w, -d + radius);
    shape.lineTo(w, d - radius);
    shape.quadraticCurveTo(w, d, w - radius, d);
    shape.lineTo(-w + radius, d);
    shape.quadraticCurveTo(-w, d, -w, d - radius);
    shape.lineTo(-w, -d + radius);
    shape.quadraticCurveTo(-w, -d, -w + radius, -d);
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelSize: 0.035,
        bevelThickness: 0.035,
        bevelSegments: 3,
        curveSegments: 8,
    });
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, 0.5 + positions.getX(i) / width, 0.5 - positions.getZ(i) / depth);
    }
    return addMesh(parent, geometry, surface, x, y, z);
}

function tube(parent, points, radius, surface, cornerRadius = 0.12) {
    const vertices = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const path = new THREE.CurvePath();
    let start = vertices[0];
    for (let i = 1; i < vertices.length - 1; i++) {
        const bend = vertices[i];
        const next = vertices[i + 1];
        const before = bend.clone().lerp(start, Math.min(0.35, cornerRadius / bend.distanceTo(start)));
        const after = bend.clone().lerp(next, Math.min(0.35, cornerRadius / bend.distanceTo(next)));
        path.add(new THREE.LineCurve3(start, before));
        path.add(new THREE.QuadraticBezierCurve3(before, bend, after));
        start = after;
    }
    path.add(new THREE.LineCurve3(start, vertices.at(-1)));
    return addMesh(parent, new THREE.TubeGeometry(path, Math.max(12, points.length * 9), radius, 10, false), surface);
}

function canvasTexture(width, height, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d'));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

function woodTexture() {
    return canvasTexture(1024, 512, context => {
        const gradient = context.createLinearGradient(0, 0, 1024, 512);
        gradient.addColorStop(0, '#553127');
        gradient.addColorStop(0.45, '#6f4635');
        gradient.addColorStop(0.7, '#624032');
        gradient.addColorStop(1, '#472a21');
        context.fillStyle = gradient;
        context.fillRect(0, 0, 1024, 512);
        let seed = 21644;
        const random = () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
        for (let i = 0; i < 850; i++) {
            const y = random() * 530 - 9;
            const x = random() * 180 - 185;
            const bend = 7 + random() * 23;
            context.strokeStyle = random() > 0.46
                ? `rgba(230, 167, 117, ${0.012 + random() * 0.045})`
                : `rgba(27, 12, 9, ${0.025 + random() * 0.13})`;
            context.lineWidth = 0.35 + random() * 2.8;
            context.beginPath();
            context.moveTo(x, y);
            context.bezierCurveTo(260, y + bend, 680, y - bend, 1030, y + bend * 0.6);
            context.stroke();
        }
    });
}

function compassTexture() {
    return canvasTexture(512, 512, context => {
        const gradient = context.createRadialGradient(234, 224, 24, 256, 256, 256);
        gradient.addColorStop(0, '#f7f5d8');
        gradient.addColorStop(1, '#b9c2a4');
        context.fillStyle = gradient;
        context.fillRect(0, 0, 512, 512);
        context.strokeStyle = '#617261';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(256, 256, 233, 0, Math.PI * 2);
        context.stroke();
        for (let degree = 0; degree < 360; degree += 5) {
            const angle = degree * Math.PI / 180;
            const major = degree % 30 === 0;
            const inner = major ? 207 : 220;
            context.lineWidth = major ? 4 : 1.5;
            context.strokeStyle = major ? '#354b43' : '#6f816e';
            context.beginPath();
            context.moveTo(256 + Math.sin(angle) * inner, 256 - Math.cos(angle) * inner);
            context.lineTo(256 + Math.sin(angle) * 233, 256 - Math.cos(angle) * 233);
            context.stroke();
        }
        context.fillStyle = '#899885';
        context.beginPath();
        context.moveTo(256, 110);
        context.lineTo(272, 240);
        context.lineTo(402, 256);
        context.lineTo(272, 272);
        context.lineTo(256, 402);
        context.lineTo(240, 272);
        context.lineTo(110, 256);
        context.lineTo(240, 240);
        context.closePath();
        context.fill();
        context.font = 'bold 50px Georgia, serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillStyle = '#a33825';
        context.fillText('N', 256, 76);
        context.fillStyle = '#344c46';
        context.fillText('E', 431, 256);
        context.fillText('S', 256, 434);
        context.fillText('O', 79, 256);
    });
}

function screw(parent, surface, slot, x, y, z, radius = 0.085) {
    cylinder(parent, radius, 0.029, surface, x, y, z, 20);
    box(parent, radius * 1.15, 0.003, radius * 0.18, slot, x, y + 0.015, z).rotation.y = 0.52;
}

function needleGeometry(radius, direction) {
    const shape = new THREE.Shape();
    shape.moveTo(0, direction * radius * 0.72);
    shape.lineTo(radius * 0.095, 0);
    shape.lineTo(-radius * 0.095, 0);
    shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
}

function addCompass(parent, x, y, z, radius, surfaces) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    cylinder(group, radius * 1.045, 0.17, surfaces.case, 0, -0.14, 0, 48);
    cylinder(group, radius * 0.945, 0.026, surfaces.case, 0, -0.041, 0, 64);
    const face = addMesh(group, new THREE.CircleGeometry(radius * 0.95, 64), surfaces.dial, 0, -0.026, 0);
    face.rotation.x = -Math.PI / 2;
    const bezel = addMesh(group, new THREE.TorusGeometry(radius * 0.977, 0.044, 12, 64), surfaces.bezel, 0, -0.025, 0);
    bezel.rotation.x = -Math.PI / 2;
    const highlight = addMesh(group, new THREE.TorusGeometry(radius * 0.94, 0.006, 8, 64, Math.PI * 0.3), surfaces.silver, 0, -0.008, 0);
    highlight.rotation.set(-Math.PI / 2, 0, -0.3);
    const needle = new THREE.Group();
    group.add(needle);
    addMesh(needle, needleGeometry(radius, 1), surfaces.red);
    addMesh(needle, needleGeometry(radius, -1), surfaces.ink);
    cylinder(group, 0.036, 0.023, surfaces.silver, 0, 0.011, 0, 20);
    return needle;
}

function buildMuseum(scene, surfaces) {
    const group = new THREE.Group();
    scene.add(group);
    roundedSlab(group, 9.25, 4.34, 0.16, -0.025, 0.12, surfaces.woodEdge);
    roundedSlab(group, 9.22, 4.31, 0.075, BOARD_TOP - 0.11, 0.12, surfaces.wood);
    for (const x of [-4.37, 4.37]) {
        for (const z of [-1.89, 1.89]) {
            screw(group, surfaces.silver, surfaces.ink, x, BOARD_TOP + 0.009, z, 0.092);
        }
    }

    const parts = {};
    for (const id of ['brujulas', 'conductor', 'bombilla', 'terminales']) {
        const part = new THREE.Group();
        part.userData.part = id;
        parts[id] = part;
        group.add(part);
    }
    const compassCase = surfaces.case.clone();
    const wireGold = surfaces.gold.clone();
    const socketGold = surfaces.gold.clone();
    const terminalBlue = surfaces.blue.clone();
    parts.brujulas.userData.accent = compassCase;
    parts.conductor.userData.accent = wireGold;
    parts.bombilla.userData.accent = socketGold;
    parts.terminales.userData.accent = terminalBlue;

    const stations = [-2.45, -0.16, 2.16];
    for (const [index, x] of stations.entries()) {
        box(parts.brujulas, 0.36, 0.063, 0.38, surfaces.silver, x - 0.43, 0.26, 0.64);
        box(parts.brujulas, 0.29, 0.065, 0.39, compassCase, x + 0.68, 0.25, 0.51);
        screw(parts.brujulas, surfaces.ink, surfaces.silver, x - 0.43, 0.3, 0.55, 0.044);
        screw(parts.brujulas, surfaces.ink, surfaces.silver, x - 0.43, 0.3, 0.74, 0.044);
        tube(parts.brujulas, [[x + 0.66, 0.28, 0.54], [x + 0.66, 0.62, 0.37], [x + 0.49, 0.62, 0.14]], 0.058, compassCase);
        tube(parts.brujulas, [[x - 0.62, 0.275, 0.55], [x - 0.62, 0.63, 0.34], [x - 0.55, 0.63, 0.12]], 0.022, surfaces.silver);
        const needle = addCompass(parts.brujulas, x, 0.71, 0.08, 0.61, {
            ...surfaces,
            case: compassCase,
        });
        needle.rotation.y = THREE.MathUtils.degToRad([12, 4, -9][index]);

        const socket = roundedSlab(parts.terminales, 0.28, 0.33, 0.04, 0.25, 0.035, surfaces.brass, x, 1.18);
        socket.rotation.y = 0.16;
        cylinder(parts.terminales, 0.1, 0.09, surfaces.ink, x, 0.32, 1.18, 22);
        screw(parts.terminales, surfaces.silver, surfaces.case, x, 0.372, 1.18, 0.065);
        tube(parts.terminales, [[x, 0.31, 1.3], [x, 0.285, 1.79]], 0.053, terminalBlue);
        if (index < 2) {
            tube(parts.conductor, [[x, 0.36, 1.13], [x, 0.66, 0.81], [x, 0.75, 0.13], [x, 0.67, -0.53], [x, 0.4, -0.74]], 0.015, surfaces.ink);
        }
    }
    tube(parts.terminales, [[-3.93, 0.28, 0.66], [-4.02, 0.28, 1.68]], 0.051, terminalBlue);

    tube(parts.conductor, [[-3.92, 0.285, 0.44], [-3.92, 0.285, -1.1], [-3.5, 0.285, -1.1]], 0.037, wireGold);
    tube(parts.conductor, [
        [-3.05, 0.29, -1.08], [-2.76, 0.29, -1.08], [-2.76, 0.29, -1.36],
        [2.16, 0.29, -1.36], [2.16, 0.29, -0.66], [2.16, 0.85, -0.61],
    ], 0.038, wireGold);
    for (const x of stations.slice(0, 2)) {
        tube(parts.conductor, [[x, 0.29, -1.37], [x, 0.29, -0.96], [x, 0.4, -0.74]], 0.032, wireGold);
    }
    tube(parts.conductor, [[2.16, 0.85, -0.63], [2.16, 0.85, 0.63], [2.16, 0.35, 1.11]], 0.043, surfaces.copper);
    for (let i = 0; i < 17; i++) {
        addMesh(parts.conductor, new THREE.TorusGeometry(0.051, 0.01, 7, 12), surfaces.copper, 2.16, 0.85, -0.56 + i * 0.065);
    }

    const bulb = parts.bombilla;
    bulb.position.set(-3.28, BOARD_TOP, -1.1);
    cylinder(bulb, 0.315, 0.081, surfaces.case, 0, 0.045, 0);
    cylinder(bulb, 0.2, 0.16, surfaces.ink, 0, 0.16, 0);
    cylinder(bulb, 0.3, 0.11, socketGold, 0, 0.29, 0);
    cylinder(bulb, 0.269, 0.09, surfaces.bezel, 0, 0.35, 0);
    for (const h of [0.29, 0.345, 0.4]) {
        addMesh(bulb, new THREE.TorusGeometry(0.265, 0.023, 8, 48), surfaces.silver, 0, h, 0).rotation.x = -Math.PI / 2;
    }
    cylinder(bulb, 0.14, 0.13, surfaces.silver, 0, 0.42, 0);
    tube(bulb, [[-0.07, 0.43, 0], [-0.079, 0.69, 0], [-0.034, 0.79, 0]], 0.013, surfaces.silver);
    tube(bulb, [[0.07, 0.43, 0], [0.079, 0.69, 0], [0.034, 0.79, 0]], 0.013, surfaces.silver);
    tube(bulb, [[-0.039, 0.785, 0], [-0.02, 0.818, 0], [0.02, 0.818, 0], [0.039, 0.785, 0]], 0.011, surfaces.copper);
    const bulbOutline = [[0.13, 0.39], [0.135, 0.47], [0.19, 0.55], [0.263, 0.64], [0.286, 0.75],
        [0.263, 0.86], [0.204, 0.948], [0.105, 1.001], [0, 1.018]];
    const glass = addMesh(bulb, new THREE.LatheGeometry(bulbOutline.map(([r, y]) => new THREE.Vector2(r, y)), 48), surfaces.glass);
    glass.castShadow = false;
    glass.renderOrder = 4;
    const reflection = tube(bulb, [[-0.067, 0.931, 0.196], [-0.137, 0.883, 0.211], [-0.179, 0.817, 0.196]], 0.012, surfaces.reflection);
    reflection.castShadow = false;
    reflection.renderOrder = 5;

    return { group, parts };
}

function buildLab(scene, surfaces) {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);
    const rail = material(0x283737, 0.4, 0.46);
    const jade = material(0x385751, 0.58, 0.45);
    const liveWire = surfaces.copper.clone();
    for (const x of [-2.02, 2.02]) {
        roundedSlab(group, 0.31, 5.08, 0.14, -0.38, 0.08, rail, x);
        for (const z of [-2.22, 2.22]) {
            roundedSlab(group, 0.53, 0.65, 0.13, -0.55, 0.07, surfaces.ink, x, z);
            screw(group, surfaces.silver, surfaces.ink, x, -0.191, z);
        }
        cylinder(group, 0.095, 1.19, jade, x * 0.73, 0.23, 0);
        tube(group, [[x, -0.2, 0], [x * 0.73, -0.2, 0], [x * 0.73, 0.89, 0], [x * 0.43, 0.89, 0]], 0.056, jade);
    }
    for (const z of [-2.23, 2.23]) {
        roundedSlab(group, 4.0, 0.29, 0.1, -0.315, 0.07, rail, 0, z);
        cylinder(group, 0.115, 2.64, jade, 0, 1.03, z);
        cylinder(group, 0.16, 0.11, surfaces.silver, 0, 2.35, z);
    }
    const needle = addCompass(group, 0, DIAL_HEIGHT, 0, 1.07, surfaces);
    const wireAssembly = new THREE.Group();
    group.add(wireAssembly);
    tube(wireAssembly, [[0, 0, -LAB_WIRE_LENGTH / 2], [0, 0, LAB_WIRE_LENGTH / 2]], 0.044, liveWire);
    for (const z of [-2.23, 2.23]) {
        cylinder(wireAssembly, 0.15, 0.15, surfaces.gold, 0, 0, z);
    }
    const arrows = [];
    for (const z of [-1.38, 1.38]) {
        const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.135, z), 0.55, 0xffce76, 0.18, 0.12);
        wireAssembly.add(arrow);
        arrows.push(arrow);
    }
    const field = new THREE.Group();
    wireAssembly.add(field);
    const ringSurface = new THREE.MeshBasicMaterial({
        color: 0x80d7c3,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
    });
    const ringArrows = [];
    for (const z of [-1.56, 1.56]) {
        for (const radius of [0.47, 0.78]) {
            const ring = addMesh(field, new THREE.TorusGeometry(radius, 0.011, 8, 64), ringSurface, 0, 0, z);
            ring.castShadow = false;
            const angle = z > 0 ? Math.PI * 0.27 : Math.PI * 0.72;
            const marker = new THREE.ArrowHelper(
                new THREE.Vector3(1, 0, 0),
                new THREE.Vector3(radius * Math.cos(angle), radius * Math.sin(angle), z),
                0.17, 0x9ee8d9, 0.10, 0.08,
            );
            field.add(marker);
            ringArrows.push({ marker, angle });
        }
    }
    return { group, needle, wireAssembly, liveWire, arrows, field, ringArrows };
}

export function createScene(container, onSelect) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    canvas.setAttribute('role', 'img');
    container.append(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x171b1b);
    const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 75);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.13;
    controls.enablePan = false;
    controls.minPolarAngle = 0.006;
    controls.maxPolarAngle = Math.PI / 2 - 0.07;
    controls.minDistance = 3;
    controls.maxDistance = 43;

    const surfaces = {
        wood: new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xe5cabb, roughness: 0.5, metalness: 0.04 }),
        woodEdge: material(0x462719, 0.05, 0.49),
        case: material(0x344142, 0.51, 0.45),
        gold: material(0xdca84e, 0.56, 0.34),
        bezel: material(0x847357, 0.58, 0.34),
        brass: material(0xb39453, 0.57, 0.43),
        silver: material(0xc6c6b9, 0.63, 0.31),
        copper: material(0xb87243, 0.52, 0.32),
        blue: material(0x2980a2, 0.21, 0.43),
        red: material(0xd34328, 0.18, 0.49),
        ink: material(0x172322, 0.12, 0.51),
        dial: new THREE.MeshStandardMaterial({ map: compassTexture(), roughness: 0.69 }),
        glass: new THREE.MeshPhysicalMaterial({
            color: 0xddeee6, transparent: true, opacity: 0.29, roughness: 0.15, metalness: 0.14, depthWrite: false,
        }),
        reflection: new THREE.MeshBasicMaterial({ color: 0xf7f6e9, transparent: true, opacity: 0.56, depthWrite: false }),
    };
    const museum = buildMuseum(scene, surfaces);
    const lab = buildLab(scene, surfaces);
    const floor = addMesh(scene, new THREE.PlaneGeometry(250, 250), material(0x202525, 0.12, 0.9), 0, -0.59, 0);
    floor.rotation.x = -Math.PI / 2;
    floor.castShadow = false;
    scene.add(new THREE.HemisphereLight(0xe1eaf5, 0x63564c, 2.05));
    const key = new THREE.DirectionalLight(0xffe4be, 2.95);
    key.position.set(-4.4, 8.7, 3.75);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: 0.5, far: 23 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.021;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xacd3e1, 0.92);
    rim.position.set(4, 4, -5);
    scene.add(rim);

    let mode = 'maqueta';
    let view = 'perspectiva';
    let selectedPart = null;
    let pointerStart = null;
    let frame = 0;
    let lastTime = 0;
    let targetAngle = 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function queueRender() {
        if (!frame) frame = requestAnimationFrame(render);
    }

    function render(time) {
        const elapsed = Math.min((time - lastTime) / 1000, 0.07);
        lastTime = time;
        frame = 0;
        controls.update();
        const difference = targetAngle - lab.needle.rotation.y;
        if (mode === 'laboratorio' && !reducedMotion.matches && Math.abs(difference) > 0.001) {
            lab.needle.rotation.y += difference * (1 - Math.exp(-13 * elapsed));
            queueRender();
        } else {
            lab.needle.rotation.y = targetAngle;
        }
        renderer.render(scene, camera);
    }

    function setView(nextView) {
        view = nextView === 'superior' ? 'superior' : 'perspectiva';
        const labMode = mode === 'laboratorio';
        const target = new THREE.Vector3(0, labMode ? 0.58 : 0.32, 0);
        const offset = view === 'superior'
            ? new THREE.Vector3(0, 1, 0.007)
            : new THREE.Vector3(labMode ? 0.59 : 0.34, 0.87, 1);
        offset.normalize();
        const right = new THREE.Vector3().crossVectors(UP, offset).normalize();
        const vertical = new THREE.Vector3().crossVectors(offset, right).normalize();
        const halfWidth = labMode ? 2.36 : 4.73;
        const halfDepth = labMode ? 2.62 : 2.22;
        const heights = labMode ? [-0.45, 2.42] : [-0.03, 1.29];
        const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        let distance = 0;
        for (const x of [-halfWidth, halfWidth]) {
            for (const z of [-halfDepth, halfDepth]) {
                for (const y of heights) {
                    const corner = new THREE.Vector3(x, y, z).sub(target);
                    const horizontalFit = Math.abs(corner.dot(right)) / (tangent * camera.aspect);
                    const verticalFit = Math.abs(corner.dot(vertical)) / tangent;
                    distance = Math.max(distance, Math.max(horizontalFit, verticalFit) * 1.14 + corner.dot(offset));
                }
            }
        }
        controls.target.copy(target);
        camera.position.copy(target).addScaledVector(offset, distance);
        controls.update();
        queueRender();
    }

    function resize() {
        const { clientWidth, clientHeight } = container;
        if (!clientWidth || !clientHeight) return;
        camera.aspect = clientWidth / clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(clientWidth, clientHeight, false);
        setView(view);
    }

    function setMode(nextMode) {
        mode = nextMode === 'laboratorio' ? 'laboratorio' : 'maqueta';
        museum.group.visible = mode === 'maqueta';
        lab.group.visible = mode === 'laboratorio';
        floor.position.y = mode === 'maqueta' ? -0.06 : -0.59;
        canvas.setAttribute('aria-label', mode === 'maqueta'
            ? 'Vista tridimensional del tablero de Oersted con tres brújulas, una bombilla y conductores'
            : 'Laboratorio tridimensional con una brújula y un conductor recto móvil');
        setView(view);
    }

    function update({ angle, active, direction, distanceCm, position, showField }) {
        const sign = direction === -1 ? -1 : 1;
        const offset = position === 'abajo' ? -1 : 1;
        const distance = THREE.MathUtils.clamp(Number(distanceCm) || 1, 1, 5);
        targetAngle = active ? -THREE.MathUtils.degToRad(Number(angle) || 0) : 0;
        lab.wireAssembly.position.y = DIAL_HEIGHT + offset * distance * 0.192;
        lab.liveWire.emissive.setHex(active ? 0xf2942c : 0);
        lab.liveWire.emissiveIntensity = 0.39;
        for (const arrow of lab.arrows) {
            arrow.visible = Boolean(active);
            arrow.setDirection(new THREE.Vector3(0, 0, -sign));
        }
        lab.field.visible = Boolean(showField && active);
        for (const { marker, angle: phase } of lab.ringArrows) {
            marker.setDirection(new THREE.Vector3(sign * Math.sin(phase), -sign * Math.cos(phase), 0));
        }
        queueRender();
    }

    function selectPart(id) {
        if (id === selectedPart) return;
        if (museum.parts[selectedPart]) {
            museum.parts[selectedPart].userData.accent.emissive.setHex(0);
        }
        selectedPart = Object.hasOwn(museum.parts, id) ? id : null;
        if (selectedPart) {
            const accent = museum.parts[selectedPart].userData.accent;
            accent.emissive.setHex(0xc17e2c);
            accent.emissiveIntensity = 0.49;
        }
        queueRender();
    }

    function savePointer(event) {
        pointerStart = event.button === 0 ? [event.clientX, event.clientY] : null;
    }

    function findPart(event) {
        const start = pointerStart;
        pointerStart = null;
        if (!start || mode !== 'maqueta' || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 6) return;
        const rect = canvas.getBoundingClientRect();
        pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
        ray.setFromCamera(pointer, camera);
        const [nearest] = ray.intersectObjects(Object.values(museum.parts), true);
        let hit = nearest?.object;
        while (hit && !hit.userData.part) hit = hit.parent;
        const id = hit?.userData.part;
        if (id) {
            selectPart(id);
            onSelect?.(id);
        }
    }

    function clearPointer() {
        pointerStart = null;
    }

    canvas.addEventListener('pointerdown', savePointer);
    canvas.addEventListener('pointerup', findPart);
    canvas.addEventListener('pointercancel', clearPointer);
    controls.addEventListener('change', queueRender);
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    update({ angle: 0, active: false, direction: 1, distanceCm: 2, position: 'arriba', showField: true });
    setMode('maqueta');
    resize();

    function destroy() {
        observer.disconnect();
        cancelAnimationFrame(frame);
        canvas.removeEventListener('pointerdown', savePointer);
        canvas.removeEventListener('pointerup', findPart);
        canvas.removeEventListener('pointercancel', clearPointer);
        controls.removeEventListener('change', queueRender);
        controls.dispose();
        const geometries = new Set();
        const materials = new Set();
        const textures = new Set();
        scene.traverse(object => {
            if (object.geometry) geometries.add(object.geometry);
            if (object.material) {
                for (const surface of [object.material].flat()) {
                    materials.add(surface);
                    if (surface.map) textures.add(surface.map);
                }
            }
        });
        geometries.forEach(geometry => geometry.dispose());
        materials.forEach(surface => surface.dispose());
        textures.forEach(texture => texture.dispose());
        key.shadow.dispose();
        renderer.dispose();
        canvas.remove();
    }

    return { setMode, update, setView, selectPart, destroy };
}
