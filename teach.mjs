import { sense, guided, rsiPhrases } from "./rsi-lesson.mjs";
import { opening } from "./openings.mjs";
import { boardFor, route } from "./routing.mjs";
import { readFileSync } from "node:fs";
const prepared = new Map();
for (const [key, text] of Object.entries(rsiPhrases)) {
  try {
    prepared.set(
      text,
      readFileSync(new URL("./narration/rsi-" + key + ".pcm", import.meta.url)),
    );
  } catch {
    /* Use live TTS if no prepared clip is installed. */
  }
}
const pedagogy = readFileSync(process.cwd() + "/tutor.md", "utf8");
export async function teach(
  { user, lang, board, history },
  key,
  signal,
  emit,
  play,
  { silent = false } = {},
) {
  const fail = (error) => {
    emit({ error });
  };
  let stage = "Tutor";
  async function call(path, data, stream = false) {
    const headers = new Headers({ "api-subscription-key": key });
    if (!(data instanceof FormData))
      headers.set("Content-Type", "application/json");
    const res = await fetch("https://api.sarvam.ai/" + path, {
      method: "POST",
      headers,
      body: data instanceof FormData ? data : JSON.stringify(data),
      signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
    });
    if (!res.ok)
      throw Error(
        [401, 403].includes(res.status)
          ? "Check your Sarvam key in Settings."
          : res.status === 402
            ? "Sarvam credits exhausted."
            : stage + " failed (" + res.status + "). Try again.",
      );
    return stream ? res : res.json();
  }
  try {
    const intro = opening(user, lang, board, history);
    let chain = Promise.resolve({}),
      scheduled = intro ? 1 : 0;
    const comparable = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    function continuation(text) {
      if (!intro) return text;
      const parts = text.trim().split(/(?<=[.!?।])\s+/u);
      const prior = comparable(intro.text);
      while (
        parts.length &&
        comparable(parts[0]).length > 10 &&
        prior.includes(comparable(parts[0]))
      )
        parts.shift();
      return parts.join(" ");
    }
    function queue(text) {
      if (silent) return chain;
      if (!text.trim()) return chain;
      const index = scheduled++;
      const clip = lang === "en-IN" ? prepared.get(text.trim()) : undefined;
      if (clip) {
        chain = chain.then((prior) => {
          if (prior.error || signal.aborted) return prior;
          play(JSON.stringify({ event: "cue", index, text: text.trim() }));
          for (let offset = 0; offset < clip.length; offset += 12000)
            play(clip.subarray(offset, offset + 12000));
          return {};
        });
        return chain;
      }
      const request = call(
        "text-to-speech/stream",
        {
          model: "bulbul:v4-flash",
          language_code: lang,
          text: text.trim(),
          output_audio_codec: "linear16",
          speech_sample_rate: 24000,
        },
        true,
      ).catch((error) => ({ error }));
      chain = chain.then(async (prior) => {
        const response = await request;
        if (prior.error || signal.aborted) {
          await response.body?.cancel();
          return prior;
        }
        if (response.error) return response;
        try {
          play(JSON.stringify({ event: "cue", index, text: text.trim() }));
          for await (const chunk of response.body) play(chunk);
          return {};
        } catch (error) {
          return { error };
        }
      });
      return chain;
    }
    function speak(text) {
      const rest = continuation(text.trim());
      if (rest) {
        const pieces = rest.split(/(?<=[.!?।])\s+(?=[^0-9])/u);
        pieces.slice(0, 2).forEach(queue);
        if (pieces.length > 2) queue(pieces.slice(2).join(" "));
      }
      return chain;
    }
    const hint = route(user, history, board);
    if (hint === "clarify" && lang === "en-IN") {
      const answer = {
        title: "Which transformer?",
        say: "Do you mean a transformer in artificial intelligence, or one that changes electrical voltage?",
        visual: hint,
        interactive: -1,
        svg: "",
      };
      emit({ answer });
      if (intro) return answer;
      const voice = await speak(answer.say);
      if (voice.error) throw voice.error;
      return answer;
    }
    const language =
      {
        "gu-IN": "Gujarati in Gujarati script",
        "en-IN": "English in Latin script only",
        "hi-IN": "Hindi in Devanagari",
        "mr-IN": "Marathi",
        "te-IN": "Telugu",
        "ta-IN": "Tamil",
        "kn-IN": "Kannada",
        "ml-IN": "Malayalam",
        "bn-IN": "Bengali",
        "pa-IN": "Punjabi",
        "od-IN": "Odia",
      }[lang] || lang;
    const gu = lang === "gu-IN";
    let previous = {};
    try {
      previous = JSON.parse(history.at(-1)?.content || "{}");
    } catch {}
    const unsure =
      /don't know|do not know|no idea|not sure|first time|i.m new|simpler|too hard|beginner|નથી ખબર|નથી આવડતું|પહેલો પરિચય|નથી સમજ|ખબર નથી|નથી જાણ|પહેલી વાર|पहली बार|पता नहीं/i.test(
        user,
      );
    const diagnostic =
      !history.length &&
      (/શીખવ|શીખી|શીખવું|શીખવા|सिखा|सीखना/.test(user) ||
        /\b(?:teach me|tutor me|quiz me|help me master|drill me|learn from scratch)\b/i.test(
          user,
        ));
    const direct =
      !diagnostic &&
      !unsure &&
      /^(?:switch topics[.!]? )?(?:what|why|how|explain|tell me|describe|show me|which|who|when|can you explain)\b/i.test(
        user,
      );
    const meaning = sense(user, previous, board);
    const checked = guided(
      meaning,
      user,
      lang,
      previous,
      board,
      diagnostic,
      unsure,
    );
    if (checked && ((!diagnostic && !unsure) || meaning !== "market")) {
      const answer = {
        ...checked,
        rsiSense: meaning,
        lang,
        interactive: -1,
        svg: "",
      };
      if (previous.lesson && meaning === "market") {
        answer.lesson = { ...previous.lesson, turn: previous.lesson.turn + 1 };
        answer.state = previous.state;
      }
      emit({ answer });
      const voice = await speak(answer.say);
      if (voice.error) throw voice.error;
      return answer;
    }
    const forecast =
      lang === "en-IN" &&
      ((/bayes/i.test(user) &&
        /example|illustrat/i.test(user) &&
        !/(test|medical|coin|disease|cards|dice|spam|\d)/i.test(user)) ||
        (/^bayes forecast/.test(board) &&
          /prior|change the probability/i.test(user) &&
          !/switch|another|different example/i.test(user)));
    if (forecast) {
      const old = Number(board.match(/prior=(\d+)/)?.[1]);
      const requested = Number(user.match(/\b(\d{1,2})\s*(?:%|percent)/i)?.[1]);
      const prior =
        requested ||
        (!old
          ? 20
          : /change|raise|increase|decrease|lower/i.test(user)
            ? /lower|decrease/i.test(user)
              ? Math.max(1, Math.floor(old / 2))
              : Math.min(99, old + 30)
            : old);
      const tp = 8 * prior,
        fp = 2 * (100 - prior),
        total = tp + fp;
      const answer = {
        visual: "bayes",
        lang,
        prior,
        title: "Bayes’ rule · A rainy forecast",
        interactive: -1,
        say:
          (old
            ? "With a prior of " + prior + " percent, the forecast "
            : "Imagine a thousand days. Before seeing a forecast, the chance of rain is " +
              prior +
              " percent. The forecast ") +
          "correctly predicts rain on " +
          tp +
          " of " +
          10 * prior +
          " rainy days and gives " +
          fp +
          " false alarms. So when rain is forecast, the updated chance is " +
          tp +
          " out of " +
          total +
          ", or " +
          Number(((100 * tp) / total).toFixed(1)) +
          " percent.",
        state:
          "Bayesian updating via natural frequencies. Sensitivity 80%, false positive rate 20%. Prior " +
          prior +
          "%.",
      };
      emit({ answer });
      const voice = await speak(answer.say);
      if (voice.error) throw voice.error;
      return answer;
    }
    const physics = /gravity|free fall|moon|fall faster|fall slower/i.test(
      user + " " + board,
    );
    const height = Number(String(board).match(/height=([\d.]+)/)?.[1]) || 19.6;
    const facts = physics
      ? "Simulation reference data: drop height " +
        height +
        " m. Earth time " +
        Math.sqrt((2 * height) / 9.8).toFixed(2) +
        " s. Moon time " +
        Math.sqrt((2 * height) / 1.62).toFixed(2) +
        " s. Earth has about 81 times the lunar mass and 3.67 times the lunar radius. Earth has a larger radius. Surface gravity scales as mass divided by radius squared. The constant field approximation applies over a short drop only. Use these exact times for this height."
      : "";
    const lesson = diagnostic || !!previous.lesson;
    const depth = diagnostic ? 1 : (previous.lesson?.turn || 0) + 1;
    const meta = (t) =>
      comparable(t) === comparable(user) ||
      /^(?:I (?:will|am going to)|I['’]ll|Let me) (?:explain|give|show|start|help|walk|answer)|diagnostic|ask you|few questions|before we|start by asking|what you already know/i.test(
        t,
      );
    const system =
      pedagogy +
      `
You are Socrates, a live voice tutor. Follow the teaching protocol above. Return one JSON object. Use ${language} for EVERY visible and spoken string including title, details, labels and report. Keep the subject, example, vocabulary and current question across replies unless the learner switches. Interpret short replies against the previous question. Never assume the student knows a term they haven't seen. Keep subskills, diagnostic count, evidence, misconceptions and next focus in state. Use report for progress maps. Respect "just tell me".
One-off question: answer directly with 2-4 spoken sentences, an observation and a mechanism. Ongoing lesson: ask ONE answerable question then stop. After uncertainty give one easier observable choice on the same example. Never introduce a different analogy, ask for definitions or attribute invented answers. When correct acknowledge the specific insight and advance one step.
Return in order {"visual":"concept","say":"natural speech","title":"short topic","labels":["three to five brief concrete labels"],"details":["one distinct concrete observation per label, matching by index"],"stage":0,"state":{"focus":"","evidence":"","next":"","levels":{}},"report":"","value":5,"svg":""}. Generate a fresh visual for each turn. For concept make 3-5 short labels and matching specific captions in the learner's language, under 20 words each. Show causal links, worked numerical examples, contrasting hypotheses or steps specific to the question. Never generic headings. Stage is the zero-based focus. Do not spoil diagnostic answers.
Use state to record actual observations about THIS student, the focus and next test. Only record observed levels 0-5 under specific skill names. Never invent evidence. Leave unassessed levels empty. Maintain these across replies. No generic examples or metaphors. Use an actual experiment, historical event, measurement or computation from the subject. Never use magic or linked coins for quantum physics. Start with measuring two particle spins along the same axis. Do not suggest information can be sent faster than light. Distinguish gradients from the optimizer's weight update. Physical copies travel at normal speeds.
For a diagnostic or a stuck learner using concept, add "challenge" containing prompt (the single spoken question), options (two short possible answers), and hints (two reactions indexed by option, one observation each without another question). Let them choose by speech or touch. Do not give the answer in other labels. When stuck, narrow the choice and change the task instead of repeating it. For a direct one-off explanation omit challenge.
Use network only for beginner neural networks. Its editable 3 by 3 grid uses black=1 white=0, initially one center dot. Stage 0 shows pixels as input numbers. Stage 1 scores middle column and middle row with weights 1 on that line, 0 elsewhere. Stage 2 predicts vertical, horizontal or tie by comparing sums. This is a simplified classifier with hand-picked weights. The input only represents data. Hidden units compute features. Never claim inputs detect eyes or think. Ground questions in this grid. Start with counting or predicting what changes after a tap.
Use gravity for free fall, waves for sound, interest for compound interest, coils for electrical transformers, attention ONLY for explicit word attention. Otherwise use concept including general AI transformers or svg for spatial diagrams. SVG must be standalone with viewBox='0 0 680 320', single quotes, no scripts or external resources. For gravity use numeric height, mass and value for acceleration. Prefer localized concept diagrams to English simulations in other languages.
${facts}
${direct ? "Direct question. Give a substantive answer immediately. No greeting, diagnostic or announcement. Make the first two details together a precise short answer." : ""}
If a term has multiple plausible meanings and the previous context does not resolve it, ask for clarification. For personal symptoms never assert a diagnosis or cause. For RSI use only the intended meaning given below. In finance compare Wilder-smoothed gain and absolute loss magnitudes. Reference levels never guarantee a trade outcome.
RSI sense if relevant: ${meaning || "unspecified"}
Domain cue: ${hint || "infer from dialogue"}. Board: ${String(board).slice(0, 2000)}
${diagnostic ? "Start a diagnostic. Announce a few questions then ask a concrete prediction, assuming no technical knowledge." : ""}
${unsure ? "BEGINNER STUCK. Give a simpler observable choice in the current example. Do not move ahead or ask why yet." : ""}
${intro ? "You already said " + JSON.stringify(intro.text) + ". Continue this demonstration. Do not repeat the opener." : ""}`;
    const result = await call(
      "v2/chat/completions",
      {
        model:
          intro && !diagnostic ? "sarvam-105b-conversations" : "sarvam-105b",
        temperature: 0.2,
        messages: [
          { role: "system", content: system },
          ...history,
          {
            role: "user",
            content:
              user +
              "\n[Delivery: reply in " +
              language +
              ". Return JSON only. Speak via say. 3 or 4 labels and short details in " +
              language +
              ". No report unless requested or diagnostic complete.]",
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 1800,
        stream: true,
      },
      true,
    );
    let raw = "",
      pending = "";
    const reader = result.body.pipeThrough(new TextDecoderStream()).getReader();
    let playback,
      lastDraw = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += value;
      const lines = pending.split("\n");
      pending = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const part = line.slice(5).trim();
        if (!part || part === "[DONE]") continue;
        raw += JSON.parse(part).choices?.[0]?.delta?.content || "";
        if (
          playback &&
          raw.includes("<svg") &&
          /"visual"\s*:\s*"svg"/.test(raw) &&
          Date.now() - lastDraw > 120
        ) {
          const prefix = raw.match(/"svg"\s*:\s*"([\s\S]*>)/)?.[1];
          if (prefix && !prefix.includes("</svg>")) {
            try {
              const frame = JSON.parse('"' + prefix + '"');
              if (
                (frame.startsWith("<svg") && frame.endsWith("/>")) ||
                frame?.endsWith("</text>")
              ) {
                emit({ frame: frame + "</svg>" });
                lastDraw = Date.now();
              }
            } catch {}
          }
        }
        if (
          (intro || (direct && lang === "en-IN")) &&
          !playback &&
          !diagnostic &&
          !unsure &&
          hint !== "network"
        ) {
          const match = raw.match(/"say"\s*:\s*("(?:[^"\\]|\\.)*")/);
          if (match) {
            const text = JSON.parse(match[1]);
            const visual = raw.match(/"visual"\s*:\s*"([a-z]+)"/)?.[1];
            if (!intro && (!text || meta(text) || /[\u0900-\u0dff]/.test(text)))
              continue;
            if (!intro) emit({ preview: text, visual });
            playback = speak(text);
          }
        }
      }
    }
    let answer;
    try {
      answer = JSON.parse(
        raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1),
      );
    } catch {
      const spoken = raw.match(/"say"\s*:\s*("(?:[^"\\]|\\.)*")/)?.[1];
      answer = {
        say: spoken ? JSON.parse(spoken) : raw.includes("{") ? "" : raw.trim(),
        visual: hint || "keep",
        title: "Your question",
      };
    }
    if (hint === "network" && gu && !answer.say)
      answer = {
        visual: "network",
        title: "ન્યુરલ નેટવર્ક",
        say: "ડાબી બાજુના ચિત્રમાં કેટલા કાળા ચોરસ છે?",
        state: "pixel recognition",
      };
    if (typeof answer.say !== "string" || !answer.say)
      return fail("Please repeat that.");
    answer.visual = intro?.visual || boardFor(user, hint, answer.visual);
    answer.lang = lang;
    const network = answer.visual === "network";
    if (lang !== "en-IN" && !(gu && network) && answer.visual !== "svg")
      answer.visual = "concept";
    if (network && (gu || lang === "en-IN")) {
      const bits =
        String(board).match(/pixels=([01]{9})/)?.[1] ||
        previous.pixels ||
        "000010000";
      answer.pixels = bits;
      const step = +(
        String(board).match(/stage=(\d)/)?.[1] ??
        previous.stage ??
        0
      );
      answer.stage = diagnostic
        ? 0
        : unsure
          ? Math.max(0, step - 1)
          : Math.min(2, Math.max(0, Number(answer.stage) || 0));
      if (
        bits === "000000000" &&
        /ફરીથી કાળો|black again/i.test(previous.say || "") &&
        /એક|૧|\bone\b|\b1\b/i.test(user)
      ) {
        answer.pixels = "000010000";
        answer.stage = 0;
        answer.title = gu ? "કાળો એટલે ૧" : "Black means one";
        answer.say = gu
          ? "હા, મેં વચ્ચેનો ચોરસ કાળો કર્યો એટલે ૧ દેખાય છે. હવે ઉપરનો એક ચોરસ પણ કાળો કરું તો કુલ કેટલા ૧ હશે?"
          : "Yes. I turned the middle square black and its one came back. If I add another black square at the top, how many ones will there be?";
      } else if (diagnostic) {
        answer.title = gu
          ? "ન્યુરલ નેટવર્ક · ચિત્રના પિક્સેલ"
          : "Neural networks · Image pixels";
        answer.say = gu
          ? "તમે શું જાણો છો એ સમજવા હું થોડા ટૂંકા પ્રશ્નો પૂછીશ. ડાબી બાજુના ચિત્રમાં કેટલા કાળા ચોરસ છે?"
          : "I’ll ask a few short questions to see where to start. How many black squares do you see on the left?";
      } else if (
        unsure &&
        answer.stage === 0 &&
        bits === "000010000" &&
        /ટૅપ|tap/i.test(previous.say || "")
      ) {
        answer.pixels = "000000000";
        answer.title = gu ? "એક પિક્સેલમાં ફેરફાર" : "One pixel changes";
        answer.say = gu
          ? "મેં વચ્ચેનો ચોરસ સફેદ કર્યો. જુઓ, ત્યાં ૧ ને બદલે ૦ છે. જો હું ફરીથી કાળો કરું તો કયો અંક આવશે?"
          : "I turned the middle square white. Its one became a zero. What number would you expect if I turned it black again?";
      } else if (unsure && answer.stage === 0 && bits === "000010000") {
        const stuck =
          /નથી ખબર|ખબર નથી|નથી સમજ|નથી જાણ|don't know|do not know|no idea|not sure/i.test(
            user,
          );
        answer.title = gu ? "ચિત્રમાંથી અંક સુધી" : "From a picture to a number";
        answer.say = gu
          ? stuck
            ? "વચ્ચેના કાળા ચોરસ પર એક વાર ટૅપ કરો. જમણી બાજુ વચ્ચેનો અંક હવે ૦ છે કે ૧?"
            : "ચાલો, એક જ ચોરસ જોઈએ. ડાબી બાજુનો વચ્ચેનો ચોરસ કાળો છે કે સફેદ?"
          : stuck
            ? "Tap the black square once. Does the middle number on the right now read zero or one?"
            : "Let’s look at just the middle square on the left. Is it black or white?";
      } else if (
        bits === "000000000" &&
        /શૂન્ય|zero|[૦0]/i.test(user) &&
        /ટૅપ|tap/i.test(previous.say || "")
      ) {
        answer.stage = 0;
        answer.title = gu ? "એક પિક્સેલમાં ફેરફાર" : "One pixel changes";
        answer.say = gu
          ? "હા, સફેદ માટે ૦ છે. હવે ઉપરની હરોળમાં એક ચોરસ કાળો કરો. જમણી બાજુ કયો અંક બદલાયો?"
          : "Yes, white gives zero. Make one square in the top row black. Which number on the right changed?";
      }
    }
    if (
      (diagnostic || unsure) &&
      !network &&
      lang === "en-IN" &&
      !answer.say.includes("?")
    )
      answer.say = diagnostic
        ? "I’ll ask a few short questions to find a starting point. What have you noticed about " +
          answer.title +
          " so far?"
        : "Which part of this example would you like to look at first?";
    if (answer.visual === "concept") {
      answer.labels = (Array.isArray(answer.labels) ? answer.labels : [])
        .filter((x) => typeof x === "string" && x.trim())
        .slice(0, 5);
      answer.details = Array.isArray(answer.details) ? answer.details : [];
      if (answer.labels.length < 2) {
        const lines = answer.say.split(/(?<=[.!?।])\s+/u);
        answer.details = lines;
        answer.labels = lines.map((v) => v.split(" ").slice(0, 4).join(" "));
      }
    }
    if (
      direct &&
      !intro &&
      lang === "en-IN" &&
      Array.isArray(answer.details) &&
      answer.details.length >= 2 &&
      meta(answer.say)
    ) {
      const sentences = answer.details
        .filter((v) => typeof v === "string" && v.length > 10)
        .slice(0, 2);
      if (sentences.length >= 2)
        answer.say = sentences
          .map((v) => (/[.!?]$/.test(v) ? v : v + "."))
          .join(" ");
    }
    if (!answer.challenge && answer.state?.challenge)
      answer.challenge = answer.state.challenge;
    if (answer.state?.challenge) delete answer.state.challenge;
    const task = answer.challenge;
    if (
      answer.visual !== "concept" ||
      direct ||
      !task ||
      typeof task.prompt !== "string" ||
      ![task.options, task.hints].every(
        (arr) =>
          Array.isArray(arr) &&
          arr.length === 2 &&
          arr.every((x) => typeof x === "string" && x.trim()),
      )
    )
      delete answer.challenge;
    if (
      lang === "en-IN" &&
      (diagnostic || unsure) &&
      answer.visual === "concept" &&
      /quantum entanglement|singlet pair/i.test(user + " " + previous.title)
    ) {
      answer.title = "Quantum entanglement · A singlet pair";
      answer.labels = [
        "Prepare the pair",
        "Choose an axis",
        "Measure A",
        "Predict B",
      ];
      answer.details = [
        "Each trial begins with a fresh pair of spin-½ particles in the singlet state.",
        "Both detectors measure spin on the same vertical axis.",
        "The first detector reads ↑. On another trial it could read ↓.",
        "Choose a reading for B. Compare the two results after both measurements.",
      ];
      answer.stage = unsure ? 2 : 3;
      const question = unsure
        ? "A points up. Which arrow points the other way?"
        : "Detector A reads up. For this pair, what do you predict B will read?";
      answer.say =
        (unsure
          ? "The two results are opposite when the axes match. "
          : "I’ll ask a few short questions to see where to start. We have two particles in a special state called a singlet. Both detectors measure along the same axis. ") +
        question;
      answer.challenge = {
        prompt: question,
        options: ["↑ Up", "↓ Down"],
        hints: unsure
          ? [
              "That matches A. Look for the opposite direction.",
              "Yes. The arrows point in opposite directions.",
            ]
          : [
              "That would give matching spins. Consider how a pair with zero total spin balances.",
              "Yes, on matching axes the two spins are opposite. Either reading alone is random.",
            ],
      };
    }
    if (answer.challenge && (diagnostic || unsure)) {
      if (
        typeof answer.challenge.prompt === "string" &&
        answer.challenge.prompt.endsWith("?") &&
        lang === "en-IN" &&
        /What have you noticed about|Which part of this example would/i.test(
          answer.say,
        )
      )
        answer.say =
          (diagnostic
            ? "I’ll ask a few short questions to see where to start. "
            : "") + answer.challenge.prompt;
      const q = answer.say.split(/(?<=[.!।])\s+/u).at(-1);
      if (q?.includes("?")) answer.challenge.prompt = q;
    }
    if (meaning) answer.rsiSense = meaning;
    if (checked) {
      answer = { ...checked, state: answer.state, lang, rsiSense: meaning };
    }
    if (lesson) {
      answer.lesson = {
        turn: depth,
        mode: depth <= 4 ? "placement" : "practice",
        lastBoard: String(board).slice(0, 160),
      };
      if (!answer.state || typeof answer.state !== "object")
        answer.state = {
          focus: answer.title,
          levels: previous.state?.levels || {},
        };
      answer.state.focus ||= answer.title;
      answer.state.next ||= answer.say.split(/(?<=[.!।])\s+/u).at(-1);
      answer.state.evidence ||= diagnostic ? "" : user.slice(0, 180);
      answer.state.levels = {
        ...previous.state?.levels,
        ...answer.state.levels,
      };
      if (network) {
        answer.state.focus = gu
          ? ["પિક્સેલ", "વજન", "અનુમાન"][answer.stage]
          : ["Pixels", "Weights", "Prediction"][answer.stage];
        answer.state.evidence = diagnostic ? "" : user.slice(0, 180);
        answer.state.next = answer.say.split(/(?<=[.!।])\s+/u).at(-1);
        delete answer.labels;
        delete answer.details;
      }
    }
    if (typeof answer.title !== "string" || !answer.title.trim())
      answer.title = user.slice(0, 64);
    if (
      answer.visual === "svg" &&
      (!answer.svg ||
        typeof answer.svg !== "string" ||
        !answer.svg.includes("</svg>"))
    ) {
      answer.visual = "concept";
      answer.labels = [answer.title];
      answer.details = [answer.say];
    }
    if (answer.visual !== "svg") answer.svg = "";
    if (
      answer.visual === "gravity" &&
      /intent|your question/i.test(answer.title)
    )
      answer.title = "Gravity";
    answer.interactive = ["gravity", "waves", "interest"].indexOf(
      answer.visual,
    );
    if (
      answer.visual === "gravity" &&
      (!answer.value ||
        (!history.length &&
          !board &&
          !/\d|moon|mars|jupiter|weaker|stronger/i.test(user)))
    )
      answer.value = 9.8;
    if (answer.visual === "gravity") {
      const params = Object.fromEntries(
        [...String(board).matchAll(/(height|mass|g)=([0-9.]+)/g)].map((m) => [
          m[1],
          Number(m[2]),
        ]),
      );
      if (
        params.g &&
        !/gravity|moon|earth|mars|jupiter|acceleration/i.test(user)
      )
        answer.value = params.g;
      if (params.height && !/height|metre|meter|higher|lower/i.test(user))
        answer.height = params.height;
      if (params.mass && !/mass|weigh|kg|kilo|heavier|lighter/i.test(user))
        answer.mass = params.mass;
    }
    if (
      !playback &&
      ((lang === "en-IN" && /[\u0900-\u0dff]/.test(answer.say)) ||
        (gu && !/[\u0a80-\u0aff]/.test(answer.say)))
    )
      return fail(
        gu
          ? "ફરીથી પૂછો. જવાબની ભાષા બદલાઈ ગઈ હતી."
          : "The reply changed languages. Please ask again.",
      );
    const original = answer.say;
    if (intro) answer.say = (intro.text + " " + continuation(original)).trim();
    emit({ answer });
    stage = "Voice playback";
    const voice = await (playback || speak(original));
    if (voice.error) throw voice.error;
    return answer;
  } catch (e) {
    const message = e.message;
    return fail(
      /^(Check your|Sarvam credits|.* failed \(\d+\))/.test(message)
        ? message
        : stage + " unavailable. Please try again.",
    );
  }
}
