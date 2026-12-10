import * as THREE from 'three';
import type { BoardTheme } from '../i18n/translations';

export interface BoardThemePalette {
  lightHex: string;
  darkHex: string;
  lightVein: string;
  darkVein: string;
  frameHex: string;
  trimHex: number;
  roughLight: number;
  roughDark: number;
  style: 'wood' | 'marble' | 'emerald';
}

export const BOARD_PALETTES: Record<BoardTheme, BoardThemePalette> = {
  walnut: {
    lightHex: '#dfcaa6',
    darkHex: '#4f3321',
    lightVein: '#c7aa7e',
    darkVein: '#321e12',
    frameHex: '#25170e',
    trimHex: 0xc9a259,
    roughLight: 0.34,
    roughDark: 0.3,
    style: 'wood',
  },
  marble: {
    lightHex: '#eae6de',
    darkHex: '#242933',
    lightVein: '#c7c2b8',
    darkVein: '#4a5364',
    frameHex: '#171b22',
    trimHex: 0xd8b97a,
    roughLight: 0.16,
    roughDark: 0.15,
    style: 'marble',
  },
  emerald: {
    lightHex: '#ece4d0',
    darkHex: '#134235',
    lightVein: '#d0c2a4',
    darkVein: '#256c57',
    frameHex: '#0c261f',
    trimHex: 0xe0be6f,
    roughLight: 0.18,
    roughDark: 0.2,
    style: 'emerald',
  },
};

function createSquareCanvasTexture(
  baseColor: string,
  veinColor: string,
  style: 'wood' | 'marble' | 'emerald',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  if (style === 'wood') {
    ctx.strokeStyle = veinColor;
    ctx.globalAlpha = 0.24;
    for (let i = 0; i < 42; i++) {
      const y = (i / 42) * size;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        const wave = Math.sin(x * 0.025 + i * 0.6) * 5;
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else {
    // Organic marble / malachite veins
    ctx.strokeStyle = veinColor;
    for (let v = 0; v < 14; v++) {
      ctx.globalAlpha = 0.12 + (v % 3) * 0.06;
      ctx.lineWidth = 1 + (v % 4) * 0.8;
      ctx.beginPath();
      let x = (v * 37) % size;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 0; s < 10; s++) {
        x += Math.sin(v * 1.7 + s * 0.9) * 28 + 14;
        y += size / 9;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Subtle chamfer edge shading for tactile inlaid tile feel
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.09)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createBoardTextures(theme: BoardTheme, maxAnisotropy: number) {
  const palette = BOARD_PALETTES[theme];
  const lightMap = createSquareCanvasTexture(
    palette.lightHex,
    palette.lightVein,
    palette.style,
    maxAnisotropy
  );
  const darkMap = createSquareCanvasTexture(
    palette.darkHex,
    palette.darkVein,
    palette.style,
    maxAnisotropy
  );
  const frameMap = createSquareCanvasTexture(
    palette.frameHex,
    palette.darkVein,
    palette.style === 'wood' ? 'wood' : 'marble',
    maxAnisotropy
  );

  return { lightMap, darkMap, frameMap, palette };
}

export function createCoordinateLabelTexture(
  label: string,
  color = '#d9bc82',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = color;
  ctx.font = '600 62px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
