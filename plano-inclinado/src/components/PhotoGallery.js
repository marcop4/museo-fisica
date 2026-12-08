/**
 * PhotoGallery.js
 * Modal fotográfico de la maqueta real en el museo (mobile-native con scroll lock).
 */

import * as exhibitImages from '../assets/exhibitImages.js';

export class PhotoGallery {
  constructor(modalContainerEl) {
    this.container = modalContainerEl;
    this.isOpen = false;
    this.activePhoto = 'detalle'; // 'detalle' | 'vitrina'
    this.scrollY = 0;

    this.render();
    this.bindEvents();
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

  open(photo = 'detalle') {
    const wasOpen = this.isOpen;
    this.isOpen = true;
    this.activePhoto = photo === 'vitrina' ? 'vitrina' : 'detalle';
    this.render();
    if (!wasOpen) {
      this.lockBackgroundScroll();
    }
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    const modal = this.container.querySelector('.gallery-modal-backdrop');
    if (modal) modal.classList.remove('active');
    this.unlockBackgroundScroll();
  }

  render() {
    const activeSrc = this.activePhoto === 'detalle' ? exhibitImages.cartRamp : exhibitImages.fullExhibit;
    const activeAlt = this.activePhoto === 'detalle'
      ? 'Detalle del carrito de latón y mecanismo del plano inclinado'
      : 'Vitrina completa y cédula museográfica del plano inclinado';

    this.container.innerHTML = `
      <div class="gallery-modal-backdrop ${this.isOpen ? 'active' : ''}" role="dialog" aria-modal="true" aria-labelledby="gallery-modal-title">
        <div class="gallery-modal-content">
          <div class="gallery-modal-header">
            <div class="gallery-title-box">
              <span class="gallery-tag">Museo de Física · Exhibición Real</span>
              <h2 class="gallery-title" id="gallery-modal-title">Registro Fotográfico</h2>
            </div>
            <button type="button" class="gallery-close-btn" id="gallery-close-btn" aria-label="Cerrar galería">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>

          <div class="gallery-tabs" role="tablist" aria-label="Fotografías de la vitrina">
            <button type="button" role="tab" aria-selected="${this.activePhoto === 'detalle'}" class="gallery-tab ${this.activePhoto === 'detalle' ? 'active' : ''}" data-photo="detalle">
              Detalle del Mecanismo
            </button>
            <button type="button" role="tab" aria-selected="${this.activePhoto === 'vitrina'}" class="gallery-tab ${this.activePhoto === 'vitrina' ? 'active' : ''}" data-photo="vitrina">
              Vitrina Completa
            </button>
          </div>

          <div class="gallery-viewer">
            <div class="gallery-image-wrapper">
              <img src="${activeSrc}" alt="${activeAlt}" class="gallery-image" id="gallery-img"/>
            </div>

            <div class="gallery-info-sidebar">
              <div class="gallery-info-card">
                <h4>Cédula Oficial del Museo</h4>
                <div class="gallery-plaque-quote">
                  <p><strong>Plano inclinado</strong></p>
                  <p>«La idea detrás del plano inclinado es sencilla y la empleamos muchas veces sin darnos cuenta.</p>
                  <p>Seguramente arrastrar o empujar una caja llena de libros cuesta arriba por una superficie lisa y empinada te parecerá más sencillo que cargarla. Esto se debe a que el plano inclinado ofrece una ventaja mecánica pues aumenta el efecto de la fuerza aplicada.</p>
                  <p>Esta "máquina" será más eficiente según el ángulo de inclinación: cuanto más larga sea la longitud, requerirá menos fuerza para mover cualquier objeto.</p>
                  <p class="highlight-quote">Gira la manivela para cambiar la pendiente del vidrio y observar el deslizamiento del carrito.»</p>
                </div>
              </div>

              <div class="gallery-features-list">
                <div class="feat-item">
                  <span class="feat-bullet" aria-hidden="true">01</span>
                  <div>
                    <strong>Cristal Templado de 6 mm:</strong> Pista lisa sin deformación para las ruedas acrílicas.
                  </div>
                </div>
                <div class="feat-item">
                  <span class="feat-bullet" aria-hidden="true">02</span>
                  <div>
                    <strong>Pesas Cilíndricas de Latón:</strong> Permiten variar la masa sin alterar el centro de gravedad.
                  </div>
                </div>
                <div class="feat-item">
                  <span class="feat-bullet" aria-hidden="true">03</span>
                  <div>
                    <strong>Goniómetro Sectorial:</strong> Cuadrante esmaltado de 0° a 90° con marcas al grado.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    this.container.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('#gallery-close-btn');
      const backdrop = e.target.classList.contains('gallery-modal-backdrop');
      const tab = e.target.closest('.gallery-tab');

      if (closeBtn || backdrop) {
        this.close();
        return;
      }

      if (tab) {
        const photoKey = tab.getAttribute('data-photo');
        if (photoKey && photoKey !== this.activePhoto) {
          this.activePhoto = photoKey;
          this.render();
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });
  }
}
