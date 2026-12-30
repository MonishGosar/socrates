import { readFileSync, existsSync } from "node:fs";
import { route, norm } from "./routing.mjs";
export const scenes = {
  networkGu: [
    "ન્યુરલ નેટવર્ક · ચિત્રના પિક્સેલ",
    "તમે શું જાણો છો એ સમજવા હું થોડા ટૂંકા પ્રશ્નો પૂછીશ.",
  ],
  gravity: ["Free fall", "Watch both balls leave the same height together."],
  attention: [
    "How attention works",
    "Listen to this sentence. The animal didn't cross the street because it was too tired.",
  ],
  coils: [
    "Electrical transformer",
    "Follow the two coils around this iron core.",
  ],
  clarify: [
    "Which transformer?",
    "Do you mean a transformer in artificial intelligence, or one that changes electrical voltage?",
  ],
  waves: ["Sound waves", "Each peak marks another cycle of the wave."],
  interest: [
    "Compound interest",
    "Watch how the curve steepens as interest earns interest.",
  ],
};
export function opening(user, lang, board, history) {
  if (board || history.length) return null;
  if (lang === "gu-IN" && route(user) === "network" && /શીખવ|શીખી/.test(user)) {
    const file = new URL("./narration/networkGu.pcm", import.meta.url);
    if (existsSync(file))
      return {
        title: scenes.networkGu[0],
        text: scenes.networkGu[1],
        visual: "network",
        lang,
        audio: readFileSync(file),
      };
  }
  if (lang !== "en-IN") return null;
  const t = norm(user);
  const hint = route(t);
  let visual = hint === "clarify" ? "clarify" : "";
  if (
    !visual &&
    !/^(what|how|show|explain|describe|can you (show|explain)|tell me about)\b/.test(
      t,
    )
  )
    return null;
  if (
    !visual &&
    /\b(compare|difference|versus|vs|without|dont|don't|not|instead|just|only|quiz|teach|test)\b/.test(
      t,
    )
  )
    return null;
  if (!visual) {
    if (
      /^(?:how does gravity work|what is gravity|explain gravity|show me (?:gravity|free fall)|what is free fall|how do objects fall|explain free fall)$/.test(
        t,
      )
    )
      visual = "gravity";
    else if (
      hint === "attention" &&
      !/example|analogy|instead|my own|different|image|audio|vision|equation|formula|math/i.test(
        t,
      )
    )
      visual = "attention";
    else if (hint === "coils") visual = "coils";
    else if (/\bsound waves?\b/.test(t)) visual = "waves";
    else if (/\bcompound interest\b/.test(t)) visual = "interest";
  }
  if (!visual) return null;
  const file = new URL("./narration/" + visual + ".pcm", import.meta.url);
  if (!existsSync(file)) return null;
  const [title, text] = scenes[visual];
  return { visual, text, title, audio: readFileSync(file) };
}
