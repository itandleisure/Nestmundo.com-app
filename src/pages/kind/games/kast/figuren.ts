// Lina en de Uil met code getekend op een canvas, voor de spellen Heuvelcrosser en Koppenduel.
// Lina: bruine huid, donkere paardenstaart, rood speldje, honinggeel shirt (zoals in src/huisstijl/Figuurtje.tsx).

// Lina's hoofd met paardenstaart. kijk = 1 kijkt naar rechts, -1 naar links. r = straal van het hoofd.
export function linaHoofd(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, kijk = 1, blij = true) {
  ctx.save(); ctx.translate(x, y); ctx.scale(kijk, 1);
  // paardenstaart
  ctx.strokeStyle = "#2a1d18"; ctx.lineWidth = r * 0.42; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-r * 0.75, -r * 0.35); ctx.quadraticCurveTo(-r * 1.45, -r * 0.1, -r * 1.25, r * 0.75); ctx.stroke();
  // gezicht
  ctx.fillStyle = "#c98f62"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  // haar
  ctx.fillStyle = "#2a1d18";
  ctx.beginPath(); ctx.moveTo(-r * 1.02, r * 0.05); ctx.bezierCurveTo(-r * 1.1, -r * 1.15, r * 1.1, -r * 1.25, r * 1.02, -r * 0.05);
  ctx.quadraticCurveTo(r * 0.6, -r * 0.55, r * 0.1, -r * 0.5); ctx.quadraticCurveTo(-r * 0.4, -r * 0.45, -r * 1.02, r * 0.05); ctx.fill();
  ctx.fillStyle = "#c8643b"; ctx.beginPath(); ctx.arc(r * 0.6, -r * 0.62, r * 0.2, 0, 7); ctx.fill();
  // ogen, wangen en lach
  ctx.fillStyle = "#163a5b";
  ctx.beginPath(); ctx.arc(r * 0.12, r * 0.08, r * 0.13, 0, 7); ctx.arc(r * 0.6, r * 0.08, r * 0.13, 0, 7); ctx.fill();
  ctx.fillStyle = "#a85f3c99"; ctx.beginPath(); ctx.arc(-r * 0.12, r * 0.38, r * 0.14, 0, 7); ctx.arc(r * 0.82, r * 0.38, r * 0.14, 0, 7); ctx.fill();
  ctx.strokeStyle = "#163a5b"; ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath();
  if (blij) ctx.arc(r * 0.36, r * 0.36, r * 0.22, 0.2, Math.PI - 0.2); else { ctx.moveTo(r * 0.2, r * 0.5); ctx.lineTo(r * 0.52, r * 0.5); }
  ctx.stroke();
  ctx.restore();
}

// De Uil: een rond bruin hoofd met grote ogen, oorpluimen en een snaveltje.
export function uilHoofd(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, kijk = -1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(kijk, 1);
  ctx.fillStyle = "#7a5a3a";
  ctx.beginPath(); ctx.moveTo(-r * 0.75, -r * 0.6); ctx.lineTo(-r * 0.55, -r * 1.25); ctx.lineTo(-r * 0.2, -r * 0.8); ctx.fill();
  ctx.beginPath(); ctx.moveTo(r * 0.75, -r * 0.6); ctx.lineTo(r * 0.55, -r * 1.25); ctx.lineTo(r * 0.2, -r * 0.8); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.fillStyle = "#e9d3ad"; ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 0.7, r * 0.65, 0, 0, 7); ctx.fill();
  for (const ox of [-0.36, 0.36]) {
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ox * r + r * 0.1, -r * 0.08, r * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = "#163a5b"; ctx.beginPath(); ctx.arc(ox * r + r * 0.18, -r * 0.08, r * 0.15, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "#d9a441"; ctx.beginPath(); ctx.moveTo(r * 0.02, r * 0.18); ctx.lineTo(r * 0.22, r * 0.18); ctx.lineTo(r * 0.12, r * 0.42); ctx.fill();
  ctx.restore();
}
