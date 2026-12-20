/**
 * Personajes como sprites 2D dibujados a mano en un canvas (placeholder del prototipo).
 * Cada función dibuja mirando a la derecha; el render los espeja según `facing`.
 */

export const SPRITE_W = 256;
export const SPRITE_H = 384;

function makeCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = SPRITE_W;
  canvas.height = SPRITE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No hay canvas 2D");
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1d1d1d";
  return { canvas, ctx };
}

function blob(ctx: CanvasRenderingContext2D, fill: string, draw: () => void): void {
  ctx.beginPath();
  draw();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
): void {
  blob(ctx, fill, () => {
    ctx.roundRect(x, y, w, h, r);
  });
}

function eye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  blob(ctx, "#ffffff", () => {
    ctx.ellipse(x, y, r, r * 1.2, 0, 0, Math.PI * 2);
  });
  ctx.beginPath();
  ctx.arc(x + r * 0.35, y + 2, r * 0.5, 0, Math.PI * 2);
  ctx.fillStyle = "#1d1d1d";
  ctx.fill();
}

/** El pibe: gorra al revés, remera roja, jean y zapatillas. */
export function drawKid(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas();
  // Piernas
  roundRect(ctx, 92, 250, 30, 95, 12, "#3b5b92");
  roundRect(ctx, 134, 250, 30, 95, 12, "#3b5b92");
  // Zapatillas
  roundRect(ctx, 84, 334, 50, 28, 12, "#f2f2f2");
  roundRect(ctx, 128, 334, 54, 28, 12, "#f2f2f2");
  // Brazos
  roundRect(ctx, 66, 172, 28, 86, 14, "#f0b98d");
  roundRect(ctx, 164, 172, 28, 86, 14, "#f0b98d");
  // Remera
  roundRect(ctx, 74, 160, 110, 104, 26, "#d8433a");
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 44px sans-serif";
  ctx.fillText("10", 104, 230);
  // Cabeza
  blob(ctx, "#f0b98d", () => {
    ctx.ellipse(130, 104, 62, 64, 0, 0, Math.PI * 2);
  });
  // Pelo
  blob(ctx, "#5a3a22", () => {
    ctx.ellipse(116, 66, 56, 26, -0.2, Math.PI, Math.PI * 2.05);
  });
  // Gorra al revés
  blob(ctx, "#2f9e5b", () => {
    ctx.ellipse(128, 52, 60, 30, 0, Math.PI, Math.PI * 2);
  });
  roundRect(ctx, 46, 44, 40, 16, 8, "#2f9e5b");
  // Cara
  eye(ctx, 140, 100, 13);
  eye(ctx, 176, 100, 13);
  ctx.beginPath();
  ctx.arc(162, 132, 20, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Pecas
  ctx.fillStyle = "#c97a55";
  for (const [x, y] of [
    [128, 122],
    [138, 128],
    [184, 124],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

/** El vecino: pelado, bigotudo, musculosa y pantuflas. `angry` lo pone rojo de bronca. */
export function drawNeighbour(angry: boolean): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas();
  const skin = angry ? "#e0705a" : "#e9b48f";
  // Piernas y pantuflas
  roundRect(ctx, 88, 262, 36, 86, 12, "#6b6f78");
  roundRect(ctx, 134, 262, 36, 86, 12, "#6b6f78");
  roundRect(ctx, 76, 340, 58, 26, 12, "#7d4fa3");
  roundRect(ctx, 128, 340, 62, 26, 12, "#7d4fa3");
  // Brazos
  roundRect(ctx, 52, 156, 32, 100, 16, skin);
  roundRect(ctx, 176, 156, 32, 100, 16, skin);
  // Panza con musculosa
  blob(ctx, "#f4f1e6", () => {
    ctx.ellipse(130, 216, 66, 72, 0, 0, Math.PI * 2);
  });
  ctx.strokeStyle = "#c8c2ae";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(100, 160);
  ctx.lineTo(108, 200);
  ctx.moveTo(160, 160);
  ctx.lineTo(152, 200);
  ctx.stroke();
  ctx.strokeStyle = "#1d1d1d";
  ctx.lineWidth = 7;
  // Cabeza pelada
  blob(ctx, skin, () => {
    ctx.ellipse(132, 96, 58, 62, 0, 0, Math.PI * 2);
  });
  // Pelito a los costados
  blob(ctx, "#8d8d8d", () => {
    ctx.ellipse(80, 104, 12, 24, 0, 0, Math.PI * 2);
  });
  // Cejas
  ctx.beginPath();
  if (angry) {
    ctx.moveTo(126, 72);
    ctx.lineTo(152, 84);
    ctx.moveTo(190, 72);
    ctx.lineTo(166, 84);
  } else {
    ctx.moveTo(128, 78);
    ctx.lineTo(152, 76);
    ctx.moveTo(166, 76);
    ctx.lineTo(188, 78);
  }
  ctx.stroke();
  eye(ctx, 142, 96, 11);
  eye(ctx, 176, 96, 11);
  // Nariz
  blob(ctx, skin, () => {
    ctx.ellipse(172, 116, 16, 13, 0, 0, Math.PI * 2);
  });
  // Bigote
  blob(ctx, "#4a4a4a", () => {
    ctx.ellipse(164, 134, 32, 11, 0, 0, Math.PI * 2);
  });
  // Boca
  ctx.beginPath();
  if (angry) ctx.arc(162, 160, 12, 1.1 * Math.PI, 1.9 * Math.PI);
  else ctx.arc(162, 146, 10, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  return canvas;
}

/** Globito de texto o símbolo ("!" o "?") que va arriba de la cabeza. */
export function drawBubble(canvas: HTMLCanvasElement, text: string, alarm: boolean): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (text === "") return;
  ctx.font = "bold 40px sans-serif";
  const width = Math.min(canvas.width - 12, ctx.measureText(text).width + 40);
  const x = (canvas.width - width) / 2;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#1d1d1d";
  ctx.fillStyle = alarm ? "#ffe04d" : "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x, 6, width, 64, 24);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - 14, 68);
  ctx.lineTo(canvas.width / 2, 92);
  ctx.lineTo(canvas.width / 2 + 14, 68);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1d1d1d";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, 39, width - 24);
}
