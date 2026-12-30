"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowLeft, RotateCcw } from "lucide-react";
import "./concept.css";

type Scene = {
  visual: "network" | "concept";
  title?: string;
  say?: string;
  lang?: string;
  stage?: number;
  attempt?: string;
  labels?: string[];
  details?: string[];
  pixels?: string;
  horizontal?: boolean;
  challenge?: { prompt: string; options: string[]; hints: string[] };
};
type Props = {
  scene: Scene;
  cue?: { text?: string; index?: number; stop?: boolean } | null;
  onChange: (description: string) => void;
};

const dot = "000010000";
const masks = [
  [1, 4, 7],
  [3, 4, 5],
];
const gu = {
  steps: ["પિક્સેલ", "વજન", "અનુમાન"],
  draw: "ચિત્ર બદલો",
  reset: "ફરી શરૂ કરો",
  number: "આંકડામાં ચિત્ર",
  names: ["ઊભી રેખા", "આડી રેખા"],
  same: "બંને સરખાં",
  counts: "બિંદુઓના ગુણ",
  values: "કાળો = 1  ·  સફેદ = 0",
  first: "ડાબા ચિત્રનો દરેક ચોરસ જમણી બાજુના એક અંક સાથે જોડાયેલો છે.",
  second: "રેખા પસંદ કરો. રંગીન જગ્યાનું વજન 1 છે અને બાકીની જગ્યાનું વજન 0 છે.",
  third: "આ નમૂનો વધુ ગુણવાળી રેખા પસંદ કરે છે. સમાન ગુણ મળે તો નિર્ણય થતો નથી.",
  row: "હરોળ",
  col: "સ્તંભ",
  next: "આગળ",
  back: "પાછળ",
  step: "પગલું",
};
const en = {
  steps: ["Pixels", "Weights", "Prediction"],
  draw: "Edit the image",
  reset: "Reset",
  number: "Image as numbers",
  names: ["Vertical", "Horizontal"],
  same: "Tie",
  counts: "Feature scores",
  values: "Black = 1  ·  White = 0",
  first: "Each square on the left maps to the same position on the right.",
  second:
    "Select a line. Highlighted positions have weight 1. The other six have weight 0.",
  third: "This simple model picks the higher score. A tie gives no preference.",
  row: "Row",
  col: "column",
  next: "Next",
  back: "Back",
  step: "Step",
};
function ExampleNetwork({ scene, cue, onChange }: Props) {
  const t = scene.lang?.startsWith("gu") ? gu : en;
  const initial =
    typeof scene.pixels === "string" && /^[01]{9}$/.test(scene.pixels)
      ? scene.pixels
      : dot;
  const [pixels, setPixels] = useState(initial);
  const [line, setLine] = useState(scene.horizontal ? 1 : 0);
  const [stage, setStage] = useState(0);
  const [picked, pick] = useState(-1);
  const manual = useRef(false);
  const scores = (bits: string) =>
    masks.map((indices) =>
      indices.reduce((sum, i) => sum + Number(bits[i]), 0),
    );
  const totals = scores(pixels);
  const winner = totals[0] === totals[1] ? -1 : totals[0] > totals[1] ? 0 : 1;
  const mask = masks[line];
  const numbers = pixels.split("");
  useEffect(() => {
    manual.current = false;
    setStage(Math.max(0, Math.min(2, Math.floor(Number(scene.stage) || 0))));
    if (scene.pixels) setPixels(initial);
  }, [scene, initial]);
  useEffect(() => {
    if (manual.current || !cue?.text || cue.stop) return;
    const text = cue.text;
    if (/horizontal|middle row|આડી|વચ્ચેની હરોળ/i.test(text)) setLine(1);
    else if (/vertical|middle column|ઊભી|વચ્ચેનો સ્તંભ/i.test(text)) setLine(0);
  }, [cue]);
  function edit(bits: string, step = stage, target = line, cell = -1) {
    manual.current = true;
    setPixels(bits);
    setStage(step);
    setLine(target);
    pick(cell);
    const [v, h] = scores(bits);
    onChange(
      "network stage=" +
        step +
        " pixels=" +
        bits +
        " mask=" +
        (target ? "horizontal" : "vertical") +
        " vertical=" +
        v +
        " horizontal=" +
        h,
    );
  }
  return (
    <div className="sc-network">
      <div className="sc-tabs">
        {t.steps.map((s, i) => (
          <button
            key={i}
            aria-pressed={stage === i}
            onClick={() => edit(pixels, i)}
          >
            <span>{i + 1}</span>
            {s}
          </button>
        ))}
      </div>
      <div className="sc-model">
        <div className="sc-input">
          <div className="sc-label">{t.draw}</div>
          <div className="sc-matrix">
            {numbers.map((v, i) => (
              <button
                key={i}
                className={
                  stage === 1 && mask.includes(i)
                    ? "sc-selected"
                    : stage === 0 &&
                        i === 4 &&
                        picked === -1 &&
                        /middle square|black square once|વચ્ચેનો ચોરસ|ચોરસ પર એક વાર/i.test(
                          scene.say || "",
                        )
                      ? "sc-prompted"
                      : ""
                }
                aria-label={
                  t.row +
                  " " +
                  (Math.floor(i / 3) + 1) +
                  ", " +
                  t.col +
                  " " +
                  ((i % 3) + 1)
                }
                aria-pressed={v === "1"}
                onClick={() =>
                  edit(
                    pixels.slice(0, i) +
                      (v === "0" ? "1" : "0") +
                      pixels.slice(i + 1),
                    stage,
                    line,
                    i,
                  )
                }
              />
            ))}
          </div>
          <div className="sc-key">{t.values}</div>
        </div>
        <ArrowRight className="sc-arrow" aria-hidden />
        <div className="sc-output" key={stage} aria-live="polite">
          {stage === 0 ? (
            <>
              <div className="sc-label">{t.number}</div>
              <div className="sc-matrix sc-bits">
                {numbers.map((v, i) => (
                  <span
                    key={i}
                    className={
                      i === picked ? "sc-changed" : v === "1" ? "sc-on" : ""
                    }
                  >
                    {v}
                  </span>
                ))}
              </div>
              <div className="sc-key">3 × 3 = 9</div>
            </>
          ) : (
            <>
              <div className="sc-label">{t.counts}</div>
              <div className="sc-features">
                {t.names.map((label, i) => (
                  <button
                    key={i}
                    aria-pressed={stage === 1 ? i === line : i === winner}
                    onClick={() => edit(pixels, 1, i)}
                  >
                    <span className="sc-mask" aria-hidden>
                      {numbers.map((_, j) => (
                        <i
                          key={j}
                          className={masks[i].includes(j) ? "sc-on" : ""}
                        />
                      ))}
                    </span>
                    <span>{label}</span>
                    <b>{totals[i]}</b>
                  </button>
                ))}
              </div>
              <div className="sc-result">
                {stage === 1
                  ? mask.map((j) => numbers[j]).join(" + ") +
                    " = " +
                    totals[line]
                  : winner === -1
                    ? t.same
                    : t.names[winner]}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="sc-note" aria-live="polite">
        {stage === 0 && picked >= 0 ? (
          <>
            {t.row} {Math.floor(picked / 3) + 1} · {t.col} {(picked % 3) + 1}　
            {1 - Number(pixels[picked])} → {pixels[picked]}
          </>
        ) : (
          [t.first, t.second, t.third][stage]
        )}
      </div>
      <div className="sc-bottom">
        <button onClick={() => edit(dot, stage, 0)}>
          <RotateCcw />
          {t.reset}
        </button>
        <button
          className="sc-primary"
          onClick={() => edit(pixels, (stage + 1) % 3)}
        >
          {stage === 2 ? t.steps[0] : t.steps[stage + 1]}
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}

function GuidedConcept({ scene, cue, onChange }: Props) {
  const t = scene.lang?.startsWith("gu") ? gu : en;
  const labels = Array.isArray(scene.labels) ? scene.labels : [];
  const details = Array.isArray(scene.details) ? scene.details : [];
  const steps = labels
    .slice(0, 7)
    .map((name, i) => ({
      label: typeof name === "string" ? name.trim() : "",
      detail: typeof details[i] === "string" ? details[i].trim() : "",
    }))
    .filter((s) => s.label);
  const [choice, setChoice] = useState(0);
  const [attempt, pick] = useState<number | null>(
    scene.attempt != null ? Number(scene.attempt) : null,
  );
  const task = scene.challenge;
  const manual = useRef(false);
  const focus = Math.min(Math.max(choice, 0), steps.length - 1);
  useEffect(() => {
    manual.current = false;
    setChoice(Math.max(0, Math.floor(Number(scene.stage) || 0)));
  }, [scene]);
  useEffect(() => {
    if (!cue?.text || cue.stop || manual.current || !steps.length) return;
    const sentence = cue.text.toLowerCase();
    const index = steps.findIndex(({ label }) =>
      sentence.includes(label.toLowerCase()),
    );
    setChoice(index >= 0 ? index : (cue.index ?? 0));
  }, [cue, scene]);
  if (!steps.length) return null;
  function inspect(index: number) {
    manual.current = true;
    setChoice(index);
    onChange(
      "concept " +
        (scene.title || "") +
        " step=" +
        index +
        " selected=" +
        steps[index].label +
        (attempt === null
          ? ""
          : " attempt=" + attempt + " learner chose " + task?.options[attempt]),
    );
  }
  return (
    <div className="sc-guide">
      {task && (
        <div className="challenge">
          <p>{task.prompt}</p>
          <div>
            {task.options.map((option, i) => (
              <button
                key={i}
                aria-pressed={attempt === i}
                onClick={() => {
                  pick(i);
                  manual.current = true;
                  onChange(
                    "concept " +
                      scene.title +
                      " step=" +
                      focus +
                      " attempt=" +
                      i +
                      " selected=" +
                      option +
                      " prompt=" +
                      task.prompt,
                  );
                }}
              >
                {option}
              </button>
            ))}
          </div>
          {attempt !== null && <div role="status">{task.hints[attempt]}</div>}
        </div>
      )}
      <div className="sc-track">
        {steps.map((s, i) => (
          <button key={i} aria-pressed={i === focus} onClick={() => inspect(i)}>
            <span>{String(i + 1).padStart(2, "0")}</span>
            {s.label}
          </button>
        ))}
      </div>
      <div className="sc-detail">
        <button
          disabled={focus === 0}
          onClick={() => inspect(focus - 1)}
          aria-label={t.back}
        >
          <ArrowLeft />
        </button>
        <div aria-live="polite" key={focus}>
          <div className="sc-label">
            {t.step} {focus + 1} / {steps.length}
          </div>
          <b>{steps[focus].label}</b>
          {steps[focus].detail && <div>{steps[focus].detail}</div>}
        </div>
        <button
          disabled={focus === steps.length - 1}
          onClick={() => inspect(focus + 1)}
          aria-label={t.next}
        >
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
export default function Concept(props: Props) {
  return (
    <section className="sc-concept" lang={props.scene.lang?.split("-")[0]}>
      {props.scene.visual === "network" ? (
        <ExampleNetwork {...props} />
      ) : (
        <GuidedConcept {...props} />
      )}
    </section>
  );
}
