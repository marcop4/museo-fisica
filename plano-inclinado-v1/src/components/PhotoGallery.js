/**
 * PhotoGallery.js
 * Modal y galería interactiva de las fotos reales de la maqueta en el museo.
 * Permite comparar visualmente la pieza física real con el modelo anatómico.
 */

import * as exhibitImages from '../assets/exhibitImages.js';

export class PhotoGallery {
  constructor(modalContainerEl) {
    this.container = modalContainerEl;
    this.isOpen = false;
    this.activePhoto = 'detalle'; // 'detalle' | 'vitrina'

    this.render();
    this.bindEvents();
  }

  open(photo = 'detalle') {
    this.isOpen = true;
    this.activePhoto = photo;
    this.render();
    const modal = this.container.querySelector('.gallery-modal-backdrop');
    if (modal) modal.classList.add('active');
  }

  close() {
    this.isOpen = false;
    const modal = this.container.querySelector('.gallery-modal-backdrop');
    if (modal) modal.classList.remove('active');
  }

  render() {
    const activeSrc = this.activePhoto === 'detalle' ? exhibitImages.cartRamp : exhibitImages.fullExhibit;

    this.container.innerHTML = `
      <div class="gallery-modal-backdrop ${this.isOpen ? 'active' : ''}">
        <div class="gallery-modal-content">
          <div class="gallery-modal-header">
            <div class="gallery-title-box">
              <span class="gallery-tag">Museo de Física · Exhibición Real</span>
              <h2 class="gallery-title">Registro Fotográfico de la Maqueta</h2>
            </div>
            <button class="gallery-close-btn" id="gallery-close-btn" aria-label="Cerrar modal">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>

          <div class="gallery-tabs">
            <button class="gallery-tab ${this.activePhoto === 'detalle' ? 'active' : ''}" data-photo="detalle">
              Foto 1 · Detalle del Mecanismo y Carrito
            </button>
            <button class="gallery-tab ${this.activePhoto === 'vitrina' ? 'active' : ''}" data-photo="vitrina">
              Foto 2 · Vitrina Completa y Cédula Museográfica
            </button>
          </div>

          <div class="gallery-viewer">
            <div class="gallery-image-wrapper">
              <img src="${activeSrc}" 
                   alt="Foto de la maqueta del museo" 
                   class="gallery-image" id="gallery-img"/>
            </div>

            <div class="gallery-info-sidebar">
              <div class="gallery-info-card">
                <h4>Cédula Oficial del Museo:</h4>
                <div class="gallery-plaque-quote">
                  <p><strong>Plano inclinado</strong></p>
                  <p>"La idea detrás del plano inclinado es sencilla y la empleamos muchas veces sin darnos cuenta.</p>
                  <p>Seguramente arrastrar o empujar una caja llena de libros cuesta arriba por una superficie lisa y empinada te parecerá más sencillo que cargarla. Esto se debe a que el plano inclinado ofrece una ventaja mecánica pues aumenta el efecto de la fuerza aplicada.</p>
                  <p>Esta 'máquina' será más eficiente según el ángulo de inclinación: cuanto más larga sea la longitud, requerirá menos fuerza para mover cualquier objeto.</p>
                  <p class="highlight-quote">Gira la manivela para cambiar la pendiente del vidrio y observar el deslizamiento del carrito."</p>
                </div>
              </div>

              <div class="gallery-features-list">
                <div class="feat-item">
                  <span class="feat-bullet">💎</span>
                  <div>
                    <strong>Cristal Templado de 6 mm:</strong> Proporciona una pista lisa sin deformación para las ruedas acrílicas.
                  </div>
                </div>
                <div class="feat-item">
                  <span class="feat-bullet">⚖️</span>
                  <div>
                    <strong>Pesas Cilíndricas de Latón:</strong> Permiten probar variaciones de masa sin alterar el centro de gravedad.
                  </div>
                </div>
                <div class="feat-item">
                  <span class="feat-bullet">📐</span>
                  <div>
                    <strong>Goniómetro Sectorial:</strong> Cuadrante esmaltado en blanco de 0° a 90° con marcas de grado exactas.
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
      }

      if (tab) {
        const photoKey = tab.getAttribute('data-photo');
        this.activePhoto = photoKey;
        this.render();
      }
    });
  }
}
