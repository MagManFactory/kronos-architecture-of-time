import * as THREE from 'three';

/**
 * High-resolution procedural canvas textures for KRONOS dials, surface finishes,
 * engraved manufacturer plaques, planetary bodies, and workbench walnut grain.
 * 100% locally generated — zero external CDN dependencies, guaranteed offline exhibition reliability.
 */

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor = true,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deterministic PRNG so surface micro-variations are repeatable across runs.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates radial lathe / circular brushed-metal roughness & bump maps for gears and bezels.
 */
export function createRadialBrushedMaps(size = 512): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [cR, ctxR] = createCanvas(size, size);
  const [cB, ctxB] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const rand = mulberry32(4109);

  ctxR.fillStyle = '#484848';
  ctxR.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  // Concentric fine lathe turning rings
  for (let r = 2; r < size * 0.72; r += 1.2) {
    const vR = Math.floor(55 + rand() * 34);
    const vB = Math.floor(114 + rand() * 28);
    ctxR.strokeStyle = `rgb(${vR},${vR},${vR})`;
    ctxR.lineWidth = 0.8 + rand() * 0.8;
    ctxR.beginPath();
    ctxR.arc(cx, cy, r, 0, Math.PI * 2);
    ctxR.stroke();

    ctxB.strokeStyle = `rgb(${vB},${vB},${vB})`;
    ctxB.lineWidth = 0.7;
    ctxB.beginPath();
    ctxB.arc(cx, cy, r, 0, Math.PI * 2);
    ctxB.stroke();
  }

  // Subtle close-range micro-scratches (only visible at macro zoom)
  for (let i = 0; i < 42; i++) {
    const x1 = rand() * size;
    const y1 = rand() * size;
    const len = 10 + rand() * 45;
    const ang = rand() * Math.PI * 2;
    ctxR.strokeStyle = 'rgba(130,130,130,0.18)';
    ctxR.lineWidth = 0.6;
    ctxR.beginPath();
    ctxR.moveTo(x1, y1);
    ctxR.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    ctxR.stroke();

    ctxB.strokeStyle = 'rgba(70,70,70,0.22)';
    ctxB.lineWidth = 0.5;
    ctxB.beginPath();
    ctxB.moveTo(x1, y1);
    ctxB.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    ctxB.stroke();
  }

  return {
    roughnessMap: configureTexture(cR, false),
    bumpMap: configureTexture(cB, false)
  };
}

/**
 * Generates Côtes de Genève (Geneva stripes) linear brushed texture for rhodium structural plates & bridges.
 */
export function createGenevaStripeMaps(size = 512): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [cR, ctxR] = createCanvas(size, size);
  const [cB, ctxB] = createCanvas(size, size);
  const rand = mulberry32(9917);

  ctxR.fillStyle = '#525252';
  ctxR.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  const stripes = 14;
  const sw = size / stripes;
  for (let s = 0; s < stripes; s++) {
    const x0 = s * sw;
    const gradR = ctxR.createLinearGradient(x0, 0, x0 + sw, 0);
    gradR.addColorStop(0, '#3a3a3a');
    gradR.addColorStop(0.5, '#646464');
    gradR.addColorStop(1, '#3a3a3a');
    ctxR.fillStyle = gradR;
    ctxR.fillRect(x0, 0, sw, size);

    const gradB = ctxB.createLinearGradient(x0, 0, x0 + sw, 0);
    gradB.addColorStop(0, '#6a6a6a');
    gradB.addColorStop(0.5, '#969696');
    gradB.addColorStop(1, '#6a6a6a');
    ctxB.fillStyle = gradB;
    ctxB.fillRect(x0, 0, sw, size);

    // Fine diagonal abrasive arcs inside each Geneva stripe
    for (let y = 0; y < size; y += 3) {
      const a = 0.08 + rand() * 0.08;
      ctxB.strokeStyle = `rgba(210,210,210,${a})`;
      ctxB.lineWidth = 0.7;
      ctxB.beginPath();
      ctxB.moveTo(x0, y);
      ctxB.quadraticCurveTo(x0 + sw * 0.5, y + 6, x0 + sw, y);
      ctxB.stroke();
    }
  }

  return {
    roughnessMap: configureTexture(cR, false, 2, 2),
    bumpMap: configureTexture(cB, false, 2, 2)
  };
}

