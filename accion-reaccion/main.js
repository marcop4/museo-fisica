import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const descriptions = {
  cart: ['Carrito móvil', 'Se desplaza sobre ruedas con muy poco rozamiento. Al impulsar la esfera hacia la derecha recibe, al mismo tiempo, una fuerza hacia la izquierda.'],
  launcher: ['Lanzador y esfera', 'El resorte transfiere impulso a la esfera. Durante el contacto, esfera y lanzador se ejercen fuerzas de igual magnitud y sentidos opuestos.'],
  track: ['Riel horizontal', 'Guía el movimiento en una sola dirección y permite comparar claramente los desplazamientos opuestos.'],
  targets: ['Canastillas', 'Reciben la esfera al final de su recorrido. Sus mallas rojas hacen visible la dirección del lanzamiento en la vitrina.']
};

const viewport = document.querySelector('#scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); }
catch { document.querySelector('#fallback').hidden = false; }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  viewport.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d100e);
  scene.fog = new THREE.Fog(0x0d100e, 12, 25);
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 40);
  camera.position.set(7.2, 4.6, 8.4);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.8, 0); controls.enablePan = false; controls.minDistance = 5; controls.maxDistance = 15; controls.update(); controls.saveState();

  scene.add(new THREE.HemisphereLight(0xfff6d9, 0x202b2a, 2.1));
  const key = new THREE.DirectionalLight(0xfff0ce, 3.3); key.position.set(5, 9, 5); key.castShadow = true; scene.add(key);
  const rim = new THREE.DirectionalLight(0x58c6d5, 1.6); rim.position.set(-5, 4, -3); scene.add(rim);

  const mat = {
    yellow: new THREE.MeshStandardMaterial({ color: 0xe4c817, roughness: .35, metalness: .15 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc83b2d, roughness: .38, metalness: .22 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xaeb7b8, roughness: .25, metalness: .8 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x292a27, roughness: .52, metalness: .45 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x151514, roughness: .82 }),
    ball: new THREE.MeshStandardMaterial({ color: 0xeee5cb, roughness: .3, metalness: .05 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x171a18, roughness: .92 }),
    vectorA: new THREE.MeshBasicMaterial({ color: 0x49b9c7 }),
    vectorB: new THREE.MeshBasicMaterial({ color: 0xf0ce22 })
  };
  const assemblies = {};
  for (const id of Object.keys(descriptions)) { assemblies[id] = new THREE.Group(); scene.add(assemblies[id]); }
  function mesh(parent, geometry, material, pos=[0,0,0], rot=[0,0,0]) { const m=new THREE.Mesh(geometry,material); m.position.set(...pos); m.rotation.set(...rot); m.castShadow=true; m.receiveShadow=true; parent.add(m); return m; }
  function rod(parent,a,b,r,material){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av);const m=mesh(parent,new THREE.CylinderGeometry(r,r,d.length(),18),material,av.clone().addScaledVector(d,.5).toArray());m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m}
  function arrow(parent, colorMat, dir, x){ const g=new THREE.Group(); mesh(g,new THREE.CylinderGeometry(.035,.035,1.05,14),colorMat,[dir*.53,0,0],[0,0,Math.PI/2]); mesh(g,new THREE.ConeGeometry(.11,.28,20),colorMat,[dir*1.16,0,0],[0,0,dir>0?-Math.PI/2:Math.PI/2]); g.position.set(x,2.25,.62); parent.add(g); return g; }

  mesh(scene,new THREE.PlaneGeometry(24,18),mat.floor,[0,0,0],[-Math.PI/2,0,0]);
  // Gabinete amarillo observado en la vitrina.
  mesh(scene,new THREE.BoxGeometry(9,.18,3.8),mat.yellow,[0,.1,0]);
  mesh(scene,new THREE.BoxGeometry(9,5.4,.16),mat.yellow,[0,2.8,-1.82]);
  mesh(scene,new THREE.BoxGeometry(.18,5.4,3.8),mat.yellow,[-4.42,2.8,0]);
  mesh(scene,new THREE.BoxGeometry(.18,5.4,3.8),mat.yellow,[4.42,2.8,0]);
  // Riel doble.
  rod(assemblies.track,[-3.6,1.75,-.28],[3.55,1.75,-.28],.055,mat.steel);
  rod(assemblies.track,[-3.6,1.75,.28],[3.55,1.75,.28],.055,mat.steel);
  mesh(assemblies.track,new THREE.BoxGeometry(7.5,.12,.14),mat.dark,[0,1.61,-.5]);
  mesh(assemblies.track,new THREE.BoxGeometry(7.5,.12,.14),mat.dark,[0,1.61,.5]);
  // Carrito y ruedas.
  const cartRoot=new THREE.Group(); assemblies.cart.add(cartRoot);
  mesh(cartRoot,new THREE.BoxGeometry(2.05,.18,.86),mat.dark,[-.9,1.95,0]);
  for(const x of [-1.65,-.2]) for(const z of [-.47,.47]) mesh(cartRoot,new THREE.CylinderGeometry(.17,.17,.1,24),mat.rubber,[x,1.76,z],[Math.PI/2,0,0]);
  // Tubo rojo curvo aproximado mediante curva.
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.8,1.98,0),new THREE.Vector3(-.8,1.35,0),new THREE.Vector3(-.25,1.1,0),new THREE.Vector3(.1,1.4,0),new THREE.Vector3(.1,2.1,0)]);
  mesh(cartRoot,new THREE.TubeGeometry(curve,48,.22,22,false),mat.red);
  mesh(cartRoot,new THREE.CylinderGeometry(.26,.26,.4,28),mat.steel,[.1,2.12,0]);
  // Lanzador, esfera y resorte.
  const launchRoot=new THREE.Group(); assemblies.launcher.add(launchRoot);
  mesh(launchRoot,new THREE.CylinderGeometry(.22,.22,1.45,28),mat.red,[.1,2.98,0]);
  mesh(launchRoot,new THREE.CylinderGeometry(.31,.31,.18,28),mat.steel,[.1,2.45,0]);
  const ball=mesh(launchRoot,new THREE.SphereGeometry(.19,28,20),mat.ball,[.1,3.82,0]);
  // Canastillas de malla estilizada.
  function basket(x,y,flip=1){const g=new THREE.Group();assemblies.targets.add(g);g.position.set(x,y,0);mesh(g,new THREE.BoxGeometry(.85,.08,.85),mat.red,[0,.48,0]);mesh(g,new THREE.BoxGeometry(.08,1,.85),mat.red,[flip*.42,0,0]);for(let i=-3;i<=3;i++)rod(g,[-.38,i*.12,-.42],[-.38,i*.12,.42],.009,mat.red);for(let i=-3;i<=3;i++)rod(g,[-.38,-.4,i*.12],[-.38,.4,i*.12],.009,mat.red);}
  basket(3.75,3.7,1); basket(3.95,.85,-1);
  const vectors=new THREE.Group(); scene.add(vectors); arrow(vectors,mat.vectorA,1,.4); arrow(vectors,mat.vectorB,-1,-.3);

  const clock=new THREE.Clock(); let shot=false,elapsed=0,force=12,mass=.12; const cartMass=1.25;
  const fire=document.querySelector('#fire'), reset=document.querySelector('#reset');
  function resetSim(){shot=false;elapsed=0;ball.position.set(.1,3.82,0);cartRoot.position.x=0;launchRoot.position.x=0;vectors.position.x=0;document.querySelector('#ball-speed').textContent='0.00 m/s →';document.querySelector('#cart-speed').textContent='← 0.00 m/s';document.querySelector('#status').textContent='Ajusta las variables y dispara la esfera.';fire.disabled=false;}
  function shoot(){resetSim();shot=true;fire.disabled=true;document.querySelector('#status').textContent='Acción hacia la derecha y reacción simultánea hacia la izquierda.';}
  fire.addEventListener('click',shoot); reset.addEventListener('click',resetSim);
  document.querySelector('#force').addEventListener('input',e=>{force=+e.target.value;document.querySelector('#force-out').textContent=`${force} N`;document.querySelector('#pair-force').textContent=`± ${force} N`;});
  document.querySelector('#mass').addEventListener('input',e=>{mass=+e.target.value/1000;document.querySelector('#mass-out').textContent=`${e.target.value} g`;});
  document.querySelector('#vectors').addEventListener('change',e=>vectors.visible=e.target.checked);
  document.querySelector('#zoom-in').onclick=()=>{camera.position.multiplyScalar(.86)}; document.querySelector('#zoom-out').onclick=()=>{camera.position.multiplyScalar(1.14)}; document.querySelector('#reset-view').onclick=()=>controls.reset();
  function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()} window.addEventListener('resize',resize);resize();
  function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.033);if(shot){elapsed+=dt;const impulse=force*.16;const vb=impulse/mass,vc=impulse/cartMass;ball.position.x=.1+Math.min(vb*elapsed*.32,3.45);cartRoot.position.x=-Math.min(vc*elapsed*.32,1.25);launchRoot.position.x=cartRoot.position.x;vectors.position.x=cartRoot.position.x;document.querySelector('#ball-speed').textContent=`${vb.toFixed(2)} m/s →`;document.querySelector('#cart-speed').textContent=`← ${vc.toFixed(2)} m/s`;if(ball.position.x>=3.5){shot=false;fire.disabled=false;document.querySelector('#status').textContent='La esfera llegó a la canastilla. El carrito retrocedió menos porque su masa es mayor.';}}controls.update();renderer.render(scene,camera)}animate();

  document.querySelector('#parts').addEventListener('click',e=>{const b=e.target.closest('button[data-part]');if(!b)return;document.querySelectorAll('#parts button').forEach(x=>x.classList.toggle('active',x===b));const [name,copy]=descriptions[b.dataset.part];document.querySelector('#part-name').textContent=name;document.querySelector('#part-description').textContent=copy;Object.entries(assemblies).forEach(([id,g])=>g.scale.setScalar(id===b.dataset.part?1.035:1));});
}
