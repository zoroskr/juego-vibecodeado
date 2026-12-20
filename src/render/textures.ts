import { DynamicTexture, Texture, type Scene } from "@babylonjs/core";

/**
 * Texturas dibujadas por código (canvas 2D): empapelados, pisos de madera, azulejos, ladrillos,
 * tejas, pasto. Todas son "tileables" y se repiten con `uScale` / `vScale`.
 */

export type WallpaperStyle = "plain" | "stripes" | "dots" | "diamonds" | "tiles";
export type FloorStyle = "wood" | "tiles" | "carpet";

const SIZE = 256;

function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (c: number): number => Math.max(0, Math.min(255, Math.round(c + amount * 255)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

/** Pseudoaleatorio determinístico para que las texturas sean siempre iguales. */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function noise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  seed: number,
): void {
  const rand = rng(seed);
  for (let i = 0; i < (w * h) / 40; i++) {
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }
}

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export class TextureFactory {
  private readonly cache = new Map<string, DynamicTexture>();

  constructor(private readonly scene: Scene) {}

  private make(key: string, w: number, h: number, paint: Painter): DynamicTexture {
    let tex = this.cache.get(key);
    if (tex) return tex;
    tex = new DynamicTexture(`tex-${key}`, { width: w, height: h }, this.scene, true);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    paint(ctx, w, h);
    tex.update(true);
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;
    tex.anisotropicFilteringLevel = 8;
    this.cache.set(key, tex);
    return tex;
  }

  /** Empapelado de 1 m × 1 m. */
  wallpaper(style: WallpaperStyle, base: string): DynamicTexture {
    return this.make(`wall-${style}-${base}`, SIZE, SIZE, (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      noise(ctx, w, h, 0.025, 7);
      switch (style) {
        case "stripes": {
          ctx.fillStyle = shade(base, -0.06);
          for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 26, h);
          ctx.fillStyle = shade(base, 0.08);
          for (let x = 40; x < w; x += 64) ctx.fillRect(x, 0, 4, h);
          break;
        }
        case "dots": {
          ctx.fillStyle = shade(base, 0.12);
          for (let y = 0; y < h; y += 64) {
            for (let x = 0; x < w; x += 64) {
              const ox = (y / 64) % 2 === 0 ? 0 : 32;
              flower(ctx, x + ox + 16, y + 16, 9, shade(base, 0.12), shade(base, -0.1));
            }
          }
          break;
        }
        case "diamonds": {
          ctx.strokeStyle = shade(base, -0.08);
          ctx.lineWidth = 3;
          for (let i = -w; i < w * 2; i += 64) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i + h, h);
            ctx.moveTo(i, h);
            ctx.lineTo(i + h, 0);
            ctx.stroke();
          }
          break;
        }
        case "tiles": {
          const t = 64;
          for (let y = 0; y < h; y += t) {
            for (let x = 0; x < w; x += t) {
              const g = ctx.createLinearGradient(x, y, x + t, y + t);
              g.addColorStop(0, shade(base, 0.08));
              g.addColorStop(1, shade(base, -0.04));
              ctx.fillStyle = g;
              ctx.fillRect(x + 2, y + 2, t - 4, t - 4);
            }
          }
          ctx.fillStyle = shade(base, -0.2);
          for (let i = 0; i < w; i += t) {
            ctx.fillRect(i, 0, 3, h);
            ctx.fillRect(0, i, w, 3);
          }
          break;
        }
        case "plain":
          break;
      }
    });
  }

  /** Piso de 2 m × 2 m. */
  floor(style: FloorStyle, base: string): DynamicTexture {
    return this.make(`floor-${style}-${base}`, SIZE * 2, SIZE * 2, (ctx, w, h) => {
      const rand = rng(base.length * 31 + style.length);
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      if (style === "wood") {
        const plank = 64;
        for (let y = 0; y < h; y += plank) {
          let x = -Math.floor(rand() * 200);
          while (x < w) {
            const len = 180 + rand() * 200;
            ctx.fillStyle = shade(base, (rand() - 0.5) * 0.12);
            ctx.fillRect(x, y, len, plank);
            // vetas
            ctx.strokeStyle = shade(base, -0.06);
            ctx.lineWidth = 1.5;
            for (let k = 0; k < 3; k++) {
              const yy = y + 10 + rand() * (plank - 20);
              ctx.beginPath();
              ctx.moveTo(x + 6, yy);
              ctx.bezierCurveTo(x + len * 0.3, yy + 4, x + len * 0.6, yy - 4, x + len - 6, yy);
              ctx.stroke();
            }
            ctx.fillStyle = shade(base, -0.22);
            ctx.fillRect(x + len - 2, y, 3, plank);
            x += len;
          }
          ctx.fillStyle = shade(base, -0.25);
          ctx.fillRect(0, y + plank - 3, w, 3);
        }
      } else if (style === "tiles") {
        const t = 128;
        for (let y = 0; y < h; y += t) {
          for (let x = 0; x < w; x += t) {
            const dark = (x / t + y / t) % 2 === 0;
            ctx.fillStyle = dark ? shade(base, -0.12) : shade(base, 0.06);
            ctx.fillRect(x, y, t, t);
          }
        }
        ctx.fillStyle = shade(base, -0.3);
        for (let i = 0; i < w; i += t) {
          ctx.fillRect(i, 0, 3, h);
          ctx.fillRect(0, i, w, 3);
        }
      } else {
        noise(ctx, w, h, 0.05, 3);
      }
    });
  }

  bricks(base: string): DynamicTexture {
    return this.make(`bricks-${base}`, SIZE, SIZE, (ctx, w, h) => {
      const rand = rng(11);
      ctx.fillStyle = "#d9cbb5";
      ctx.fillRect(0, 0, w, h);
      const bh = 32;
      const bw = 64;
      for (let row = 0; row < h / bh; row++) {
        const off = row % 2 === 0 ? 0 : bw / 2;
        for (let x = -bw; x < w + bw; x += bw) {
          ctx.fillStyle = shade(base, (rand() - 0.5) * 0.14);
          ctx.beginPath();
          ctx.roundRect(x + off + 3, row * bh + 3, bw - 6, bh - 6, 4);
          ctx.fill();
        }
      }
    });
  }

  shingles(base: string): DynamicTexture {
    return this.make(`shingles-${base}`, SIZE, SIZE, (ctx, w, h) => {
      const rand = rng(5);
      ctx.fillStyle = shade(base, -0.25);
      ctx.fillRect(0, 0, w, h);
      const sh = 32;
      const sw = 42.67;
      for (let row = 0; row < h / sh; row++) {
        const off = row % 2 === 0 ? 0 : sw / 2;
        for (let x = -sw; x < w + sw; x += sw) {
          ctx.fillStyle = shade(base, (rand() - 0.5) * 0.1);
          ctx.beginPath();
          ctx.roundRect(x + off + 1.5, row * sh, sw - 3, sh - 3, [0, 0, 14, 14]);
          ctx.fill();
        }
      }
    });
  }

  grass(): DynamicTexture {
    return this.make("grass", SIZE, SIZE, (ctx, w, h) => {
      const rand = rng(9);
      ctx.fillStyle = "#79b85a";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rand() > 0.5 ? "#6aa94c" : "#8cc96a";
        const x = rand() * w;
        const y = rand() * h;
        ctx.fillRect(x, y, 2, 5);
      }
    });
  }

  paving(base: string): DynamicTexture {
    return this.make(`paving-${base}`, SIZE, SIZE, (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      noise(ctx, w, h, 0.05, 13);
      ctx.fillStyle = shade(base, -0.15);
      ctx.fillRect(0, 0, 3, h);
      ctx.fillRect(0, 0, w, 3);
    });
  }

  /** Cielo con degradé y nubes, para el fondo. */
  sky(): DynamicTexture {
    return this.make("sky", 1024, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#5aa7e6");
      g.addColorStop(0.65, "#a8d6f5");
      g.addColorStop(1, "#fbe7c4");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const rand = rng(21);
      for (let c = 0; c < 9; c++) {
        const cx = rand() * w;
        const cy = 40 + rand() * h * 0.45;
        const s = 0.6 + rand() * 0.8;
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        for (let k = 0; k < 6; k++) {
          ctx.beginPath();
          ctx.ellipse(cx + (k - 3) * 22 * s, cy - Math.sin(k) * 10 * s, 30 * s, 20 * s, 0, 0, 7);
          ctx.fill();
        }
      }
      // colinas lejanas
      for (const [color, base, amp] of [
        ["#9cc79a", 0.8, 30],
        ["#86b884", 0.86, 22],
      ] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 16) {
          ctx.lineTo(x, h * base - Math.sin(x / 90 + amp) * amp - Math.sin(x / 37) * 6);
        }
        ctx.lineTo(w, h);
        ctx.fill();
      }
    });
  }
}

function flower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  petal: string,
  center: string,
): void {
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
}
