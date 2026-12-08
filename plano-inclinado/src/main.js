/**
 * main.js
 * Orquestador Mobile-First del Simulador 3D y Despiece Anatómico
 * del Demostrador de Plano Inclinado del Museo de Física (c. 1892).
 */

import { PhysicsEngine } from './components/PhysicsEngine.js';
import { SoundFX } from './components/SoundFX.js';
import { Anatomy3D } from './components/Anatomy3D.js';
import { PhotoGallery } from './components/PhotoGallery.js';
import * as exhibitImages from './assets/exhibitImages.js';

const TEARDOWN_PARTS_INFO = {
  all: {
    tag: '00 / ENSAMBLE COMPLETO',
    badge: 'VISTA GENERAL',
    title: 'Plano Inclinado Demostrador (1892)',
    desc: 'Aparato de física experimental para la verificación cinemática de las leyes de Galileo y la descomposición vectorial newtoniana.',
    lbl1: 'Mecanismo',
    val1: '5 Ensambles Coaxiales',
    lbl2: 'Materiales',
    val2: 'Caoba, Cristal, Latón'
  },
  'cart-weights': {
    tag: '01 / CARGA DINAMOMÉTRICA',
    badge: '10 MASAS CALIBRADAS',
    title: 'Carrito de Latón y Pesas',
    desc: 'Chasis de latón con 4 ruedas acrílicas de baja fricción. Aloja hasta 10 cilindros de 50 g para comprobar que la aceleración no depende de la masa.',
    lbl1: 'Carga Útil',
    val1: '200 g chasis + 10 × 50 g',
    lbl2: 'Fricción',
    val2: 'μ ≈ 0.018 (Ultra-baja)'
  },
  goniometer: {
    tag: '02 / METROLOGÍA ANGULAR',
    badge: 'ESMALTE CREMA',
    title: 'Goniómetro Cuadrante (0°–90°)',
    desc: 'Cuadrante esmaltado en crema de época con graduaciones en azabache para registrar el ángulo θ exacto de la rampa.',
    lbl1: 'Rango',
    val1: '0° a 90° Sexagesimal',
    lbl2: 'Precisión',
    val2: 'Divisiones al Grado'
  },
  'glass-ramp': {
    tag: '03 / PLANO DE DESPLAZAMIENTO',
    badge: 'CRISTAL 6 MM',
    title: 'Rampa de Cristal Templado',
    desc: 'Vidrio pulido de alta planitud serigrafiado con regla milimétrica de 0 a 100 cm para cronometrar la rodadura con mínima pérdida.',
    lbl1: 'Superficie',
    val1: 'Vidrio Templado 6 mm',
    lbl2: 'Escala',
    val2: '0 – 100 cm Serigrafiada'
  },
  pulley: {
    tag: '04 / TRANSMISIÓN Y REENVÍO',
    badge: 'NYLON AMARILLO',
    title: 'Torreta y Polea de Nylon',
    desc: 'Columna vertical con ranura fresada y polea de nylon amarillo que desvía la tracción del cable hacia el soporte superior de la rampa.',
    lbl1: 'Rueda',
    val1: 'Nylon Autolubricado',
    lbl2: 'Eficiencia',
    val2: '< 1% Pérdida por Rozamiento'
  },
  crank: {
    tag: '05 / REGULADOR DE ELEVACIÓN',
    badge: 'HUSILLO MANUAL',
    title: 'Husillo y Manivela Frontal',
    desc: 'Al girar la manivela, el tambor enrolla la cuerda y eleva suavemente el extremo libre de la rampa para ajustar el ángulo θ.',
    lbl1: 'Eje Pasante',
    val1: 'Acero Templado y Bronce',
    lbl2: 'Control',
    val2: 'Manual / Táctil en 3D'
  },
  base: {
    tag: '06 / ESTRUCTURA DE SOPORTE',
    badge: 'CHASIS MACIZO',
    title: 'Bancada de Caoba y Patas',
    desc: 'Base de madera maciza barnizada con 4 apoyos de bronce regulables para garantizar la perfecta horizontalidad del instrumento.',
    lbl1: 'Material',
    val1: 'Caoba Barnizada',
    lbl2: 'Nivelación',
    val2: '4 Apoyos de Bronce'
  }
};

