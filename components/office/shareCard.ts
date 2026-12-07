"use client";

// Draws the share card: the office picture with a glass band of today's numbers, 1200×630
// (the size WhatsApp, Facebook and LinkedIn previews use).

export async function composeShareCard(src: HTMLCanvasElement, headline: string, stats: { label: string; value: string }[], footer: string): Promise<Blob | null> {
  const W = 1200;
  const H = 630;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) return null;
  // office picture, cover-fit
  const s = Math.max(W / src.width, H / src.height);
  const dw = src.width * s;
  const dh = src.height * s;
  g.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  // darken the bottom for the text
  const grad = g.createLinearGradient(0, H * 0.45, 0, H);
  grad.addColorStop(0, "rgba(2,6,23,0)");
  grad.addColorStop(1, "rgba(2,6,23,0.85)");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const font = (w: number, px: number) => `${w} ${px}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  // brand chip
  g.fillStyle = "rgba(15,23,42,0.6)";
  roundRect(g, 32, 28, 220, 48, 24);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = font(800, 24);
  g.fillText("OfficeVerse", 56, 60);
  // headline
  g.font = font(800, 44);
  g.fillText(headline, 48, H - 170);
  // stats
  const bw = (W - 96 - (stats.length - 1) * 16) / Math.max(1, stats.length);
  stats.forEach((st, i) => {
    const x = 48 + i * (bw + 16);
    const y = H - 140;
    g.fillStyle = "rgba(255,255,255,0.14)";
    roundRect(g, x, y, bw, 92, 20);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.3)";
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = "#93c5fd";
    g.font = font(700, 16);
    g.fillText(st.label.toUpperCase(), x + 22, y + 32);
    g.fillStyle = "#ffffff";
    g.font = font(800, 36);
    g.fillText(st.value, x + 22, y + 74);
  });
  g.fillStyle = "rgba(226,232,240,0.85)";
  g.font = font(500, 16);
  g.fillText(footer, 48, H - 22);
  return new Promise((r) => c.toBlob((b) => r(b), "image/png"));
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Opens the phone/tablet share sheet when it can take a picture, else downloads it. */
export async function shareOrDownload(blob: Blob, name: string): Promise<"shared" | "saved"> {
  const file = new File([blob], name, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "OfficeVerse" });
      return "shared";
    } catch {}
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "saved";
}
