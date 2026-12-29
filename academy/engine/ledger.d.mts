import type { Ledger } from "./engine.mjs";
export function inWords(l: Ledger): { key: string; bad: boolean; big: string; small: string }[];