class App {
  constructor() {
    this.physics = new PhysicsEngine();
    this.sound = new SoundFX();
    this.lastTime = 0;
    this.activeMode = 'lab';
    this.stageContainer = null;
    this.anatomy3d = null;

    this.init();
  }

  init() {
    // 1. Montar Lienzo 3D contenido y adaptativo (con fallback limpio si falta WebGL)
    this.stageContainer = document.getElementById('three-stage-container');
    const fallbackEl = document.getElementById('webgl-fallback');
    if (this.stageContainer) {
      try {
        this.anatomy3d = new Anatomy3D(
          this.stageContainer,
          (deltaAngle) => {
            const next = Math.max(10, Math.min(80, this.physics.angleDeg + deltaAngle));
            this.physics.setAngle(next);
          },
          (partKey) => {
            if (this.activeMode !== 'teardown') {
              this.switchMode('teardown');
            }
            this.selectTeardownPart(partKey);
          }
        );
      } catch (err) {
        console.error('Error al inicializar WebGL:', err);
        if (fallbackEl) fallbackEl.hidden = false;
      }
    }

    // 2. Montar Modal de Galería Fotográfica
    const galleryContainer = document.getElementById('gallery-modal-container');
    if (galleryContainer) {
      this.gallery = new PhotoGallery(galleryContainer);
    }

    // 4. Vincular todos los controles
    this.bindModeTabs();
    this.bindCameraControls();
    this.bindWorkbenchControls();
    this.bindTeardownControls();
    this.bindVitrinaShowcase();
    this.bindGlobalControls();

    // 5. Aplicar estado inicial (soporta ?mode=teardown opcional)
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'teardown') {
      this.switchMode('teardown', true);
    } else {
      this.switchMode('lab', true);
    }

