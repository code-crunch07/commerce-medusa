import type { Ring } from "./ring";
export type Cam = { yaw: number; pitch: number; zoom: number; ty?: number };
export type Live = { set(r: Ring): unknown; render(c: Cam): void; still(r: Ring, c: Cam, size?: number): string; gl: WebGL2RenderingContext };
export const Ring3D: { create(c: HTMLCanvasElement): Live | null; O: Record<string, { w: number }>; inner(size: string): number };
