import * as THREE from 'three';
import type { LocketPhoto, VinylMemory } from '../data/memories';

/** Deterministic PRNG for procedural textures */
function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Studio softbox environment baked via PMREMGenerator.
 * Gives 18K gold, brass, vinyl lacquer, and CRT glass crisp photographic reflections
 * with zero external HDRI download overhead.
 */
export function createWarmStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#0c0806');

  const addPanel = (
    pos: [number, number, number],
    size: [number, number],
    color: string,
    intensity: number,
    circle = false
  ) => {
    const geo = circle
      ? new THREE.CircleGeometry(size[0] * 0.5, 32)
      : new THREE.PlaneGeometry(size[0], size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  // Large warm key softbox (upper left)
  addPanel([-7, 7, 6], [10, 8], '#fff2d8', 3.8);
  // Broad front-facing champagne jewelry softboxes so flat gold faces gleam richly!
  addPanel([0, 3.2, 10], [12, 8], '#ffe8b8', 2.4);
  addPanel([-5.5, 0.5, 8.5], [7, 7], '#ffd88e', 2.1);
  addPanel([5.5, -1.2, 8.5], [7, 6], '#ffcb7a', 1.8);
  // Crisp champagne rim strip (upper right back — carves gold bevels)
  addPanel([8, 4, -6], [2.6, 11], '#ffe4ad', 5.2);
  // Soft overhead crown bounce
  addPanel([0, 10, 1], [9, 9], '#f7dfba', 2.2, true);
  // Warm candlelit hearth bounce from lower left
  addPanel([-6, -3, 5], [8, 5], '#ff9b52', 2.2);
  // Cool twilight subtle fill from far right for metallic separation
  addPanel([9, 1, 5], [4, 7], '#b9cce4', 1.1);
  // Warm floor reflection bounce
  addPanel([0, -7, 2], [12, 12], '#6b4728', 1.2);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });

  return rt.texture;
}

/** Procedural brushed heirloom gold roughness & delicate engraving bump map */
export function createGoldMaps(): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rnd = mulberry32(42);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#383838'; // base ~0.22 satin-polished gold
  rCtx.fillRect(0, 0, size, size);

  // Micro-handling patina smudges
  for (let i = 0; i < 65; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 24 + rnd() * 90;
    const g = rCtx.createRadialGradient(x, y, 2, x, y, rad);
    const v = Math.floor(38 + rnd() * 44);
    g.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    rCtx.fillStyle = g;
    rCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Ultra-fine jeweler's polish grain lines
  rCtx.strokeStyle = 'rgba(255,255,255,0.045)';
  rCtx.lineWidth = 1;
  for (let i = 0; i < 260; i++) {
    const y = rnd() * size;
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y + (rnd() - 0.5) * 8);
    rCtx.stroke();
  }

  const bCanvas = document.createElement('canvas');
  bCanvas.width = bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle hammered/hand-finished micro texture
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 2 + rnd() * 6;
    const shade = Math.floor(120 + rnd() * 18);
    bCtx.fillStyle = `rgba(${shade},${shade},${shade},0.18)`;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { roughnessMap, bumpMap };
}

