import { useEffect, useState, useRef } from "react";
import Concept from "./Concept";
import { Zap, Network } from "lucide-react";
export function Board({
  scene,
  cue,
  onChange,
}: {
  scene: any;
  cue: any;
  onChange: (s: string) => void;
}) {
  const manual = useRef(false);
  const restored = scene.restoredSelection || "";
  const [chosen, choose] = useState(
    scene.visual === "clarify" && restored.startsWith("Electrical")
      ? "coils"
      : scene.visual === "clarify" &&
          /^(AI|attention|concept AI transformer)/.test(restored)
        ? "attention"
        : "",
  );
  const kind = chosen || scene.visual;
  const [alt, set] = useState(restored === "attention wide");
  const [turns, turn] = useState(
    Math.min(
      10,
      Math.max(
        1,
        Math.round(
          Number(restored.match(/secondary turns (\d+)/)?.[1]) ||
            +scene.value ||
            5,
        ),
      ),
    ),
  );
  const [focus, F] = useState(-1);
  useEffect(() => {
    if (!cue?.text || manual.current) return;
    if (kind === "coils" && scene.value)
      turn(
        Math.max(
          1,
          Math.min(
            10,
            Math.round(
              Number(restored.match(/secondary turns (\d+)/)?.[1]) ||
                +scene.value ||
                5,
            ),
          ),
        ),
      );
    const text = cue.text.toLowerCase();
    if (kind === "attention") {
      if (/wide/.test(text)) set(true);
      else if (/tired/.test(text)) set(false);
    }
    if (kind === "flow" && Array.isArray(scene.labels))
      F(Math.min(cue.index, scene.labels.length - 1));
    if (kind === "coils")
      F(
        /secondary|output/.test(text) ? 1 : /primary|input/.test(text) ? 0 : -1,
      );
  }, [cue, kind, scene]);
  function select(v: string) {
    manual.current = true;
    choose(v);
    set(false);
    onChange(
      v === "coils"
        ? "Electrical transformer coils"
        : "AI transformer architecture",
    );
  }
  const entries = ["Animal", "Street"];
  const scores = alt ? [10, 90] : [90, 10];
  const toggle = (v: boolean) => {
    manual.current = true;
    set(v);
    onChange("attention " + (v ? "wide" : "tired"));
  };
  return (
    <div className="lesson-board">
      {scene.visual === "clarify" && kind === "attention" ? (
        <Concept scene={aiLesson} cue={null} onChange={onChange} />
      ) : kind === "clarify" ? (
        <div className="choices">
          <button onClick={() => select("attention")}>
            <Network />
            AI transformer
          </button>
          <button onClick={() => select("coils")}>
            <Zap />
            Electrical transformer
          </button>
        </div>
      ) : kind === "coils" ? (
        <>
          <svg
            viewBox="0 0 520 192"
            aria-label="Ideal AC transformer with adjustable secondary winding"
          >
            <rect
              x="155"
              y="24"
              width="210"
              height="140"
              rx="14"
              fill="none"
              stroke="#dce0e5"
              strokeWidth="21"
            />
            <path
              d="M155 130V24H365V164H155V130"
              stroke="#536882"
              fill="none"
              strokeDasharray="5 7"
            >
              <animate
                attributeName="stroke-dashoffset"
                values="0;-48;0"
                dur="2s"
                repeatCount="indefinite"
              />
            </path>
            {[5, turns].map((n, j) => (
              <g
                key={j}
                style={{
                  opacity: focus < 0 || focus === j ? 1 : 0.35,
                  transition: "opacity .4s",
                }}
              >
                {Array.from({ length: n }, (_, i) => (
                  <ellipse
                    key={i}
                    cx={j ? 365 : 155}
                    cy={94 + (i - (n - 1) / 2) * 11}
                    rx="24"
                    ry="6"
                    fill="none"
                    stroke={j ? "#206d70" : "#212935"}
                    strokeWidth="3"
                    style={{ animationDelay: i * 0.09 + "s" }}
                  />
                ))}
                <text x={j ? 448 : 69} y="90" textAnchor="middle" fontSize="20">
                  {j ? 24 * n : 120} V
                </text>
                <text
                  x={j ? 448 : 69}
                  y="113"
                  textAnchor="middle"
                  fontSize="14"
                >
                  {n} turns
                </text>
              </g>
            ))}
            <text x="260" y="99" textAnchor="middle">
              AC flux
            </text>
          </svg>
          <label>
            Secondary turns · {turns}
            <input
              type="range"
              min={1}
              max={10}
              value={turns}
              onChange={(e) => {
                manual.current = true;
                turn(+e.target.value);
                onChange(
                  "Electrical transformer secondary turns " + e.target.value,
                );
              }}
            />
          </label>
          <small>
            Ideal AC transformer · Output voltage = 120 × {turns} / 5
          </small>
        </>
      ) : kind === "flow" ? (
        <div className="chain">
          {(Array.isArray(scene.labels) ? scene.labels : [])
            .slice(0, 5)
            .map((v: any, i: number) => (
              <button
                key={i}
                style={{ animationDelay: i * 0.45 + "s" }}
                aria-pressed={focus === i}
                onClick={() => {
                  manual.current = true;
                  F(i);
                  onChange("Explain step " + String(v));
                }}
              >
                {String(v)}
              </button>
            ))}
        </div>
      ) : (
        <>
          <h3>
            The animal didn’t cross the street because <u>it</u> was too{" "}
            <em>{alt ? "wide" : "tired"}</em>.
          </h3>
          <div className="choices">
            {["Tired", "Wide"].map((label, i) => (
              <button
                key={i}
                aria-pressed={alt === !!i}
                onClick={() => toggle(!!i)}
              >
                {label}
              </button>
            ))}
          </div>
          {entries.map((v, i) => (
            <div className="score" key={v}>
              <span>{v}</span>
              <div>
                <i
                  style={{
                    width: scores[i] + "%",
                    animationDelay: i * 0.22 + "s",
                  }}
                />
              </div>
              <strong>{scores[i]}%</strong>
            </div>
          ))}
          <small>
            Illustrative relevance scores · Change one word to shift the likely
            referent.
          </small>
        </>
      )}
    </div>
  );
}

const aiLesson = {
  visual: "concept" as const,
  title: "AI transformer",
  labels: ["Tokens", "Positions", "Self-attention", "Feed-forward layer"],
  details: [
    "The sentence is split into pieces. Each piece becomes a vector of numbers.",
    "Position information helps the model tell the order of the pieces.",
    "Each position gathers information from the positions it can attend to, using weights that depend on context.",
    "A small neural network transforms each resulting vector. Stacking these blocks builds richer representations.",
  ],
};
