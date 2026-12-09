/**
 * discs.js
 * Generador procedural de alta resolución (512×512) para los 7 discos ópticos
 * reales de la vitrina «El Movimiento de los Cuerpos», incluyendo tanto su
 * patrón nítido en reposo como su estado de fusión retiniana a altas RPM.
 */

import * as THREE from 'three';

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function drawDiscPattern(ctx, discId, size) {
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2 - 4;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  if (discId === 'stroboscopic') {
    // Disco blanco con dos hileras de ranuras radiales periféricas + espiral negra central
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, size, size);

    // Dos hileras de ranuras oscuras periféricas (tipo fenaquistiscopio real de la vitrina)
    const outerCount = 32;
    const innerCount = 24;
    ctx.fillStyle = '#18181b';

    for (let k = 0; k < outerCount; k++) {
      const a = (k / outerCount) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillRect(R * 0.80, -4.5, R * 0.13, 9);
      ctx.restore();
    }
    for (let k = 0; k < innerCount; k++) {
      const a = (k / innerCount) * Math.PI * 2 + Math.PI / innerCount;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillRect(R * 0.65, -4, R * 0.10, 8);
      ctx.restore();
    }

    // Aro delgado separador
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    // Espiral fina negra central (fiel a la foto frontal de la vitrina)
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let t = 0; t <= Math.PI * 4.4; t += 0.05) {
      const r = 10 + (t / (Math.PI * 4.4)) * (R * 0.44);
      const x = cx + Math.cos(t) * r;
      const y = cy + Math.sin(t) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Puntos de referencia discretos
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(cx - R * 0.42, cy + R * 0.22, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (discId === 'newton') {
    // Disco de Newton real observado en vitrina: 3 sectores iguales Rojo, Verde, Azul
    const colors = ['#d93829', '#2b9348', '#2563eb'];
    for (let s = 0; s < 3; s++) {
      const a0 = -Math.PI / 2 + s * ((Math.PI * 2) / 3);
      const a1 = a0 + (Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, a0, a1);
      ctx.closePath();
      ctx.fillStyle = colors[s];
      ctx.fill();
    }
  } else if (discId === 'spiral-bw-1') {
    // Espiral logarítmica densa blanco y negro
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#111113';
    ctx.lineWidth = 11;
    const turns = 7.5;
    ctx.beginPath();
    for (let t = 0; t <= Math.PI * 2 * turns; t += 0.04) {
      const r = (t / (Math.PI * 2 * turns)) * R;
      const x = cx + Math.cos(t) * r;
      const y = cy + Math.sin(t) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (discId === 'spiral-bw-2') {
    // Vórtice espiral B/N de 6 brazos curvos (igual al disco inferior central de la foto)
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(0, 0, size, size);
    const arms = 8;
    for (let a = 0; a < arms; a++) {
      const base = (a / arms) * Math.PI * 2;
      ctx.fillStyle = a % 2 === 0 ? '#111113' : '#f5f2eb';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const steps = 40;
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const r = frac * R;
        const ang = base + frac * 2.35;
        ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      }
      for (let s = steps; s >= 0; s--) {
        const frac = s / steps;
        const r = frac * R;
        const ang = base + (Math.PI * 2) / arms + frac * 2.35;
        ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (discId === 'spiral-by') {
    // Espiral azul y amarilla (igual al disco delantero izquierdo de la foto)
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 19;
    const turns = 4.6;
    ctx.beginPath();
    for (let t = 0; t <= Math.PI * 2 * turns; t += 0.04) {
      const r = 6 + (t / (Math.PI * 2 * turns)) * (R - 6);
      const x = cx + Math.cos(t) * r;
      const y = cy + Math.sin(t) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (discId === 'radial-rg') {
    // Disco radial rojo y verde (igual al disco medio izquierdo de la foto)
    const sectors = 16;
    for (let s = 0; s < sectors; s++) {
      const a0 = (s / sectors) * Math.PI * 2;
      const a1 = ((s + 1) / sectors) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, a0, a1);
      ctx.closePath();
      ctx.fillStyle = s % 2 === 0 ? '#dc2626' : '#16a34a';
      ctx.fill();
    }
  } else if (discId === 'benham-bw') {
    // Disco de sectores alternados blanco y negro con anillos tipo Benham
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(0, 0, size, size);
    const sectors = 8;
    for (let s = 0; s < sectors; s++) {
      if (s % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R, (s / sectors) * Math.PI * 2, ((s + 1) / sectors) * Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = '#141417';
        ctx.fill();
      }
    }
    // Anillo intermedio invertido
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.62, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(0, 0, size, size);
    for (let s = 0; s < sectors; s++) {
      if (s % 2 === 1) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R * 0.62, (s / sectors) * Math.PI * 2, ((s + 1) / sectors) * Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = '#141417';
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Borde fino exterior y orificio central de eje
  ctx.strokeStyle = 'rgba(20, 20, 24, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#27272a';
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d4a34a';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.restore();
}

/**
 * Dibuja la apariencia percibida por persistencia retiniana al superar ~15–24 RPS.
 */
function drawFusedPattern(ctx, discId, size) {
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2 - 4;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  if (discId === 'newton') {
    // Síntesis aditiva: fusión cromática hacia un blanco-gris luminoso neutro
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, R);
    g.addColorStop(0, '#f3f1ec');
    g.addColorStop(0.75, '#e5e3dc');
    g.addColorStop(1, '#d3d0c8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else if (discId === 'radial-rg') {
    // Rojo + Verde aditivo tiende a tono ocre-dorado cálido con anillos sutiles
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, R);
    g.addColorStop(0, '#b99335');
    g.addColorStop(0.65, '#a88934');
    g.addColorStop(1, '#8c722a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else if (discId === 'spiral-by') {
    // Contraste azul-amarillo en fusión genera anillos concéntricos vibrantes
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, R);
    g.addColorStop(0, '#9ea87a');
    g.addColorStop(0.45, '#86958e');
    g.addColorStop(0.85, '#969c79');
    g.addColorStop(1, '#6f7e8a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else if (discId === 'benham-bw') {
    // Anillos ilusorios sutiles de Fechner-Benham (tintes tenues sepia/azulado)
    ctx.fillStyle = '#9b9a96';
    ctx.fillRect(0, 0, size, size);
    const rings = [
      { r: 0.30, c: 'rgba(130, 148, 178, 0.42)' },
      { r: 0.48, c: 'rgba(176, 152, 118, 0.38)' },
      { r: 0.68, c: 'rgba(128, 158, 138, 0.38)' },
      { r: 0.86, c: 'rgba(168, 132, 124, 0.34)' }
    ];
    for (const rg of rings) {
      ctx.strokeStyle = rg.c;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx, cy, R * rg.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (discId === 'stroboscopic') {
    // Anillo difuminado periférico por ranuras a alta frecuencia + centro suave
    ctx.fillStyle = '#ece8df';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(28, 28, 32, 0.48)';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(28, 28, 32, 0.35)';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(30, 30, 34, 0.25)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.34, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Espirales B/N: gris medio con ondas concéntricas sutiles
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, R);
    g.addColorStop(0, '#c8c6c0');
    g.addColorStop(0.5, '#9d9b96');
    g.addColorStop(1, '#7c7b77');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Orificio central
  ctx.fillStyle = '#27272a';
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d4a34a';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.restore();
}

const sharpCache = new Map();
const fusedCache = new Map();

export function getDiscTextures(discId) {
  if (!sharpCache.has(discId)) {
    const cSharp = makeCanvas(512);
    drawDiscPattern(cSharp.getContext('2d'), discId, 512);
    const tSharp = new THREE.CanvasTexture(cSharp);
    tSharp.colorSpace = THREE.SRGBColorSpace;
    tSharp.anisotropy = 8;
    sharpCache.set(discId, tSharp);

    const cFused = makeCanvas(512);
    drawFusedPattern(cFused.getContext('2d'), discId, 512);
    const tFused = new THREE.CanvasTexture(cFused);
    tFused.colorSpace = THREE.SRGBColorSpace;
    tFused.anisotropy = 8;
    fusedCache.set(discId, tFused);
  }
  return {
    sharp: sharpCache.get(discId),
    fused: fusedCache.get(discId)
  };
}

/**
 * Textura procedural de madera de caoba barnizada para la bancada y la polea motriz.
 */
export function createMahoganyTexture() {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a2113';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * 512;
    const alpha = 0.06 + (i % 5) * 0.025;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(22, 8, 4, ${alpha})` : `rgba(115, 58, 30, ${alpha})`;
    ctx.lineWidth = 1.5 + (i % 4);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.015 + i * 0.35) * 5);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
