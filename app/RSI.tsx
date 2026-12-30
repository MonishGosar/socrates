import { useState } from "react";
import { indexValue, selection } from "./rsi.mjs";
import "./rsi.css";
export default function RSI({
  scene,
  onChange,
  cue,
}: {
  scene: any;
  onChange: (s: string) => void;
  cue: any;
}) {
  const [pair, set] = useState<number[]>([scene.gain, scene.loss]);
  const [g, l] = pair,
    score = indexValue(g, l);
  const gu = scene.lang === "gu-IN";
  const limit = Math.max(5, Math.ceil(scene.gain), Math.ceil(scene.loss));
  const update = (next: number[]) => {
    set(next);
    onChange(selection(next[0], next[1]));
  };
  const precision = Math.min(
    5,
    Math.max(
      1,
      ...[scene.gain, scene.loss].map(
        (n) => String(n).split(".")[1]?.length || 0,
      ),
    ),
  );
  const labels = gu
    ? ["સરેરાશ વધારો", "સરેરાશ ઘટાડો"]
    : ["Average gain", "Average loss"];
  const language = gu
    ? ["બંને સરખાં", "અદલબદલ", "ફરી શરૂ કરો"]
    : ["Equalize", "Swap", "Reset"];
  return (
    <section className="rsi-lab" aria-label="RSI" lang={gu ? "gu" : "en"}>
      <div className="rsi-controls">
        {pair.map((v, i) => (
          <label
            key={i}
            className={
              !cue?.stop && (i ? /loss|ઘટાડો/i : /gain|વધારો/i).test(cue?.text)
                ? "active"
                : ""
            }
          >
            <span>
              {labels[i]} <output>{v}</output>
            </span>
            <input
              type="range"
              aria-label={labels[i]}
              min={0}
              max={limit}
              step={10 ** -precision}
              value={v}
              onChange={(e) =>
                update(i ? [g, +e.target.value] : [+e.target.value, l])
              }
            />
          </label>
        ))}
      </div>
      <div className="rsi-score" aria-live="polite">
        RSI <output>{score ?? "—"}</output>
      </div>
      <div className="rsi-scale" aria-hidden>
        {score !== null && <i style={{ left: score + "%" }} />}
        {[0, 30, 50, 70, 100].map((n) => (
          <span key={n} style={{ left: n + "%" }}>
            {n}
          </span>
        ))}
      </div>
      <div className="rsi-math">
        {score === null
          ? gu
            ? "બંને શૂન્ય છે. શૂન્ય વડે ભાગી શકાતું નથી."
            : "Both averages are zero. The formula is undefined."
          : "100 × " + g + " ÷ (" + g + " + " + l + ")"}
      </div>
      <div className="rsi-actions">
        {language.map((label, i) => (
          <button
            key={i}
            onClick={() =>
              update(
                i === 0
                  ? [g || l || 1, g || l || 1]
                  : i === 1
                    ? [l, g]
                    : [scene.gain, scene.loss],
              )
            }
          >
            {label}
          </button>
        ))}
      </div>
      <small>
        {gu
          ? "ઉદાહરણ માટેની સરેરાશ · ૩૦ અને ૭૦ સંદર્ભ માટે છે."
          : "Illustrative smoothed averages · 30 and 70 are reference levels."}
      </small>
    </section>
  );
}
