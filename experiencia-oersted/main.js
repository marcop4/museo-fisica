import { computeOersted } from './physics.js';
import { createScene } from './scene.js';

const parts = {
  brujulas: {
    name: 'Brújulas',
    description: 'El tablero tiene tres brújulas. La aguja de cada una responde al campo magnético en su posición. En el laboratorio se observa el efecto con una sola brújula ampliada.',
  },
  conductor: {
    name: 'Conductor',
    description: 'El alambre amarillo recorre el tablero. Cuando una corriente circula por un conductor, aparece un campo magnético a su alrededor.',
  },
  bombilla: {
    name: 'Bombilla',
    description: 'La bombilla y su portalámparas se encuentran a la izquierda. El cartel de la vitrina describe el efecto en la brújula y deja por confirmar el papel eléctrico de la bombilla.',
  },
  terminales: {
    name: 'Terminales',
    description: 'Se ven conexiones y piezas metálicas junto a las brújulas. Su distribución se muestra a partir de la fotografía de la vitrina.',
  },
};

const state = {
  active: false,
  direction: 1,
  position: 'arriba',
  currentA: 1,
  distanceCm: 1,
  showField: true,
};
const number = new Intl.NumberFormat('es-PE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const exhibitPanel = document.getElementById('exhibit-panel');
const labPanel = document.getElementById('lab-panel');
const sceneContainer = document.getElementById('scene');
const stageCaption = document.getElementById('stage-caption');
const exhibitFallback = document.getElementById('exhibit-fallback');
const labFallback = document.getElementById('lab-fallback');
const fallbackNeedle = document.getElementById('fallback-needle');
const power = document.getElementById('power');
const powerLabel = document.getElementById('power-label');
const current = document.getElementById('current');
const currentValue = document.getElementById('current-value');
const distance = document.getElementById('distance');
const distanceValue = document.getElementById('distance-value');
const wireField = document.getElementById('wire-field');
const needleAngle = document.getElementById('needle-angle');
const result = document.getElementById('result');
const partName = document.getElementById('part-name');
const partDescription = document.getElementById('part-description');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const viewButtons = [...document.querySelectorAll('[data-view]')];
const partButtons = [...document.querySelectorAll('[data-part]')];
const directionButtons = [...document.querySelectorAll('[data-direction]')];
const positionButtons = [...document.querySelectorAll('[data-position]')];
let scene;

function setPressed(buttons, attribute, selection) {
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset[attribute] === String(selection)));
  }
}

function selectPart(id) {
  const part = parts[id];
  if (!part) return;
  setPressed(partButtons, 'part', id);
  partName.textContent = part.name;
  partDescription.textContent = part.description;
}

function setMode(mode) {
  const inLab = mode === 'laboratorio';
  setPressed(modeButtons, 'mode', mode);
  exhibitPanel.hidden = inLab;
  labPanel.hidden = !inLab;
  exhibitFallback.hidden = inLab;
  labFallback.hidden = !inLab;
  scene?.setMode(mode);
  update();
}

function update() {
  const { wireField: magnitude, angle } = computeOersted(state);
  power.setAttribute('aria-pressed', String(state.active));
  powerLabel.textContent = state.active ? 'Apagar corriente' : 'Encender corriente';
  setPressed(directionButtons, 'direction', state.direction);
  setPressed(positionButtons, 'position', state.position);
  currentValue.textContent = `${number.format(state.currentA)} A`;
  current.setAttribute('aria-valuetext', currentValue.textContent);
  distanceValue.textContent = `${number.format(state.distanceCm)} cm`;
  distance.setAttribute('aria-valuetext', distanceValue.textContent);
  wireField.textContent = `${number.format(magnitude)} µT`;
  needleAngle.textContent = `${number.format(Math.abs(angle))}°`;
  const message = state.active
    ? `La aguja se desvía hacia el ${angle < 0 ? 'oeste' : 'este'}.`
    : 'Sin corriente, la aguja apunta al norte magnético.';
  if (result.textContent !== message) result.textContent = message;
  fallbackNeedle.style.rotate = `${angle}deg`;
  scene?.update({ ...state, angle });
}

try {
  scene = createScene(sceneContainer, selectPart);
} catch (error) {
  console.warn('La vista 3D de Oersted necesita WebGL.', error);
  sceneContainer.hidden = true;
  document.getElementById('scene-fallback').hidden = false;
  stageCaption.textContent = 'Vista alternativa · El laboratorio sigue disponible';
  for (const button of viewButtons) button.disabled = true;
}

for (const button of modeButtons) {
  button.addEventListener('click', () => setMode(button.dataset.mode));
}
for (const button of viewButtons) {
  button.addEventListener('click', () => {
    scene?.setView(button.dataset.view);
    setPressed(viewButtons, 'view', button.dataset.view);
  });
}
for (const button of partButtons) {
  button.addEventListener('click', () => {
    const id = button.dataset.part;
    selectPart(id);
    scene?.selectPart(id);
  });
}
document.getElementById('open-lab').addEventListener('click', () => {
  setMode('laboratorio');
  power.focus();
});
power.addEventListener('click', () => {
  state.active = !state.active;
  update();
});
for (const button of directionButtons) {
  button.addEventListener('click', () => {
    state.direction = Number(button.dataset.direction);
    update();
  });
}
for (const button of positionButtons) {
  button.addEventListener('click', () => {
    state.position = button.dataset.position;
    update();
  });
}
current.addEventListener('input', () => {
  state.currentA = Number(current.value);
  update();
});
distance.addEventListener('input', () => {
  state.distanceCm = Number(distance.value);
  update();
});
document.getElementById('field').addEventListener('change', (event) => {
  state.showField = event.currentTarget.checked;
  update();
});

scene?.selectPart('brujulas');
update();