/** Delicate engraved floral filigree medallion map for the closed locket front */
export function createFiligreeTexture(): THREE.CanvasTexture {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);

  // Engraved concentric filigree rays & botanical curls
  ctx.strokeStyle = 'rgba(255, 240, 198, 0.85)';
  ctx.lineWidth = 2.2;

  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 12);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.quadraticCurveTo(22, -78, 0, -138);
    ctx.quadraticCurveTo(-22, -78, 0, -34);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -158, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Inner embossed heart crest
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.bezierCurveTo(-48, -6, -42, -52, 0, -24);
  ctx.bezierCurveTo(42, -52, 48, -6, 0, 28);
  ctx.stroke();

  // Outer beaded jeweler's border
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.fillStyle = 'rgba(255, 242, 206, 0.72)';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 190, Math.sin(a) * 190, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Rich warm cedar/walnut wood planks for cabin walls, floor, credenza, and TV cabinet */
export function createWoodTextures(
  baseHex = '#593722',
  grainHex = '#331c10',
  planks = 6,
  seed = 17
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const rnd = mulberry32(seed);

  const cCv = document.createElement('canvas');
  cCv.width = cCv.height = size;
  const ctx = cCv.getContext('2d')!;

  const rCv = document.createElement('canvas');
  rCv.width = rCv.height = size;
  const rCtx = rCv.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9e9e9e'; // ~0.62 warm oiled wood roughness
  rCtx.fillRect(0, 0, size, size);

  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    // Slight warm plank-to-plank color variation
    const tint = (rnd() - 0.5) * 18;
    ctx.fillStyle = tint > 0 ? `rgba(255,215,170,${tint / 240})` : `rgba(18,8,2,${-tint / 180})`;
    ctx.fillRect(0, y0, size, plankH);

    // Organic horizontal wood fibers
    for (let i = 0; i < 65; i++) {
      const y = y0 + rnd() * plankH;
      ctx.strokeStyle = grainHex;
      ctx.globalAlpha = 0.08 + rnd() * 0.2;
      ctx.lineWidth = 0.8 + rnd() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const wave = (rnd() - 0.5) * 10;
      ctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
      ctx.stroke();

      rCtx.strokeStyle = `rgba(${130 + Math.floor(rnd() * 65)},${130 + Math.floor(rnd() * 65)},${130 + Math.floor(rnd() * 65)},0.3)`;
      rCtx.lineWidth = ctx.lineWidth;
      rCtx.beginPath();
      rCtx.moveTo(0, y);
      rCtx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
      rCtx.stroke();
    }
    ctx.globalAlpha = 1;

    // Subtle knot
    if (rnd() > 0.45) {
      const kx = 60 + rnd() * (size - 120);
      const ky = y0 + plankH * (0.3 + rnd() * 0.4);
      const kr = 6 + rnd() * 11;
      const g = ctx.createRadialGradient(kx, ky, 1, kx, ky, kr);
      g.addColorStop(0, grainHex);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 2.1, kr * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dark plank bevel seam
    ctx.fillStyle = 'rgba(12, 6, 3, 0.58)';
    ctx.fillRect(0, y0, size, 2.5);
    rCtx.fillStyle = '#ececec';
    rCtx.fillRect(0, y0, size, 3);
  }

  const map = new THREE.CanvasTexture(cCv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(rCv);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

/** Warm cream-grey & umber stone masonry texture for the cabin fireplace */
export function createStoneTexture(): THREE.CanvasTexture {
  const size = 512;
  const rnd = mulberry32(88);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;

  // Dark warm mortar bed
  ctx.fillStyle = '#241e19';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const palette = ['#6e6154', '#7b6c5c', '#5e5247', '#847463', '#67584c'];

  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -38;
    const y = r * rowH;
    while (x < size) {
      const w = 72 + rnd() * 68;
      const col = palette[Math.floor(rnd() * palette.length)];
      ctx.fillStyle = col;
      const pad = 4.5;

      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, w - pad * 2, rowH - pad * 2, 7);
      ctx.fill();

      // Top highlight catch & bottom shadow on each bevelled stone
      ctx.fillStyle = 'rgba(255, 236, 206, 0.12)';
      ctx.fillRect(x + pad + 4, y + pad + 2, w - pad * 2 - 8, 4);
      ctx.fillStyle = 'rgba(18, 12, 8, 0.25)';
      ctx.fillRect(x + pad + 4, y + rowH - pad - 5, w - pad * 2 - 8, 4);

      x += w;
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Concentric vinyl micro-groove roughness + specular sheen texture */
export function createVinylGrooveMap(): THREE.CanvasTexture {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  const cx = size / 2;

  ctx.fillStyle = '#363636';
  ctx.fillRect(0, 0, size, size);

  // Concentric groove rings
  for (let r = 82; r < 248; r += 2.2) {
    const shade = Math.floor(42 + Math.sin(r * 1.45) * 18 + (r % 26 < 2 ? 32 : 0));
    ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cx, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Classic vinyl radial anisotropic reflection bow-tie highlight
  for (let a = 0; a < 2; a++) {
    ctx.save();
    ctx.translate(cx, cx);
    ctx.rotate(a * Math.PI + 0.45);
    const g = ctx.createLinearGradient(-45, 0, 45, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 248, -0.28, 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 8;
  return tex;
}

/** Custom center vinyl record label */
export function createVinylLabelTexture(memory: VinylMemory): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = memory.labelColor;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();

  // Vintage gold foil concentric ring
  ctx.strokeStyle = 'rgba(255, 241, 206, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(c, c, c - 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#1b130d';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(memory.trackNumber, c, 64);

  ctx.font = 'italic 600 20px "Cormorant Garamond", Georgia, serif';
  const shortTitle = memory.title.length > 18 ? `${memory.title.slice(0, 17)}…` : memory.title;
  ctx.fillText(shortTitle, c, 94);

  ctx.font = '400 11px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(27, 19, 13, 0.78)';
  ctx.fillText('33⅓ RPM · STEREO', c, 186);
  ctx.fillText(memory.date.toUpperCase(), c, 205);

  // Spindle hole shadow
  ctx.fillStyle = '#0e0a07';
  ctx.beginPath();
  ctx.arc(c, c, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Custom illustrated album sleeve artwork for each of the 6 stacked vinyls */
export function createVinylSleeveTexture(memory: VinylMemory): THREE.CanvasTexture {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;

  // Rich sleeve ground
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, memory.sleeveColor);
  bg.addColorStop(1, '#120d0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Inner warm artwork frame
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(44, 44, size - 88, 305, 8);
  ctx.clip();

  if (memory.artworkStyle === 'sunset') {
    const g = ctx.createLinearGradient(0, 44, 0, 349);
    g.addColorStop(0, '#3a1d24');
    g.addColorStop(0.55, '#c46a3b');
    g.addColorStop(1, '#f0c476');
    ctx.fillStyle = g;
    ctx.fillRect(44, 44, size - 88, 305);
    ctx.fillStyle = '#ffe9b8';
    ctx.beginPath();
    ctx.arc(256, 236, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#24120f';
    ctx.fillRect(44, 260, size - 88, 95);
  } else if (memory.artworkStyle === 'rain') {
    const g = ctx.createLinearGradient(0, 44, 0, 349);
    g.addColorStop(0, '#132028');
    g.addColorStop(1, '#3c5c69');
    ctx.fillStyle = g;
    ctx.fillRect(44, 44, size - 88, 305);
    ctx.strokeStyle = 'rgba(232, 214, 174, 0.36)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 42; i++) {
      const rx = 50 + ((i * 47) % 412);
      const ry = 50 + ((i * 83) % 270);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 12, ry + 34);
      ctx.stroke();
    }
  } else if (memory.artworkStyle === 'starlight') {
    const g = ctx.createLinearGradient(0, 44, 0, 349);
    g.addColorStop(0, '#0d1024');
    g.addColorStop(1, '#263159');
    ctx.fillStyle = g;
    ctx.fillRect(44, 44, size - 88, 305);
    ctx.fillStyle = '#f8e3ab';
    for (let i = 0; i < 48; i++) {
      const sx = 60 + ((i * 67) % 392);
      const sy = 60 + ((i * 53) % 250);
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) + 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(330, 130, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181e3b';
    ctx.beginPath();
    ctx.arc(343, 122, 29, 0, Math.PI * 2);
    ctx.fill();
  } else if (memory.artworkStyle === 'botanical') {
    const g = ctx.createLinearGradient(0, 44, 0, 349);
    g.addColorStop(0, '#1e2e20');
    g.addColorStop(1, '#4b6344');
    ctx.fillStyle = g;
    ctx.fillRect(44, 44, size - 88, 305);
    ctx.strokeStyle = '#ebd094';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(256, 330);
    ctx.quadraticCurveTo(230, 210, 272, 105);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const ly = 290 - i * 32;
      ctx.fillStyle = i % 2 === 0 ? '#dfc07c' : '#9eb88c';
      ctx.beginPath();
      ctx.ellipse(256 + (i % 2 === 0 ? -24 : 24), ly, 26, 10, i % 2 === 0 ? -0.45 : 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (memory.artworkStyle === 'autumn') {
    const g = ctx.createLinearGradient(0, 44, 0, 349);
    g.addColorStop(0, '#3a1c10');
    g.addColorStop(0.6, '#9c4b22');
    g.addColorStop(1, '#e8a85a');
    ctx.fillStyle = g;
    ctx.fillRect(44, 44, size - 88, 305);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(255, 224, 165, ${0.14 + i * 0.06})`;
      ctx.beginPath();
      ctx.arc(256, 290, 140 - i * 22, Math.PI, 0);
      ctx.fill();
    }
  } else {
    const g = ctx.createLinearGradient(0, 44, 0, 349);
    g.addColorStop(0, '#2a1522');
    g.addColorStop(1, '#784158');
    ctx.fillStyle = g;
    ctx.fillRect(44, 44, size - 88, 305);
    ctx.strokeStyle = '#f5d999';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(256, 195, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 195, 52, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Gold foil border around cover art
  ctx.strokeStyle = memory.accentColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(44, 44, size - 88, 305);

  // Editorial album sleeve typography
  ctx.fillStyle = memory.accentColor;
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(memory.trackNumber, 46, 392);

  ctx.fillStyle = '#f6ecdc';
  ctx.font = '500 34px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(memory.title, 46, 434);

  ctx.fillStyle = 'rgba(246, 236, 220, 0.62)';
  ctx.font = 'italic 20px "Newsreader", Georgia, serif';
  ctx.fillText(memory.date, 46, 468);

  // Subtle vintage paper edge wear
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.14)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Romantic heirloom keepsake photograph rendered inside the left/right heart locket bezels.
 * Only the designated portal photo displays the subtle "CLICK TO ENTER" cue.
 */
export function createLocketPhotoTexture(photo: LocketPhoto, isPortal = false): THREE.CanvasTexture {
  const size = 768;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;

  const drawPlaceholder = () => {
    ctx.save();
    ctx.scale(size / 512, size / 512);
    if (photo.theme === 'golden-hour') {
      const sky = ctx.createLinearGradient(0, 0, 0, size);
      sky.addColorStop(0, '#3a221d');
      sky.addColorStop(0.45, '#b6693a');
      sky.addColorStop(0.75, '#f0be74');
      sky.addColorStop(1, '#3d251b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, size, size);

      // Warm glowing sun behind silhouettes
      const sun = ctx.createRadialGradient(256, 248, 12, 256, 248, 145);
      sun.addColorStop(0, 'rgba(255, 245, 212, 0.95)');
      sun.addColorStop(0.45, 'rgba(246, 187, 102, 0.52)');
      sun.addColorStop(1, 'rgba(246, 187, 102, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, size, size);

      // Soft distant mountain range silhouettes
      ctx.fillStyle = '#5a2f22';
      ctx.beginPath();
      ctx.moveTo(0, 316);
      ctx.quadraticCurveTo(95, 252, 195, 294);
      ctx.quadraticCurveTo(320, 240, 435, 286);
      ctx.lineTo(512, 316);
      ctx.closePath();
      ctx.fill();

      // Shimmering lake horizon
      ctx.fillStyle = '#3a2018';
      ctx.fillRect(0, 315, size, 197);
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = `rgba(255, 224, 155, ${0.46 - i * 0.015})`;
        ctx.fillRect(184 + Math.sin(i * 1.4) * 14, 322 + i * 6.5, 144 - i * 3.8, 2.4);
      }

      // Romantic painterly golden-hour pine branches framing upper corners
      ctx.fillStyle = 'rgba(30, 16, 12, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(130, 40, 155, 118);
      ctx.quadraticCurveTo(75, 95, 0, 130);
      ctx.closePath();
      ctx.fill();

      // Painterly drifting golden bokeh dust over the horizon
      for (let b = 0; b < 18; b++) {
        const bx = 90 + ((b * 73) % 340);
        const by = 120 + ((b * 47) % 190);
        const br = 4 + (b % 4) * 3.5;
        ctx.fillStyle = `rgba(255, 236, 185, ${0.14 + (b % 3) * 0.08})`;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wooden pier silhouette & warm glowing string light
      ctx.fillStyle = '#1f120d';
      ctx.fillRect(150, 336, 212, 16);
      ctx.fillRect(172, 344, 12, 48);
      ctx.fillRect(326, 344, 12, 48);
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(140, 175);
      ctx.quadraticCurveTo(256, 215, 372, 172);
      ctx.stroke();
      for (let l = 0; l < 7; l++) {
        const t = l / 6;
        const lx = 140 + t * 232;
        const ly = 175 + Math.sin(t * Math.PI) * 24;
        ctx.fillStyle = '#fff0be';
        ctx.beginPath();
        ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, size);
      sky.addColorStop(0, '#12182b');
      sky.addColorStop(0.55, '#2b2538');
      sky.addColorStop(1, '#1d1414');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, size, size);

      // Warm glowing paper lanterns floating across dusk sky
      const lanterns: Array<[number, number, number]> = [
        [156, 178, 22],
        [256, 146, 28],
        [356, 192, 20],
        [212, 232, 16],
        [314, 246, 15],
      ];
      for (const [lx, ly, lr] of lanterns) {
        const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr * 3.2);
        glow.addColorStop(0, 'rgba(255, 236, 175, 0.95)');
        glow.addColorStop(0.35, 'rgba(240, 154, 72, 0.45)');
        glow.addColorStop(1, 'rgba(240, 154, 72, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, ly, lr * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffe9b2';
        ctx.beginPath();
        ctx.roundRect(lx - lr * 0.48, ly - lr * 0.65, lr * 0.96, lr * 1.25, 6);
        ctx.fill();
      }

      // Cozy silhouetted hillside & pine trees
      ctx.fillStyle = '#140e0e';
      ctx.beginPath();
      ctx.moveTo(0, 365);
      ctx.quadraticCurveTo(256, 310, 512, 368);
      ctx.lineTo(512, 512);
      ctx.lineTo(0, 512);
      ctx.closePath();
      ctx.fill();
    }

    // Antique film vignette & warm sepia wash
    const vig = ctx.createRadialGradient(256, 256, 95, 256, 256, 280);
    vig.addColorStop(0, 'rgba(255, 235, 196, 0.04)');
    vig.addColorStop(0.72, 'rgba(42, 24, 12, 0.16)');
    vig.addColorStop(1, 'rgba(18, 10, 5, 0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, size, size);

    // Subtle handwritten caption at bottom
    ctx.fillStyle = 'rgba(252, 239, 214, 0.9)';
    ctx.font = 'italic 500 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(photo.title, 256, isPortal ? 410 : 422);
    if (isPortal) {
      ctx.font = '500 12px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(246, 216, 146, 0.88)';
      ctx.fillText('CLICK TO ENTER', 256, 438);
    }
    ctx.restore();
  };

  drawPlaceholder();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  // Optional custom image upgrade
  if (photo.imageUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const s = size;
      ctx.clearRect(0, 0, s, s);
      const scale = Math.max(s / img.width, s / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (s - w) / 2, (s - h) / 2, w, h);

      // Gentle warm locket-bezel vignette so the photo sits naturally inside the gold frame
      const vig = ctx.createRadialGradient(s / 2, s / 2, s * 0.24, s / 2, s / 2, s * 0.54);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(0.75, 'rgba(20, 12, 6, 0.14)');
      vig.addColorStop(1, 'rgba(14, 8, 4, 0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, s, s);

      if (isPortal) {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 10;
        ctx.font = '600 17px "IBM Plex Mono", monospace';
        ctx.fillStyle = 'rgba(255, 236, 186, 0.92)';
        ctx.textAlign = 'center';
        ctx.fillText('CLICK TO ENTER', s / 2, s * 0.835);
        ctx.restore();
      }
      tex.needsUpdate = true;
    };
    img.src = photo.imageUrl;
  }

  return tex;
}

/** Bold, high-contrast spine texture for thin upright vinyl records (readable from front and top) */
export function createVinylSpineTexture(memory: VinylMemory, index: number): THREE.CanvasTexture {
  const w = 128;
  const h = 768;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;

  // Rich vertical sleeve spine background
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, memory.sleeveColor);
  grad.addColorStop(0.75, '#1c120d');
  grad.addColorStop(1, '#120b08');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle embossed spine side bevels (left highlight, right shadow)
  ctx.fillStyle = 'rgba(255, 240, 210, 0.18)';
  ctx.fillRect(0, 0, 5, h);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.fillRect(w - 6, 0, 6, h);

  // Top gold foil index block (upright so 01..06 scan instantaneously)
  ctx.fillStyle = memory.accentColor;
  ctx.fillRect(0, 0, w, 92);
  ctx.fillStyle = '#1b120b';
  ctx.font = '700 48px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`0${index + 1}`, w / 2, 48);

  // Crisp gold divider below index badge
  ctx.fillStyle = 'rgba(242, 212, 143, 0.5)';
  ctx.fillRect(14, 112, w - 28, 3);

  // Bold, high-contrast record title running vertically down the spine (top-to-bottom)
  ctx.save();
  ctx.translate(w / 2, 140);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fdf6e9';
  ctx.font = '600 54px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(memory.title, 0, 2);
  ctx.restore();

  // Small gold foil diamond ornament near bottom of spine
  ctx.fillStyle = memory.accentColor;
  ctx.save();
  ctx.translate(w / 2, h - 38);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Translucent golden 5-line musical staff ribbon texture for floating sheet-music trail */
export function createMusicSheetRibbonTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Soft golden ribbon aura band
  const band = ctx.createLinearGradient(0, 0, 0, h);
  band.addColorStop(0, 'rgba(255, 224, 150, 0)');
  band.addColorStop(0.22, 'rgba(255, 218, 134, 0.14)');
  band.addColorStop(0.5, 'rgba(255, 234, 178, 0.24)');
  band.addColorStop(0.78, 'rgba(255, 218, 134, 0.14)');
  band.addColorStop(1, 'rgba(255, 224, 150, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, w, h);

  // Crisp 5 horizontal musical staff lines
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.78)';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 5; i++) {
    const y = 30 + i * 17;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Delicate measure barlines & tiny glowing note heads along the staff
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.55)';
  ctx.lineWidth = 2;
  for (const bx of [16, 256]) {
    ctx.beginPath();
    ctx.moveTo(bx, 30);
    ctx.lineTo(bx, 98);
    ctx.stroke();
  }

  // Stylized delicate eighth/quarter notations printed onto the translucent sheet trail
  ctx.fillStyle = 'rgba(255, 240, 196, 0.85)';
  ctx.strokeStyle = 'rgba(255, 240, 196, 0.82)';
  ctx.lineWidth = 2.2;
  const miniNotes: Array<[number, number]> = [
    [76, 81],
    [136, 64],
    [194, 47],
    [324, 72],
    [392, 55],
    [454, 47],
  ];
  for (const [nx, ny] of miniNotes) {
    ctx.beginPath();
    ctx.ellipse(nx, ny, 7.5, 5.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(nx + 6, ny);
    ctx.lineTo(nx + 6, ny - 32);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Smooth soft radial glow sprite texture (lightweight bloom substitute for 60fps) */
export function createGlowSpriteTexture(innerColor = '#ffd98e', outerColor = 'rgba(255,160,64,0)'): THREE.CanvasTexture {
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.32, 'rgba(255, 208, 128, 0.42)');
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ===================================================================================
 * Photoreal vinyl discs — a distinct pressing per record (colour, pattern, track layout,
 * run-out etching, printed label) + a shared circular anisotropy map for the classic
 * "bow-tie" groove highlight.
 * =================================================================================== */

export interface VinylDiscStyle {
  name: string;
  pattern: 'translucent' | 'solid' | 'marble' | 'splatter' | 'pearl';
  colors: [string, string, string];
  edge: string;
  opacity: number;
}

export const VINYL_DISC_STYLES: VinylDiscStyle[] = [
  { name: 'Honey amber', pattern: 'translucent', colors: ['#8f4610', '#e09a40', '#3f1b05'], edge: '#5e2a08', opacity: 0.97 },
  { name: 'Smoke blue', pattern: 'translucent', colors: ['#23313d', '#617d92', '#0d141a'], edge: '#18232c', opacity: 0.97 },
  { name: 'Classic black', pattern: 'solid', colors: ['#09090a', '#19191b', '#030303'], edge: '#0b0b0c', opacity: 1 },
  { name: 'Meadow marble', pattern: 'marble', colors: ['#23392a', '#e2d4a6', '#7b9b62'], edge: '#1b2c20', opacity: 1 },
  { name: 'Ember splatter', pattern: 'splatter', colors: ['#560d0b', '#e6622b', '#f3c45e'], edge: '#430a08', opacity: 1 },
  { name: 'Rose pearl', pattern: 'pearl', colors: ['#e9ddd4', '#d49fae', '#b7997d'], edge: '#cbb5a8', opacity: 1 },
];

const DISC_LABEL_RATIO = 0.344;
const DISC_RUNOUT_RATIO = 0.392;
const DISC_GROOVE_END_RATIO = 0.962;

let sharedVinylAnisoMap: THREE.DataTexture | null = null;

/** Circular tangent directions (RG) + strength (B): grooves shine, label stays matte. */
export function getVinylAnisotropyMap(): THREE.DataTexture {
  if (sharedVinylAnisoMap) return sharedVinylAnisoMap;
  const S = 512;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S - 0.5;
      const v = (y + 0.5) / S - 0.5;
      const r = Math.hypot(u, v) || 1e-5;
      const i = (y * S + x) * 4;
      data[i] = Math.round((-v / r * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((u / r * 0.5 + 0.5) * 255);
      const rr = r / 0.5;
      let strength = 0;
      if (rr > DISC_LABEL_RATIO + 0.01 && rr < 0.995) strength = rr < DISC_RUNOUT_RATIO ? 110 : 255;
      data[i + 2] = strength;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  sharedVinylAnisoMap = tex;
  return tex;
}

/** Builds colour + roughness maps for one pressing. Canvas-arc based, so it costs only a few ms. */
export function createVinylDiscMaps(
  memory: VinylMemory,
  index: number
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; style: VinylDiscStyle } {
  const S = 768;
  const c = S / 2;
  const R = c - 1;
  const style = VINYL_DISC_STYLES[index % VINYL_DISC_STYLES.length];
  const rnd = mulberry32(211 + index * 53);

  const labelR = R * DISC_LABEL_RATIO;
  const runoutR = R * DISC_RUNOUT_RATIO;
  const grooveEnd = R * DISC_GROOVE_END_RATIO;

  // Track gaps (shared by colour + roughness so they line up)
  const trackCount = 4 + (index % 3);
  const gaps: number[] = [];
  for (let k = 1; k < trackCount; k++) {
    gaps.push(runoutR + (grooveEnd - runoutR) * (k / trackCount + (rnd() - 0.5) * 0.05));
  }
  const trackShade = Array.from({ length: trackCount }, () => rnd() * 0.07);
  const trackOf = (r: number) => {
    let t = 0;
    for (const g of gaps) if (r > g) t++;
    return t;
  };

  const ring = (ctx: CanvasRenderingContext2D, r: number) => {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  /* ---------------- Colour ---------------- */
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d')!;
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.clip();

  if (style.pattern === 'translucent') {
    const g = ctx.createRadialGradient(c, c, labelR, c, c, R);
    g.addColorStop(0, style.colors[1]);
    g.addColorStop(0.55, style.colors[0]);
    g.addColorStop(1, style.colors[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    // Light passing through coloured vinyl
    ctx.globalCompositeOperation = 'screen';
    const conic = ctx.createConicGradient(rnd() * Math.PI * 2, c, c);
    for (let k = 0; k <= 8; k++) conic.addColorStop(k / 8, k % 2 ? 'rgba(255,220,170,0.12)' : 'rgba(255,220,170,0)');
    ctx.fillStyle = conic;
    ctx.fillRect(0, 0, S, S);
    ctx.globalCompositeOperation = 'source-over';
  } else if (style.pattern === 'solid') {
    const g = ctx.createRadialGradient(c, c, labelR, c, c, R);
    g.addColorStop(0, style.colors[1]);
    g.addColorStop(1, style.colors[0]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  } else {
    ctx.fillStyle = style.colors[0];
    ctx.fillRect(0, 0, S, S);

    if (style.pattern === 'marble' || style.pattern === 'pearl') {
      ctx.filter = 'blur(9px)';
      const strokes = style.pattern === 'marble' ? 30 : 18;
      for (let s = 0; s < strokes; s++) {
        ctx.strokeStyle = s % 2 ? style.colors[1] : style.colors[2];
        ctx.globalAlpha = style.pattern === 'marble' ? 0.5 + rnd() * 0.35 : 0.35;
        ctx.lineWidth = 18 + rnd() * 60;
        ctx.beginPath();
        ctx.moveTo(rnd() * S, rnd() * S);
        ctx.bezierCurveTo(rnd() * S, rnd() * S, rnd() * S, rnd() * S, rnd() * S, rnd() * S);
        ctx.stroke();
      }
      ctx.filter = 'none';
      ctx.globalAlpha = 1;
      // Fine veins
      for (let s = 0; s < 14; s++) {
        ctx.strokeStyle = s % 2 ? 'rgba(255,248,226,0.35)' : 'rgba(20,16,10,0.25)';
        ctx.lineWidth = 0.8 + rnd() * 1.6;
        ctx.beginPath();
        ctx.moveTo(rnd() * S, rnd() * S);
        ctx.bezierCurveTo(rnd() * S, rnd() * S, rnd() * S, rnd() * S, rnd() * S, rnd() * S);
        ctx.stroke();
      }
    }

    if (style.pattern === 'pearl') {
      ctx.globalCompositeOperation = 'soft-light';
      const conic = ctx.createConicGradient(rnd() * Math.PI * 2, c, c);
      const sheen = ['rgba(255,214,226,0.7)', 'rgba(255,246,222,0.7)', 'rgba(214,224,255,0.6)', 'rgba(255,226,196,0.7)'];
      for (let k = 0; k <= 12; k++) conic.addColorStop(k / 12, sheen[k % sheen.length]);
      ctx.fillStyle = conic;
      ctx.fillRect(0, 0, S, S);
      ctx.globalCompositeOperation = 'source-over';
    }

    if (style.pattern === 'splatter') {
      for (let b = 0; b < 95; b++) {
        const bx = rnd() * S;
        const by = rnd() * S;
        const br = 3 + Math.pow(rnd(), 2) * 40;
        const col = b % 3 === 0 ? style.colors[2] : style.colors[1];
        const g = ctx.createRadialGradient(bx, by, br * 0.2, bx, by, br);
        g.addColorStop(0, col);
        g.addColorStop(0.75, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let p = 0; p < 220; p++) {
        ctx.fillStyle = p % 2 ? style.colors[2] : style.colors[1];
        ctx.fillRect(rnd() * S, rnd() * S, 1.4, 1.4);
      }
    }
  }

  // Grooves: alternating micro-rings, each track pressed slightly differently
  ctx.lineWidth = 0.8;
  let ringIdx = 0;
  for (let r = runoutR; r <= grooveEnd; r += 1.05, ringIdx++) {
    if (gaps.some((g) => Math.abs(r - g) < 2.3)) {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    } else {
      const shade = trackShade[trackOf(r)];
      ctx.strokeStyle = ringIdx % 2 === 0 ? `rgba(0,0,0,${0.2 + shade})` : `rgba(255,255,255,${0.035 + shade * 0.5})`;
    }
    ring(ctx, r);
  }

  // Run-out: smooth, darker, with locked grooves + etched matrix number
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = runoutR - labelR;
  ring(ctx, (runoutR + labelR) / 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ring(ctx, labelR + 6);
  ring(ctx, runoutR - 3);

  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(rnd() * Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.font = '500 8px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`AUR-0${index + 1}-A  \u2726  ${style.name.toUpperCase()}`, 0, -(labelR + (runoutR - labelR) * 0.48) + 3);
  ctx.restore();

  // Lead-in + raised rim with a catch-light
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = R - grooveEnd;
  ring(ctx, (grooveEnd + R) / 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ring(ctx, R - 3);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ring(ctx, R - 0.5);

  // Dust and hairline scratches
  for (let d = 0; d < 55; d++) {
    const a = rnd() * Math.PI * 2;
    const rr = runoutR + rnd() * (R - runoutR);
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 0.4 + rnd() * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 0.5;
  for (let s = 0; s < 7; s++) {
    const rr = runoutR + rnd() * (grooveEnd - runoutR);
    const a0 = rnd() * Math.PI * 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(c, c, rr, a0, a0 + 0.08 + rnd() * 0.3);
    ctx.stroke();
  }

  // Printed paper label
  ctx.fillStyle = memory.labelColor;
  ctx.beginPath();
  ctx.arc(c, c, labelR, 0, Math.PI * 2);
  ctx.fill();
  for (let p = 0; p < 500; p++) {
    const a = rnd() * Math.PI * 2;
    const rr = rnd() * labelR;
    ctx.fillStyle = p % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 1.2, 1.2);
  }
  const labelShade = ctx.createRadialGradient(c, c, labelR * 0.6, c, c, labelR);
  labelShade.addColorStop(0, 'rgba(0,0,0,0)');
  labelShade.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = labelShade;
  ctx.beginPath();
  ctx.arc(c, c, labelR, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,241,206,0.8)';
  ring(ctx, labelR - 9);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(27,19,13,0.3)';
  ring(ctx, labelR - 14);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1b130d';
  ctx.font = '600 11px "IBM Plex Mono", monospace';
  ctx.fillText(memory.trackNumber, c, c - labelR * 0.5);
  ctx.font = 'italic 600 21px "Cormorant Garamond", Georgia, serif';
  const title = memory.title.length > 20 ? `${memory.title.slice(0, 19)}\u2026` : memory.title;
  ctx.fillText(title, c, c - labelR * 0.24);
  ctx.font = '500 9px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(27,19,13,0.78)';
  ctx.fillText('33\u2153 RPM \u00b7 STEREO', c, c + labelR * 0.42);
  ctx.fillText(memory.date.toUpperCase(), c, c + labelR * 0.56);

  // Spindle hole
  ctx.fillStyle = '#080605';
  ctx.beginPath();
  ctx.arc(c, c, R * 0.024, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  /* ---------------- Roughness ---------------- */
  const rcv = document.createElement('canvas');
  rcv.width = rcv.height = S;
  const rctx = rcv.getContext('2d')!;
  rctx.fillStyle = 'rgb(62,62,62)';
  rctx.fillRect(0, 0, S, S);
  rctx.lineWidth = 0.8;
  ringIdx = 0;
  for (let r = runoutR; r <= grooveEnd; r += 1.05, ringIdx++) {
    const gap = gaps.some((g) => Math.abs(r - g) < 2.3);
    rctx.strokeStyle = gap ? 'rgb(34,34,34)' : ringIdx % 2 === 0 ? 'rgb(46,46,46)' : 'rgb(96,96,96)';
    ring(rctx, r);
  }
  rctx.strokeStyle = 'rgb(38,38,38)';
  rctx.lineWidth = runoutR - labelR;
  ring(rctx, (runoutR + labelR) / 2);
  rctx.strokeStyle = 'rgb(72,72,72)';
  rctx.lineWidth = R - grooveEnd;
  ring(rctx, (grooveEnd + R) / 2);
  rctx.fillStyle = 'rgb(212,212,212)';
  rctx.beginPath();
  rctx.arc(c, c, labelR, 0, Math.PI * 2);
  rctx.fill();

  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(rcv);
  roughnessMap.anisotropy = 8;
  return { map, roughnessMap, style };
}
