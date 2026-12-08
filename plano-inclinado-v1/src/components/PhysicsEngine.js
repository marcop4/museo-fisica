/**
 * PhysicsEngine.js
 * Modelo físico real del aparato de Plano Inclinado del Museo.
 * Calcula fuerzas vectoriales, aceleraciones, ventaja mecánica y cinemática.
 */

export class PhysicsEngine {
  constructor() {
    this.g = 9.80665; // m/s^2
    this.muRolling = 0.018; // Coeficiente de fricción por rodadura (ruedas acrílicas sobre vidrio)
    this.muStatic = 0.045; // Coeficiente de fricción estática
    this.rampLength = 220; // mm (longitud útil de la rampa)
    this.minCartPos = 35; // mm (tope inferior)
    this.maxCartPos = 205; // mm (tope superior)

    // Estado del modelo
    this.angleDeg = 24.0; // Grados
    this.cartPos = 115; // mm a lo largo de la rampa
    this.cartVelocity = 0; // mm/s
    this.baseCartMass = 200; // gramos
    this.weightCount = 6; // Cantidad de pesas de latón (0 a 10)
    this.weightMass = 50; // gramos por cada pesa cilíndrica de latón
    this.mode = 'tethered'; // 'tethered' (cable tenso) | 'free' (soltado por gravedad)
    this.isRunning = false;
    this.crankAngle = 0; // Rotación de la manivela en radianes
  }

  get totalMassKg() {
    return (this.baseCartMass + this.weightCount * this.weightMass) / 1000;
  }

  get angleRad() {
    return (this.angleDeg * Math.PI) / 180;
  }

  get weightForce() {
    // W = m * g (Newtons)
    return this.totalMassKg * this.g;
  }

  get parallelForce() {
    // F_paralela = m * g * sin(theta) (Newtons)
    return this.weightForce * Math.sin(this.angleRad);
  }

  get normalForce() {
    // F_normal = m * g * cos(theta) (Newtons)
    return this.weightForce * Math.cos(this.angleRad);
  }

  get frictionForce() {
    // f_r = mu * F_normal
    return this.muRolling * this.normalForce;
  }

  get cableTension() {
    // En modo 'tethered' (equilibrio estático), la tensión compensa la componente paralela
    if (this.mode === 'tethered') {
      return Math.max(0, this.parallelForce - this.frictionForce);
    }
    return 0;
  }

  get mechanicalAdvantage() {
    // VM = 1 / sin(theta) = Longitud / Altura
    const s = Math.sin(this.angleRad);
    if (s < 0.001) return 999;
    return 1 / s;
  }

  get acceleration() {
    // a = g * (sin(theta) - mu * cos(theta)) hacia abajo de la rampa
    if (this.mode === 'tethered') return 0;
    const aMs2 = this.g * (Math.sin(this.angleRad) - this.muRolling * Math.cos(this.angleRad));
    return Math.max(0, aMs2); // en m/s^2 hacia abajo
  }

  setAngle(deg) {
    const clamped = Math.max(0, Math.min(85, deg));
    const delta = clamped - this.angleDeg;
    this.angleDeg = clamped;
    // Rotar la manivela proporcionalmente (1 vuelta = aprox 15 grados de elevación)
    this.crankAngle += (delta * Math.PI) / 7.5;

    // Si está en modo libre y hay pendiente suficiente, activar aceleración cuesta abajo
    if (this.mode === 'free' && this.cartPos > this.minCartPos && this.acceleration > 0.05) {
      this.isRunning = true;
    }
  }

  setWeightCount(count) {
    this.weightCount = Math.max(0, Math.min(10, Math.round(count)));
  }

  setCartPos(pos) {
    this.cartPos = Math.max(this.minCartPos, Math.min(this.maxCartPos, pos));
    this.cartVelocity = 0;
  }

  dragCart(deltaMm) {
    this.cartPos = Math.max(this.minCartPos, Math.min(this.maxCartPos, this.cartPos + deltaMm));
    this.cartVelocity = 0;
  }

  releaseCart() {
    this.mode = 'free';
    this.isRunning = true;
  }

  tetherCart() {
    this.mode = 'tethered';
    this.isRunning = false;
    this.cartVelocity = 0;
  }

  resetCart() {
    this.cartPos = 195; // colocar en la parte superior (100 cm)
    this.cartVelocity = 0;
    this.releaseCart();
  }

  update(dtSec) {
    if (this.mode === 'free' && this.isRunning) {
      const aMms2 = this.acceleration * 1000; // mm/s^2 (hacia abajo, decreciendo s)
      this.cartVelocity += aMms2 * dtSec;
      this.cartPos -= this.cartVelocity * dtSec;

      if (this.cartPos <= this.minCartPos) {
        this.cartPos = this.minCartPos;
        this.cartVelocity = 0;
        this.isRunning = false;
      }
    }
  }

  getSummary() {
    return {
      angleDeg: this.angleDeg.toFixed(1),
      massGrams: Math.round(this.totalMassKg * 1000),
      weightN: this.weightForce.toFixed(2),
      parallelN: this.parallelForce.toFixed(2),
      normalN: this.normalForce.toFixed(2),
      tensionN: this.cableTension.toFixed(2),
      mechanicalAdvantage: this.mechanicalAdvantage > 50 ? '∞' : this.mechanicalAdvantage.toFixed(2),
      isFree: this.mode === 'free',
      cartPos: Math.round(this.cartPos)
    };
  }
}
