/**
 * physics.js
 * Modelo físico-mecánico y óptico puro de «El Movimiento de los Cuerpos» (MOD-MEC-01).
 * Todas las lecturas en vivo del simulador y el movimiento del modelo 3D se derivan de aquí.
 */

export const MACHINE_SPECS = {
  D1_cm: 22.5,         // Diámetro de la polea motriz de madera (cm)
  D2_cm: 5.0,          // Diámetro de la polea conducida superior (cm)
  Rm_m: 0.105,         // Radio de brazo de palanca de la manivela (m)
  eta: 0.92,           // Eficiencia mecánica de la correa por fricción
  fusionStartRps: 10,  // Inicio de persistencia visual notable (RPS)
  fusionFullRps: 20,   // Frecuencia crítica de fusión visual completa (~15–24 RPS)
  maxCrankRps: 6.0     // Velocidad máxima manual de la manivela (6 RPS = 360 RPM)
};

export const TRANSMISSION_RATIO = MACHINE_SPECS.D1_cm / MACHINE_SPECS.D2_cm; // i = 4.5x

/**
 * Calcula toda la telemetría instantánea a partir de la frecuencia de giro de la manivela (RPS)
 * y la fuerza tangencial aplicada (N).
 */
export function computeTelemetry(crankRps, appliedForceN = 12.0) {
  const f1 = Math.max(0, Math.min(MACHINE_SPECS.maxCrankRps, crankRps));
  const i = TRANSMISSION_RATIO;
  const f2 = f1 * i; // RPS del rotor superior

  const omega1 = 2 * Math.PI * f1; // rad/s manivela
  const omega2 = 2 * Math.PI * f2; // rad/s disco superior
  const rpm1 = f1 * 60;
  const rpm2 = f2 * 60;

  // Velocidad tangencial compartida por la correa (v = ω₁·R₁ = ω₂·R₂)
  const r1_m = (MACHINE_SPECS.D1_cm / 100) / 2;
  const beltSpeed = omega1 * r1_m; // m/s

  // Torque de entrada en manivela y torque reducido en polea superior (conservación de energía)
  const activeForce = f1 > 0.02 ? appliedForceN : 0;
  const tau1 = activeForce * MACHINE_SPECS.Rm_m; // N·m
  const tau2 = tau1 * (MACHINE_SPECS.D2_cm / MACHINE_SPECS.D1_cm) * MACHINE_SPECS.eta; // N·m
  const powerW = tau1 * omega1; // P = τ · ω (W)

  // Factor de fusión visual / persistencia retiniana (0 = imagen nítida, 1 = fusión plena)
  const rawFusion = (f2 - MACHINE_SPECS.fusionStartRps) / (MACHINE_SPECS.fusionFullRps - MACHINE_SPECS.fusionStartRps);
  const fusion = Math.max(0, Math.min(1, rawFusion));

  let opticalRegime = 'En reposo';
  if (f2 > 0.2 && f2 < 6) opticalRegime = 'Giro lento (patrón nítido)';
  else if (f2 >= 6 && f2 < 15) opticalRegime = 'Transición estroboscópica';
  else if (f2 >= 15) opticalRegime = 'Fusión retiniana activa';

  return {
    f1,
    f2,
    rpm1,
    rpm2,
    omega1,
    omega2,
    ratio: i,
    beltSpeed,
    tau1,
    tau2,
    powerW,
    fusion,
    opticalRegime
  };
}

/**
 * Catálogo fiel de los 7 discos reales observados en la vitrina del CPU — UNSM.
 */
