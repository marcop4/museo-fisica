/**
 * GuidedTour.js
 * Pasaje guiado interactivo de la maqueta del museo.
 * Incluye narración con síntesis de voz, animación de foco en piezas anatómicas
 * y experimentos guiados paso a paso.
 */

export const TOUR_STOPS = [
  {
    id: 1,
    title: "1. La Máquina en la Vitrina del Museo",
    subtitle: "Introducción histórica y museográfica",
    part: null,
    targetAngle: 20,
    targetWeights: 6,
    text: "Bienvenido a la sala de física del museo. Frente a ti se encuentra el demostrador de Plano Inclinado, una de las máquinas simples más trascendentales de la ciencia. Esta maqueta es una réplica fidedigna de los instrumentos de laboratorio de finales del siglo XIX, construida con caoba maciza, cristal templado y latón. Su objetivo es permitir a los visitantes comprobar con sus propios ojos cómo una pendiente reduce el esfuerzo necesario para elevar una carga.",
    badge: "Visión General",
    actionLabel: "Ver Máquina Completa"
  },
  {
    id: 2,
    title: "2. La Rampa de Cristal Pulido",
    subtitle: "El secreto de la mínima fricción",
    part: "glass-ramp",
    targetAngle: 15,
    targetWeights: 6,
    text: "¿Por qué la rampa es de vidrio templado y no de madera? Cuando Galileo estudió la aceleración en 1604, su mayor obstáculo era el rozamiento. El cristal pulido reduce drásticamente el coeficiente de fricción por rodadura a solo μ ≈ 0.018. Además, su transparencia permite al visitante observar la trayectoria sin obstrucciones. Fíjate en la regla blanca de 0 a 100 cm inscrita en el borde inferior para medir la distancia recorrida.",
    badge: "Fricción Mínima",
    actionLabel: "Inspeccionar Vidrio (15°)"
  },
  {
    id: 3,
    title: "3. El Goniómetro y Cuadrante Graduado",
    subtitle: "Descomposición trigonométrica de 0° a 90°",
    part: "goniometer",
    targetAngle: 30,
    targetWeights: 6,
    text: "Fijado a la torre vertical se halla este cuadrante blanco con escala de 0° a 90°. Cada grado altera la descomposición vectorial del peso. A 0° (horizontal), todo el peso presiona contra el vidrio y no hay aceleración. A 30°, la componente paralela es exactamente la mitad del peso (sen 30° = 0.5), requiriendo la mitad de esfuerzo para sostenerlo. A 90°, el plano desaparece y se convierte en caída libre.",
    badge: "Geometría Vectorial",
    actionLabel: "Fijar a 30° (Esfuerzo 50%)"
  },
  {
    id: 4,
    title: "4. El Carrito y las 10 Pesas de Latón",
    subtitle: "Inercia y masa en la aceleración",
    part: "cart-weights",
    targetAngle: 30,
    targetWeights: 10,
    text: "El carrito cuenta con 4 ruedas de acrílico transparente y 10 alojamientos para cilindros de latón pulido con perilla de agarre. ¿Qué sucede si cargamos el carrito al máximo? Galileo demostró que en ausencia de resistencia, la aceleración a = g · sen(θ) es independiente de la masa. Un carrito cargado con 700 gramos acelerará a la misma velocidad exacta que uno vacío.",
    badge: "Masa & Inercia",
    actionLabel: "Cargar 10 Pesas (700g)"
  },
  {
    id: 5,
    title: "5. La Polea Superior y la Elevación de la Rampa",
    subtitle: "Cómo la manivela eleva la rampa y la gravedad mueve el carrito",
    part: "pulley",
    targetAngle: 45,
    targetWeights: 4,
    text: "En lo alto de la columna destaca la polea de nylon amarillo. El cable de tiro pasa por su garganta y sujeta el extremo libre de la rampa de cristal. Al girar la manivela frontal, el husillo enrolla el cable y eleva la pendiente. El carrito, libre sobre el vidrio, experimenta la componente de gravedad cuesta abajo F∥ = m·g·sen(θ), acelerando hacia la base. Cuanto más empinada la rampa, mayor la aceleración.",
    badge: "Mecánica de Enlace",
    actionLabel: "Elevar a 45°"
  },
  {
    id: 6,
    title: "6. La Manivela Interactiva del Visitante",
    subtitle: "La experiencia táctil en el museo",
    part: "crank",
    targetAngle: 24,
    targetWeights: 6,
    text: "En la vitrina del museo, un rótulo con una flecha azul instruye: 'Gira la manivela para cambiar la pendiente del vidrio y observar el deslizamiento del carrito'. ¡Ahora es tu turno! Gira la manivela directamente en 3D, arrastra el carrito a cualquier posición de la regla de 100 cm y suéltalo para observar las leyes de Galileo en acción.",
    badge: "Interactividad",
    actionLabel: "Tomar el Control"
  }
];

