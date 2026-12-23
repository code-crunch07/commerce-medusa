import type { Hand } from "./try-on";

export type Finder = { photo(c: HTMLCanvasElement): Hand | null; video(c: HTMLCanvasElement, ms: number): Hand | null };
/** Finds a hand in a picture, on the customer's own device. Null when it is not available: the customer then places the ring. */
export const handFinder = async (): Promise<Finder | null> => null;
