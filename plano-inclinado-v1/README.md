# 🏛️ Plano Inclinado · Museo de Física
### Explorador Anatómico Isométrico Interactivo con Pasaje Guiado y Curador Virtual IA

Aplicación web interactiva desarrollada con la filosofía de **Anatomy** (artesanía isométrica vectorial SVG, sombreado de 4 tonos, orden de pintor estricto y precisión física) para la maqueta real de **Plano Inclinado** de la sala de física del museo local.

Diseñada con un enfoque **Mobile-First** ergonómico para visitantes de museos que interactúan desde sus smartphones frente a la vitrina de exhibición.

---

## 📸 Análisis Anatómico de la Maqueta Real (Fotos del Museo)
A partir de las imágenes de alta resolución tomadas en la vitrina del museo (`public/images/maqueta-detalle.jpg` y `maqueta-vitrina.jpg`), se modelaron y calibraron más de 50 piezas mecánicas físicas:

1. **Bancada Principal de Caoba Maciza:** Tablero torneado con biseles de 1.8 mm, ranura perimetral decorativa, 4 patas de bronce escalonadas con discos de goma y tornillos de fijación con arandelas en las esquinas.
2. **Torre Vertical de Elevación:** Columna de caoba con corona superior redondeada y canal fresado para la guía del cable.
3. **Polea de Reenvío Superior:** Rueda de nylon amarillo de baja fricción con llanta ranurada y pasador central.
4. **Goniómetro / Sector Graduado de 0° a 90°:** Cuadrante esmaltado en blanco de alta resolución, con marcas de grado individuales cada 1°, trazos mayores cada 10°, numeración clara (`10°` a `90°`) y arcos concéntricos guía.
5. **Rampa de Cristal Templado Pulido:** Pista de vidrio de 6 mm con reflejo especular biselado, montada sobre una chumacera transversal inferior y con regla graduada milimetrada (0 a 100 cm) serigrafiada en el borde inferior.
6. **Carrito Experimental con Ruedas Acrílicas:** Chasis de latón pulido con 4 ruedas de acrílico transparente montadas sobre micro-rodamientos de bolas.
7. **Pesas Cilíndricas de Latón:** 10 cilindros de latón mecanizados con perilla moleteada de agarre (50 g cada uno, masa total variable de 200 g a 700 g).
8. **Mecanismo de Manivela del Visitante:** Husillo pasante de acero con tambor de enrollamiento de cable y manivela giratoria con pomo (réplica del adhesivo con flecha circular azul que indica *"Gira la manivela para cambiar la pendiente del vidrio y observar el deslizamiento del carrito"*).

---

## 🔬 Modelo Físico Real (PhysicsEngine.js)
El sistema calcula en tiempo real (60 FPS) la física vectorial newtoniana:
- **Peso:** $W = m \cdot g$
- **Fuerza Normal:** $F_N = m \cdot g \cdot \cos(\theta)$
- **Fuerza Paralela:** $F_\parallel = m \cdot g \cdot \sin(\theta)$
- **Tensión de Equilibrio:** $T = m \cdot g \cdot \sin(\theta)$
- **Ventaja Mecánica (VM):** $\text{VM} = \frac{1}{\sin(\theta)} = \frac{\text{Longitud}}{\text{Altura}}$
- **Aceleración Libre:** $a = g \cdot (\sin(\theta) - \mu_r \cdot \cos(\theta))$ con coeficiente de rodadura sobre vidrio $\mu_r \approx 0.018$.

---

## 🧭 Características de la Experiencia Web

### 1. 📐 Maqueta Anatómica Isométrica (Anatomy SVG)
- Proyección isométrica pura ($\text{Azimuth } 39^\circ$, $\text{Elevación } 25^\circ$).
- Control táctil intuitivo de la manivela (arrastre vertical para bascular la rampa de 0° a 80°).
- Vectores de fuerza superpuestos en 3D (Peso en rojo, Normal en celeste, Paralela en ámbar, Tensión en verde).
- Modo caída libre vs modo equilibrio estático con tensión de cable.

### 2. 🏛️ Pasaje Guiado Museográfico (GuidedTour.js)
6 estaciones educativas que iluminan dinámicamente la pieza anatómica correspondiente en la maqueta (`data-lit="true"`):
- **Estación 1:** La Máquina en la Vitrina del Museo (Contexto histórico).
- **Estación 2:** La Rampa de Cristal Pulido (Fricción mínima vs madera).
- **Estación 3:** El Goniómetro y Cuadrante Graduado (Descomposición trigonométrica).
- **Estación 4:** El Carrito y las 10 Pesas de Latón (Inercia y aceleración de Galileo).
- **Estación 5:** La Polea Superior y la Ventaja Mecánica (Conservación del trabajo $W = F \cdot d$).
- **Estación 6:** La Manivela Interactiva del Visitante (Experimentación directa).
- **Audioguía Integrada:** Síntesis de voz en español mediante Web Speech API para escuchar sin mirar la pantalla.

### 3. 💬 Curador Virtual / Mini Chat IA (MuseumChat.js)
- Asistente conversacional con conocimiento enciclopédico de física clásica y de la historia del museo.
- **Conciencia situacional en tiempo real:** Lee el estado exacto del aparato (ángulo $\theta$, masa actual, Newtons de fuerza) para responder preguntas específicas sobre lo que el visitante está viendo en ese instante.
- Botones de preguntas rápidas (*chips*) optimizados para pulsar con el pulgar.

### 4. 📸 Galería Comparativa de la Maqueta Real (PhotoGallery.js)
- Visualizador en alta resolución de las dos fotos de la vitrina del museo.
- Transcripción y análisis de la cédula museográfica original.

### 5. 🔊 Sonido Mecánico Procedural & Hápticos (SoundFX.js)
- Efectos de sonido generados matemáticamente mediante Web Audio API (clics de trinquete de la manivela, rodadura del carrito sobre vidrio, campanas de museo).
- Vibración háptica en móviles (`navigator.vibrate`) al cambiar de ángulo.

---

## 🚀 Puesta en Marcha

```bash
cd /home/frame/Proyectos/museo-plano-inclinado

# Instalar dependencias (Vite)
npm install

# Iniciar servidor de desarrollo
npm run dev

# Compilar para producción (archivos estáticos independientes listos para desplegar o abrir)
npm run build

# Previsualizar build
npm run preview
```

Los archivos de distribución se generan en `dist/` con rutas relativas (`./`), lo que permite tanto servirlos en un servidor web / CDN como abrirlos directamente en cualquier navegador moderno sin conexión.
