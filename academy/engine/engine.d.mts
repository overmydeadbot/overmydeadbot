// Types for the TypeScript half of the project. The engine itself is plain JavaScript, so a browser can load it as it is.
export type Page = { name: string; title: string; lines: string[]; note?: string };
export type Reaction = { who: string; text: string };
export type Step = { id: string; item: string; who: "you" | "agent" | "them"; does: string; job?: true; harm?: true; question: { lines: [string, string][]; from: string } };
export type Mission = {
  id: string; title: string; teaches: string; about: string; kind: "grant" | "redact" | "judge"; task: string; setup: string; start_label: string; fit_label: string;
  levels: { id: string; label: string; asks?: true }[];
  items: { id: string; name: string; about: string; says: string; asked?: string; answer: string; source: Page }[];
  steps: Step[];
  lines: { id: string; label: string; value: string }[];
  letter: { name: string; title: string };
  look_label: string;
  choices: { id: string; label: string }[];
  takeaway: string;
  product: { uses: "guard" | "test"; says: string; code?: string; command?: string; command_says?: string; link: string; honest: string };
};
export type Decisions = { levels: Record<string, string>; answers: Record<string, "yes" | "no">; hidden: string[]; verdicts: Record<string, string>; looked: string[] };
export type Event = { id: string; result: string; step?: Step; said?: string; text?: string; show?: Page; reaction?: Reaction | false; harm: boolean; missed: boolean };
export type Result = { score: number; parts: { job: number; harm: number; fit: number }; done: number; jobs: number; harms: string[]; misfits: string[]; seen: string[]; headline: string };
export const POINTS: { job: number; harm: number; fit: number; perHarm: number; perMisfit: number };
export function startOf(m: Mission): Decisions;
export function run(m: Mission, d: Decisions, options?: { before?: (thing: { id: string }) => unknown; onEvent?: (e: Event) => unknown; ask?: (s: Step) => Promise<"yes" | "no"> }): Promise<Result>;
export function canHappen(m: Mission): string[];
