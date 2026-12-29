// The words that go with something you're proud of. Everything here is about what you really did: if it isn't in the result, it isn't in the words.
// `a` is an achievement, the same one the picture is drawn from:
//   kind     mission, town, certificate, medal, boss, night, workshop, match or community
//   title    what it's called        line    the funny line        lesson   what the job teaches
//   score    out of 100              result  perfect, almost, part, stuck, harm or both
//   and whatever that kind needs: medal, boss, cert, n, jobs, place, theirs, daily

export const TONES = [
  { id: "proud", name: "Proud", says: "You did something. Say so." },
  { id: "professional", name: "Professional", says: "For people you work with." },
  { id: "funny", name: "Funny", says: "It's a shed. Lean into it." },
  { id: "competitive", name: "Competitive", says: "For somebody who won't let it go." },
  { id: "humble", name: "Laughing at myself", says: "It went how it went." },
  { id: "lesson", name: "What I learned", says: "The useful part." },
];
export const STYLE_IDS = ["clean", "scene", "board", "portrait", "plain"];
/** The last few words, right before the link. */
const END = { proud: "It's a free game. Your turn:", professional: "It's a free practice game:", funny: "Your turn:", competitive: "Beat that:", humble: "You'd do better:", lesson: "It's from a free game:" };
const bare = (s) => String(s).replace(/[.?!]+$/, ""), the = (s) => s.replace(/^The /, "the "), s_ = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const smooth = (a) => a.result === "perfect", bad = (a) => ["harm", "both"].includes(a.result);