/**
 * Main Celestial Dial Chapter Ring (2048×2048):
 * Warm ivory grand feu enamel, charcoal Roman numerals, railroad minute track,
 * 24-hour scale, Equation of Time scale, Weekday/Power Reserve sub-dial,
 * Perpetual Calendar sub-dial, and Lunar Age ring.
 */
export function createMainDialTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 2048;
  const [c, ctx] = createCanvas(size, size);
  const [cB, ctxB] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.485;

  // Base ivory grand feu enamel with subtle warm vignette
  const bg = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.05);
  bg.addColorStop(0, '#F7F3E8');
  bg.addColorStop(0.7, '#F2EDE0');
  bg.addColorStop(1, '#E6DEC9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctxB.fillStyle = '#888888';
  ctxB.fillRect(0, 0, size, size);

  const strokeBoth = (
    draw: (g: CanvasRenderingContext2D) => void,
    color: string,
    width: number,
    engraveDepth = '#303030'
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    draw(ctx);
    ctxB.strokeStyle = engraveDepth;
    ctxB.lineWidth = width;
    draw(ctxB);
  };

  // Concentric fine chapter rings
  const ringRadii = [0.975, 0.92, 0.77, 0.745, 0.64, 0.625];
  for (const frac of ringRadii) {
    strokeBoth((g) => {
      g.beginPath();
      g.arc(cx, cy, R * frac, 0, Math.PI * 2);
      g.stroke();
    }, '#26292E', frac > 0.9 ? 3.5 : 2.2);
  }

  // Subtle champagne-brass accent fillets
  ctx.strokeStyle = '#B89552';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.758, 0, Math.PI * 2);
  ctx.stroke();

  // Outer 300 sub-second & 60 minute railroad track
  for (let i = 0; i < 300; i++) {
    const a = (i / 300) * Math.PI * 2 - Math.PI / 2;
    const isFive = i % 25 === 0;
    const isMin = i % 5 === 0;
    const rOuter = R * 0.972;
    const rInner = isFive ? R * 0.922 : isMin ? R * 0.932 : R * 0.952;
    strokeBoth(
      (g) => {
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
        g.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
        g.stroke();
      },
      isFive ? '#111315' : '#2E3136',
      isFive ? 5.5 : isMin ? 3.0 : 1.3
    );
  }

  // Arabic minute numbers (05..60) just inside outer bezel
  ctx.font = '500 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctxB.font = ctx.font;
  ctxB.textAlign = 'center';
  ctxB.textBaseline = 'middle';
  for (let m = 5; m <= 60; m += 5) {
    const a = (m / 60) * Math.PI * 2 - Math.PI / 2;
    const rNum = R * 0.893;
    const label = String(m).padStart(2, '0');
    ctx.fillStyle = m === 60 ? '#B33A32' : '#2C2F34';
    ctx.fillText(label, cx + Math.cos(a) * rNum, cy + Math.sin(a) * rNum);
    ctxB.fillStyle = '#383838';
    ctxB.fillText(label, cx + Math.cos(a) * rNum, cy + Math.sin(a) * rNum);
  }

  // Classic horological Roman numerals (IIII in traditional watchmaking)
  const romans = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.font = '700 84px Georgia, "Times New Roman", serif';
  ctxB.font = ctx.font;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const rRom = R * 0.822;
    const tx = cx + Math.cos(a) * rRom;
    const ty = cy + Math.sin(a) * rRom;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = '#0B0D10';
    ctx.fillText(romans[i], 0, 0);
    ctx.restore();

    ctxB.save();
    ctxB.translate(tx, ty);
    ctxB.rotate(a + Math.PI / 2);
    ctxB.fillStyle = '#181818';
    ctxB.fillText(romans[i], 0, 0);
    ctxB.restore();
  }

  // 24-Hour Inner Ring (00 at bottom / 12 at top — astronomical noon-up convention)
  ctx.font = '500 25px "IBM Plex Mono", monospace';
  ctxB.font = ctx.font;
  for (let h = 0; h < 24; h++) {
    const a = ((h - 12) / 24) * Math.PI * 2 - Math.PI / 2; // 12 at top, 24/00 at bottom
    const rOuter = R * 0.742;
    const rInner = h % 3 === 0 ? R * 0.708 : R * 0.722;
    strokeBoth(
      (g) => {
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
        g.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
        g.stroke();
      },
      '#243347',
      h % 6 === 0 ? 3.5 : 1.8
    );

    if (h % 2 === 0) {
      const rTxt = R * 0.682;
      const lbl = String(h).padStart(2, '0');
      ctx.fillStyle = h === 12 ? '#B33A32' : '#1E2A3B';
      ctx.fillText(lbl, cx + Math.cos(a) * rTxt, cy + Math.sin(a) * rTxt);
    }
  }

  // Inner midnight-blue celestial plate background
  const celGrad = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 0.625);
  celGrad.addColorStop(0, '#142646');
  celGrad.addColorStop(0.75, '#0F1C34');
  celGrad.addColorStop(1, '#0A1324');
  ctx.fillStyle = celGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.624, 0, Math.PI * 2);
  ctx.fill();

  // Delicate engraved celestial meridian & altitude circles inside midnight enamel
  ctx.strokeStyle = 'rgba(198,166,107,0.28)';
  ctx.lineWidth = 1.5;
  for (const rf of [0.22, 0.36, 0.50, 0.58]) {
    ctx.beginPath();
    ctx.arc(cx, cy, R * rf, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.14, cy + Math.sin(a) * R * 0.14);
    ctx.lineTo(cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62);
    ctx.stroke();
  }

  // --- Sub-dial 1 (Top, 12 o'clock): Equation of Time (-16m .. +14m) ---
  const eotY = cy - R * 0.34;
  ctx.save();
  ctx.fillStyle = 'rgba(245, 242, 232, 0.94)';
  ctx.beginPath();
  ctx.arc(cx, eotY, R * 0.145, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C6A66B';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = '600 17px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = '#303337';
  ctx.fillText('EQUATION OF TIME', cx, eotY - R * 0.055);
  ctx.font = '500 16px "IBM Plex Mono", monospace';
  for (let m = -15; m <= 15; m += 5) {
    const a = -Math.PI / 2 + (m / 18) * (Math.PI / 3);
    const r0 = R * 0.105;
    const r1 = R * 0.132;
    ctx.strokeStyle = m === 0 ? '#B33A32' : '#26292E';
    ctx.lineWidth = m === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, eotY + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, eotY + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = '#26292E';
  ctx.fillText('-15', cx - R * 0.095, eotY + R * 0.03);
  ctx.fillStyle = '#B33A32';
  ctx.fillText('0', cx, eotY - R * 0.112);
  ctx.fillStyle = '#26292E';
  ctx.fillText('+15', cx + R * 0.095, eotY + R * 0.03);
  ctx.font = '500 14px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#555A62';
  ctx.fillText('MIN', cx, eotY + R * 0.088);
  ctx.restore();

  // --- Sub-dial 2 (Left, 9 o'clock): Weekday & Power Reserve ---
  const wkX = cx - R * 0.34;
  ctx.save();
  ctx.fillStyle = 'rgba(245, 242, 232, 0.94)';
  ctx.beginPath();
  ctx.arc(wkX, cy, R * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C6A66B';
  ctx.lineWidth = 4;
  ctx.stroke();

  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
    const rd = R * 0.112;
    ctx.fillStyle = i === 0 ? '#B33A32' : '#1E2228';
    ctx.fillText(days[i], wkX + Math.cos(a) * rd, cy + Math.sin(a) * rd);
  }
  ctx.font = '600 14px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = '#50555C';
  ctx.fillText('DAY · 80H', wkX, cy + R * 0.042);
  ctx.restore();

  // --- Sub-dial 3 (Right, 3 o'clock): Perpetual Calendar (Date 1–31 & Leap Cycle) ---
  const calX = cx + R * 0.34;
  ctx.save();
  ctx.fillStyle = 'rgba(245, 242, 232, 0.94)';
  ctx.beginPath();
  ctx.arc(calX, cy, R * 0.155, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C6A66B';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = '600 15px "IBM Plex Mono", monospace';
  for (let d = 1; d <= 31; d++) {
    const a = ((d - 1) / 31) * Math.PI * 2 - Math.PI / 2;
    const isMajor = d === 1 || d % 5 === 0 || d === 31;
    const r0 = R * (isMajor ? 0.125 : 0.135);
    const r1 = R * 0.147;
    ctx.strokeStyle = d === 31 ? '#B33A32' : '#26292E';
    ctx.lineWidth = isMajor ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(calX + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(calX + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();

    if (d === 1 || d === 5 || d === 10 || d === 15 || d === 20 || d === 25 || d === 31) {
      ctx.fillStyle = d === 31 ? '#B33A32' : '#1E2228';
      ctx.fillText(String(d), calX + Math.cos(a) * R * 0.105, cy + Math.sin(a) * R * 0.105);
    }
  }
  ctx.font = '600 14px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = '#50555C';
  ctx.fillText('PERPETUAL', calX, cy - R * 0.025);
  ctx.fillText('4Y · 400Y', calX, cy + R * 0.028);
  ctx.restore();

  // --- Sub-dial 4 (Bottom, 6 o'clock): Lunar Age Ring framing the 3D Moon Aperture ---
  const lunY = cy + R * 0.34;
  ctx.save();
  ctx.strokeStyle = '#C6A66B';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, lunY, R * 0.155, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '500 16px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#E6D6B0';
  const lunarMarks = [
    { d: 0, lbl: 'NEW' },
    { d: 7.4, lbl: '7.4' },
    { d: 14.8, lbl: 'FULL' },
    { d: 22.1, lbl: '22.1' }
  ];
  for (const m of lunarMarks) {
    const a = (m.d / 29.53) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(m.lbl, cx + Math.cos(a) * R * 0.18, lunY + Math.sin(a) * R * 0.18);
  }
  ctx.restore();

  // Subtle signature below 12 o'clock on the enamel
  ctx.font = '600 22px "Inter", sans-serif';
  ctx.fillStyle = '#E8D5A8';
  ctx.fillText('K R O N O S', cx, cy - R * 0.54);
  ctx.font = '500 14px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(232,213,168,0.72)';
  ctx.fillText('CORE LOOP STUDIO · GENÈVE · No. 001', cx, cy + R * 0.56);

  return {
    map: configureTexture(c, true),
    bumpMap: configureTexture(cB, false)
  };
}

/**
 * Rotating Zodiac & Ecliptic Ring texture (1024×1024 transparent outer annulus).
 */
export function createZodiacRingTexture(): THREE.CanvasTexture {
  const size = 1024;
  const [c, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.49;
  const rInner = size * 0.39;

  ctx.clearRect(0, 0, size, size);

  // Midnight-blue translucent ring band
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.arc(cx, cy, rInner, 0, Math.PI * 2, true);
  ctx.fillStyle = '#11203B';
  ctx.fill();
  ctx.restore();

  // Brass border rings
  ctx.strokeStyle = '#C6A66B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter - 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, rInner + 2, 0, Math.PI * 2);
  ctx.stroke();

  const signs = [
    'ARIES', 'TAURUS', 'GEMINI', 'CANCER', 'LEO', 'VIRGO',
    'LIBRA', 'SCORPIO', 'SAGITTARIUS', 'CAPRICORN', 'AQUARIUS', 'PISCES'
  ];

  // Degree ticks every 5 degrees, divider lines every 30 degrees
  for (let deg = 0; deg < 360; deg += 5) {
    const a = (deg / 360) * Math.PI * 2 - Math.PI / 2;
    const isSign = deg % 30 === 0;
    ctx.strokeStyle = isSign ? '#DFC080' : 'rgba(198,166,107,0.45)';
    ctx.lineWidth = isSign ? 2.8 : 1.2;
    const r0 = isSign ? rInner + 3 : rOuter - 16;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * (rOuter - 3), cy + Math.sin(a) * (rOuter - 3));
    ctx.stroke();
  }

  ctx.font = '600 20px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = '#E5CFA0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2 - Math.PI / 2;
    const rm = (rInner + rOuter) * 0.49;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rm, cy + Math.sin(a) * rm);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(signs[i], 0, 0);
    ctx.restore();
  }

  return configureTexture(c, true);
}

/**
 * Engraved Brass Manufacturer Plaque Texture:
 * KRONOS / CORE LOOP STUDIO / ASTRONOMICAL INSTRUMENT No. 001
 */
export function createPlaqueTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = createCanvas(1024, 384);
  const [cB, ctxB] = createCanvas(1024, 384);

  const grad = ctx.createLinearGradient(0, 0, 1024, 384);
  grad.addColorStop(0, '#C8A86C');
  grad.addColorStop(0.5, '#D4B67B');
  grad.addColorStop(1, '#B49356');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  ctxB.fillStyle = '#909090';
  ctxB.fillRect(0, 0, 1024, 384);

  // Engraved beveled border
  ctx.strokeStyle = '#332816';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, 972, 332);
  ctxB.strokeStyle = '#202020';
  ctxB.lineWidth = 6;
  ctxB.strokeRect(26, 26, 972, 332);

  const drawText = (txt: string, y: number, font: string, color: string) => {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(txt, 512, y);

    ctxB.font = font;
    ctxB.textAlign = 'center';
    ctxB.textBaseline = 'middle';
    ctxB.fillStyle = '#181818';
    ctxB.fillText(txt, 512, y);
  };

  drawText('K R O N O S', 112, '600 68px Georgia, serif', '#1C160C');
  drawText('CORE LOOP STUDIO', 202, '600 34px "IBM Plex Sans", sans-serif', '#261E11');
  drawText('ASTRONOMICAL INSTRUMENT No. 001', 278, '500 28px "IBM Plex Mono", monospace', '#2D2415');

  return {
    map: configureTexture(c, true),
    bumpMap: configureTexture(cB, false)
  };
}

