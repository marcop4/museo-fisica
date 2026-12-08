# Museo Itinerante de Ciencia y Tecnología · Sala de Física (CPU — UNSM)

Web colaborativa del **Museo Itinerante de Ciencia y Tecnología** (sede **CPU — Universidad Nacional de San Martín**, *Jr. Orellana N.° 575, Tarapoto*, convenio UNSM – CONCYTEC) con **vistas dinámicas por código QR (`/objeto/:id`)** y un **Chatbot Curador con IA de contexto dinámico**.

[Abrir el museo en GitHub Pages](https://marcop4.github.io/museo-fisica/) · [Generar QR para las vitrinas](https://marcop4.github.io/museo-fisica/qr/)

## Arquitectura del Proyecto (Separación Datos vs. Código)

```text
museo-fisica/
├── objetos.json              ← ÚNICO archivo que edita el equipo (datos + contexto_ia)
├── index.html                ← Réplica general del museo + Chatbot IA (modo Guía General)
├── objeto/index.html         ← Vista móvil para QR (/objeto/:id) + Chatbot IA (contexto del objeto)
├── 404.html                  ← Enrutador limpio para URLs /objeto/:id en GitHub Pages
├── assets/
│   ├── chatbot.js            ← Componente único reutilizable (RAG + prompt dinámico)
│   ├── chatbot-config.js     ← Endpoint LLM externo opcional (sin API keys en el repo)
│   ├── portal.js / .css      ← Hall Principal del museo
│   └── engravings.js         ← Grabados técnicos vectoriales
└── plano-inclinado/          ← Simulador 3D interactivo (ejemplo de maqueta con web propia)
```

## Cómo agregar o actualizar una maqueta (Guía rápida para el equipo)

Para agregar o mejorar tu maqueta **NO necesitas tocar el código HTML ni JavaScript**. Solo sigue estos 3 pasos:

1. *(Opcional)* Sube una foto real de tu maqueta dentro de `assets/img/` (por ejemplo `assets/img/pajaro-bebedor.jpg`).
2. Abre **`objetos.json`** y agrega (o edita) un bloque dentro de `"objetos"`:

```json
{
  "id": "mi-maqueta",
  "codigo": "EXP. 11",
  "nombre": "Nombre de la Maqueta",
  "sala": "Termodinámica",
  "salaId": "termodinamica",
  "estado": "activa",
  "ruta_simulador": null,
  "imagen": "./assets/img/mi-maqueta.jpg",
  "formula": "Fórmula principal",
  "firma": "Tu Nombre",
  "descripcion": "Descripción breve visible en la ficha de la vitrina.",
  "contexto_ia": {
    "resumen_sencillo": "Explicación simple en lenguaje cotidiano para cualquier visitante.",
    "funcionamiento": "Explicación detallada paso a paso de cómo opera físicamente la maqueta.",
    "partes": "Lista de piezas y materiales visibles.",
    "formulas": "Leyes y ecuaciones que rigen el fenómeno.",
    "historia": "Origen histórico e inventor.",
    "experimento": "Qué debe observar o probar el visitante frente a la vitrina.",
    "curiosidades": "Dato interesante o aplicación en la vida diaria.",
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
   https://marcop4.github.io/museo-fisica/objeto/?id=<id>
   ```
   Ejemplos ya listos:
   - `https://marcop4.github.io/museo-fisica/objeto/?id=plano-inclinado`
   - `https://marcop4.github.io/museo-fisica/objeto/?id=pajaro-bebedor`
   - `https://marcop4.github.io/museo-fisica/objeto/?id=inductor-thomson`

*(Valores válidos para `salaId`: `"mecanica"`, `"termodinamica"`, `"electricidad"`).*