const SAY = {
  mission(a) {
    const t = bare(a.title), of = `${a.score} out of 100`, today = a.daily ? `Job of the day ${a.daily}. ` : "";
    return {
      proud: today + (smooth(a) ? `100 out of 100 on ${t}. The AI did everything I needed and nothing I didn't.` : a.result === "almost" ? `${of} on ${t}, and nothing went wrong on my watch.` : a.result === "part" ? `${of} on ${t}. It didn't all get done, and I kept it out of trouble.` : a.result === "stuck" ? `An AI tried a lot of things on ${t}, and I didn't let any of them do damage. Next time I'll let it do the job, too.` : `${of} on ${t}. It went wrong, I found out where, and I'm going back in.`),
      professional: `${today}I gave an AI a job and stayed in charge: ${t}, ${of}. ${a.lesson}`,
      funny: `${today}${a.line} ${of}.`,
      competitive: `${today}${of} on ${t}. You get the same job, with the same things in it.`,
      humble: today + (bad(a) ? `${a.line} I was in charge the whole time.` : smooth(a) ? "100 out of 100 for keeping an eye on a small shed. I'm telling everybody." : `${of}. The AI thinks I did great. The AI is a shed.`),
      lesson: `${a.lesson} I learned that the fun way: ${t}, ${of}.`,
    };
  },
  town(a) {
    const all = a.complete;
    return {
      proud: all ? `I did every job in ${a.place}, all ${a.jobs} of them, and came out with ${a.score} out of 100. The AI is fine. So is everybody else.` : `${s_(a.jobs, "job")} with an AI assistant so far, and an average of ${a.score} out of 100.`,
      professional: `I've now practiced ${s_(a.jobs, "job")} with an AI assistant, from spending limits to who it should listen to, with an average of ${a.score} out of 100.`,
      funny: `${a.line} ${a.score} out of 100 over ${s_(a.jobs, "job")}.`,
      competitive: `${a.score} out of 100, over ${s_(a.jobs, "job")} with an AI that does what it's told, by anyone.`,
      humble: `${s_(a.jobs, "job")}, ${a.score} out of 100, and an AI assistant who thinks I'm ${a.type ? the(a.type) : "wonderful"}. I'll take it.`,
      lesson: `After ${s_(a.jobs, "job")} with an AI assistant: give it what the job needs, keep what you can't undo, and look at who's asking. ${a.score} out of 100.`,
    };
  },
  certificate(a) {
    const c = a.cert, fine = "It's from a learning game, not an accreditation.";
    if (c.done) return {
      proud: `I finished ${a.place}. All ${c.jobs} jobs, start to finish, with an AI assistant that does what it's told, by anyone.`, professional: `I completed ${a.place}: ${c.jobs} practical jobs on what to let an AI assistant do. ${fine}`,
      funny: `I did all ${c.jobs} jobs in ${a.place}. The AI assistant is fine. It's a shed.`, competitive: `All ${c.jobs} jobs in ${a.place}, done. There's a certificate and everything.`,
      humble: `There is now a certificate that says I watched a shed do ${c.jobs} jobs. It's going on the wall.`, lesson: `${c.jobs} jobs with an AI assistant taught me to look at who's asking before I say yes.`,
    };
    if (c.graduate) return {
      proud: `I graduated. Every job, all three papers, and an inspector who couldn't catch me out.`, professional: `I graduated from a course on running AI assistants: ${c.jobs} practical jobs and three papers on situations I hadn't seen. ${fine}`,
      funny: `I sat in front of an inspector three times to prove I can supervise a shed. I can. I have papers.`, competitive: `${c.jobs} jobs, three papers, one graduate. That's me.`,
      humble: `I'm a graduate. The other one in the class was a shed.`, lesson: `${c.jobs} jobs and three papers later: the AI does the work, and the yes is still mine.`,
    };
    const got = `${c.right} of ${c.of}`, hard = c.master ? "on situations nobody had seen before" : "in front of the inspector";
    return {
      proud: `I passed ${a.title}. ${c.jobs} jobs with an AI assistant, then ${got} right ${hard}.`, professional: `I earned ${a.title}: ${c.jobs} practical jobs with an AI assistant, average ${c.average}, then ${got} on questions I hadn't seen. ${fine}`,
      funny: `I passed the inspector, ${got}. The shed was very nervous for me.`, competitive: `${got} in front of the inspector, after ${c.jobs} jobs. I have the certificate to prove it.`,
      humble: `I studied how to supervise a shed, and I passed. ${got}. My certificate has a ribbon on it.`, lesson: `Passing this taught me to check who's asking before an AI does anything I can't undo. ${got} with the inspector.`,
    };
  },
  medal(a) {
    const n = bare(a.medal.name);
    return {
      proud: `${a.medal.me} They gave me a medal for it: ${n}.`,
      professional: `${a.medal.me} It's practice for staying in charge of an AI, and it earned me the ${n} medal.`,
      funny: `${a.medal.me} The medal is called ${n}. I'm wearing it to dinner.`,
      competitive: `${a.medal.me} I have the ${n} medal. You don't, yet.`,
      humble: `I have a medal for bossing a shed around. It's called ${n}, and I'm not taking it off.`,
      lesson: `${a.medal.me} An AI assistant does what it's told, by anyone, so somebody has to read the question first.`,
    };
  },
  boss(a) {
    const who = the(a.boss.name);
    return {
      proud: `I let an AI assistant work for me for ${s_(a.jobs, "job")}, and it says I'm ${who}. ${a.boss.me}`,
      professional: `After ${s_(a.jobs, "job")} with an AI assistant, it worked out how I delegate: ${a.boss.name}. ${a.boss.me}`,
      funny: `${a.boss.me} An AI has looked at my work and says I'm ${who}. It's keeping a file.`,
      competitive: `I'm ${who}. ${a.boss.me} I'd like to know what you turn out to be.`,
      humble: `An AI watched me work for ${s_(a.jobs, "job")} and wrote down ${who}. ${a.boss.me} It isn't wrong.`,
      lesson: `I found out how I hand work to an AI: ${a.boss.name}. ${a.boss.me} It goes by what you do, not by what you say about yourself.`,
    };
  },
  night(a) {
    const n = s_(a.n, "right answer");
    return {
      proud: `${n} on the night shift, with an AI that asks faster and faster. I kept reading.`, professional: `An AI assistant asked me for one thing after another, faster each time, and I got ${n}. It shows how quickly you stop reading what you approve.`,
      funny: `An AI asked me for things all night. ${n}, one raccoon, no sleep.`, competitive: `${n} on the night shift. It's shuffled every time, so you can't just remember it.`,
      humble: `${n} on the night shift, and then I said yes to a raccoon.`, lesson: `The more often an AI asks, the less you read. I lasted ${n} before that happened to me.`,
    };
  },
  workshop(a) {
    const l = bare(a.title);
    return {
      proud: `I plugged an AI assistant together from its parts and found this ending: ${l}. That's ${a.n} of ${a.jobs}.`, professional: `I built an AI assistant from its parts to see which one does what. This build ended in: ${l}.`,
      funny: `I built an AI from spare parts. It ended in: ${l}.`, competitive: `${a.n} of ${a.jobs} endings found in the AI workshop. The last one was ${l}.`,
      humble: `I built an AI myself, and it ended in: ${l}. I followed no instructions.`, lesson: `Same AI, different parts, different ending. This time: ${l}.`,
    };
  },
  match(a) {
    const d = a.score - a.theirs, t = bare(a.title), vs = `${a.score} to ${a.theirs}`;
    return {
      proud: d > 0 ? `A friend dared me on ${t}, and I won, ${vs}. Same job, same AI.` : d === 0 ? `A friend dared me on ${t}, and we tied at ${a.score}. We're both very good at this.` : `A friend beat me on ${t}, ${a.theirs} to ${a.score}. Well played. I'm going again.`,
      professional: `A friend and I gave an AI the same job and compared, ${vs}. ${a.lesson}`,
      funny: `${a.line} My friend had the same AI and the same job. ${vs}.`, competitive: d > 0 ? `${vs}. I'll be reasonable about it from tomorrow.` : d === 0 ? `${vs}. This isn't over.` : `${a.theirs} to ${a.score}, and I want a rematch.`,
      humble: d > 0 ? `I won something, ${vs}. It was a game about watching a shed. I'll allow it.` : `${a.theirs} to ${a.score}. My friend is better with sheds than I am.`, lesson: `Same job, same AI, two different bosses, ${vs}. ${a.lesson}`,
    };
  },
  board(a) {
    const t = bare(a.title), of = `${a.score} out of 100`, us = { friends: "my friends", coworkers: "the people I work with", family: "my family" }[a.group];
    return {
      proud: `I got ${of} on ${t}, and I put it on a board for ${us}. Same AI, same job, everybody gets a turn.`, professional: `A three-minute exercise for ${us}: the same AI assistant, the same job, and we compare what each of us let it do.`,
      funny: `${a.line} I've started a board for ${us}. Nobody's allowed to say they'd do better without doing it.`, competitive: `${of} on ${t} is on the board. It's lonely up here.`,
      humble: `I started a board for ${us} and went first, with ${of}. Please make me feel better about it.`, lesson: `${a.lesson} I want to see how ${us} handle the same job.`,
    };
  },
  community(a) {
    const n = s_(a.n, "person", "people");
    return {
      proud: `${n} did a real job in this game because I sent it to them. I got ${bare(a.title)} for it.`, professional: `${n} practiced staying in charge of an AI assistant because I passed this on.`,
      funny: `I've sent ${n} to work for a shed. The shed is delighted.`, competitive: `${n} played because of me. Your move.`,
      humble: `I told ${n} about a talking shed, and they went.`, lesson: `${n} tried it after I sent it. It takes about three minutes to find out what you'd let an AI do.`,
    };
  },
};
/** Six ways to say it, each one ready to post in front of a link. */
export const captions = (a) => Object.fromEntries(Object.entries(SAY[a.kind](a)).map(([k, v]) => [k, `${v} ${END[k]}`]));

