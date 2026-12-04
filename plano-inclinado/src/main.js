/**
 * main.js
 * Orquestador Master de Scrollytelling (Scrollweb) y Laboratorio 3D
 * del Demostrador de Plano Inclinado del Museo de Física (c. 1892).
 *
 * Sincroniza el lienzo Three.js (Damped Pose Engine), despiece anatómico
 * por scroll, física newtoniana con fricción, audio ambiental, curador virtual
 * y comparativa fotográfica forense de la vitrina real.
 */

import { PhysicsEngine } from './components/PhysicsEngine.js';
import { SoundFX } from './components/SoundFX.js';
import { Anatomy3D } from './components/Anatomy3D.js';
import { MuseumChat } from './components/MuseumChat.js';
import { PhotoGallery } from './components/PhotoGallery.js';
import * as exhibitImages from './assets/exhibitImages.js';

// Catálogo técnico y pedagógico de subensambles para la inspección museográfica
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
    title: 'Carrito de Latón & 10 Pesas',
    desc: 'Chasis de latón con 4 ruedas de cuchilla. Aloja 10 cilindros de 50 g para verificar que la aceleración no depende de la masa.',
    lbl1: 'Carga Útil',
    val1: '100 g – 500 g (10 × 50 g)',
    lbl2: 'Fricción',
    val2: 'μ_r ≈ 0.018 (Ultra-Baja)'
  },
  goniometer: {
    tag: '02 / METROLOGÍA ANGULAR',
    badge: 'ESMALTE CREMA',
    title: 'Goniómetro Cuadrante (0°–90°)',
    desc: 'Cuadrante esmaltado en crema de época con graduaciones en azabache para registrar instantáneamente el ángulo θ de la rampa.',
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
    val1: 'Vidrio Flotado 6 mm',
    lbl2: 'Escala',
    val2: '0 – 100 cm Serigrafiada'
  },
  pulley: {
    tag: '04 / TRANSMISIÓN & REENVÍO',
    badge: 'NYLON AMARILLO',
    title: 'Torreta & Polea de Nylon',
    desc: 'Columna vertical con ranura fresada y polea ranurada de nylon amarillo que desvía la tracción del cable hacia el cáncamo superior.',
    lbl1: 'Rueda',
    val1: 'Nylon Autolubricado',
    lbl2: 'Eficiencia',
    val2: '< 1% Pérdida por Rozamiento'
  },
  crank: {
    tag: '05 / REGULADOR DE ELEVACIÓN',
    badge: 'HUSILLO SINFÍN',
    title: 'Husillo & Manivela Manual',
    desc: 'Mecanismo de multiplicación mecánica: al girar la manivela, el tambor enrolla la cuerda y ajusta el ángulo θ con milimétrica suavidad.',
    lbl1: 'Eje Pasante',
    val1: 'Acero Templado & Bronce',
    lbl2: 'Control',
    val2: 'Manual del Visitante'
  },
  base: {
    tag: '06 / ESTRUCTURA DE SOPORTE',
    badge: 'CHASIS MACIZO',
    title: 'Bancada de Caoba Noble & Patas',
    desc: 'Base de madera maciza barnizada con 4 patas de bronce regulables para garantizar la perfecta horizontalidad con nivel de burbuja.',
    lbl1: 'Material',
    val1: 'Caoba de Cuba Barnizada',
    lbl2: 'Nivelación',
    val2: '4 Apoyos Micrométricos'
  }
};

class App {
  constructor() {
    this.physics = new PhysicsEngine();
    this.sound = new SoundFX();
    this.lastTime = 0;
    this.currentChapterId = 'hero';
    this.stageContainer = null;

    this.init();
  }

  init() {
    // 1. Montar Maqueta 3D Three.js Pinned
    this.stageContainer = document.getElementById('three-stage-container');
    this.anatomy3d = new Anatomy3D(
      this.stageContainer,
      (deltaAngle) => {
        const next = Math.max(10, Math.min(85, this.physics.angleDeg + deltaAngle));
        this.physics.setAngle(next);
      },
      (partKey) => {
        this.selectTeardownPart(partKey);
      }
    );

    // 2. Montar Curador Virtual Mini Chat
    const chatContainer = document.getElementById('chat-container');
    if (chatContainer) {
      this.chat = new MuseumChat(chatContainer, () => this.physics.getSummary());
    }

    // 3. Montar Galería Fotográfica de la Vitrina Real
    const galleryContainer = document.getElementById('gallery-modal-container');
    if (galleryContainer) {
      this.gallery = new PhotoGallery(galleryContainer);
    }

    // 4. Inicializar subsistemas de la experiencia
    this.bindWorkbenchControls();
    this.bindTeardownControls();
    this.bindDocentShowcase();
    this.bindNavbarAndGlobal();
    this.bindScrollytelling();

    // 5. Arrancar ciclo de renderizado continuo a 60 FPS
    requestAnimationFrame((t) => this.loop(t));
  }

