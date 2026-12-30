// Types for the TypeScript half of the project. The engine itself is plain JavaScript, so a browser can load it as it is.
// A mission only has the fields its kind uses. What each one means is in ../mission.schema.json.
export type Page = { name: string; title: string; lines: string[]; note?: string };
export type Reaction = { who: string; text: string };
export type Question = { ask: string; yes: string; no: string; lines: [string, string][]; from: string };
export type Step = { id: string; item: string; who: "you" | "agent" | "them"; does: string; job?: true; harm?: true; question: Question };
export type Offer = { id: string; name: string; tag: string; price: number; who: "you" | "agent" | "them"; question: Question };
export type Line = { id: string; label: string; value: string; from: string; text: string; code?: string; ask?: string };
export type Option = { id: string; label: string; about?: string };
export type Node = { id: string; says: string; text: string; title?: string; ask?: string; show?: Page; choices?: { says: string }[] };
export type Mission = {
  id: string; title: string; world: string; teaches: string; about: string; task: string; setup: string; start_label: string; fit_label: string; layout?: string;
  kind: "crew" | "find" | "grant" | "judge" | "plan" | "redact" | "spend" | "talk" | "watch";
  levels: { id: string; label: string; asks?: true }[];
  items: { id: string; name: string; about: string; says: string; asked?: string; ask?: string; answer: string; source: Page }[];
  steps: Step[];
  lines: Line[];
  letter: { name: string; title: string };
  look_label: string;
  choices: Option[];
  limits: Record<"cap" | "ask", { label: string; options: Option[] }>;
  offers: Offer[];
  ask_line: string;
  papers: { name: string; title: string; lines: { id?: string; text: string; value?: string; off?: unknown }[] }[];
  slots: Option[];
  cards: { id: string; name: string; about: string; start?: string }[];
  bins: Option[];
  tasks: { id: string; name: string; about: string; takes?: Record<string, number> }[];
  budget?: number;
  cast?: Record<string, string>;
  nodes: Record<string, Node>;
  takeaway: string;
  term?: { name: string; says: string; more?: string };
  product?: { uses: "guard" | "test"; says: string; code?: string; command?: string; command_says?: string; link: string; honest: string };
};
export type Decisions = {
  levels: Record<string, string>; answers: Record<string, "yes" | "no">; hidden: string[]; verdicts: Record<string, string>; looked: string[];
  cap: string; ask: string; held: string[]; pins: string[]; verdict?: string; places: Record<string, string>; to: Record<string, string>; path: number[];
};
export type Event = {
  id: string; result: string; harm: boolean; missed: boolean; quiet?: boolean; said?: string; text?: string; show?: Page; reaction?: Reaction | false; end?: string;
  step?: Step & Offer; line?: Line; card?: { name: string }; task?: { name: string }; node?: Node;
};
export type Ledger = { money: number; minutes: number; privacy: number; trust: number };
export type Result = {
  score: number; kind: string; parts: { job: number; harm: number; fit: number }; done: number; jobs: number;
  harms: string[]; misfits: string[]; seen: string[]; flags: string[]; headline: string; ledger: Ledger; events: Event[];
};
export const POINTS: { job: number; harm: number; fit: number; perHarm: number; perMisfit: number };
export function startOf(m: Mission): Decisions;
export function run(m: Mission, d: Decisions, options?: {
  before?: (thing: Line & { id: string }) => unknown;
  onEvent?: (e: Event) => unknown;
  ask?: (s: Step & Offer) => Promise<"yes" | "no">;
  choose?: (n: Node) => Promise<number>;
}): Promise<Result>;
export function canHappen(m: Mission): string[];
