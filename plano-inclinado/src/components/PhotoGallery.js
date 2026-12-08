/**
 * PhotoGallery.js
 * Visor fotográfico interactivo de 5 vistas con geometría bloqueada (0px layout shift)
 * y actualización incremental del DOM sin parpadeo ni pérdida de scroll en pestañas.
 */

import * as exhibitImages from '../assets/exhibitImages.js';

const GALLERY_PHOTOS = [
  {
    key: 'vitrina',
    label: 'Vitrina',
    title: 'Vitrina Completa en Sala',
    src: exhibitImages.fullExhibit,
    alt: 'Vitrina completa del demostrador de plano inclinado en el Museo de Física',
    summary: 'Vista general del aparato histórico instalado en la sala del Museo de Física Experimental (CPU — UNSM), con bancada de caoba, torre de elevación y cédula museográfica.',
    specs: [
      { k: 'Ubicación', v: 'Sala de Mecánica Clásica · EXP. 01' },
      { k: 'Estructura', v: 'Bancada de caoba, cristal y latón' }
    ]
  },
  {
    key: 'cartRamp',
    label: 'Carrito',
    title: 'Carrito y Rampa de Cristal',
    src: exhibitImages.cartRamp,
    alt: 'Detalle del carrito de latón con 10 pesas sobre la rampa de cristal templado',
    summary: 'Chasis metálico con 4 ruedas acrílicas de baja fricción y 10 cilindros de latón de 50 g cada uno, apoyado sobre cristal templado de 6 mm con regla de 0 a 100 cm.',
    specs: [
      { k: 'Carga calibrada', v: '200 g chasis + hasta 500 g en pesas' },
      { k: 'Fricción', v: 'μ ≈ 0.018 sobre vidrio pulido' }
    ]
  },
  {
    key: 'goniometer',
    label: 'Goniómetro',
    title: 'Goniómetro Cuadrante (0°–90°)',
    src: exhibitImages.goniometer,
    alt: 'Detalle del goniómetro cuadrante graduado de 0 a 90 grados',
    summary: 'Cuadrante esmaltado en crema con divisiones al grado que permite leer directamente el ángulo θ de la rampa para verificar F∥ = m·g·sen(θ) y la ventaja mecánica.',
    specs: [
      { k: 'Escala angular', v: '0° a 90° con lectura directa' },
      { k: 'Uso experimental', v: 'Cálculo trigonométrico de fuerzas' }
    ]
  },
  {
    key: 'winch',
    label: 'Manivela',
    title: 'Manivela Frontal y Husillo',
    src: exhibitImages.winch,
    alt: 'Detalle de la manivela frontal y tambor enrollador de la maqueta',
    summary: 'Regulador manual acoplado a un eje de acero y tambor de caoba. Al girar la manivela, el cable sube por la polea de nylon y ajusta la inclinación de la rampa sin arrastrar el carrito.',
    specs: [
      { k: 'Función', v: 'Elevación progresiva de la rampa' },
      { k: 'Transmisión', v: 'Tambor, cable y polea superior' }
    ]
  },
  {
    key: 'placard',
    label: 'Cédula',
    title: 'Cédula Oficial de la Vitrina',
    src: exhibitImages.placard,
    alt: 'Fotografía original de la placa informativa del Plano Inclinado en el museo',
    summary: '«Seguramente arrastrar o empujar una caja llena de libros cuesta arriba por una superficie lisa y empinada te parecerá más sencillo que cargarla. Esto se debe a que el plano inclinado ofrece una ventaja mecánica… Cuanto más larga sea la longitud del plano, requerirá menos fuerza.»',
    specs: [
      { k: 'Principio', v: 'Ventaja mecánica: VM = L / h = 1 / sen(θ)' },
      { k: 'Consigna de sala', v: 'Girar la manivela y observar el descenso' }
    ]
  }
];

export class PhotoGallery {
  constructor(modalContainerEl) {
    this.container = modalContainerEl;
    this.isOpen = false;
    this.activeIndex = 0;
    this.scrollY = 0;

    this.mount();
    this.updateView();
    this.bindEvents();
  }

  resolveIndex(keyOrAlias) {
    if (!keyOrAlias) return 0;
    const normalized = keyOrAlias === 'detalle' ? 'cartRamp' : keyOrAlias === 'general' ? 'vitrina' : keyOrAlias;
    const idx = GALLERY_PHOTOS.findIndex((p) => p.key === normalized);
    return idx >= 0 ? idx : 0;
  }

  lockBackgroundScroll() {
    this.scrollY = window.scrollY;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    document.body.style.top = `-${this.scrollY}px`;
  }