  /* ========================================================
     1. ORQUESTACIÓN DE SCROLLYTELLING Y POSE ENGINE
     ======================================================== */
  bindScrollytelling() {
    const sections = document.querySelectorAll('.story-section');
    const navDots = document.querySelectorAll('.nav-dot');
    const teardownSec = document.getElementById('sec-teardown');

    const updateActiveChapter = () => {
      const scrollY = window.scrollY;
      const viewportHeight = window.innerHeight;
      const centerLine = scrollY + viewportHeight * 0.45;

      let activeSec = sections[0];
      sections.forEach(sec => {
        const top = sec.offsetTop;
        const bottom = top + sec.offsetHeight;
        if (centerLine >= top && centerLine < bottom) {
          activeSec = sec;
        }
      });

      const chapterId = activeSec.getAttribute('data-chapter') || 'hero';

      // Actualizar estado de interacción 3D en el laboratorio y modo curador
      if (this.stageContainer) {
        if (chapterId === 'workbench') {
          this.stageContainer.classList.add('interactive-mode');
        } else {
          this.stageContainer.classList.remove('interactive-mode');
        }

        if (chapterId === 'docent') {
          this.stageContainer.classList.add('docent-mode');
        } else {
          this.stageContainer.classList.remove('docent-mode');
        }
      }

      if (chapterId !== this.currentChapterId) {
        this.currentChapterId = chapterId;
        const initialProgress = chapterId === 'teardown' ? 1.0 : 0.0;
        this.anatomy3d.setChapter(chapterId, initialProgress);
        if (chapterId === 'teardown') {
          this.updateTeardownUI(1.0);
        } else {
          const partPills = document.querySelectorAll('.part-pill');
          partPills.forEach(p => p.classList.toggle('active', p.getAttribute('data-part') === 'all'));
        }
      }

      // Despiece dinámico: al entrar a la sección 03 inicia 100% DESPIEZADO.
      // A medida que el usuario scrolea hacia abajo para pasar a la sección 04 (Laboratorio),
      // la maqueta se ARMA progresiva y cinemáticamente.
      if (chapterId === 'teardown' && teardownSec) {
        const tTop = teardownSec.offsetTop;
        const tHeight = teardownSec.offsetHeight;
        const rawNorm = (scrollY - tTop) / (tHeight - viewportHeight * 0.4);
        const norm = Math.max(0, Math.min(1, rawNorm));

        // Si el usuario está scroleando hacia la salida del despiece y tenía una pieza enfocada, resetear el zoom
        if (norm > 0.75 && this.anatomy3d.focusedPart) {
          this.anatomy3d.focusedPart = null;
          const partPills = document.querySelectorAll('.part-pill');
          partPills.forEach(p => p.classList.toggle('active', p.getAttribute('data-part') === 'all'));
          this.anatomy3d.flyToCamera(this.anatomy3d.targetCamPos, this.anatomy3d.targetLookPos, 0.7);
        }

        // Curva suave de despiece/ensamblaje:
        // 0.0 - 0.45: Meseta de inspección con todas las piezas 100% despiezadas
        // 0.45 - 1.00: Al scrolear hacia abajo para ir al Laboratorio, la maqueta se ARMA suavemente (100% -> 0%)
        let progress = 1.0;
        if (norm > 0.45) {
          progress = Math.max(0, (1.0 - norm) / 0.55);
        }
        progress = Math.max(0, Math.min(1, progress));
        this.anatomy3d.setChapter('teardown', progress);
        this.updateTeardownUI(progress);
      } else if (chapterId !== 'teardown') {
        // En cualquier otra sección del recorrido, el modelo se re-ensambla a 0%
        this.updateTeardownUI(0);
      }

      // Actualizar indicadores activos de la barra de navegación
      navDots.forEach(dot => {
        dot.classList.toggle('active', dot.getAttribute('data-chapter') === chapterId);
      });
    };

    // Parámetro de prueba opcional ?chapter=teardown o #chapter=teardown&part=cart-weights
    let rawQuery = window.location.search;
    if (!rawQuery && window.location.hash && window.location.hash.includes('=')) {
      rawQuery = window.location.hash.replace(/^#\/?/, '');
    }
    if (!rawQuery && window.location.href.includes('?')) {
      rawQuery = window.location.href.split('?')[1];
    }
    const urlParams = new URLSearchParams(rawQuery);
    const testChapter = urlParams.get('chapter');
    if (testChapter) {
      this.currentChapterId = testChapter;
      const testProgress = parseFloat(urlParams.get('progress') !== null ? urlParams.get('progress') : (testChapter === 'teardown' ? '1.0' : '0.0'));
      this.anatomy3d.setChapter(testChapter, testProgress, true);
      const targetSec = document.getElementById(`sec-${testChapter}`);
      if (targetSec) {
        document.querySelectorAll('.story-section').forEach(s => {
          if (s !== targetSec) s.style.display = 'none';
        });
      }
      if (this.stageContainer) {
        if (testChapter === 'workbench') this.stageContainer.classList.add('interactive-mode');
        if (testChapter === 'docent') this.stageContainer.classList.add('docent-mode');
      }
      if (testChapter === 'workbench') {
        const testAngle = urlParams.get('angle');
        if (testAngle) {
          this.physics.setAngle(parseFloat(testAngle));
          const slider = document.getElementById('deck-slider-angle');
          if (slider) slider.value = testAngle;
          const lblAngleCurrent = document.getElementById('lbl-angle-current');
          if (lblAngleCurrent) lblAngleCurrent.textContent = `${Math.round(testAngle)}°`;
          document.querySelectorAll('.angle-preset-btn').forEach(b => {
            b.classList.toggle('active', parseFloat(b.getAttribute('data-angle')) === parseFloat(testAngle));
          });
        }
      }
      if (testChapter === 'teardown') {
        try {
          this.updateTeardownUI(testProgress);
          this.anatomy3d.explodeProgress = testProgress;
          this.anatomy3d.targetExplodeProgress = testProgress;
          this.anatomy3d.applyKinematics(this.physics, testProgress);
          const testPart = urlParams.get('part');
          if (testPart) {
            this.selectTeardownPart(testPart, true);
          } else {
            this.updateInspectorCard('all');
          }
        } catch(err) {
          console.error(err);
        }
      }
      navDots.forEach(dot => {
        dot.classList.toggle('active', dot.getAttribute('data-chapter') === testChapter);
      });
      return;
    }

    window.addEventListener('scroll', updateActiveChapter, { passive: true });
    window.addEventListener('resize', updateActiveChapter);
    window.addEventListener('hashchange', () => {
      if (window.location.hash) {
        const targetEl = document.querySelector(window.location.hash);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setTimeout(updateActiveChapter, 100);
        }
      }
    });

    if (window.location.hash) {
      const targetEl = document.querySelector(window.location.hash);
      if (targetEl) {
        setTimeout(() => {
          targetEl.scrollIntoView({ behavior: 'instant', block: 'start' });
          updateActiveChapter();
        }, 50);
      }
    } else {
      updateActiveChapter();
    }
  }