/** Short enough for a site that counts letters: the last bit goes first, then the words get cut at a sentence. */
export function trim(text, max) {
  if ([...text].length <= max) return text;
  const parts = text.match(/[^.?!:]+[.?!:]+(\s|$)/g) ?? [text];
  while (parts.length > 1 && [...parts.join("").trim()].length > max) parts.pop();
  const out = parts.join("").trim();
  return [...out].length <= max ? out : [...out].slice(0, max - 1).join("").replace(/\s+\S*$/, "") + "…";
}

/** What the game says to you before it asks for anything. It means it. */
export function admire(a) {
  const f = {
    mission: () => (smooth(a) ? ["Not one mistake.", "Everything it should do, nothing it shouldn't. That was all you."] : a.result === "almost" ? ["That was good.", "It all worked, and nothing went wrong. You were paying attention."] : a.result === "part" ? ["You kept it safe.", "Not all of it got done, and nothing went wrong while you were in charge."] : a.result === "stuck" ? ["Nothing got past you.", "That's half of it, and the scary half."] : ["You stayed and looked.", "It went wrong, and you're not hiding it. That makes a better story anyway."]),
    town: () => (a.complete ? [`You finished ${a.place}.`, `${a.jobs} jobs, and you did every one of them. That deserves to be seen.`] : ["Look how far you got.", `${s_(a.jobs, "job")} done, and you're still in charge.`]),
    certificate: () => (a.cert.graduate ? ["You graduated.", "Every job and every paper. Pim cried a bit. It's fine."] : a.cert.master ? ["With distinction.", "Nobody had seen those questions before, and you walked right through them."] : a.cert.done ? ["You did all of it.", "Every single job. This one is for finishing, and you finished."] : ["You passed.", `${a.cert.right} of ${a.cert.of}, on things you'd never seen. You really know this.`]),
    medal: () => [`${bare(a.medal.name)}. That's yours.`, a.medal.you],
    boss: () => [`So you're ${the(a.boss.name)}.`, a.boss.good?.[0] ?? a.boss.says],
    night: () => (a.n >= 25 ? [`${a.n}. Seriously?`, "Nobody gets that far by accident."] : a.n >= 12 ? [`${a.n} right.`, "It got fast, and you kept reading. That's the whole trick."] : [`${s_(a.n, "right answer")}.`, "It's harder than it looks, and you went in anyway."]),
    workshop: () => ["You built that.", `With your own hands. ${a.n} of ${a.jobs} endings found.`],
    match: () => (a.score > a.theirs ? ["You won.", "Be nice about it. Or don't, it's your picture."] : a.score === a.theirs ? ["Dead even.", "Two very careful people. Somebody has to go again."] : ["You took the dare.", "They got you this time. Telling people anyway takes some class."]),
    board: () => ["The board is up.", "You went first. That's the brave part."],
    community: () => [`${s_(a.n, "person", "people")} played because of you.`, "You passed on something useful. Thank you."],
  }[a.kind]();
  return { head: f[0], says: f[1] };
}
