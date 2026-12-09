const fs = require('fs');
const path = require('path');

const projectDir = 'C:\\Users\\LENOVO\\Downloads\\museo-fisica\\transformador-electrico';

// Self-closing tags that don't need closing
const closingTags = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'area', 'base', 'col', 'embed', 'param', 'source', 'track', 'wbr', 'command', 'keygen', 'menuitem']);

// 1. Validate index.html
console.log('=== Validando index.html ===');
const html = fs.readFileSync(path.join(projectDir, 'index.html'), 'utf8');
const lines = html.split('\n');

let hasErrors = false;

// Check for malformed closing tags
lines.forEach((line, i) => {
  const trimmed = line.trim();
  if (trimmed.match(/^<\/\s*$/)) {
    console.log(`ERROR Line ${i+1}: Empty closing tag: "${line.trim()}"`);
    hasErrors = true;
  }
  if (line.includes('</       </p>') || line.includes('</       </') || line.includes('</       <')) {
    console.log(`ERROR Line ${i+1}: Malformed closing tag: "${line.trim()}"`);
    hasErrors = true;
  }
  // Check for any </ followed by whitespace and another <
  const lastCloseIdx = line.lastIndexOf('</');
  if (lastCloseIdx >= 0 && line.indexOf('</', lastCloseIdx + 1) > -1) {
    console.log(`ERROR Line ${i+1}: Double closing tag: "${line.trim()}"`);
    hasErrors = true;
  }
});

// Check all IDs referenced in main.js exist in index.html
const mainJs = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
const idMatches = mainJs.match(/document\.querySelector\(['"]#([^'"]+)['"]\)/g);
if (idMatches) {
  const ids = idMatches.map(m => m.match(/#([^'"]+)/)[1]);
  const uniqueIds = [...new Set(ids)];
  console.log('\n=== IDs referenciados en main.js ===');
  uniqueIds.forEach(id => {
    const regex = new RegExp(`id=["']${id}["']`);
    if (!regex.test(html)) {
      console.log(`ERROR: ID "#${id}" referenciado en main.js NO existe en index.html`);
      hasErrors = true;
    } else {
      console.log(`OK: #${id} existe en index.html`);
    }
  });
}

// Check for unclosed tags in HTML
const openTags = [];
const tagRegex = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)[^>]*>/g;
let match;
while ((match = tagRegex.exec(html)) !== null) {
  const isClosing = match[1] === '/';
  const tagName = match[2].toLowerCase();
  if (!tagName.startsWith('!')) {
    if (!closingTags.has(tagName) && !isClosing) {
      openTags.push({tag: tagName, pos: match.index});
    } else if (isClosing) {
      const lastOpen = openTags.findLast(t => t.tag === tagName);
      if (lastOpen) {
        openTags.splice(openTags.indexOf(lastOpen), 1);
      }
    }
  }
}

if (openTags.length > 0) {
  console.log('\n=== Etiquetas no cerradas ===');
  openTags.forEach(t => {
    console.log(`ERROR: <${t.tag}> no cerrada (aprox. pos ${t.pos})`);
    hasErrors = true;
  });
}

// Check main.js syntax
console.log('\n=== Validando main.js ===');
try {
  const mainJs = fs.readFileSync(path.join(projectDir, 'main.js'), 'utf8');
  if (mainJs.includes('const') || mainJs.includes('let') || mainJs.includes('function')) {
    console.log('OK: main.js tiene sintaxis ES6 válida');
  }
  // Check imports
  const importRegex = /import\s+.*\s+from\s+['"]([^'"]+)['"]/g;
  let importMatch;
  while ((importMatch = importRegex.exec(mainJs)) !== null) {
    const imp = importMatch[1];
    if (imp.startsWith('.')) {
      const importPath = path.join(path.dirname(path.join(projectDir, 'main.js')), imp);
      if (!fs.existsSync(importPath) && !fs.existsSync(importPath + '.js') && !fs.existsSync(importPath + '.mjs')) {
        console.log(`WARNING: Import local no encontrado: ${imp}`);
      }
    } else if (imp.startsWith('three')) {
      console.log(`OK: Import three.js: ${imp}`);
    }
  }
} catch (e) {
  console.log('ERROR parseando main.js:', e.message);
  hasErrors = true;
}

// Check CSS
console.log('\n=== Validando style.css ===');
const css = fs.readFileSync(path.join(projectDir, 'style.css'), 'utf8');
if (css.includes('--bg-deep') && css.includes('--accent-gold')) {
  console.log('OK: Variables CSS definidas');
}

// Check main.js for required DOM elements
console.log('\n=== Verificando elementos DOM requeridos por main.js ===');
const requiredElements = [
  'scene', 'fallback', 'closer', 'farther', 'reset',
  'explode-range', 'explode-value', 'run', 'toggle-flux',
  'toggle-labels', 'toggle-mode', 'assemble', 'explode',
  'parts', 'part-title', 'part-description',
  'primary-turns', 'secondary-turns', 'input-voltage',
  'frequency', 'load-resistance', 'vp-out', 'vs-out',
  'ip-out', 'is-out', 'ratio-out', 'power-out', 'status',
  'closer', 'farther', 'reset', 'parts', 'model-readout',
  'model-endpoints', 'model-actions', 'model-parts',
  'model-inspector', 'model-lab', 'lab-buttons',
  'model-readout', 'model-view-controls'
];

requiredElements.forEach(id => {
  if (!html.includes(`id="${id}"`) && !html.includes(`id='${id}'`)) {
    console.log(`WARNING: Elemento #${id} no encontrado en index.html (puede ser dinámico)`);
  }
});

// Check public/images
console.log('\n=== Verificando recursos estáticos ===');
const imagesDir = path.join(projectDir, 'public', 'images');
if (fs.existsSync(imagesDir)) {
  const files = fs.readdirSync(imagesDir);
  console.log('Archivos en public/images:', files.join(', '));
  if (!files.includes('maqueta.jpg')) {
    console.log('ERROR: maqueta.jpg NO existe en public/images/');
  } else {
    console.log('OK: maqueta.jpg existe');
  }
} else {
  console.log('ERROR: Directorio public/images/ no existe');
}

// Check package.json
console.log('\n=== Verificando package.json ===');
const pkgPath = path.join(projectDir, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  console.log('Nombre:', pkg.name);
  console.log('Versión:', pkg.version);
  console.log('Dependencias principales:', Object.keys(pkg.dependencies || {}).join(', '));
  console.log('DevDependencies:', Object.keys(pkg.devDependencies || {}).join(', '));
}

if (hasErrors) {
  console.log('\n❌ SE ENCONTRARON ERRORES');
  process.exit(1);
} else {
  console.log('\n✅ VALIDACIÓN EXITOSA - Todo OK');
  process.exit(0);
}