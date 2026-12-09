# Museo Itinerante de Ciencia y Tecnología · Sala de Física (CPU — UNSM)

Web colaborativa del **Museo Itinerante de Ciencia y Tecnología** (sede **CPU — Universidad Nacional de San Martín**, *Jr. Orellana N.° 575, Tarapoto*, convenio UNSM – CONCYTEC) con **vistas móviles por código QR (`/objeto/:id`)**, **galería fotográfica con visor ampliado**, **simuladores 3D interactivos** y un **Chatbot Curador con IA (Groq + respaldo RAG local)**.

[Abrir el museo en GitHub Pages](https://marcop4.github.io/museo-fisica/) · [Generar QR para las vitrinas](https://marcop4.github.io/museo-fisica/qr/)

## Arquitectura del Proyecto (Separación Datos vs. Código)

```text
museo-fisica/
├── objetos.json              ← ÚNICO archivo que edita cada integrante (datos + fotos + contexto_ia)
├── index.html                ← Hall Principal del museo + Chatbot IA (modo Guía General)
├── objeto/index.html         ← Vista móvil QR (/objeto/:id) + galería multi-foto + Chatbot IA
├── qr/index.html             ← Generador imprimible de tarjetas QR para vitrinas
├── worker.mjs / wrangler.jsonc ← Despliegue en Cloudflare Workers + endpoint /api/chat (Groq)
├── netlify/functions/chat.mjs  ← Endpoint compatible con Netlify Functions
├── assets/
│   ├── chatbot.js            ← Componente único reutilizable (Groq/Gemini + motor RAG local + FAQs)
│   ├── chatbot-config.js     ← Detección automática de /api/chat (Workers) o /.netlify/functions/chat
│   ├── img/<id>/             ← Fotos optimizadas de cada vitrina y su cartel
│   ├── portal.js / .css      ← Hall Principal del museo
│   └── engravings.js         ← Grabados técnicos vectoriales de respaldo
├── plano-inclinado/          ← Simulador 3D interactivo (EXP. 01)
├── maquina-wimshurst/        ← Simulador 3D interactivo (EXP. 03)
└── movimiento-cuerpos/       ← Simulador 3D interactivo Anatomy (EXP. 05)
```

## Cómo nutrir tu maqueta y su Chatbot (Guía para el equipo)

**Todas las maquetas comparten automáticamente** el chatbot conversacional mejorado, el soporte de 3 niveles (*Simple / Guía / Técnico*), los guardrails y la galería multi-foto. Para alimentar tu maqueta **NO necesitas tocar HTML ni JavaScript**:

1. Sube tus fotos optimizadas dentro de `assets/img/<tu-id>/` (por ejemplo `vitrina-frontal.jpg`, `vitrina-lateral.jpg`, `cartel.jpg`).
2. Abre **`objetos.json`** y actualiza el bloque de tu maqueta (puedes usar `movimiento-cuerpos` como referencia completa):

```json
{
  "id": "mi-maqueta",
  "codigo": "EXP. 11 · MOD-XXX-01",
  "nombre": "Nombre Oficial de la Maqueta",
  "sala": "Termodinámica",
  "salaId": "termodinamica",
  "estado": "activa",
  "ruta_simulador": null,
  "imagen": "./assets/img/mi-maqueta/vitrina-frontal.jpg",
  "imagenes": [
    { "src": "./assets/img/mi-maqueta/vitrina-frontal.jpg", "caption": "Vista frontal en vitrina" },
    { "src": "./assets/img/mi-maqueta/cartel.jpg", "caption": "Cartel oficial en sala" }
  ],
  "formula": "Fórmula principal (en Unicode, sin LaTeX)",
  "firma": "Tu Nombre",
  "alias": ["nombre cotidiano", "otro apodo", "palabra clave del buscador"],
  "descripcion": "Descripción breve visible en la tarjeta y la ficha QR.",
  "contexto_ia": {
    "resumen_sencillo": "Explicación simple con analogías cotidianas.",
    "niveles": {
      "simple": "Respuesta para público escolar (8–12 años), clara y sin tecnicismos.",
      "estandar": "Respuesta equilibrada para público general.",
      "tecnico": "Respuesta con formulación física y leyes para público universitario."
    },
    "puente_conceptual": "Cómo se conecta el cartel de la pared con los elementos reales de la vitrina.",
    "cartel_oficial": "Transcripción literal del cartel museográfico.",
    "funcionamiento": "Explicación paso a paso de cómo opera físicamente la maqueta.",
    "partes": "Lista detallada de piezas y materiales visibles.",
    "formulas": "Leyes y ecuaciones en texto plano Unicode (sin LaTeX).",
    "historia": "Origen histórico e inventores.",
    "experimento": "Qué observar desde fuera (aclarar si la vitrina está cerrada).",
    "restricciones": "Reglas de seguridad y rigor científico (vitrina cerrada, conservación de energía, etc.).",
    "curiosidades": "Aplicaciones cotidianas y datos interesantes.",
    "faq": [
      { "q": "¿Pregunta frecuente 1 del visitante?", "a": "Respuesta natural y verificada." },
      { "q": "¿Puedo abrir la vitrina?", "a": "No, permanece cerrada por conservación..." }
    ],
    "preguntas_sugeridas": [
      "¿Cómo funciona esta maqueta?",
      "¿Qué ley física demuestra?",
      "Explícamelo de forma sencilla"
    ]
  }
}
```

3. **URL lista para generar tu código QR:**
   ```text
   https://museo-fisica.mapachecoa.workers.dev/objeto/<id>
   ```
   *(En GitHub Pages también funciona con `/objeto/?id=<id>`).*

*(Valores válidos para `salaId`: `"mecanica"`, `"termodinamica"`, `"electricidad"`).*

## Despliegue en Cloudflare Workers (con Groq)

1. **Build command:** `bash scripts/build-site.sh`
2. **Variables secretas** en Cloudflare Workers (*Settings → Variables and Secrets*):
   - `GROQ_API_KEY` (recomendada — usa automáticamente `llama-3.3-70b-versatile`)
   - `GEMINI_API_KEY` (opcional — respaldo automático si falla Groq)
3. **URLs de códigos QR:** disponibles listas para imprimir en `/qr/`.