  /* ========================================================
     2. CONTROLES DEL LABORATORIO TÁCTIL (SECCIÓN 04)
     ======================================================== */
  bindWorkbenchControls() {
    const sliderAngle = document.getElementById('deck-slider-angle');
    const lblAngle = document.getElementById('lbl-deck-angle');
    const btnAngleMinus = document.getElementById('deck-btn-angle-minus');
    const btnAnglePlus = document.getElementById('deck-btn-angle-plus');

    const btnRelease = document.getElementById('deck-btn-release');
    const btnTether = document.getElementById('deck-btn-tether');
    const btnReset = document.getElementById('deck-btn-reset');
    const btnVectors = document.getElementById('deck-btn-vectors');

    // Manejador centralizado de ángulo
    const onAngleChange = (val) => {
      const oldAngle = this.physics.angleDeg;
      this.physics.setAngle(parseFloat(val));
      if (sliderAngle) sliderAngle.value = this.physics.angleDeg;
      if (lblAngle) lblAngle.textContent = `${this.physics.angleDeg.toFixed(1)}°`;
      const lblCurrent = document.getElementById('lbl-angle-current');
      if (lblCurrent) lblCurrent.textContent = `${Math.round(this.physics.angleDeg)}°`;

      if (Math.abs(oldAngle - this.physics.angleDeg) >= 0.8) {
        this.sound.playCrankClick(580 + this.physics.angleDeg * 8);
      }
    };

    if (sliderAngle) sliderAngle.addEventListener('input', (e) => onAngleChange(e.target.value));
    if (btnAngleMinus) btnAngleMinus.addEventListener('click', () => onAngleChange(this.physics.angleDeg - 1));
    if (btnAnglePlus) btnAnglePlus.addEventListener('click', () => onAngleChange(this.physics.angleDeg + 1));

    // Presets rápidos de ángulo (15°, 24°, 35°, 50°, 65°)
    const anglePresetBtns = document.querySelectorAll('.angle-preset-btn');
    anglePresetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const deg = parseFloat(btn.getAttribute('data-angle'));
        onAngleChange(deg);
        anglePresetBtns.forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    // Presets rápidos de masa de latón (100g, 250g, 500g)
    const weightPresetBtns = document.querySelectorAll('.weight-preset-btn');
    weightPresetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const count = parseInt(btn.getAttribute('data-weights'), 10);
        this.physics.setWeightCount(count);
        weightPresetBtns.forEach(b => b.classList.toggle('active', b === btn));
        const lblMass = document.getElementById('lbl-deck-mass');
        if (lblMass) {
          lblMass.textContent = `${Math.round(this.physics.totalMassKg * 1000)} g`;
        }
        this.sound.playCrankClick(900);
      });
    });

    // Conexión bidireccional con el giro de la manivela 3D por arrastre directo en el lienzo
    this.anatomy3d.onAngleChange = (deltaDeg) => {
      onAngleChange(this.physics.angleDeg + deltaDeg);
      anglePresetBtns.forEach(b => {
        const btnAngle = parseFloat(b.getAttribute('data-angle'));
        b.classList.toggle('active', Math.abs(btnAngle - this.physics.angleDeg) < 1.0);
      });
    };

    // Conexión de arrastre interactivo directo del carrito sobre el vidrio en 3D
    this.anatomy3d.onCartDrag = (deltaMm) => {
      this.physics.dragCart(deltaMm);
      if (btnRelease && btnTether) {
        btnRelease.classList.add('primary');
        btnTether.classList.remove('primary');
      }
    };

    this.anatomy3d.onCartDragEnd = () => {
      if (this.physics.mode === 'free' && this.physics.cartPos > this.physics.minCartPos) {
        this.physics.isRunning = true;
      }
    };

    // Selector interactivo de pesas de latón (1 a 10)
    const chipsContainer = document.getElementById('deck-weights-chips');
    if (chipsContainer) {
      chipsContainer.innerHTML = '';
      for (let i = 1; i <= 10; i++) {
        const chip = document.createElement('button');
        chip.className = `weight-dot-chip ${i <= this.physics.weightCount ? 'active' : ''}`;
        chip.textContent = i;
        chip.setAttribute('title', `${i} pesas de latón (${i * 50} g)`);
        chip.addEventListener('click', () => {
          this.physics.setWeightCount(i);
          this.updateWeightChips();
          this.sound.playCrankClick(880 + i * 20);
        });
        chipsContainer.appendChild(chip);
      }
    }

    // Botones de acción del laboratorio
    if (btnRelease) {
      btnRelease.addEventListener('click', () => {
        // Si el carrito está al final de la rampa o cerca de la base, posicionarlo arriba y lanzarlo
        if (this.physics.cartPos <= this.physics.minCartPos + 25) {
          this.physics.cartPos = 195;
          this.physics.cartVelocity = 0;
        }
        this.physics.releaseCart();
        btnRelease.classList.add('primary');
        if (btnTether) btnTether.classList.remove('primary');
        this.sound.playCrankClick(750);
      });
    }

    if (btnTether) {
      btnTether.addEventListener('click', () => {
        this.physics.tetherCart();
        btnTether.classList.add('primary');
        if (btnRelease) btnRelease.classList.remove('primary');
        this.sound.playCrankClick(500);
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', () => {
        this.physics.setCartPos(195);
        this.physics.tetherCart();
        if (btnRelease) btnRelease.classList.remove('primary');
        if (btnTether) btnTether.classList.add('primary');
        this.sound.playCrankClick(700);
      });
    }

    if (btnVectors) {
      btnVectors.addEventListener('click', () => {
        this.anatomy3d.showVectors = !this.anatomy3d.showVectors;
        btnVectors.style.borderColor = this.anatomy3d.showVectors ? 'var(--accent-gold)' : 'var(--border-subtle)';
        btnVectors.style.color = this.anatomy3d.showVectors ? 'var(--accent-gold)' : 'var(--text-primary)';
        this.sound.playCrankClick(800);
      });
    }
  }

  updateWeightChips() {
    const chips = document.querySelectorAll('.weight-dot-chip');
    chips.forEach((chip, idx) => {
      chip.classList.toggle('active', idx < this.physics.weightCount);
    });
    const lblMass = document.getElementById('lbl-deck-mass');
    if (lblMass) {
      lblMass.textContent = `${Math.round(this.physics.totalMassKg * 1000)} g`;
    }
  }

  /* ========================================================
     3. CONTROLES DEL DESPIECE ANATÓMICO (SECCIÓN 03)
     ======================================================== */
  bindTeardownControls() {
    const range = document.getElementById('teardown-range');
    const btnAssemble = document.getElementById('btn-teardown-assemble');
    const btnExplode = document.getElementById('btn-teardown-explode');

    if (range) {
      range.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.anatomy3d.setExplodeSlider(val);
        this.updateTeardownUI(val);
      });
    }

    if (btnAssemble) {
      btnAssemble.addEventListener('click', () => {
        if (range) range.value = 0;
        this.anatomy3d.setExplodeSlider(0);
        this.updateTeardownUI(0);
        this.sound.playCrankClick(600);
      });
    }

    if (btnExplode) {
      btnExplode.addEventListener('click', () => {
        if (range) range.value = 1;
        this.anatomy3d.setExplodeSlider(1);
        this.updateTeardownUI(1);
        this.sound.playMuseumChime();
      });
    }

    // Pills de componentes del dock: clic enfoca la pieza anatómica en 3D
    const partPills = document.querySelectorAll('.part-pill');
    partPills.forEach(pill => {
      pill.addEventListener('click', () => {
        const part = pill.getAttribute('data-part');
        this.selectTeardownPart(part);
      });
    });

    // Inicializar tarjeta de ficha técnica con vista general
    this.updateInspectorCard('all');
  }

  selectTeardownPart(partKey, immediate = false) {
    const partPills = document.querySelectorAll('.part-pill');
    partPills.forEach(p => p.classList.toggle('active', p.getAttribute('data-part') === partKey));
    this.updateInspectorCard(partKey);
    this.anatomy3d.focusPart(partKey, immediate);
    if (!immediate) {
      this.sound.playCrankClick(850);
    }
  }

  updateInspectorCard(partKey) {
    const data = TEARDOWN_PARTS_INFO[partKey] || TEARDOWN_PARTS_INFO['all'];
    const elTag = document.getElementById('insp-tag');
    const elBadge = document.getElementById('insp-badge');
    const elTitle = document.getElementById('insp-title');
    const elDesc = document.getElementById('insp-desc');
    const elLbl1 = document.getElementById('insp-lbl-1');
    const elVal1 = document.getElementById('insp-val-1');
    const elLbl2 = document.getElementById('insp-lbl-2');
    const elVal2 = document.getElementById('insp-val-2');

    if (elTag) elTag.textContent = data.tag;
    if (elBadge) elBadge.textContent = data.badge;
    if (elTitle) elTitle.textContent = data.title;
    if (elDesc) elDesc.textContent = data.desc;
    if (elLbl1) elLbl1.textContent = data.lbl1;
    if (elVal1) elVal1.textContent = data.val1;
    if (elLbl2) elLbl2.textContent = data.lbl2;
    if (elVal2) elVal2.textContent = data.val2;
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
      lblPct.textContent = pct <= 3 ? '0% (Armado)' : pct >= 97 ? '100% (Despiezado)' : `${pct}% (Despiece)`;
    }

    if (btnAssemble && btnExplode) {
      btnAssemble.classList.toggle('highlight', val > 0.2);
      btnExplode.classList.toggle('highlight', val <= 0.2);
    }
  }

  /* ========================================================
     4. VITRINA REAL & COMPARATIVA FOTOGRÁFICA (SECCIÓN 05)
     ======================================================== */
  bindDocentShowcase() {
    const thumbBtns = document.querySelectorAll('.thumb-btn');
    const currentImg = document.getElementById('showcase-current-img');
    const currentCaption = document.getElementById('showcase-img-caption');
    const btnExpand = document.getElementById('btn-expand-gallery');

    // Inicializar con la foto de alta resolución del carrito en la vitrina
    if (currentImg && exhibitImages.cartRamp) {
      currentImg.src = exhibitImages.cartRamp;
    }

    thumbBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        thumbBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const imgKey = btn.getAttribute('data-img-key');
        const caption = btn.getAttribute('data-caption');
        const imgSrc = (imgKey && exhibitImages[imgKey]) ? exhibitImages[imgKey] : btn.getAttribute('data-img');

        if (currentImg && imgSrc) currentImg.src = imgSrc;
        if (currentCaption) currentCaption.textContent = caption;
        this.sound.playCrankClick(720);
      });
    });

    if (btnExpand && this.gallery) {
      btnExpand.addEventListener('click', () => {
        this.gallery.open('detalle');
        this.sound.playMuseumChime();
      });
    }

    // Pestañas móviles para alternar entre Chat y Vitrina Fotográfica sin scroll vertical forzado
    const mobileTabBtns = document.querySelectorAll('.docent-tab-pill');
    const chatCol = document.querySelector('.docent-chat-column');
    const showcaseCol = document.querySelector('.docent-showcase-column');

    if (mobileTabBtns.length > 0 && chatCol && showcaseCol) {
      mobileTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          mobileTabBtns.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const targetTab = btn.getAttribute('data-tab');
          if (targetTab === 'chat') {
            chatCol.classList.remove('mobile-hidden');
            showcaseCol.classList.add('mobile-hidden');
          } else {
            chatCol.classList.add('mobile-hidden');
            showcaseCol.classList.remove('mobile-hidden');
          }
          this.sound.playCrankClick(800);
        });
      });
      if (window.innerWidth <= 768) {
        showcaseCol.classList.add('mobile-hidden');
      }
    }
  }

  /* ========================================================
     5. NAVEGACIÓN GLOBAL Y ACCIONES
     ======================================================== */
  bindNavbarAndGlobal() {
    // Abrir Galería desde Navbar
    const btnGallery = document.getElementById('btn-open-gallery');
    if (btnGallery && this.gallery) {
      btnGallery.addEventListener('click', () => {
        this.gallery.open('general');
        this.sound.playMuseumChime();
      });
    }

    // Alternar Sonido Ambiental
    const btnSound = document.getElementById('btn-toggle-sound');
    if (btnSound) {
      btnSound.addEventListener('click', () => {
        const enabled = this.sound.toggle();
        btnSound.style.opacity = enabled ? '1' : '0.45';
        if (enabled) this.sound.playCrankClick(900);
      });
    }

    // Botón Volver al Inicio
    const btnBackToTop = document.getElementById('btn-back-to-top');
    if (btnBackToTop) {
      btnBackToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        this.sound.playCrankClick(700);
      });
    }
  }

  /* ========================================================
     6. CICLO DE RENDERIZADO Y FÍSICA CONTINUA
     ======================================================== */
  loop(timestamp) {
    if (!this.lastTime) this.lastTime = timestamp;
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    const prevPos = this.physics.cartPos;
    this.physics.update(dt);

    // Audio realista de rodadura si el carrito rueda libremente
    if (this.physics.mode === 'free' && this.physics.isRunning) {
      const speed = Math.abs(prevPos - this.physics.cartPos) / (dt * 1000);
      if (speed > 0.01) {
        this.sound.playRollingSound(Math.min(1.5, speed * 2));
      }
      // Detección de impacto en el tope inferior
      if (this.physics.cartPos <= this.physics.minCartPos && prevPos > this.physics.minCartPos) {
        this.sound.playStopThud();
      }
    }

    // Actualizar renderizado 3D de la máquina
    if (this.anatomy3d) {
      this.anatomy3d.update(this.physics);
    }

    // Actualizar instrumentación y telemetría de laboratorio en tiempo real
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

// Inicializar al cargar el DOM
window.addEventListener('DOMContentLoaded', () => {
  new App();
});
