import type { Mission } from "./engine.mjs";
export function varies(m: Mission): boolean;
export function resolve(m: Mission, how?: { seed?: number; flags?: Record<string, boolean> }): Mission;
