import { equilibriumHeight } from './physics.js';

/** Reto guiado: cada paso se completa al lograrlo en el simulador. */
export const GUIDE_STEPS = [
  {
    task: 'Haz un clic en «Encender bobina» y mira el anillo y el foco.',
    targets: ['power', 'power-stage'],
    learned: 'El campo variable induce corriente en el anillo: el foco se enciende y la repulsión lo levanta (Faraday y Lenz).',
    done: (state, height) => state.power && state.closed && height > 0.3
  },
  {
    task: 'Con la bobina encendida, arrastra la barra «Intensidad» hacia la izquierda, hasta 50%.',
    targets: ['intensity'],
    learned: 'Con un campo débil todavía hay corriente, pero la fuerza ya no supera el peso del anillo.',
    done: (state, height) => state.power && state.closed && equilibriumHeight(state) === 0 && height < 0.05
  },
  {
    task: 'Con la bobina encendida, haz clic en «Anillo: cerrado» para cortarlo.',
    targets: ['toggle-ring'],
    learned: 'Sin circuito cerrado no circula corriente: no hay luz, ni fuerza, ni calentamiento.',
    done: (state) => state.power && !state.closed
  },
  {
    task: 'Haz clic en «Anillo: cortado» para cerrarlo y arrastra «Intensidad» hasta 120%.',
    targets: ['toggle-ring', 'intensity'],
    learned: 'Más intensidad significa más fuerza: el anillo flota más arriba.',
    done: (state, height) => state.power && state.closed && state.intensity >= 1.2 && height > 0.65
  }
];
