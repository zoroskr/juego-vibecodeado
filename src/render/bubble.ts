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
