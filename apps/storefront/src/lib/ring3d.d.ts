import type { Ring } from "./ring";
export type Cam = { yaw: number; pitch: number; zoom: number; ty?: number };
export type V3 = [number, number, number];
/** Where a ring sits in a photo: the middle of the finger and half its width in pixels, the ring's directions as the camera sees them (Z along the finger, Y towards the stone), and how light the photo is. */
export type Worn = { x: number; y: number; r: number; X: V3; Y: V3; Z: V3; L?: number };
export type Live = { set(r: Ring): unknown; render(c: Cam): void; wear(p: Worn, w?: number, h?: number): void; still(r: Ring, c: Cam, size?: number): string; gl: WebGL2RenderingContext };
export const Ring3D: { create(c: HTMLCanvasElement): Live | null; O: Record<string, { w: number }>; inner(size: string): number };