/**
 * Procedural Dark Walnut Workbench Texture for Environment III (Watchmaker's Atelier).
 */
export function createWalnutTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const [c, ctx] = createCanvas(w, h);
  const [cR, ctxR] = createCanvas(w, h);
  const [cB, ctxB] = createCanvas(w, h);
  const rand = mulberry32(7331);

  ctx.fillStyle = '#2D1E15';
  ctx.fillRect(0, 0, w, h);
  ctxR.fillStyle = '#707070';
  ctxR.fillRect(0, 0, w, h);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 2) {
    const wave = Math.sin(y * 0.045) * 14 + Math.sin(y * 0.13) * 5;
    const tone = Math.floor(32 + (Math.sin((y + wave) * 0.19) * 0.5 + 0.5) * 26 + rand() * 8);
    ctx.fillStyle = `rgb(${tone + 18}, ${Math.floor(tone * 0.72)}, ${Math.floor(tone * 0.45)})`;
    ctx.fillRect(0, y, w, 2.5);

    const rv = Math.floor(92 + rand() * 34);
    ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
    ctxR.fillRect(0, y, w, 2.5);

    const bv = Math.floor(116 + rand() * 24);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.fillRect(0, y, w, 2.5);
  }

  return {
    map: configureTexture(c, true, 2, 2),
    roughnessMap: configureTexture(cR, false, 2, 2),
    bumpMap: configureTexture(cB, false, 2, 2)
  };
}

