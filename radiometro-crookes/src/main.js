/**
 * main.js
 * Orquestador del simulador 3D del Radiómetro de Crookes (EXP. 06).
 * Sigue la misma estructura del Plano Inclinado: Laboratorio + Despiece 3D,
 * telemetría en vivo, secciones de física y vitrina real.
 */

import { RadiometerPhysics, formatPressure } from './components/RadiometerPhysics.js';
import { Radiometer3D } from './components/Radiometer3D.js';
import { SoundFX } from './components/SoundFX.js';

const PARTS_INFO = {
  all: {
    tag: '00 / ENSAMBLE COMPLETO',
    badge: 'VISTA GENERAL',
    title: 'Radiómetro de Crookes',
    desc: 'Molinete de luz: un rotor de cuatro paletas bicolores gira dentro de una ampolla de vidrio con vacío parcial cuando recibe radiación.',
    lbl1: 'Piezas',
    val1: '4 subensambles + foco reflector',
    lbl2: 'Materiales',
    val2: 'Vidrio, mica, madera, acero'
  },
  bulb: {
    tag: '01 / RECINTO DE VACÍO',
    badge: 'VIDRIO SOPLADO',
    title: 'Ampolla de vidrio sellada',
    desc: 'Esfera de vidrio soplado a la que se le extrajo casi todo el aire antes de sellar la punta superior. Deja pasar la luz y mantiene el gas enrarecido.',
    lbl1: 'Presión interna',
    val1: '≈ 1 Pa (1/100 000 atm)',
    lbl2: 'Sellado',
    val2: 'Punta fundida superior'
  },
  rotor: {
    tag: '02 / ELEMENTO MOTRIZ',
    badge: '4 PALETAS',
    title: 'Rotor y paletas bicolores',
    desc: 'Molinete de cuatro brazos con paletas de mica muy livianas, pintadas de negro por un lado y de blanco por el otro, unidas a un capuchón de vidrio.',
    lbl1: 'Cara negra',
    val1: 'Absorbe ≈ 95 % de la luz',
    lbl2: 'Cara blanca',
    val2: 'Refleja la mayor parte'
  },
  pivot: {
    tag: '03 / APOYO DE BAJA FRICCIÓN',
    badge: 'AGUJA DE ACERO',
    title: 'Aguja pivote y varilla',
    desc: 'Una varilla de vidrio sube desde el cuello y termina en una aguja de acero. El rotor apoya su capuchón en la punta, con un roce mínimo.',
    lbl1: 'Contacto',
    val1: 'Punta de aguja',
    lbl2: 'Función',
    val2: 'Girar con fuerzas de nN'
  },
  base: {
    tag: '04 / SOPORTE',
    badge: 'MADERA LACADA',
    title: 'Tablero y peana',
    desc: 'Tablero de madera lacada color caoba donde van el radiómetro y el foco. La ampolla se apoya sobre una peana redonda de madera con fieltro celeste.',
    lbl1: 'Tablero',
    val1: 'Madera lacada color caoba',
    lbl2: 'Peana',
    val2: 'Madera con fieltro celeste'
  },
  lamp: {
    tag: '05 / FUENTE DE CALOR RADIANTE',
    badge: 'FOCO REFLECTOR',
    title: 'Foco reflector',
    desc: 'Reflector negro con interior blanco, montado en un soporte orientable y dirigido hacia la ampolla. Su foco encendido da el calor radiante que mueve el molinete.',
    lbl1: 'Rango simulado',
    val1: '0 – 1000 W/m²',
    lbl2: 'También sirve',
    val2: 'Sol o linterna del celular'
  }
};

class App {
  constructor() {
    this.physics = new RadiometerPhysics();
    this.sound = new SoundFX();
    this.activeMode = 'lab';
    this.view = null;
    this.lastTime = 0;
    this.lastTick = 0;
    this.init();
  }

  init() {
    const container = document.getElementById('three-stage-container');
    const fallback = document.getElementById('webgl-fallback');
    if (container) {
      try {
        this.view = new Radiometer3D(
          container,
          (part) => {
            if (this.activeMode !== 'teardown') this.switchMode('teardown');
            this.selectPart(part);
          },
          () => this.toggleLight()
        );
      } catch (err) {
        console.error('Error al inicializar WebGL:', err);
        if (fallback) fallback.hidden = false;
      }
    }

    this.bindModeTabs();
    this.bindCamera();
    this.bindLab();
    this.bindTeardown();
    this.bindVitrina();
    this.bindGlobal();

    const params = new URLSearchParams(window.location.search);
    this.switchMode(params.get('mode') === 'teardown' ? 'teardown' : 'lab', true);

    requestAnimationFrame((t) => this.loop(t));
  }

