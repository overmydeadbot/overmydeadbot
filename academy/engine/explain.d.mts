import type { Mission, Result } from "./engine.mjs";
export type Note = { text: string; id: string; minus?: number };
export function explain(m: Mission, r: Result): { key: string; name: string; got: number; max: number; says?: string; notes: Note[] }[];
export function inShort(m: Mission, r: Result): string;
export function label(m: Mission, id: string): string;
