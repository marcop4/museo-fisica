import { equilibriumHeight } from './physics.js';

/** Reto guiado: cada paso se completa al lograrlo en el simulador. */
export const GUIDE_STEPS = [
  {
    task: 'Presiona el botón azul y observa el anillo y el foco.',
    learned: 'El campo variable induce corriente en el anillo: el foco se enciende y la repulsión lo levanta (Faraday y Lenz).',
    done: (state, height) => state.power && state.closed && height > 0.3
  },
  {
    task: 'Sin soltar el botón, baja la intensidad hasta que el anillo no despegue.',
    learned: 'Con un campo débil todavía hay corriente, pero la fuerza ya no supera el peso del anillo.',
    done: (state, height) => state.power && state.closed && equilibriumHeight(state) === 0 && height < 0.05
  },
  {
    task: 'Corta el anillo con la bobina encendida.',
    learned: 'Sin circuito cerrado no circula corriente: no hay luz, ni fuerza, ni calentamiento.',
    done: (state) => state.power && !state.closed
  },
  {
    task: 'Cierra el anillo y sube la intensidad al máximo.',
    learned: 'Más intensidad significa más fuerza: el anillo flota más arriba.',
    done: (state, height) => state.power && state.closed && state.intensity >= 1.2 && height > 0.65
  }
];
