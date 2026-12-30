import { indexValue, values } from "./app/rsi.mjs";
const term = /\br[\s.‍-]*s[\s.‍-]*i\b|આર\s*એસ\s*આ[ઈઇ]/i;
const market =
  /relative strength index|technical analysis|\b(?:rsi|reading)\s*(?:of|is|at|=)?\s*\d|(?:\d+)[ -]period|\b(macd|stocks?|trading|markets?|traders?|prices?|gains?|loss(?:es)?|overbought|oversold|momentum|finance|financial|investing|charts?)\b|બજાર|શેર|ભાવ/i;
const wrists =
  /repetitive (?:strain|stress)|\b(wrists?|pain|hurt|strain|typing|keyboard|injury|tendons?|health|medical|ergonomics)\b|દુખા|કાંડા|ઈજા/i;
const recursive =
  /self[- ]improvement|recursive|\bAI\b|artificial intelligence|કૃત્રિમ બુદ્ધિ/i;
const domains = (t) =>
  [
    market.test(t) && "market",
    wrists.test(t) && "health",
    recursive.test(t) && "ai",
  ].filter(Boolean);
export function sense(user, prev = {}, board = "") {
  const active = prev.rsiSense;
  const explicit =
    term.test(user) ||
    /relative strength index|repetitive (?:strain|stress) injur/i.test(user);
  const which = domains(user);
  if (!explicit && !active) return "";
  if (which.length > 1) return explicit ? "ask" : "";
  if (
    which.length &&
    (explicit ||
      active === "ask" ||
      /^(?:what (?:if|about)|how about|i meant|i mean|actually|instead|switch to)\b/i.test(
        user,
      ) ||
      /^(?:the |I mean |I meant |no[, ]+|actually |switch to )?(?:AI|trading|stocks?|finance|health|medical|injury|typing|wrist|market|recursive)\b/i.test(
        user,
      ))
  )
    return which[0];
  if (
    active === "ask" &&
    /^(?:the )?(?:first|second|third)(?: one)?[.!]?$/i.test(user)
  )
    return /first/i.test(user)
      ? "market"
      : /second/i.test(user)
        ? "health"
        : "ai";
  if (explicit) {
    const prior = domains(prev.title || "");
    return active || (prior.length === 1 ? prior[0] : "ask");
  }
  if (active === "ask") {
    const choice = board.split(" selected=")[1];
    return choice && /^(explain|continue|yes|that|this|go on)/i.test(user)
      ? domains(choice)[0] || ""
      : "";
  }
  if (
    active === "market" &&
    /both averages|gain|loss|overbought|oversold|above|below|[37]0\b|reading|indicator|momentum|બજાર|વધારો|ઘટાડો|^(?:i (?:don't|don’t|do not) know|no idea|not sure|continue|higher|lower|yes|no|why[?.!]*$|નથી ખબર|ના,|હા)/i.test(
      user,
    )
  )
    return active;
  return "";
}
const concept = (title, say, labels, details) => ({
  visual: "concept",
  title,
  say,
  labels,
  details,
  stage: 0,
});
export function guided(sense, user, lang, previous, board, diagnostic, unsure) {
  if (!sense || !["gu-IN", "en-IN"].includes(lang)) return;
  const gu = lang === "gu-IN";
  if (sense === "ask")
    return gu
      ? concept(
          "આર એસ આઈનો અર્થ",
          "તમે શેરબજારનો સૂચકાંક, વારંવાર કામ કરવાથી થતી ઈજા કે કૃત્રિમ બુદ્ધિમાં સ્વસુધારાની વાત કરો છો?",
          ["શેરબજાર", "ઈજા", "કૃત્રિમ બુદ્ધિ"],
          [
            "ભાવમાં વધારો અને ઘટાડો",
            "એક જ હલનચલનનું પુનરાવર્તન",
            "પોતાની સુધારવાની ક્ષમતા વધારવી",
          ],
        )
      : concept(
          "Which RSI?",
          rsiPhrases.clarification,
          ["Stock market", "Repetitive strain injury", "AI"],
          [
            "Relative Strength Index",
            "Discomfort associated with repeated movement",
            "Recursive self-improvement",
          ],
        );
  if (
    sense === "health" &&
    /hurt|ache|pain|દુખા|numb|tingl|symptoms/i.test(user)
  )
    return gu
      ? concept(
          "વારંવાર હલનચલનથી થતી તકલીફ",
          "એક જ કામ વારંવાર કરવાથી દુખાવો થઈ શકે છે. અહીંથી તેનું ચોક્કસ કારણ નક્કી કરી શકાતું નથી. જો તકલીફ ચાલુ રહે કે વધે તો ડૉક્ટરને મળો.",
          ["વિરામ", "સ્થિતિ", "તપાસ"],
          [
            "વચ્ચે વિરામ લો.",
            "કાંડાને આરામદાયક સ્થિતિમાં રાખો.",
            "દુખાવો ચાલુ રહે તો ડૉક્ટરને મળો.",
          ],
        )
      : concept(
          "Repetitive strain injury",
          "RSI is a broad term for symptoms that can develop with repeated movements. I can’t tell what’s causing your symptoms from this description. Take breaks from painful activity and seek medical advice if symptoms persist or worsen.",
          ["Movement", "Position", "Assessment"],
          [
            "Vary repeated tasks and take short breaks.",
            "Keep wrists in a comfortable, neutral position.",
            "A clinician can check for other causes. Get prompt care for new weakness or numbness.",
          ],
        );
  if (sense !== "market") return;
  const v = values(board, previous);
  const cleaned = user
    .toLowerCase()
    .replace(
      /both averages (?:are|were|equal|to) (zero|0)\b/,
      "gain 0 and loss 0",
    )
    .replace(/(\d+(?:\.\d+)?)\s+(?:average )?(gains?|loss(?:es)?)\b/g, "$2 $1")
    .replace(/[૦-૯]/g, (n) => "૦૧૨૩૪૫૬૭૮૯".indexOf(n));
  let parsed = 0;
  const read = (re, old) => {
    const match = cleaned.match(re);
    if (!match) return old;
    parsed++;
    return Number(
      { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5 }[match[1]] ??
        match[1],
    );
  };
  const g = read(
    /(?:gains?|વધારો)\s*(?:(?:is|are|of|to|=|:)\s*)?(\d+(?:\.\d+)?|zero|one|two|three|four|five)\b/,
    v.gain,
  );
  const l = read(
    /(?:loss(?:es)?|ઘટાડો)\s*(?:(?:is|are|of|to|=|:)\s*)?(\d+(?:\.\d+)?|zero|one|two|three|four|five)\b/,
    v.loss,
  );
  if (![g, l].every((n) => Number.isFinite(n) && n <= 100000 && n >= 0)) return;
  const chart = (say) => ({
    visual: "rsi",
    gain: g,
    loss: l,
    title: gu ? "આર એસ આઈ · ભાવની ગતિ" : "Relative Strength Index",
    say,
  });
  const score = indexValue(g, l);
  const reading = cleaned.match(
    /\b(?:rsi|reading)\s*(?:of|is|at|=)?\s*(\d{1,3}(?:\.\d+)?)\b/,
  );
  if (
    reading &&
    !gu &&
    !/period|lookback|days?|hour|minute|length|formula|gains?|loss/.test(
      cleaned,
    )
  ) {
    const n = Number(reading[1]);
    if (n > 100)
      return concept(
        "RSI range",
        "RSI runs from zero to one hundred. A reading over one hundred is outside that scale.",
        ["0", "50", "100"],
        ["Only losses", "Equal positive averages", "Only gains"],
      );
    return {
      ...chart(
        "An RSI of " +
          n +
          " means gains account for " +
          n +
          " percent of the two smoothed averages combined. These are illustrative inputs. The reading alone cannot predict a reversal.",
      ),
      gain: n,
      loss: Number((100 - n).toFixed(6)),
    };
  }
  if (
    /above|below|overbought|oversold|guarantee|[37]0\b|ખરીદ|વેચી/i.test(user) &&
    !/average gain|average loss/i.test(user)
  ) {
    if (
      !/guarantee|always|signal|buy|sell|mean|drop|rise|reverse|ખરીદ|વેચી/i.test(
        user,
      )
    )
      return;
    const low = /below|oversold|૩૦થી નીચે/i.test(user);
    return {
      ...chart(
        gu
          ? "આર એસ આઈ ૭૦થી ઉપર હોય તો પણ ભાવ ઘટશે એવી ખાતરી નથી. ૩૦થી નીચે હોય તો પણ ભાવ વધશે એવી ખાતરી નથી."
          : "A reading above 70 means recent gains have been strong. Below 30, losses have dominated. Neither reading guarantees a reversal. In a strong trend the indicator can stay near one extreme.",
      ),
      gain: low ? 1 : 4,
      loss: low ? 4 : 1,
    };
  }
  if (/gains?|loss|વધારો|ઘટાડો|calculate|current reading/i.test(cleaned)) {
    if (
      /(?:gain|loss)\s*(?:is|of|to|=)?\s*-\d|%|percent|\bcloses?\b|period|smoothed|smoothing/i.test(
        cleaned,
      )
    )
      return;
    if (
      (cleaned.match(/\d+(?:\.\d+)?/g)?.length || 0) > parsed ||
      (!parsed && !/^rsi market/.test(board))
    )
      return;
    if (score === null)
      return chart(
        gu
          ? "બંને સરેરાશ શૂન્ય હોવાથી શૂન્ય વડે ભાગી શકાતું નથી."
          : "Both averages are zero, so the formula divides zero by zero. The result is undefined unless the chart uses a special convention for flat prices.",
      );
    return chart(
      gu
        ? "સરેરાશ વધારો " +
            g +
            " અને સરેરાશ ઘટાડો " +
            l +
            " છે. વધારાને બંનેના સરવાળા વડે ભાગીને સો સાથે ગુણતાં આર એસ આઈ " +
            score +
            " થાય છે."
        : "The average gain is " +
            g +
            " and the average loss is " +
            l +
            ". Divide " +
            g +
            " by their sum and multiply by one hundred. That gives an RSI of " +
            score +
            ".",
    );
  }
  if (unsure)
    return chart(
      gu
        ? "ફક્ત ઉપરના બે આંકડા જુઓ. કયો મોટો છે કે બંને સરખા છે?"
        : "Look at just the two averages above the scale. Which is larger, or are they equal?",
    );
  if (diagnostic)
    return chart(
      gu
        ? "શરૂઆત માટે થોડા ટૂંકા પ્રશ્નો પૂછીશ. જો સરેરાશ વધારો અને ઘટાડો સરખા હોય તો સૂચકાંક ક્યાં હશે?"
        : "I’ll ask a few short questions to find a starting point. If the average gain and loss were equal, where would you expect the marker on this scale?",
    );
  if (
    previous.rsiSense === "ask" ||
    (/^(what (?:does|is)|explain|show me|define|tell me about)|શું છે/i.test(
      user,
    ) &&
      !/divergence|period|smoothing|Wilder|compare|difference|strategy|formula|versus|works? with/i.test(
        user,
      ))
  )
    return chart(
      gu
        ? "આર એસ આઈ છેલ્લા ભાવોમાં સરેરાશ વધારો અને ઘટાડો સરખાવે છે. તે શૂન્યથી સો સુધીનો અંક છે. જો બંને સરેરાશ સરખી અને શૂન્યથી મોટી હોય તો અંક પચાસ થાય છે."
        : rsiPhrases.definition +
            " Equal nonzero averages give fifty. Try swapping the two averages and watch the marker move.",
    );
}

// Only fixed tutor sentences can be pre-rendered. Never use recorded learner audio.
export const rsiPhrases = {
  clarification:
    "Do you mean the stock market indicator, repetitive strain injury, or recursive self-improvement in AI?",
  definition:
    "The Relative Strength Index compares the size of recent gains with losses on a scale from zero to one hundred.",
};
