import type { V3, Worn } from "./ring3d";

/* Works out how a ring sits on a finger. Directions are as the camera sees them: x to the right, y up, z towards the camera. */
type Point = { x: number; y: number; z: number };
/** A hand found in a picture: 21 points across the picture (0 to 1) and the same points in metres. */
export type Hand = { at: Point[]; real: Point[]; right: boolean };
/** What the customer changed by hand: moved (in parts of the picture's width), size, turned around the finger, and leaned, in degrees. */
export type Nudge = { dx: number; dy: number; size: number; turn: number; lean: number };
export const STILL: Nudge = { dx: 0, dy: 0, size: 1, turn: 0, lean: 0 };
export const FINGERS = ["Index", "Middle", "Ring", "Little"];
/** Knuckle of each finger, and how wide the finger is for the length of its first bone. */
const BONE: [number, number][] = [[5, 0.45], [9, 0.42], [13, 0.44], [17, 0.46]];

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const spin = (v: V3, k: V3, deg: number): V3 => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };

/** Without a hand the ring waits in the middle, on a finger that points up, for the customer to place it. */
export function wornAt(hand: Hand | null, finger: number, n: Nudge, w: number, h: number): Worn {
  let x = w / 2, y = h / 2, r = Math.min(w, h) * 0.055, Z: V3 = [0, 1, 0], Y: V3 = [0, 0, 1];
  if (hand) {
    const [k, wide] = BONE[finger], a = hand.at[k], b = hand.at[k + 1], p = hand.real[k], q = hand.real[k + 1], dx = (b.x - a.x) * w, dy = (a.y - b.y) * h, flat = Math.hypot(dx, dy) || 1;
    // The picture says where the finger points, the measured hand how far it leans towards the camera.
    const real = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) || 1, away = Math.max(-0.92, Math.min(0.92, (p.z - q.z) / real)), across = Math.sqrt(1 - away * away);
    Z = [(dx / flat) * across, (dy / flat) * across, away];
    const i = hand.real[5], l = hand.real[17], row: V3 = [l.x - i.x, i.y - l.y, (i.z - l.z) * 0.6]; // Depth is a guess, and it tends to guess too much.
    Y = unit(hand.right ? cross(row, Z) : cross(Z, row));
    r = ((flat / across) * wide) / 2; x = (a.x + (b.x - a.x) * 0.58) * w; y = (a.y + (b.y - a.y) * 0.58) * h;
  }
  Z = spin(Z, [0, 0, 1], -n.lean); Y = spin(spin(Y, [0, 0, 1], -n.lean), Z, n.turn);
  return { x: x + n.dx * w, y: y + n.dy * w, r: r * n.size, X: cross(Y, Z), Y, Z };
}
const mix = (a: Point[], b: Point[], k: number) => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * k, y: p.y + (b[i].y - p.y) * k, z: p.z + (b[i].z - p.z) * k }));
/** The hand part of the way from one moment to the next. */
export const between = (a: Hand | null, b: Hand | null, k: number): Hand | null => (!a || !b ? (k < 0.5 ? a : b) : a.right !== b.right ? b : { at: mix(a.at, b.at, k), real: mix(a.real, b.real, k), right: b.right });
/** Calms the shaking between camera pictures: small moves are smoothed a lot, quick ones hardly. */
export function calmer(old: Hand | null, now: Hand): Hand {
  if (!old || old.right !== now.right) return now;
  const far = Math.hypot(now.at[9].x - old.at[9].x, now.at[9].y - old.at[9].y), k = Math.min(1, 0.35 + far * 30); return { at: mix(old.at, now.at, k), real: mix(old.real, now.real, k * 0.7), right: now.right };
}
/** How light the picture is around the ring, so the ring is neither too bright nor too dark in it. */
export function lightAt(small: CanvasRenderingContext2D, pic: HTMLCanvasElement, p: Worn): number {
  const s = p.r * 4; small.clearRect(0, 0, 12, 12); small.drawImage(pic, p.x - s / 2, p.y - s / 2, s, s, 0, 0, 12, 12); const { data } = small.getImageData(0, 0, 12, 12); let sum = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; n++; }
  return n ? Math.max(0.45, Math.min(1.05, 0.42 + (sum / n / 255) * 1.05)) : 1;
}
