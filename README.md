# Museo Itinerante de Ciencia y Tecnología · Sala de Física (CPU — UNSM)

Portal web colaborativo del **Museo Itinerante de Ciencia y Tecnología**, ubicado en el **Centro Preuniversitario (CPU) de la Universidad Nacional de San Martín** (*Jr. Orellana N.° 575, Tarapoto*, convenio UNSM – CONCYTEC).

El portal principal (`index.html`) presenta el museo y enlaza automáticamente cada maqueta desde [`maquetas.json`](./maquetas.json). Cada integrante desarrolla su maqueta dentro de su propia carpeta independiente sin generar conflictos con el resto del equipo.

## Catálogo de Maquetas

| Código | Maqueta | Sala | Carpeta | Estado |
| :--- | :--- | :--- | :--- | :--- |
| `EXP. 01` | **El Plano Inclinado** | Mecánica Clásica | [`plano-inclinado/`](./plano-inclinado/) | Activa (3D/SVG) |
| `EXP. 02` | **El Pájaro Bebedor** | Termodinámica | `pajaro-bebedor/` | En montaje |
| `EXP. 03` | **Máquina Electrostática de Wimshurst** | Electrostática | `maquina-wimshurst/` | En montaje |
| `EXP. 04` | **El Mundo de la Electricidad** | Electricidad | `mundo-electricidad/` | En montaje |
| `EXP. 05` | **Movimiento de Cuerpos** | Mecánica Clásica | `movimiento-cuerpos/` | En montaje |
| `EXP. 06` | **Radiómetro de Crookes** | Termodinámica | `radiometro-crookes/` | En montaje |
| `EXP. 07` | **Transformador Eléctrico** | Electromagnetismo | `transformador-electrico/` | En montaje |
| `EXP. 08` | **Inductor de Thomson** | Electromagnetismo | `inductor-thomson/` | En montaje |
| `EXP. 09` | **Potencia del Calor** | Termodinámica | `potencia-del-calor/` | En montaje |
| `EXP. 10` | **Dilatación de Gases** | Termodinámica | `dilatacion-de-gases/` | En montaje |

## Vista local del Portal y de El Plano Inclinado

```bash
# 1. Ver el Hall Principal del museo (desde la raíz del repositorio):
python3 -m http.server 8080
# Abrir http://127.0.0.1:8080

# 2. Ejecutar la maqueta interactiva de El Plano Inclinado en modo desarrollo:
cd plano-inclinado
npm install
npm run dev
```

## Cómo integrar tu maqueta al portal (para integrantes del grupo)

1. Haz **Fork** de este repositorio (o clónalo si ya eres colaborador).
2. Crea la carpeta asignada a tu maqueta en la raíz (por ejemplo `pajaro-bebedor/`) con tu `index.html` o proyecto Vite (**sin subir `node_modules/` ni `dist/`**).
3. En [`maquetas.json`](./maquetas.json), actualiza el bloque de tu maqueta cambiando `"estado": "en-montaje"` por `"estado": "activa"` (y opcionalmente agrega `"imagen"` con una foto real de tu maqueta y tu nombre completo en `"firma"`).
4. Envía un **Pull Request** hacia `main`. Al aprobarse, el workflow de GitHub Pages compila y publica automáticamente tu maqueta dentro del portal principal.
