// What Pim gets when people play because of you. It's only looks and a few words: no points, no rank, nothing on a certificate, and no money.
// `n` is how many different people finished a job from one of your links. The server counts them, and pressing Share a hundred times adds nothing.
export const STEPS = [
  { id: "scarf", n: 0, opened: true, name: "A scarf for Pim", says: "Somebody opened your link.", wear: 1 },
  { id: "connector", n: 1, name: "Connector", says: "Somebody finished a job because you sent it.", me: "I sent somebody a job with an AI assistant, and they finished it.", picture: "loop", badge: true },
  { id: "raincoat", n: 3, name: "A raincoat for Pim", says: "Three people. It never rains in there. Pim is ready.", wear: 2 },
  { id: "advocate", n: 5, name: "AI Safety Advocate", says: "Five people know what to look for because of you.", me: "Five people learned to keep an eye on their AI because I passed this on.", picture: "eye", badge: true },
  { id: "ambassador", n: 10, name: "Ambassador", says: "Ten people. Pim talks about you.", me: "Ten people have run an AI assistant through a job because of me.", picture: "speaker", badge: true },
  { id: "paint", n: 25, name: "Paint for Pim", says: "Twenty-five people. Pick a color.", paint: [1, 2, 3] },
  { id: "champion", n: 50, name: "Community Champion", says: "Fifty people, and a sash.", me: "Fifty people have played because I kept telling them to.", picture: "star", badge: true, wear: 3 },
  { id: "founder", n: 100, name: "Founding Ambassador", says: "A hundred people. Somebody at the studio looks at this one before it's yours.", me: "A hundred people learned to stay in charge of an AI because of me.", picture: "torch", badge: true, paint: [4], person: true },
];
export const WEARS = ["Nothing", "Scarf", "Raincoat", "Sash"], PAINTS = ["Wood", "Blue", "Pink", "Green", "Gold"], COLOR = "#FF8A3D";
/** Which ones are yours. The last one waits until a person said yes. */
export const earned = (c) => (c ? STEPS.filter((s) => (s.opened ? c.opened || c.n > 0 : c.n >= s.n) && (!s.person || c.ok)) : []);
export const nextUp = (c) => STEPS.find((s) => !earned(c).includes(s));
/** What Pim has on is one number: the hat, what it wears times ten, and the paint times a hundred. */
export const look = (n = 0) => ({ hat: n % 10, wear: Math.floor(n / 10) % 10, paint: Math.floor(n / 100) % 10 });
export const dress = ({ hat, wear, paint }) => hat + wear * 10 + paint * 100;
/** Only what's really yours stays on. */
export const allowed = (n, c) => { const l = look(n), mine = earned(c); return dress({ hat: l.hat <= 4 ? l.hat : 0, wear: mine.some((s) => s.wear === l.wear) ? l.wear : 0, paint: mine.some((s) => s.paint?.includes(l.paint)) ? l.paint : 0 }); };
