"use client";
import { useRef, useState, useEffect } from "react";
import {
  Settings2,
  Landmark,
  Mic,
  ScrollText,
  X,
  Orbit,
  ChartSpline,
  Waves,
  ChevronDown,
  Globe2,
  Square,
  Plus,
  History,
} from "lucide-react";

import { CopilotKitProvider, useAgent } from "@copilotkit/react-core/v2";
import RSI from "./RSI";
import { selection as rsiSelection, values as rsiValues } from "./rsi.mjs";
import Bayes from "./Bayes";
import Concept from "./Concept";
import { api, Chats, Transcript, useChats } from "./Chats";
import { Board } from "./Board";
import Gravity from "./Gravity";
import { listen } from "./voice";
const topics = ["Gravity", "Sound waves", "Compound interest"];
const languages = [
  "Auto",
  "English",
  "Hindi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Malayalam",
  "Bengali",
  "Marathi",
  "Gujarati",
  "Punjabi",
  "Odia",
];
const codes = [
  "unknown",
  "en-IN",
  "hi-IN",
  "ta-IN",
  "te-IN",
  "kn-IN",
  "ml-IN",
  "bn-IN",
  "mr-IN",
  "gu-IN",
  "pa-IN",
  "od-IN",
];
// Adapted from ibelick/prompt-kit PulseDotLoader for local CSS
function PulseDotLoader() {
  return <b aria-hidden="true" />;
}
function Example({
  live = false,
  i,
  n,
  change,
}: {
  live?: boolean;
  i: number;
  n: number;
  change: (v: number) => void;
}) {
  const y = (x: number) =>
    i === 0
      ? 45 + 200 * (n / 10) * (x / 500) ** 2
      : i === 1
        ? 145 - 85 * Math.sin((x * n * Math.PI) / 250)
        : 240 - 65 * (1 + n / 100) ** (x / 50);
  return (
    <>
      <svg viewBox="0 0 600 290" width="100%">
        {[45, 95, 145, 195, 245].map((v) => (
          <path
            key={v}
            d={"M50 " + v + "h500"}
            stroke="#d3d9e0"
            strokeDasharray="4 5"
          />
        ))}
        <path d="M50 25V245H550" stroke="#9099a9" fill="none" />
        <polyline
          pathLength="1"
          className="draw-curve"
          points={Array.from({ length: 501 }, (_, x) =>
            [50 + x, y(x)].join(","),
          ).join(" ")}
          stroke="#254994"
          strokeWidth="3"
          fill="none"
        />
        <circle cx="550" cy={y(500)} r="8" fill="coral" />
        <text x="300" y="275" textAnchor="middle">
          {["Time (0–2 seconds)", "Time (0–1 second)", "Time (0–10 years)"][i]}
        </text>
      </svg>
      <label>
        {["Gravity", "Frequency", "Annual rate"][i]} · {n}
        {[" m/s²", " Hz", "%"][i]}{" "}
        <input
          type="range"
          step={i === 0 ? 0.1 : 1}
          min="1"
          max="10"
          value={n}
          onChange={(e) => change(+e.target.value)}
        />
      </label>
      <p>
        {
          [
            "Distance fallen from rest after two seconds is " +
              2 * n +
              " m. What happens if gravity doubles?",
            "Count the cycles in one second. What changes when you raise the frequency?",
            "₹100 grows to ₹" +
              (100 * (1 + n / 100) ** 10).toFixed(2) +
              " in ten years. Why does the curve get steeper?",
          ][i].split(live ? ". " : "\n")[0]
        }
      </p>
    </>
  );
}
export default function Home() {
  return (
    <CopilotKitProvider runtimeUrl="/copilot">
      <Lesson />
    </CopilotKitProvider>
  );
}
function Lesson() {
  const { agent, isReady } = useAgent({ agentId: "default" });

  const [panel, P] = useState(""),
    [key, K] = useState(""),
    [lang, L] = useState(0),
    [status, S] = useState(""),
    [error, E] = useState(""),
    [example, I] = useState(-1),
    [n, N] = useState(5),
    [log, H] = useState<any[]>([]),
    [board, B] = useState(""),
    [title, T] = useState("");
  const [frame, Frame] = useState("");
  const [settings, Settings] = useState<any>(null);
  const [cue, Cue] = useState<any>(null);
  const [scene, Scene] = useState<any>(null);
  const [preview, show] = useState("");
  const slider = useRef("");
  const control = useRef<AbortController | null>(null),
    history = useRef<any[]>([]),
    drawing = useRef("");
  const chats = useChats();
  const [id, ID] = useState("");
  const [selection, Select] = useState("");
  const [restored, Restored] = useState(false);
  const [issue, Issue] = useState("");
  const lastLoaded = useRef<any>(null);
  function interact(v: string) {
    slider.current = v;
    Select(v);
  }
  useEffect(() => {
    if (!log.length || !id || lastLoaded.current === log) {
      lastLoaded.current = null;
      return;
    }
    lastLoaded.current = null;
    chats.save(id, {
      turns: log,
      lang,
      scene,
      selection: slider.current,
      example,
      n,
      settings,
      board,
      title,
    });
  }, [log, lang, selection, n, id]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") P("");
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    const main = document.querySelector("main");
    if (main) main.scrollTop = 0;
  }, [id, log.length]);
  function load(chatId: string) {
    stop();
    Issue("");
    chats.run(async () => {
      try {
        const { snapshot: d } = await api(chatId);
        reset();
        ID(chatId);
        lastLoaded.current = d.turns;
        H(d.turns);
        T(d.title);
        L(d.lang);
        I(d.example);
        N(d.n);
        Settings(d.settings);
        B(d.board);
        drawing.current = d.board;
        slider.current = d.selection || "";
        Select(slider.current);
        let restoredScene = d.scene;
        if (
          d.scene?.visual === "network" &&
          slider.current.startsWith("network")
        ) {
          restoredScene = {
            ...d.scene,
            horizontal: slider.current.includes("mask=horizontal"),
            pixels:
              slider.current.match(/pixels=([01]{9})/)?.[1] || d.scene.pixels,
            stage: Number(
              slider.current.match(/stage=(\d)/)?.[1] ?? d.scene.stage,
            ),
          };
        }
        if (d.scene?.visual === "rsi")
          restoredScene = { ...d.scene, ...rsiValues(slider.current, d.scene) };
        if (d.scene?.visual === "bayes")
          restoredScene = {
            ...d.scene,
            prior: Number(
              slider.current.match(/prior=(\d+)/)?.[1] ?? d.scene.prior,
            ),
          };
        if (d.scene?.visual === "concept")
          restoredScene = {
            ...d.scene,
            attempt: slider.current.match(/attempt=(0|1)/)?.[1],
            stage: Number(
              slider.current.match(/step=(\d)/)?.[1] ?? d.scene.stage,
            ),
          };
        if (
          d.scene?.visual === "coils" ||
          d.scene?.visual === "clarify" ||
          d.scene?.visual === "attention"
        )
          restoredScene = { ...d.scene, restoredSelection: slider.current };
        if (d.example === 0)
          Settings({
            ...d.settings,
            height:
              Number(slider.current.match(/height=([\d.]+)/)?.[1]) ||
              d.settings?.height,
            mass:
              Number(slider.current.match(/mass=([\d.]+)/)?.[1]) ||
              d.settings?.mass,
          });
        Scene(restoredScene);
        history.current = d.turns.flatMap((m: any) => [
          { role: "user", content: m.user },
          {
            role: "assistant",
            content: JSON.stringify({ ...m.answer, svg: undefined }),
          },
        ]);
        Restored(true);
        P("");
      } catch {
        Issue("Could not open this chat. Refresh history and try again.");
      }
    });
  }
  function stop() {
    control.current?.abort();
    Cue(null);
    Frame("");
    show("");
    control.current = null;
    S("");
  }
  function reset() {
    P("");
    ID("");
    Select("");
    Restored(false);
    lastLoaded.current = null;
    stop();
    H([]);
    Settings(null);
    Scene(null);
    history.current = [];
    drawing.current = "";
    slider.current = "";
    B("");
    T("");
    I(-1);
    E("");
    N(5);
  }
  async function talk(token = key) {
    if (control.current) {
      stop();
      return;
    }
    if (!id) ID(crypto.randomUUID());
    Restored(false);
    const c = new AbortController();
    control.current = c;
    const fail = (msg: string) => {
      if (!c.signal.aborted) {
        stop();
        E(msg);
      }
    };
    E("");
    S("Connecting");
    try {
      if (
        !token &&
        !(await (await fetch("/api", { signal: c.signal })).json()).ready
      ) {
        stop();
        P("Connect Sarvam");
        return;
      }
      await listen(
        async (msg, valid) => {
          const user = msg.text;
          const language = lang ? codes[lang] : msg.language || codes[lang];
          const target =
            language === "or-IN"
              ? "od-IN"
              : codes.includes(language) && language !== "unknown"
                ? language
                : "en-IN";
          agent.setMessages([
            { id: crypto.randomUUID(), role: "user", content: user },
          ]);
          let received = false;
          await agent.runAgent(
            {
              forwardedProps: {
                session: msg.session,
                turn: msg.turn,
                user,
                lang: target,
                history: history.current.slice(-16),
                board:
                  slider.current ||
                  drawing.current ||
                  (example >= 0 ? topics[example] + " slider value " + n : ""),
              },
            },
            {
              onCustomEvent: ({ event }) => {
                if (!valid() || event.name !== "lesson") return;
                const { answer, preview, error, frame } = event.value;
                if (typeof frame === "string")
                  Frame(
                    frame.replace(
                      /<svg(?![^>]*xmlns=)/,
                      "<svg xmlns='http://www.w3.org/2000/svg'",
                    ),
                  );
                if (error) {
                  fail(error);
                  return;
                }
                if (preview && !document.querySelector("p[data-beat]"))
                  show(preview);
                if (!answer) return;
                received = true;
                Frame("");
                history.current.push(
                  { role: "user", content: user },
                  {
                    role: "assistant",
                    content: JSON.stringify({ ...answer, svg: undefined }),
                  },
                );
                H((old) => [
                  ...old,
                  {
                    user,
                    inputBoard: slider.current,
                    say: answer.say,
                    report: answer.report,
                    answer,
                    created: Date.now(),
                  },
                ]);
                if (answer.visual !== "keep") {
                  Scene(
                    [
                      "clarify",
                      "coils",
                      "attention",
                      "network",
                      "bayes",
                      "rsi",
                      "concept",
                      "flow",
                    ].includes(answer.visual)
                      ? answer
                      : null,
                  );
                  B("");
                  I(-1);
                  drawing.current = "";
                  slider.current =
                    answer.visual === "rsi"
                      ? rsiSelection(answer.gain, answer.loss)
                      : answer.visual === "bayes"
                        ? "bayes forecast prior=" + answer.prior
                        : answer.visual === "network"
                          ? "network stage=" +
                            answer.stage +
                            " pixels=" +
                            answer.pixels
                          : answer.visual +
                            " " +
                            (answer.title || "") +
                            " " +
                            (answer.value ?? "");
                  Select(slider.current);
                }
                T(
                  String(answer.title || "Lesson").replace(/^./, (c) =>
                    c.toUpperCase(),
                  ),
                );
                const topic = String(answer.title);
                const recognized = [
                  /gravity|gravitational|free fall/i,
                  /sound waves?|acoustics/i,
                  /compound interest|compounding/i,
                ].findIndex((re) => re.test(topic));
                const idx =
                  !answer.visual && recognized >= 0
                    ? recognized
                    : answer.interactive == null
                      ? -1
                      : Number(answer.interactive);
                if (Number.isInteger(idx) && topics[idx]) {
                  const val = Math.min(
                    10,
                    Math.max(1, Number(answer.value) || 5),
                  );
                  I(idx);
                  if (idx === 0)
                    Settings({ height: answer.height, mass: answer.mass });
                  N(val);
                  slider.current = topics[idx] + " slider value " + val;
                  drawing.current = "";
                  B("");
                } else if (answer.svg) {
                  I(-1);
                  slider.current = "";
                }
                if (
                  !topics[idx] &&
                  typeof answer.svg === "string" &&
                  answer.svg.includes("<svg")
                ) {
                  const svg = answer.svg.replace(
                    /<svg(?![^>]*xmlns=)/,
                    "<svg xmlns='http://www.w3.org/2000/svg'",
                  );
                  drawing.current = svg;
                  B(svg);
                }
              },
            },
          );
          if (valid() && !received)
            fail("No lesson received. Please try again.");
        },
        (s) => {
          if (!c.signal.aborted) {
            if (s === "Listening") Frame("");
            S(s);
          }
        },
        fail,
        c.signal,
        token,
        codes[lang],
        show,
        () => ({
          lang: codes[lang],
          history: history.current.slice(-16),
          board:
            slider.current ||
            drawing.current ||
            (example >= 0 ? topics[example] + " slider value " + n : ""),
        }),
        (marker) => {
          if (marker.opening) {
            T(marker.title);
            const index = ["gravity", "waves", "interest"].indexOf(
              marker.visual,
            );
            I(index);
            if (index >= 0) N(index === 0 ? 9.8 : 5);
            else Scene({ visual: marker.visual, lang: marker.lang, value: 5 });
          }
          Cue(marker);
        },
      );
    } catch {
      fail("Microphone unavailable. Allow microphone access and try again.");
    }
  }
  function open(name: string) {
    if (name !== "Transcript") stop();
    if (name === "History") {
      Issue("");
      chats.refresh();
    }
    P(name);
  }
  const intro = cue?.opening && !log.length ? cue : null;
  const latest =
    log.at(-1) || (intro ? { say: intro.text, answer: intro } : null);
  return (
    <>
      <header>
        <strong>
          <Landmark size={31} strokeWidth={1.5} />
          Socrates
        </strong>
        <span className="tag">Voice tutor</span>
        <div style={{ flex: 1 }} />
        <button
          className="new-chat"
          onClick={reset}
          title="New lesson"
          aria-label="New chat"
        >
          <Plus />
          <span>New chat</span>
        </button>
        <button
          onClick={() => open("History")}
          aria-label="History"
          title="History"
        >
          <History />
          <span>History</span>
        </button>
        <button onClick={() => open("Transcript")} aria-label="Transcript">
          <ScrollText />
          <span>Transcript</span>
        </button>
        <button aria-label="Settings" onClick={() => open("Settings")}>
          <Settings2 />
        </button>
      </header>
      <main>
        {frame ? (
          <article>
            <img
              style={{ animation: "none" }}
              alt="Drawing the lesson"
              src={
                "data:image/svg+xml;charset=utf-8," + encodeURIComponent(frame)
              }
            />
          </article>
        ) : !latest && example < 0 ? (
          <section>
            <img
              className="portrait"
              src="/socrates.png"
              alt="Socrates in ancient Athens"
            />
            <h1>
              What shall we <em>explore?</em>
            </h1>
            <p>
              {status
                ? "Tell me what you’d like to learn."
                : "Tap Talk to ask a question. We’ll explore it together."}
            </p>
            <div className="topics">
              {topics.map((t, j) => {
                const Icon = [Orbit, Waves, ChartSpline][j];
                return (
                  <button
                    key={t}
                    onClick={() => {
                      reset();
                      I(j);
                      if (j === 0) N(9.8);
                    }}
                  >
                    <Icon />
                    {t}
                  </button>
                );
              })}
            </div>
            {!status && chats.items[0] && (
              <button
                className="resume"
                onClick={() => load(chats.items[0].id)}
              >
                <History />
                Continue · <span>{chats.items[0].title}</span>
              </button>
            )}
          </section>
        ) : (
          <article lang={latest?.answer?.lang}>
            <small>
              {restored
                ? latest?.answer?.lang === "gu-IN"
                  ? "પાઠ ચાલુ રાખવા Talk દબાવો"
                  : "RESUMED · TAP TALK TO CONTINUE"
                : latest
                  ? latest.answer?.lang === "gu-IN"
                    ? "તમારો પાઠ"
                    : "YOUR LESSON"
                  : "INTERACTIVE EXAMPLE"}
            </small>
            <h2>{latest ? title : topics[example]}</h2>
            {latest ? (
              <>
                {scene &&
                  (scene.visual === "rsi" ? (
                    <RSI
                      key={id + log.length}
                      scene={scene}
                      onChange={interact}
                      cue={cue}
                    />
                  ) : scene.visual === "bayes" ? (
                    <Bayes
                      scene={scene}
                      key={id + log.length}
                      onChange={interact}
                    />
                  ) : ["network", "concept"].includes(scene.visual) ? (
                    <Concept
                      key={id + log.length}
                      scene={scene}
                      cue={cue}
                      onChange={interact}
                    />
                  ) : (
                    <Board
                      key={id + scene.visual + Math.max(1, log.length)}
                      scene={scene}
                      cue={cue}
                      onChange={interact}
                    />
                  ))}
                {board && (
                  <img
                    alt="Lesson diagram"
                    src={
                      "data:image/svg+xml;charset=utf-8," +
                      encodeURIComponent(board)
                    }
                  />
                )}
                {example === 0 && (
                  <Gravity
                    settings={settings}
                    details={interact}
                    g={n}
                    cue={cue}
                    change={(v) => {
                      N(v);
                      slider.current = "gravity g=" + v;
                    }}
                  />
                )}
                {example > 0 && (
                  <Example
                    live
                    i={example}
                    n={n}
                    change={(v) => {
                      N(v);
                      slider.current = topics[example] + " slider value " + v;
                    }}
                  />
                )}
                {typeof latest.report === "string" && latest.report && (
                  <pre>{latest.report}</pre>
                )}
                {status !== "Speaking" &&
                  selection &&
                  (/mask=|selected=|secondary turns|^attention (wide|tired)/.test(
                    selection,
                  ) ||
                    (scene?.visual === "rsi" &&
                      selection !==
                        rsiSelection(latest.answer.gain, latest.answer.loss)) ||
                    (scene?.visual === "bayes" &&
                      selection !== "bayes forecast prior=" + scene.prior)) && (
                    <small className="lastReply">
                      {latest.answer?.lang === "gu-IN"
                        ? "સોક્રેટીસનો છેલ્લો જવાબ"
                        : "Last spoken reply · before your edits"}
                    </small>
                  )}
                <p data-beat={cue?.index ?? -1}>
                  {status === "Speaking" && cue?.text ? cue.text : latest.say}
                </p>
              </>
            ) : example === 0 ? (
              <Gravity
                settings={settings}
                details={(value) => (slider.current = value)}
                g={n}
                change={(v) => {
                  N(v);
                  slider.current = "gravity g=" + v;
                }}
                cue={null}
              />
            ) : (
              <Example
                i={example}
                n={n}
                change={(v) => {
                  N(v);
                  slider.current = topics[example] + " slider value " + v;
                }}
              />
            )}
          </article>
        )}
      </main>
      <footer>
        {preview && (
          <div className="preview" aria-live="polite">
            {preview}
          </div>
        )}
        {chats.problem && <div role="alert">{chats.problem}</div>}
        {error && <div role="alert">{error}</div>}
        <div className="dock">
          <button title="Language" onClick={() => open("Language")}>
            <Globe2 />
            {languages[lang]}
            <ChevronDown size={14} />
          </button>
          <button disabled={!isReady} className="talk" onClick={() => talk()}>
            {status ? (
              <>
                <Square fill="white" size={15} />
                {status}
                <PulseDotLoader />
              </>
            ) : (
              <>
                <Mic />
                Talk
              </>
            )}
          </button>
          <div className="wave" aria-hidden>
            {[5, 10, 17, 9, 24, 31, 16, 23, 12, 18, 8, 5].map((h, j) => (
              <i
                key={j}
                style={{ height: h, animationDelay: j * 0.09 + "s" }}
              />
            ))}
          </div>
        </div>
        <small>
          {status
            ? "Tap to stop  ·  Speak to interrupt"
            : log.length
              ? chats.saving
                ? "Saving chat…"
                : chats.problem
                  ? "Save failed"
                  : "Saved · Open Transcript to review"
              : "Powered by Sarvam AI · Chats saved for this browser"}
        </small>
      </footer>
      {panel && (
        <div className="shade" onClick={() => P("")}>
          <aside
            className={
              ["Transcript", "History"].includes(panel) ? "journal" : ""
            }
            role="dialog"
            aria-label={panel}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              style={{ float: "right" }}
              onClick={() => P("")}
              aria-label="Close"
            >
              <X />
            </button>
            <h2>{panel}</h2>
            {panel === "Transcript" ? (
              <Transcript log={log} update={H} selection={selection} />
            ) : panel === "History" ? (
              <>
                {(issue || chats.problem) && (
                  <p role="alert">{issue || chats.problem}</p>
                )}
                <Chats
                  items={chats.items}
                  active={id}
                  load={load}
                  remove={(x) =>
                    chats.remove(x, () => {
                      if (x === id) reset();
                    })
                  }
                />
              </>
            ) : panel === "Language" ? (
              languages.map((l, j) => (
                <button
                  key={l}
                  onClick={() => {
                    L(j);
                    P("");
                  }}
                >
                  {l}
                  {lang === j ? " ✓" : ""}
                </button>
              ))
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  P("");
                  if (panel !== "Settings") talk(key);
                }}
              >
                <p>
                  Voice sessions send audio, lesson context and replies through
                  this server to Sarvam. Your key stays in memory until you
                  reload. Socrates saves text, feedback and board state in
                  SQLite for this browser. Audio is not saved in chat history.
                  Delete chats in History.
                </p>
                <label>
                  Sarvam API key
                  <input
                    type="password"
                    required={panel !== "Settings"}
                    autoComplete="off"
                    placeholder="Enter your key"
                    value={key}
                    onChange={(e) => K(e.target.value.trim())}
                  />
                </label>
                <button className="talk">
                  {panel === "Settings" ? "Save" : "Start talking"}
                </button>
              </form>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
