const transformer = /\btransformers?\b|ટ્રાન્સફોર્મર|ट्रांसफॉर्मर/i;
const electrical =
  /\b(electric(al|ity)?|volt(age|s)?|coil[s]?|power grid|induction|windings?|turns ratio)\b|વીજ|વિદ્યુત|वोल्ट/i;
const ai =
  /\b(a\.?\s?i|artificial intelligence|machine learning|neural|tokens?|language model|llm|gpt|attention|self.attention|nlp)\b|કૃત્રિમ બુદ્ધિ|એઆઈ/i;
const networks =
  /\b(neural\s*(?:networks?|nets?)|input layers?|hidden layers?|perceptrons?)\b|ન્?યુ(?:રલ|રોન)|ન્યુરલ|ન્યુરોન|ન્યૂરલ|ન્યૂરોન|ન્યુરલ|ઇનપુટ (?:લેયર|સ્તર)|न्यूरल|न्यूरॉन|तंत्रिका नेटवर्क/i;
const attention =
  /\b(?:self[- ]attention|attention (?:heads?|mechanism|in (?:ai|a transformer|transformers)|weights?|scores?)|qkv|scaled dot.product attention)\b/i;
const explicitAttention = (text) =>
  attention.test(text) ||
  (/\battention\b/i.test(text) &&
    (ai.test(text.replace(/attention/gi, "")) ||
      transformer.test(text) ||
      /^(?:explain|show me|what is|how does) attention(?: work)?[?.!]*$/i.test(
        text,
      )));
function previous(history) {
  const msg = history.findLast(
    (m) => m.role === "assistant" || !m.role,
  )?.content;
  if (typeof msg !== "string") return "";
  try {
    const { title, visual } = JSON.parse(msg);
    return [title, visual].join(" ");
  } catch {
    return msg;
  }
}
export function route(user, history = [], board = "") {
  const text = user.trim();
  const context = [board, previous(history)].join(" ");
  if (
    /\b(backpropagation|back propagation|gradient descent|convolutional?|recurrent|activation functions?|loss functions?|multi.head|scaled dot.product|matrix multiplication)\b/i.test(
      text,
    )
  )
    return "concept";
  if (explicitAttention(text)) return "attention";
  if (transformer.test(text)) {
    if (electrical.test(text)) return "coils";
    if (ai.test(text)) return "concept";
    if (electrical.test(context) || /^coils/.test(board)) return "coils";
    if (ai.test(context) || /^network/.test(board)) return "concept";
    return "clarify";
  }
  if (networks.test(text)) return "network";
  if (/clarify/i.test(context)) {
    if (electrical.test(text)) return "coils";
    if (ai.test(text)) return "concept";
  }
  const followup =
    /^(?:yes|no|don't know|i don't know|i don’t know|not sure|idk|continue|why|how|what next|i'm new|first time|explain that|again|more|simpler|next|please continue|i think|one|two|three|zero|black|white)(?:[.!? ,]|$)|^(?:હા|ના[,. ]|કાળો|સફેદ|નથી ખબર|સમજાયું નહીં|અ,|એક|બે|ત્રણ|શૂન્ય|આગળ|ફરી)|^[\d૦-૯]+[.!?]?$|(?:પહેલો|પ્રથમ) પરિચય/i.test(
      text,
    );
  if (
    (/^network/.test(board) ||
      networks.test(context) ||
      /\bnetwork\s*$/.test(context)) &&
    (followup ||
      /\b(?:pixels?|weights?|neurons?|layers?|activation)\b|પિક્સેલ|સ્તર|વજન/i.test(
        text,
      )) &&
    !/\b(teach|explain|switch|instead|new topic|change topic|gravity|interest)\b|શીખવાડી/i.test(
      text,
    )
  )
    return "network";
  return "";
}
export const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[?.!,।]+$/gu, "")
    .replace(/\s+/g, " ")
    .trim();
export const unfinished = (s) =>
  /(?:\b(?:um+|uh+|er+|and|but|because|so that|the|a|an|about|between|of|if|to|like|or|then|is|how|what|why)|(?:^|\s)(?:और|मतलब|क्योंकि|કારણ કે|અને|એટલે કે)|[,…])\s*[?.!]*$/iu.test(
    s.trim(),
  );
export function boardFor(user, hint, requested) {
  if (
    hint === "coils" ||
    hint === "clarify" ||
    hint === "attention" ||
    hint === "network"
  )
    return hint;
  if (/\b(gravity|gravitational acceleration|free fall)\b/i.test(user))
    return "gravity";
  if (/\bsound waves?\b/i.test(user)) return "waves";
  if (/\bcompound interest\b/i.test(user)) return "interest";
  if (hint === "concept" && !["svg", "concept"].includes(requested))
    return "concept";
  if (
    [
      "network",
      "concept",
      "coils",
      "gravity",
      "waves",
      "interest",
      "svg",
    ].includes(requested)
  )
    return requested;
  return "concept";
}