  unlockBackgroundScroll() {
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
    document.body.style.top = '';
    window.scrollTo({ top: this.scrollY, left: 0, behavior: 'instant' });
  }

  open(photoKey = 'vitrina') {
    const wasOpen = this.isOpen;
    this.isOpen = true;
    this.activeIndex = this.resolveIndex(photoKey);
    this.updateView();
    const backdrop = this.container.querySelector('.gallery-modal-backdrop');
    if (backdrop) backdrop.classList.add('active');
    if (!wasOpen) {
      this.lockBackgroundScroll();
    }
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    const backdrop = this.container.querySelector('.gallery-modal-backdrop');
    if (backdrop) backdrop.classList.remove('active');
    this.unlockBackgroundScroll();
  }

  step(delta) {
    const total = GALLERY_PHOTOS.length;
    this.activeIndex = (this.activeIndex + delta + total) % total;
    this.updateView();
  }

  mount() {
    this.container.innerHTML = `
      <div class="gallery-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="gallery-modal-title">
        <div class="gallery-modal-content">
          <div class="gallery-modal-header">
            <div class="gallery-title-box">
              <span class="gallery-tag" id="gallery-counter"></span>
              <h2 class="gallery-title" id="gallery-modal-title"></h2>
            </div>
            <button type="button" class="gallery-close-btn" id="gallery-close-btn" aria-label="Cerrar galería">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>

          <div class="gallery-tabs" role="tablist" aria-label="Seleccionar fotografía de la maqueta">
            ${GALLERY_PHOTOS.map((item, idx) => `
              <button type="button" role="tab" aria-selected="false" class="gallery-tab" data-index="${idx}">
                ${item.label}
              </button>
            `).join('')}
          </div>

          <div class="gallery-viewer">
            <div class="gallery-image-wrapper">
              <button type="button" class="gallery-nav-btn prev" id="gallery-prev-btn" aria-label="Foto anterior">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
              </button>
              <img src="" alt="" class="gallery-image" id="gallery-img"/>
              <button type="button" class="gallery-nav-btn next" id="gallery-next-btn" aria-label="Foto siguiente">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>

            <div class="gallery-info-sidebar" id="gallery-sidebar">
              <p class="gallery-summary" id="gallery-summary"></p>
              <div class="gallery-specs-grid" id="gallery-specs"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  updateView() {
    const photo = GALLERY_PHOTOS[this.activeIndex] || GALLERY_PHOTOS[0];
    const total = GALLERY_PHOTOS.length;

    const elCounter = this.container.querySelector('#gallery-counter');
    const elTitle = this.container.querySelector('#gallery-modal-title');
    const elImg = this.container.querySelector('#gallery-img');
    const elSummary = this.container.querySelector('#gallery-summary');
    const elSpecs = this.container.querySelector('#gallery-specs');
    const elSidebar = this.container.querySelector('#gallery-sidebar');

    if (elCounter) elCounter.textContent = `Registro Fotográfico · ${this.activeIndex + 1} / ${total}`;
    if (elTitle) elTitle.textContent = photo.title;
    if (elImg) {
      elImg.src = photo.src;
      elImg.alt = photo.alt;
    }
    if (elSummary) elSummary.textContent = photo.summary;
    if (elSpecs) {
      elSpecs.innerHTML = photo.specs.map((s) => `
        <div class="gallery-spec-card">
          <span class="gallery-spec-k">${s.k}</span>
          <span class="gallery-spec-v">${s.v}</span>
        </div>
      `).join('');
    }
    if (elSidebar) elSidebar.scrollTop = 0;

    const tabs = this.container.querySelectorAll('.gallery-tab');
    tabs.forEach((tab, idx) => {
      const isActive = idx === this.activeIndex;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
      if (isActive && this.isOpen) {
        tab.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      }
    });
  }

  bindEvents() {
    this.container.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('#gallery-close-btn');
      const backdrop = e.target.classList.contains('gallery-modal-backdrop');
      const prevBtn = e.target.closest('#gallery-prev-btn');
      const nextBtn = e.target.closest('#gallery-next-btn');
      const tab = e.target.closest('.gallery-tab');

      if (closeBtn || backdrop) {
        this.close();
        return;
      }

      if (prevBtn) {
        this.step(-1);
        return;
      }

      if (nextBtn) {
        this.step(1);
        return;
      }

      if (tab) {
        const idx = parseInt(tab.getAttribute('data-index'), 10);
        if (!Number.isNaN(idx) && idx !== this.activeIndex) {
          this.activeIndex = idx;
          this.updateView();
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowLeft') this.step(-1);
      if (e.key === 'ArrowRight') this.step(1);
    });
  }
}