/**
 * Generates realistic procedural equirectangular textures for Sun, Moon, and all 8 planets.
 */
export function createCelestialBodyTexture(
  body: 'sun' | 'moon' | 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune'
): { map: THREE.CanvasTexture; bumpMap?: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;
  const [c, ctx] = createCanvas(w, h);
  const [cB, ctxB] = createCanvas(w, h);
  const rand = mulberry32(body.charCodeAt(0) * 1337 + body.length * 97);

  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, w, h);

  if (body === 'sun') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#E8A438');
    g.addColorStop(0.5, '#FFF0B8');
    g.addColorStop(1, '#E8A438');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 3 + rand() * 14;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,244,200,0.28)' : 'rgba(214,122,28,0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return { map: configureTexture(c, true) };
  }

  if (body === 'moon' || body === 'mercury') {
    ctx.fillStyle = body === 'moon' ? '#C7C5BE' : '#8F8A82';
    ctx.fillRect(0, 0, w, h);
    // Maria / dark basalt basins
    for (let i = 0; i < 18; i++) {
      const x = rand() * w;
      const y = 30 + rand() * (h - 60);
      const rx = 20 + rand() * 55;
      const ry = 14 + rand() * 35;
      ctx.fillStyle = body === 'moon' ? 'rgba(84,86,90,0.42)' : 'rgba(72,68,62,0.34)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp impact craters with bright rims and shadowed floors
    for (let i = 0; i < 160; i++) {
      const x = rand() * w;
      const y = 12 + rand() * (h - 24);
      const r = 2 + rand() * 11;
      ctx.fillStyle = 'rgba(65,65,68,0.35)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(235,232,224,0.42)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctxB.fillStyle = '#484848';
      ctxB.beginPath();
      ctxB.arc(x, y, r * 0.85, 0, Math.PI * 2);
      ctxB.fill();
      ctxB.strokeStyle = '#C8C8C8';
      ctxB.lineWidth = 1.5;
      ctxB.stroke();
    }
    return { map: configureTexture(c, true), bumpMap: configureTexture(cB, false) };
  }

  if (body === 'earth') {
    // Deep sapphire ocean
    const og = ctx.createLinearGradient(0, 0, 0, h);
    og.addColorStop(0, '#EBF0F4');
    og.addColorStop(0.08, '#1B4978');
    og.addColorStop(0.5, '#133A63');
    og.addColorStop(0.92, '#1B4978');
    og.addColorStop(1, '#EBF0F4');
    ctx.fillStyle = og;
    ctx.fillRect(0, 0, w, h);

    // Stylized continental landmasses (Americas, Eurasia/Africa, Australia)
    const continents: Array<[number, number, number, number, string]> = [
      [115, 86, 48, 36, '#3B6644'], // N America
      [150, 162, 26, 42, '#4A7348'], // S America
      [278, 76, 56, 28, '#466A43'], // Europe/W Asia
      [355, 84, 72, 34, '#6A764A'], // E Asia
      [278, 138, 36, 44, '#8B794C'], // Africa / Sahara
      [412, 174, 30, 22, '#94744B']  // Australia
    ];
    for (const [x, y, rx, ry, col] of continents) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 14; k++) {
        ctx.fillStyle = k % 2 === 0 ? col : '#52784C';
        ctx.beginPath();
        ctx.ellipse(
          x + (rand() - 0.5) * rx * 1.3,
          y + (rand() - 0.5) * ry * 1.2,
          rx * (0.2 + rand() * 0.35),
          ry * (0.2 + rand() * 0.35),
          rand() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctxB.fillStyle = '#A8A8A8';
      ctxB.beginPath();
      ctxB.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
      ctxB.fill();
    }
    // Delicate translucent cloud wisps
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(rand() * w, 24 + rand() * (h - 48), 14 + rand() * 44, 3 + rand() * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return { map: configureTexture(c, true), bumpMap: configureTexture(cB, false) };
  }

  if (body === 'mars') {
    const mg = ctx.createLinearGradient(0, 0, 0, h);
    mg.addColorStop(0, '#E8E3DC');
    mg.addColorStop(0.07, '#A85234');
    mg.addColorStop(0.5, '#C4643D');
    mg.addColorStop(0.93, '#9F4B2F');
    mg.addColorStop(1, '#E8E3DC');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = rand() > 0.45 ? 'rgba(92,38,24,0.34)' : 'rgba(222,140,92,0.24)';
      ctx.beginPath();
      ctx.ellipse(rand() * w, 20 + rand() * (h - 40), 10 + rand() * 42, 6 + rand() * 20, rand(), 0, Math.PI * 2);
      ctx.fill();
    }
    return { map: configureTexture(c, true) };
  }

  // Banded gas & ice giants + Venus
  const palettes: Record<string, string[]> = {
    venus: ['#DFC896', '#D4B77C', '#C7A564', '#E5D3A8', '#CCA968'],
    jupiter: ['#C9B091', '#9C6944', '#DFD3C3', '#B8845B', '#8E5A3C', '#D8C7B2', '#A8754E'],
    saturn: ['#DFCE9F', '#CDB885', '#E8D9B0', '#C1AA76', '#D9C694'],
    uranus: ['#9FD4DB', '#8BC6CF', '#B0E0E6', '#82BDC7'],
    neptune: ['#2B57A8', '#1F4490', '#3868BE', '#234B9B', '#487CD0']
  };
  const cols = palettes[body] || palettes.saturn;
  const bandCount = body === 'jupiter' ? 18 : 12;
  for (let i = 0; i < bandCount; i++) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(0, (i / bandCount) * h, w, h / bandCount + 2);
  }
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(40,25,15,0.10)';
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 24 + rand() * 75, 2 + rand() * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (body === 'jupiter') {
    // Great Red Spot
    ctx.fillStyle = '#B84E32';
    ctx.beginPath();
    ctx.ellipse(w * 0.38, h * 0.63, 28, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#DFC4A6';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  return { map: configureTexture(c, true) };
}

/**
 * Concentric translucent ring texture for Saturn (with authentic Cassini Division gap).
 */
export function createSaturnRingTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 32);
  ctx.clearRect(0, 0, 512, 32);

  for (let x = 0; x < 512; x++) {
    const t = x / 512; // 0 = inner C ring, 1 = outer A ring
    let alpha = 0;
    let col = '#D9C79B';
    if (t > 0.05 && t < 0.24) {
      alpha = 0.25 + 0.2 * Math.sin(t * 80);
      col = '#A89878'; // C ring
    } else if (t >= 0.24 && t < 0.62) {
      alpha = 0.85 + 0.12 * Math.sin(t * 140);
      col = '#E2D0A4'; // Bright B ring
    } else if (t >= 0.62 && t < 0.69) {
      alpha = 0.04; // Cassini Division!
    } else if (t >= 0.69 && t < 0.96) {
      alpha = 0.64 + 0.1 * Math.sin(t * 110);
      col = '#CFC09A'; // A ring
    }
    ctx.fillStyle = col;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillRect(x, 0, 1, 32);
  }
  ctx.globalAlpha = 1;
  return configureTexture(c, true);
}
