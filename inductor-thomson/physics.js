/**
 * Modelo didáctico del Inductor de Thomson. No usa medidas de la maqueta:
 * la altura es relativa (0 = tablero, 1 = punta del núcleo) y la intensidad
 * es relativa a la de la fuente (1 = 100 %).
 *
 * El acoplamiento entre bobina y anillo cae con la altura; la corriente
 * inducida es proporcional a intensidad × acoplamiento y la fuerza de
 * repulsión, a su cuadrado. El anillo flota donde la fuerza iguala su peso.
 */
const LIFT_AT_BASE = 3; // fuerza / peso al 100 %, con el anillo abajo
const DECAY = 1; // alcance del campo, en unidades de altura relativa

const coupling = (height) => Math.exp(-height / DECAY);

export function equilibriumHeight({ power, intensity, closed }) {
  if (!power || !closed) return 0;
  const lift = LIFT_AT_BASE * intensity ** 2;
  return Math.min(1, Math.max(0, (DECAY / 2) * Math.log(lift)));
}

/** Brillo del foco (0 a 1), proporcional a la potencia inducida. */
export function lampBrightness({ power, intensity, closed }, height) {
  if (!power || !closed) return 0;
  return Math.min(1, (intensity * coupling(height)) ** 2);
}

/** Avanza el movimiento del anillo `dt` segundos. */
export function stepRing({ height, velocity }, target, powered, dt) {
  if (powered && target > 0) {
    // Resorte poco amortiguado: el anillo salta, rebasa y se asienta.
    const nextVelocity = velocity + (40 * (target - height) - 4 * velocity) * dt;
    const nextHeight = Math.min(1, Math.max(0, height + nextVelocity * dt));
    return { height: nextHeight, velocity: nextVelocity };
  }
  // Sin fuerza suficiente: cae y rebota un poco sobre el tablero.
  let nextVelocity = velocity - 4 * dt;
  let nextHeight = height + nextVelocity * dt;
  if (nextHeight <= 0) {
    nextHeight = 0;
    nextVelocity = -nextVelocity * 0.25;
    if (nextVelocity < 0.15) nextVelocity = 0;
  }
  return { height: nextHeight, velocity: nextVelocity };
}

/** Calentamiento relativo del anillo: sube y baja lentamente hacia `induced` (0 a 1). */
export function stepHeat(heat, induced, dt) {
  return heat + (induced - heat) * (1 - Math.exp(-dt / 8));
}