export const OPTICAL_DISCS = [
  {
    id: 'stroboscopic',
    name: 'Disco Estroboscópico',
    shortName: 'Fenaquistiscopio',
    subtitle: 'Montado en vitrina · Ranuras radiales + espiral',
    phenomenon: 'Persistencia retiniana y efecto estroboscópico',
    effect: 'Las dos hileras de ranuras periféricas actúan como obturador óptico; al superar 15 RPS el cerebro une los destellos en un movimiento continuo.',
    hasSlots: true
  },
  {
    id: 'newton',
    name: 'Disco de Newton (RGB)',
    shortName: 'Disco Newton',
    subtitle: 'Tres sectores: rojo, verde y azul',
    phenomenon: 'Síntesis aditiva de colores en la retina',
    effect: 'Al girar rápido, la retina integra simultáneamente rojo, verde y azul fundiéndolos en un tono claro grisáceo-blanco neutro.',
    hasSlots: false
  },
  {
    id: 'spiral-bw-1',
    name: 'Espiral Logarítmica B/N',
    shortName: 'Espiral B/N',
    subtitle: 'Espiral concéntrica de alto contraste',
    phenomenon: 'Adaptación neuronal al movimiento (efecto cascada)',
    effect: 'Produce la ilusión hipnótica de expansión infinita o contracción continua hacia el centro según el sentido de giro.',
    hasSlots: false
  },
  {
    id: 'spiral-bw-2',
    name: 'Vórtice Espiral B/N',
    shortName: 'Vórtice B/N',
    subtitle: 'Doble espiral curva de alto contraste',
    phenomenon: 'Contraste dinámico y persistencia visual',
    effect: 'Genera ondas concéntricas aparentes y sensación de profundidad giratoria al acelerar la polea superior.',
    hasSlots: false
  },
  {
    id: 'spiral-by',
    name: 'Espiral Azul y Amarilla',
    shortName: 'Espiral Azul/Am.',
    subtitle: 'Espiral bicromática concéntrica',
    phenomenon: 'Contraste cromático cinético',
    effect: 'El fuerte contraste complementario azul-amarillo crea ilusión de relieve tridimensional y vibración óptica.',
    hasSlots: false
  },
  {
    id: 'radial-rg',
    name: 'Disco Radial Rojo-Verde',
    shortName: 'Radial R/V',
    subtitle: 'Rayos radiales alternados rojo y verde',
    phenomenon: 'Estimulación diferencial de conos retinianos',
    effect: 'A velocidades intermedias genera parpadeo cromático estroboscópico y al fusionarse vira hacia un tono ocre-amarillento.',
    hasSlots: false
  },
  {
    id: 'benham-bw',
    name: 'Sectores B/N (tipo Benham)',
    shortName: 'Sectores B/N',
    subtitle: 'Sectores y arcos alternados blanco y negro',
    phenomenon: 'Colores subjetivos de Fechner-Benham',
    effect: 'Las transiciones bruscas blanco-negro estimulan los conos a distintas velocidades, haciendo aparecer anillos ilusorios.',
    hasSlots: false
  }
];

/**
 * Los 8 subensamblajes reales inventariados en el Informe Técnico para el Despiece 3D.
 */
export const MACHINE_PARTS = [
  {
    id: '',
    name: 'Ensamble completo',
    tag: 'MOD-MEC-01',
    desc: 'Sistema mecánico manual multiplicador de velocidad angular (i = 4.5×) acoplado a discos estroboscópicos y cromáticos. Selecciona una pieza para inspeccionarla.'
  },
  {
    id: 'base',
    name: 'Base y bancada de madera',
    tag: 'Estructura',
    desc: 'Plataforma rectangular de madera barnizada con pies de apoyo, puente elevado y escuadras metálicas atornilladas que mantienen alineado todo el tren de transmisión.'
  },
  {
    id: 'crank',
    name: 'Manivela con flecha azul',
    tag: 'Palanca rotativa',
    desc: 'Brazo metálico en «L» con empuñadura giratoria y collarín con flecha azul de sentido. Actúa como palanca rotativa para aplicar torque inicial (τ₁ = F · R_m).'
  },
  {
    id: 'shaft',
    name: 'Eje horizontal y chumaceras',
    tag: 'Transmisión',
    desc: 'Varilla cilíndrica de acero apoyada sobre dos chumaceras metálicas con pernos que transmite el giro desde la manivela frontal hasta la polea motriz trasera.'
  },
  {
    id: 'flywheel',
    name: 'Polea motriz de madera (D₁)',
    tag: 'Rueda grande',
    desc: 'Disco macizo de madera barnizada de gran diámetro (22.5 cm) que almacena inercia rotacional y entrega velocidad tangencial constante a la correa.'
  },
  {
    id: 'belt',
    name: 'Correa de transmisión',
    tag: 'Acoplamiento',
    desc: 'Banda flexible cerrada que acopla la polea grande inferior con la polea pequeña superior por fricción, conservando la velocidad tangencial (v = ω₁·R₁ = ω₂·R₂).'
  },
  {
    id: 'upper-pulley',
    name: 'Torre y polea conducida (D₂)',
    tag: 'Multiplicador',
    desc: 'Soporte vertical con polea superior de diámetro reducido (5.0 cm). Multiplica las RPM en relación i = D₁/D₂ = 4.5× reduciendo proporcionalmente el torque disponible.'
  },
  {
    id: 'rotor-disc',
    name: 'Disco óptico en rotor superior',
    tag: 'Óptica activa',
    desc: 'Disco montado en el eje superior. Al superar 15–24 RPS activa la persistencia retiniana: efecto fenaquistiscopio, síntesis aditiva de Newton o ilusiones espirales.'
  },
  {
    id: 'spare-discs',
    name: 'Colección de 6 discos en base',
    tag: 'Intercambiables',
    desc: 'Juego de discos ópticos apoyados junto a la bancada en la vitrina real. Haz clic en cualquiera en el panel o en la escena 3D para montarlo en el rotor superior.'
  }
];
