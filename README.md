# Museo de Física — Maquetas Interactivas

Repositorio colaborativo que reúne las maquetas interactivas y recursos digitales de la sala de física. Cada maqueta vive en su propia carpeta independiente para evitar conflictos entre integraciones.

## Maquetas incluidas

| Maqueta | Carpeta | Tecnología | Estado |
| :--- | :--- | :--- | :--- |
| **El Plano Inclinado** | [`plano-inclinado/`](./plano-inclinado/) | Vite + JavaScript + 3D/SVG | Disponible |

## Ejecutar una maqueta localmente

Ejemplo con **El Plano Inclinado**:

```bash
cd plano-inclinado
npm install
npm run dev
```

## Cómo agregar una nueva maqueta (para integrantes del grupo)

Cada integrante debe subir su maqueta dentro de **su propia carpeta** en la raíz del repositorio (por ejemplo `palanca/`, `poleas/`, `pendulo/`, etc.), sin modificar las carpetas de otras maquetas:

1. Haz clic en **Fork** en la esquina superior derecha de este repositorio (o clona directamente si ya fuiste agregado como colaborador).
2. Crea una carpeta nueva con el nombre de tu maqueta (minúsculas y guiones, sin espacios), por ejemplo: `mi-maqueta/`.
3. Coloca dentro de tu carpeta el código fuente y un `README.md` con instrucciones de ejecución (**no subir `node_modules/` ni `dist/`**).
4. Agrega una fila con tu maqueta en la tabla superior de este `README.md`.
5. Envía un **Pull Request** hacia la rama `main` para integrarla al repositorio principal.
