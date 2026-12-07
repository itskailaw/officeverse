// The zoomed-out city map: where today's parcels go. Hubs sit around the campus and parcel
// arcs fly out from the warehouse dock. Pure, unit-tested.

export interface Hub {
  id: string;
  label: string;
  emoji: string;
  x: number;
  z: number;
  color: string;
}

/** Hubs placed on a ring around the campus centre. */
export function cityHubs(cx: number, cz: number): Hub[] {
  const ring = (deg: number, r: number) => ({ x: +(cx + Math.cos((deg * Math.PI) / 180) * r).toFixed(1), z: +(cz + Math.sin((deg * Math.PI) / 180) * r).toFixed(1) });
  return [
    { id: "spx", label: "Shopee Xpress hub", emoji: "🟠", color: "#ee4d2d", ...ring(-60, 46) },
    { id: "lex", label: "Lazada LEX hub", emoji: "🔵", color: "#1a5cff", ...ring(-130, 50) },
    { id: "artides", label: "Artides workshop", emoji: "🪚", color: "#b45309", ...ring(40, 44) },
    { id: "amare", label: "Amare clients · KL", emoji: "🌐", color: "#7c3aed", ...ring(105, 48) },
  ];
}

/** Point on a parcel's flight from a to b (t 0..1), arcing up to `h` in the middle. */
export function arcPoint(a: { x: number; z: number }, b: { x: number; z: number }, t: number, h: number): [number, number, number] {
  return [a.x + (b.x - a.x) * t, 4 * h * t * (1 - t), a.z + (b.z - a.z) * t];
}

/** How many parcel dots to fly on each route (a few for any traffic, more when busy). */
export function dotsFor(count: number): number {
  if (count <= 0) return 0;
  return Math.min(8, 1 + Math.floor(Math.log2(1 + count)));
}