  /* ---------- Modos ---------- */
  bindModeTabs() {
    document.querySelectorAll('.mode-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.mode;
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
    const tabTd = document.getElementById('tab-teardown');
    tabLab.classList.toggle('active', !isTeardown);
    tabLab.setAttribute('aria-selected', String(!isTeardown));
    tabTd.classList.toggle('active', isTeardown);
    tabTd.setAttribute('aria-selected', String(isTeardown));
    document.getElementById('panel-lab').hidden = isTeardown;
    document.getElementById('panel-teardown').hidden = !isTeardown;
    document.getElementById('stage-hint').textContent = isTeardown
      ? 'Toca una pieza · Arrastra para girar'
      : 'Arrastra para girar · Toca el foco';

    if (isTeardown) {
      const range = document.getElementById('teardown-range');
      let val = parseFloat(range.value);
      if (val < 0.15) val = 1;
      range.value = val;
      if (this.view) this.view.setMode('teardown', val, immediate);
      this.updateTeardownUI(val);
      this.selectPill('all');
      this.updateInspector('all');
    } else if (this.view) {
      this.view.setMode('lab', 0, immediate);
    }
  }

  /* ---------- Cámara ---------- */
  bindCamera() {
    document.getElementById('btn-cam-in').addEventListener('click', () => this.view && this.view.zoomBy(0.82));
    document.getElementById('btn-cam-out').addEventListener('click', () => this.view && this.view.zoomBy(1.2));
    document.getElementById('btn-cam-reset').addEventListener('click', () => {
      if (this.view) this.view.resetView();
      this.selectPill('all');
      this.updateInspector('all');
    });
  }

  /* ---------- Laboratorio ---------- */
  bindLab() {
    const sliderI = document.getElementById('slider-intensity');
    const sliderP = document.getElementById('slider-pressure');
    const iPresets = document.querySelectorAll('.intensity-preset');
    const pPresets = document.querySelectorAll('.pressure-preset');

    const setIntensity = (v) => {
      this.physics.setIntensity(v);
      if (!this.physics.lightOn && v > 0) this.setLight(true);
      sliderI.value = this.physics.intensity;
      document.getElementById('lbl-intensity').textContent = `${Math.round(this.physics.intensity)} W/m²`;
      iPresets.forEach((b) => b.classList.toggle('active', Math.abs(parseFloat(b.dataset.intensity) - this.physics.intensity) < 5));
    };

    const setPressure = (pa) => {
      this.physics.setPressure(pa);
      sliderP.value = Math.log10(this.physics.pressurePa);
      document.getElementById('lbl-pressure').textContent = formatPressure(this.physics.pressurePa);
      pPresets.forEach((b) => {
        const ref = parseFloat(b.dataset.pressure);
        b.classList.toggle('active', Math.abs(Math.log10(ref) - Math.log10(this.physics.pressurePa)) < 0.08);
      });
      const reg = this.physics.regime();
      const note = document.getElementById('lbl-regime');
      note.textContent = reg.label;
      note.dataset.regime = reg.key;
    };

    sliderI.addEventListener('input', (e) => setIntensity(parseFloat(e.target.value)));
    document.getElementById('btn-int-minus').addEventListener('click', () => setIntensity(this.physics.intensity - 50));
    document.getElementById('btn-int-plus').addEventListener('click', () => setIntensity(this.physics.intensity + 50));
    iPresets.forEach((b) =>
      b.addEventListener('click', () => {
        setIntensity(parseFloat(b.dataset.intensity));
        this.sound.playCrankClick(820);
      })
    );

    sliderP.addEventListener('input', (e) => setPressure(Math.pow(10, parseFloat(e.target.value))));
    pPresets.forEach((b) =>
      b.addEventListener('click', () => {
        setPressure(parseFloat(b.dataset.pressure));
        this.sound.playCrankClick(760);
      })
    );

    document.getElementById('btn-light').addEventListener('click', () => this.toggleLight());

    document.getElementById('btn-brake').addEventListener('click', () => {
      this.physics.brake();
      this.sound.playStopThud();
    });

    const btnMol = document.getElementById('btn-molecules');
    btnMol.addEventListener('click', () => {
      if (!this.view) return;
      const on = !this.view.showMolecules;
      this.view.setMoleculesVisible(on);
      btnMol.classList.toggle('active', on);
      btnMol.setAttribute('aria-pressed', String(on));
      this.sound.playCrankClick(900);
    });

    setIntensity(this.physics.intensity);
    setPressure(this.physics.pressurePa);
  }

  setLight(on) {
    this.physics.setLight(on);
    const btn = document.getElementById('btn-light');
    btn.setAttribute('aria-pressed', String(on));
    document.getElementById('btn-light-label').textContent = on ? 'Apagar' : 'Encender';
  }

  toggleLight() {
    this.setLight(!this.physics.lightOn);
    this.sound.playCrankClick(this.physics.lightOn ? 980 : 520);
  }

  /* ---------- Despiece ---------- */
  bindTeardown() {
    const range = document.getElementById('teardown-range');
    range.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      if (this.view) this.view.setExplodeSlider(v);
      this.updateTeardownUI(v);
    });
    document.getElementById('btn-teardown-assemble').addEventListener('click', () => {
      range.value = 0;
      if (this.view) this.view.setExplodeSlider(0);
      this.updateTeardownUI(0);
      this.sound.playCrankClick(600);
    });
    document.getElementById('btn-teardown-explode').addEventListener('click', () => {
      range.value = 1;
      if (this.view) this.view.setExplodeSlider(1);
      this.updateTeardownUI(1);
      this.sound.playMuseumChime();
    });
    document.querySelectorAll('.part-pill').forEach((p) =>
      p.addEventListener('click', () => this.selectPart(p.dataset.part))
    );
    this.updateInspector('all');
  }

  selectPill(part) {
    document.querySelectorAll('.part-pill').forEach((p) => p.classList.toggle('active', p.dataset.part === part));
  }

  selectPart(part) {
    this.selectPill(part);
    this.updateInspector(part);
    if (this.view) this.view.focusPart(part);
    this.sound.playCrankClick(850);
  }

  updateInspector(part) {
    const d = PARTS_INFO[part] || PARTS_INFO.all;
    const map = {
      'insp-tag': d.tag,
      'insp-badge': d.badge,
      'insp-title': d.title,
      'insp-desc': d.desc,
      'insp-lbl-1': d.lbl1,
      'insp-val-1': d.val1,
      'insp-lbl-2': d.lbl2,
      'insp-val-2': d.val2
    };
    Object.entries(map).forEach(([id, text]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    });
  }

  updateTeardownUI(v) {
    const pct = Math.round(v * 100);
    document.getElementById('lbl-teardown-pct').textContent =
      pct <= 3 ? '0% (Armado)' : pct >= 97 ? '100% (Despiezado)' : `${pct}%`;
    document.getElementById('btn-teardown-assemble').classList.toggle('primary', v > 0.2);
    document.getElementById('btn-teardown-explode').classList.toggle('primary', v <= 0.2);
  }

  /* ---------- Vitrina ---------- */
  bindVitrina() {
    const img = document.getElementById('showcase-img');
    const caption = document.getElementById('showcase-caption');
    const expand = document.getElementById('btn-expand-photo');
    const thumbs = document.querySelectorAll('.thumb-btn');
    thumbs.forEach((btn) =>
      btn.addEventListener('click', () => {
        thumbs.forEach((b) => b.classList.toggle('active', b === btn));
        img.hidden = false;
        img.src = btn.dataset.src;
        img.alt = btn.dataset.caption;
        caption.textContent = btn.dataset.caption;
        if (expand) expand.href = btn.dataset.src;
        this.sound.playCrankClick(720);
      })
    );
    const placeholder = document.getElementById('photo-placeholder');
    const showPlaceholder = () => {
      img.hidden = true;
      placeholder.hidden = false;
    };
    img.addEventListener('error', showPlaceholder);
    if (img.complete && img.naturalWidth === 0) showPlaceholder();
  }

  /* ---------- Barra superior ---------- */
  bindGlobal() {
    const btnSound = document.getElementById('btn-toggle-sound');
    btnSound.addEventListener('click', () => {
      const on = this.sound.toggle();
      btnSound.setAttribute('aria-pressed', String(on));
      btnSound.classList.toggle('muted', !on);
      if (on) this.sound.playCrankClick(900);
    });

    const anchors = document.querySelectorAll('.section-nav-link');
    const setActive = (hash) => anchors.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === hash));
    anchors.forEach((a) => a.addEventListener('click', () => setActive(a.getAttribute('href'))));
    if (typeof IntersectionObserver !== 'undefined') {
      const obs = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && setActive(`#${e.target.id}`)),
        { rootMargin: '-25% 0px -60% 0px', threshold: 0 }
      );
      ['simulador', 'principio', 'vitrina'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) obs.observe(el);
      });
    }
  }

  /* ---------- Ciclo a 60 FPS ---------- */
  loop(t) {
    if (!this.lastTime) this.lastTime = t;
    const dt = Math.min((t - this.lastTime) / 1000, 0.05);
    this.lastTime = t;

    this.physics.update(dt);
    if (this.view) this.view.update(dt, this.physics);

    // Tic suave de la aguja proporcional a la velocidad
    const rps = Math.abs(this.physics.omega) / (2 * Math.PI);
    if (rps > 0.2 && t - this.lastTick > 1000 / Math.min(rps * 4, 18)) {
      this.lastTick = t;
      this.sound.playRollingSound(Math.min(1.2, rps / 3) * 0.5);
    }

    const s = this.physics.getSummary();
    document.getElementById('lbl-tele-light').textContent = `${s.intensity} W/m²`;
    document.getElementById('lbl-tele-dt').textContent = `${s.deltaT} K`;
    document.getElementById('lbl-tele-rpm').textContent = `${s.reverse ? '↺ ' : ''}${s.rpm} rpm`;
    document.getElementById('lbl-tele-lambda').textContent = s.lambdaLabel;
    document.getElementById('lbl-rad-force').textContent = s.radiationForceNN;

    requestAnimationFrame((n) => this.loop(n));
  }
}

window.addEventListener('DOMContentLoaded', () => new App());
