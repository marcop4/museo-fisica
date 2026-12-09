/**
 * RadiometerPhysics.js
 * Modelo físico simplificado del Radiómetro de Crookes.
 *
 * El rotor NO gira por la presión de la luz, sino por transpiración térmica:
 * las caras negras absorben más radiación, se calientan más que las plateadas
 * y, en un gas enrarecido, las moléculas que rebotan en los bordes de cada
 * paleta empujan la cara negra hacia atrás.
 *
 * Unidades: intensidad en W/m², presión en Pa, temperatura en K, ω en rad/s.
 */

const ABSORB_BLACK = 0.95;     // Absortancia de la cara negra (hollín / pintura mate)
const ABSORB_SILVER = 0.25;    // Cara plateada (refleja casi toda la luz; recibe calor por conducción)
const HEAT_GAIN = 0.012;       // K de calentamiento por cada W/m² absorbido (paleta de mica muy delgada)
const THERMAL_TAU = 1.2;       // s · inercia térmica de las paletas

const P_OPTIMO = 1.0;          // Pa · presión donde el recorrido libre medio ≈ tamaño de la paleta
const K_TRANSPIRACION = 0.068; // Par por K de diferencia en el régimen óptimo
const K_RADIACION = 5e-6;      // Par (opuesto) por W/m² debido a la presión de radiación real
const INERCIA = 0.045;         // Momento de inercia normalizado del rotor
const ARRASTRE_MIN = 0.02;     // Rozamiento viscoso residual (pivote)
const ARRASTRE_GAS = 1.0;      // Arrastre viscoso del gas
const P_ARRASTRE = 100;        // Pa · saturación del arrastre (régimen continuo)
const ROCE_ESTATICO = 0.01;    // Par mínimo para vencer el rozamiento de la aguja pivote

const SPEED_OF_LIGHT = 299792458; // m/s
const VANE_AREA = 4 * 0.019 * 0.023; // m² · 4 paletas de 1.9 cm × 2.3 cm

export class RadiometerPhysics {
  constructor() {
    this.lightOn = true;
    this.intensity = 600;      // W/m² (foco cercano)
    this.pressurePa = 1.0;     // Pa (vacío parcial de fábrica)
    this.ambientK = 293.15;

    this.tBlack = 0;           // Calentamiento de la cara negra sobre el ambiente (K)
    this.tSilver = 0;          // Calentamiento de la cara plateada (K)
    this.omega = 0;            // rad/s
    this.angle = 0;            // rad · posición acumulada del rotor
    this.torqueThermal = 0;
    this.torqueRadiation = 0;
  }

  setIntensity(wm2) {
    this.intensity = Math.max(0, Math.min(1000, wm2));
  }

  setLight(on) {
    this.lightOn = Boolean(on);
  }

  toggleLight() {
    this.lightOn = !this.lightOn;
    return this.lightOn;
  }

  setPressure(pa) {
    this.pressurePa = Math.max(0.001, Math.min(101325, pa));
  }

  brake() {
    this.omega = 0;
  }

  get effectiveIntensity() {
    return this.lightOn ? this.intensity : 0;
  }

  get deltaT() {
    return this.tBlack - this.tSilver;
  }

  /** Factor de eficacia de la transpiración térmica (0 a 1, máximo en P_OPTIMO). */
  transpirationFactor(p = this.pressurePa) {
    const x = p / P_OPTIMO;
    return (2 * x) / (1 + x * x);
  }

  /** Recorrido libre medio del aire a temperatura ambiente (m). */
  meanFreePath(p = this.pressurePa) {
    return 6.8e-3 / p;
  }

  regime(p = this.pressurePa) {
    const lambda = this.meanFreePath(p);
    if (lambda < 2e-4) return { key: 'continuo', label: 'Gas denso: el aire frena el rotor y anula el efecto' };
    if (lambda > 0.5) return { key: 'molecular', label: 'Casi vacío: no hay moléculas para empujar las paletas' };
    return { key: 'transicion', label: 'Gas enrarecido: régimen ideal para la transpiración térmica' };
  }

  update(dt) {
    const I = this.effectiveIntensity;

    // 1. Calentamiento desigual de las caras (primer orden)
    const targetBlack = HEAT_GAIN * I * ABSORB_BLACK;
    const targetSilver = HEAT_GAIN * I * ABSORB_SILVER;
    const k = 1 - Math.exp(-dt / THERMAL_TAU);
    this.tBlack += (targetBlack - this.tBlack) * k;
    this.tSilver += (targetSilver - this.tSilver) * k;

    // 2. Pares sobre el rotor
    this.torqueThermal = K_TRANSPIRACION * this.deltaT * this.transpirationFactor();
    this.torqueRadiation = -K_RADIACION * I; // empuja la cara plateada (sentido contrario)
    const drive = this.torqueThermal + this.torqueRadiation;

    const drag =
      ARRASTRE_MIN + (ARRASTRE_GAS * this.pressurePa) / (this.pressurePa + P_ARRASTRE);

    // 3. Rozamiento estático en la aguja pivote
    if (Math.abs(this.omega) < 0.05 && Math.abs(drive) < ROCE_ESTATICO) {
      this.omega *= Math.exp(-dt * 6);
      if (Math.abs(this.omega) < 0.002) this.omega = 0;
    } else {
      const friction = Math.sign(this.omega || drive) * ROCE_ESTATICO * 0.4;
      const alpha = (drive - drag * this.omega - friction) / INERCIA;
      this.omega += alpha * dt;
    }

    this.angle = (this.angle + this.omega * dt) % (Math.PI * 2000);
  }

  getSummary() {
    const I = this.effectiveIntensity;
    const rps = this.omega / (2 * Math.PI);
    const lambdaMm = this.meanFreePath() * 1000;
    // Fuerza real de la presión de radiación sobre las 4 paletas (nN)
    const radiationForceNN = ((I / SPEED_OF_LIGHT) * VANE_AREA * 0.5) * 1e9;
    return {
      intensity: Math.round(I),
      deltaT: this.deltaT.toFixed(1),
      rpm: Math.round(Math.abs(rps) * 60),
      rps: Math.abs(rps).toFixed(2),
      reverse: this.omega < -0.01,
      pressureLabel: formatPressure(this.pressurePa),
      lambdaLabel: formatLength(lambdaMm),
      radiationForceNN: radiationForceNN.toFixed(2),
      regime: this.regime()
    };
  }
}

export function formatPressure(pa) {
  if (pa >= 10000) return `${(pa / 1000).toFixed(0)} kPa`;
  if (pa >= 1000) return `${(pa / 1000).toFixed(1)} kPa`;
  if (pa >= 10) return `${pa.toFixed(0)} Pa`;
  if (pa >= 1) return `${pa.toFixed(1)} Pa`;
  if (pa >= 0.1) return `${pa.toFixed(2)} Pa`;
  return `${pa.toFixed(3)} Pa`;
}

function formatLength(mm) {
  if (mm >= 1000) return `${(mm / 1000).toFixed(1)} m`;
  if (mm >= 10) return `${(mm / 10).toFixed(1)} cm`;
  if (mm >= 0.1) return `${mm.toFixed(1)} mm`;
  if (mm >= 0.001) return `${(mm * 1000).toFixed(1)} µm`;
  return `${(mm * 1e6).toFixed(0)} nm`;
}