export class GuidedTour {
  constructor(tourContainerEl, onStepChange) {
    this.container = tourContainerEl;
    this.onStepChange = onStepChange;
    this.currentStepIdx = 0;
    this.isSpeaking = false;
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.currentUtterance = null;

    this.render();
    this.bindEvents();
  }

  get currentStop() {
    return TOUR_STOPS[this.currentStepIdx];
  }

  render() {
    const stop = this.currentStop;
    const total = TOUR_STOPS.length;
    const progressPct = ((this.currentStepIdx + 1) / total) * 100;

    this.container.innerHTML = `
      <div class="tour-card">
        <div class="tour-top-meta">
          <span class="tour-step-badge">${stop.badge}</span>
          <span class="tour-counter">Estación ${this.currentStepIdx + 1} de ${total}</span>
        </div>

        <div class="tour-progress-bar">
          <div class="tour-progress-fill" style="width: ${progressPct}%"></div>
        </div>

        <div class="tour-content">
          <h3 class="tour-title">${stop.title}</h3>
          <div class="tour-subtitle">${stop.subtitle}</div>
          <p class="tour-text">${stop.text}</p>
        </div>

        <div class="tour-actions">
          <button class="tour-btn-action" id="tour-action-btn">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            <span>${stop.actionLabel}</span>
          </button>
          
          <button class="tour-btn-audio" id="tour-audio-btn" title="Escuchar audioguía">
            <svg class="audio-icon-idle" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
            <span class="audio-btn-label">Voz Guía</span>
          </button>
        </div>

        <div class="tour-nav">
          <button class="tour-nav-btn" id="tour-prev-btn" ${this.currentStepIdx === 0 ? 'disabled' : ''}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
            <span>Anterior</span>
          </button>
          <div class="tour-dots">
            ${TOUR_STOPS.map((s, idx) => `
              <button class="tour-dot ${idx === this.currentStepIdx ? 'active' : ''}" data-index="${idx}" title="${s.title}"></button>
            `).join('')}
          </div>
          <button class="tour-nav-btn primary" id="tour-next-btn">
            <span>${this.currentStepIdx === total - 1 ? 'Finalizar' : 'Siguiente'}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
          </button>
        </div>
      </div>
    `;
  }

  bindEvents() {
    this.container.addEventListener('click', (e) => {
      const prevBtn = e.target.closest('#tour-prev-btn');
      const nextBtn = e.target.closest('#tour-next-btn');
      const actionBtn = e.target.closest('#tour-action-btn');
      const audioBtn = e.target.closest('#tour-audio-btn');
      const dot = e.target.closest('.tour-dot');

      if (prevBtn) this.prevStep();
      if (nextBtn) this.nextStep();
      if (actionBtn) this.triggerCurrentAction();
      if (audioBtn) this.toggleAudio();
      if (dot) {
        const idx = parseInt(dot.getAttribute('data-index'), 10);
        this.goToStep(idx);
      }
    });
  }

  goToStep(index) {
    if (index < 0 || index >= TOUR_STOPS.length) return;
    this.stopAudio();
    this.currentStepIdx = index;
    this.render();
    if (this.onStepChange) {
      this.onStepChange(this.currentStop);
    }
  }

  nextStep() {
    if (this.currentStepIdx < TOUR_STOPS.length - 1) {
      this.goToStep(this.currentStepIdx + 1);
    } else {
      // Loop o reinicio
      this.goToStep(0);
    }
  }

  prevStep() {
    if (this.currentStepIdx > 0) {
      this.goToStep(this.currentStepIdx - 1);
    }
  }

  triggerCurrentAction() {
    if (this.onStepChange) {
      this.onStepChange(this.currentStop, true);
    }
  }

  toggleAudio() {
    if (this.isSpeaking) {
      this.stopAudio();
    } else {
      this.playAudio();
    }
  }

  playAudio() {
    if (!this.synth) return;
    this.stopAudio();

    const stop = this.currentStop;
    const utterance = new SpeechSynthesisUtterance(`${stop.title}. ${stop.text}`);
    utterance.lang = 'es-ES';
    utterance.rate = 0.95;
    utterance.pitch = 1.0;

    // Buscar voz en español si existe
    const voices = this.synth.getVoices();
    const esVoice = voices.find(v => v.lang.startsWith('es'));
    if (esVoice) utterance.voice = esVoice;

    utterance.onstart = () => {
      this.isSpeaking = true;
      const btn = this.container.querySelector('#tour-audio-btn');
      if (btn) btn.classList.add('playing');
    };

    utterance.onend = utterance.onerror = () => {
      this.isSpeaking = false;
      const btn = this.container.querySelector('#tour-audio-btn');
      if (btn) btn.classList.remove('playing');
    };

    this.currentUtterance = utterance;
    this.synth.speak(utterance);
  }

  stopAudio() {
    if (this.synth) {
      this.synth.cancel();
    }
    this.isSpeaking = false;
    const btn = this.container.querySelector('#tour-audio-btn');
    if (btn) btn.classList.remove('playing');
  }
}