    // 6. Arrancar ciclo de física y renderizado
    requestAnimationFrame((t) => this.loop(t));
  }

  /* ========================================================
     1. SELECTOR DE MODO: LABORATORIO / DESPIECE 3D
     ======================================================== */
  bindModeTabs() {
    const tabs = document.querySelectorAll('.mode-tab');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const mode = tab.getAttribute('data-mode');
        if (mode && mode !== this.activeMode) {
          this.switchMode(mode);
          this.sound.playCrankClick(mode === 'teardown' ? 840 : 680);
        }
      });
    });
  }

  switchMode(mode, immediate = false) {
    this.activeMode = mode === 'teardown' ? 'teardown' : 'lab';
    const isTeardown = this.activeMode === 'teardown';

    const tabLab = document.getElementById('tab-lab');
    const tabTeardown = document.getElementById('tab-teardown');
    const panelLab = document.getElementById('panel-lab');
    const panelTeardown = document.getElementById('panel-teardown');
    const stageHint = document.getElementById('stage-hint');

    if (tabLab) {
      tabLab.classList.toggle('active', !isTeardown);
      tabLab.setAttribute('aria-selected', String(!isTeardown));
    }
    if (tabTeardown) {
      tabTeardown.classList.toggle('active', isTeardown);
      tabTeardown.setAttribute('aria-selected', String(isTeardown));
    }
    if (panelLab) panelLab.hidden = isTeardown;
    if (panelTeardown) panelTeardown.hidden = !isTeardown;

    if (stageHint) {
      stageHint.textContent = isTeardown
        ? 'Toca una pieza · Arrastra para girar'
        : 'Arrastra para girar';
    }

    if (this.anatomy3d) {
      if (isTeardown) {
        const range = document.getElementById('teardown-range');
        const val = range ? parseFloat(range.value) : 1.0;
        const expVal = val < 0.15 ? 1.0 : val;
        this.anatomy3d.setMode('teardown', expVal, immediate);
        this.updateTeardownUI(expVal);
        this.selectPartPill('all');
        this.updateInspectorCard('all');
      } else {
        this.anatomy3d.setMode('lab', 0.0, immediate);
      }
    }
  }

  /* ========================================================
     2. CONTROLES DE CÁMARA (+ / − / CENTRAR)
     ======================================================== */
  bindCameraControls() {
    const btnIn = document.getElementById('btn-cam-in');
    const btnOut = document.getElementById('btn-cam-out');
    const btnReset = document.getElementById('btn-cam-reset');

    if (btnIn) {
      btnIn.addEventListener('click', () => {
        if (this.anatomy3d) this.anatomy3d.zoomBy(0.84);
      });
    }
    if (btnOut) {
      btnOut.addEventListener('click', () => {
        if (this.anatomy3d) this.anatomy3d.zoomBy(1.18);
      });
    }
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        if (this.anatomy3d) this.anatomy3d.resetView();
        this.selectPartPill('all');
        this.updateInspectorCard('all');
      });
    }
  }

  /* ========================================================
     3. CONTROLES DEL LABORATORIO INTERACTIVO
     ======================================================== */
  bindWorkbenchControls() {
    const sliderAngle = document.getElementById('deck-slider-angle');
    const lblAngle = document.getElementById('lbl-deck-angle');
    const lblCurrent = document.getElementById('lbl-angle-current');
    const btnAngleMinus = document.getElementById('deck-btn-angle-minus');
    const btnAnglePlus = document.getElementById('deck-btn-angle-plus');

    const btnRelease = document.getElementById('deck-btn-release');
    const btnReset = document.getElementById('deck-btn-reset');
    const btnVectors = document.getElementById('deck-btn-vectors');
    const anglePresetBtns = document.querySelectorAll('.angle-preset-btn');
    const weightPresetBtns = document.querySelectorAll('.weight-preset-btn');

    const syncAngleUI = () => {
      if (sliderAngle) sliderAngle.value = this.physics.angleDeg;
      if (lblAngle) lblAngle.textContent = `${this.physics.angleDeg.toFixed(1)}°`;
      if (lblCurrent) lblCurrent.textContent = `${Math.round(this.physics.angleDeg)}°`;
      anglePresetBtns.forEach((b) => {
        const btnAngle = parseFloat(b.getAttribute('data-angle'));
        b.classList.toggle('active', Math.abs(btnAngle - this.physics.angleDeg) < 0.75);
      });
    };

    const onAngleChange = (val) => {
      const oldAngle = this.physics.angleDeg;
      const clamped = Math.max(10, Math.min(80, parseFloat(val)));
      this.physics.setAngle(clamped);
      syncAngleUI();

      if (Math.abs(oldAngle - this.physics.angleDeg) >= 0.8) {
        this.sound.playCrankClick(580 + this.physics.angleDeg * 8);
      }
    };

    if (sliderAngle) sliderAngle.addEventListener('input', (e) => onAngleChange(e.target.value));
    if (btnAngleMinus) btnAngleMinus.addEventListener('click', () => onAngleChange(this.physics.angleDeg - 1));
    if (btnAnglePlus) btnAnglePlus.addEventListener('click', () => onAngleChange(this.physics.angleDeg + 1));

    anglePresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        onAngleChange(btn.getAttribute('data-angle'));
      });
    });

    weightPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const count = parseInt(btn.getAttribute('data-weights'), 10);
        this.physics.setWeightCount(count);
        weightPresetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        const lblMass = document.getElementById('lbl-deck-mass');
        if (lblMass) {
          lblMass.textContent = `${Math.round(this.physics.totalMassKg * 1000)} g`;
        }
        this.sound.playCrankClick(900);
      });
    });

    if (this.anatomy3d) {
      this.anatomy3d.onAngleChange = (deltaDeg) => {
        onAngleChange(this.physics.angleDeg + deltaDeg);
      };

      this.anatomy3d.onCartDrag = (deltaMm) => {
        this.physics.dragCart(deltaMm);
      };

      this.anatomy3d.onCartDragEnd = () => {
        if (this.physics.mode === 'free' && this.physics.cartPos > this.physics.minCartPos) {
          this.physics.isRunning = true;
        }
      };
    }

    if (btnRelease) {
      btnRelease.addEventListener('click', () => {
        if (this.physics.cartPos <= this.physics.minCartPos + 25) {
          this.physics.cartPos = 195;
          this.physics.cartVelocity = 0;
        }
        this.physics.releaseCart();
        this.sound.playCrankClick(750);
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', () => {
        this.physics.setCartPos(195);
        this.physics.tetherCart();
        this.sound.playCrankClick(700);
      });
    }

    if (btnVectors) {
      btnVectors.addEventListener('click', () => {
        if (!this.anatomy3d) return;
        this.anatomy3d.showVectors = !this.anatomy3d.showVectors;
        btnVectors.classList.toggle('active', this.anatomy3d.showVectors);
        btnVectors.setAttribute('aria-pressed', String(this.anatomy3d.showVectors));
        this.sound.playCrankClick(800);
      });
    }

    syncAngleUI();
  }

  /* ========================================================
     4. CONTROLES DE DESPIECE ANATÓMICO 3D
     ======================================================== */
  bindTeardownControls() {
    const range = document.getElementById('teardown-range');
    const btnAssemble = document.getElementById('btn-teardown-assemble');
    const btnExplode = document.getElementById('btn-teardown-explode');

    if (range) {
      range.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (this.anatomy3d) this.anatomy3d.setExplodeSlider(val);
        this.updateTeardownUI(val);
      });
    }

    if (btnAssemble) {
      btnAssemble.addEventListener('click', () => {
        if (range) range.value = 0;
        if (this.anatomy3d) this.anatomy3d.setExplodeSlider(0);
        this.updateTeardownUI(0);
        this.sound.playCrankClick(600);
      });
    }

    if (btnExplode) {
      btnExplode.addEventListener('click', () => {
        if (range) range.value = 1;
        if (this.anatomy3d) this.anatomy3d.setExplodeSlider(1);
        this.updateTeardownUI(1);
        this.sound.playMuseumChime();
      });
    }

    const partPills = document.querySelectorAll('.part-pill');
    partPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const part = pill.getAttribute('data-part');
        this.selectTeardownPart(part);
      });
    });

    this.updateInspectorCard('all');
  }

  selectPartPill(partKey) {
    document.querySelectorAll('.part-pill').forEach((p) => {
      p.classList.toggle('active', p.getAttribute('data-part') === partKey);
    });
  }

  selectTeardownPart(partKey, immediate = false) {
    this.selectPartPill(partKey);
    this.updateInspectorCard(partKey);
    if (this.anatomy3d) {
      this.anatomy3d.focusPart(partKey, immediate);
    }
    if (!immediate) {
      this.sound.playCrankClick(850);
    }
  }

  updateInspectorCard(partKey) {
    const data = TEARDOWN_PARTS_INFO[partKey] || TEARDOWN_PARTS_INFO.all;
    const map = {
      'insp-tag': data.tag,
      'insp-badge': data.badge,
      'insp-title': data.title,
      'insp-desc': data.desc,
      'insp-lbl-1': data.lbl1,
      'insp-val-1': data.val1,
      'insp-lbl-2': data.lbl2,
      'insp-val-2': data.val2
    };
    Object.entries(map).forEach(([id, text]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    });
  }

  updateTeardownUI(val) {
    const range = document.getElementById('teardown-range');
    const lblPct = document.getElementById('lbl-teardown-pct');
    const btnAssemble = document.getElementById('btn-teardown-assemble');
    const btnExplode = document.getElementById('btn-teardown-explode');
    const pct = Math.round(val * 100);

    if (range && Math.abs(parseFloat(range.value) - val) > 0.02) {
      range.value = val;
    }

    if (lblPct) {
      lblPct.textContent = pct <= 3 ? '0% (Armado)' : pct >= 97 ? '100% (Despiezado)' : `${pct}%`;
    }

    if (btnAssemble && btnExplode) {
      btnAssemble.classList.toggle('primary', val > 0.2);
      btnExplode.classList.toggle('primary', val <= 0.2);
    }
  }

  /* ========================================================
     5. VITRINA REAL Y GALERÍA FOTOGRÁFICA
     ======================================================== */
  bindVitrinaShowcase() {
    const thumbBtns = document.querySelectorAll('.thumb-btn');
    const currentImg = document.getElementById('showcase-current-img');
    const currentCaption = document.getElementById('showcase-img-caption');
    const btnExpand = document.getElementById('btn-expand-gallery');

    if (currentImg && exhibitImages.cartRamp) {
      currentImg.src = exhibitImages.cartRamp;
    }

    thumbBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        thumbBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        const imgKey = btn.getAttribute('data-img-key');
        const caption = btn.getAttribute('data-caption');
        const imgSrc = imgKey && exhibitImages[imgKey] ? exhibitImages[imgKey] : null;

        if (currentImg && imgSrc) currentImg.src = imgSrc;
        if (currentCaption && caption) currentCaption.textContent = caption;
        this.sound.playCrankClick(720);
      });
    });

    if (btnExpand && this.gallery) {
      btnExpand.addEventListener('click', () => {
        const activeThumb = document.querySelector('.thumb-btn.active');
        const activeKey = activeThumb ? activeThumb.getAttribute('data-img-key') : 'cartRamp';
        this.gallery.open(activeKey);
        this.sound.playMuseumChime();
      });
    }
  }

  /* ========================================================
     6. BARRA SUPERIOR Y ACCIONES GLOBALES
     ======================================================== */
  bindGlobalControls() {
    const btnGallery = document.getElementById('btn-open-gallery');
    if (btnGallery && this.gallery) {
      btnGallery.addEventListener('click', () => {
        this.gallery.open('vitrina');
        this.sound.playMuseumChime();
      });
    }

    const btnSound = document.getElementById('btn-toggle-sound');
    if (btnSound) {
      btnSound.addEventListener('click', () => {
        const enabled = this.sound.toggle();
        btnSound.setAttribute('aria-pressed', String(enabled));
        btnSound.classList.toggle('muted', !enabled);
        if (enabled) this.sound.playCrankClick(900);
      });
    }

    // Sincronizar enlace activo al pulsar y al desplazarse por secciones
    const anchors = document.querySelectorAll('.section-nav-link');
    const setActiveAnchor = (hash) => {
      anchors.forEach((item) => {
        item.classList.toggle('active', item.getAttribute('href') === hash);
      });
    };

    anchors.forEach((a) => {
      a.addEventListener('click', () => {
        setActiveAnchor(a.getAttribute('href'));
      });
    });

    if (typeof IntersectionObserver !== 'undefined') {
      const tracked = ['simulador', 'principio', 'vitrina']
        .map((id) => document.getElementById(id))
        .filter(Boolean);
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setActiveAnchor(`#${entry.target.id}`);
            }
          });
        },
        { rootMargin: '-25% 0px -60% 0px', threshold: 0 }
      );
      tracked.forEach((el) => observer.observe(el));
    }
  }

  /* ========================================================
     7. CICLO DE FÍSICA Y RENDERIZADO A 60 FPS
     ======================================================== */
  loop(timestamp) {
    if (!this.lastTime) this.lastTime = timestamp;
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    const prevPos = this.physics.cartPos;
    this.physics.update(dt);

    if (this.physics.mode === 'free' && this.physics.isRunning) {
      const speed = Math.abs(prevPos - this.physics.cartPos) / Math.max(0.001, dt * 1000);
      if (speed > 0.01) {
        this.sound.playRollingSound(Math.min(1.5, speed * 2));
      }
      if (this.physics.cartPos <= this.physics.minCartPos && prevPos > this.physics.minCartPos) {
        this.sound.playStopThud();
      }
    }

    if (this.anatomy3d) {
      this.anatomy3d.update(this.physics);
    }

    const s = this.physics.getSummary();
    const lblAngle = document.getElementById('lbl-deck-angle');
    const lblVm = document.getElementById('lbl-deck-vm');
    const lblMass = document.getElementById('lbl-deck-mass');
    const lblFpar = document.getElementById('lbl-deck-fpar');
    const lblFnorm = document.getElementById('lbl-deck-fnorm');

    if (lblAngle) lblAngle.textContent = `${this.physics.angleDeg.toFixed(1)}°`;
    if (lblVm) lblVm.textContent = `${s.mechanicalAdvantage}×`;
    if (lblMass) lblMass.textContent = `${s.massGrams} g`;
    if (lblFpar) lblFpar.textContent = `${s.parallelN} N`;
    if (lblFnorm) lblFnorm.textContent = `${s.normalN} N`;

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new App();
});
