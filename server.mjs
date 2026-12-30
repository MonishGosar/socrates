import { handleStorage } from "./storage.mjs";
import { opening } from "./openings.mjs";
import { classify, semantic } from "./turns.mjs";
import { norm, unfinished } from "./routing.mjs";
import next from "next";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { AbstractAgent } from "@ag-ui/client";
import { Observable } from "rxjs";
import { CopilotRuntime } from "@copilotkit/runtime/v2";
import { createCopilotNodeListener } from "@copilotkit/runtime/v2/node";
import { teach } from "./teach.mjs";
const identity = (p) =>
  JSON.stringify([norm(p.user), p.lang, p.board, p.history]);
function prepare(session, event) {
  if (!session.context) return;
  const intent = classify(event.text, session.context.history);
  if (intent === "hold" || intent === "pause") return;
  if (
    intent === "uncertain" &&
    session.judge?.text !== norm(event.text) &&
    session.attempts < 2
  )
    session.judge = {
      text: norm(event.text),
      result: semantic(event.text, session),
    };
  const p = {
    ...session.context,
    user: event.text,
    lang:
      session.context.lang === "unknown"
        ? event.language || "en-IN"
        : session.context.lang,
  };
  if (
    !session.context ||
    session.attempts >= 2 ||
    session.draft ||
    unfinished(p.user) ||
    p.user.trim().length < 3
  )
    return;
  session.attempts++;
  const d = {
    text: norm(event.text),
    id: identity(p),
    abort: new AbortController(),
    queue: [],
  };
  session.draft = d;
  d.emit = (v) => {
    if (v.error) d.bad = true;
    d.queue.push(["emit", v]);
  };
  d.play = (v) => d.queue.push(["play", v]);
  d.result = teach(
    p,
    session.key,
    d.abort.signal,
    (v) => d.emit(v),
    (v) => d.play(v),
  );
}
const sessions = new Map();
class Tutor extends AbstractAgent {
  clone() {
    return new Tutor();
  }
  run(input) {
    return new Observable((sub) => {
      const { threadId, runId, forwardedProps: p } = input;
      const emit = (type, fields = {}) => sub.next({ type, ...fields });
      emit("RUN_STARTED", { threadId, runId });
      const session = sessions.get(p.session);
      if (!session || session.turn !== p.turn) {
        emit("RUN_ERROR", { message: "Session ended" });
        sub.complete();
        return;
      }
      const { controller } = session;
      const custom = (value) => emit("CUSTOM", { name: "lesson", value });
      const play = (chunk) => {
        if (!controller.signal.aborted && session.turn === p.turn)
          session.socket.send(chunk);
      };
      const draft = session.draft;
      session.draft = null;
      const reuse = draft && draft.id === identity(p) && !draft.bad;
      session.socket.send(
        JSON.stringify({ event: reuse ? "draft.matched" : "draft.fresh" }),
      );
      if (!reuse) draft?.abort.abort();
      if (reuse) {
        controller.signal.addEventListener("abort", () => draft.abort.abort(), {
          once: true,
        });
        draft.emit = custom;
        draft.play = play;
        for (const [kind, value] of draft.queue) draft[kind](value);
        draft.queue.length = 0;
      }
      (reuse
        ? draft.result
        : teach(p, session.key, controller.signal, custom, play)
      )
        .then((answer) => {
          if (answer) {
            const messageId = crypto.randomUUID();
            emit("TEXT_MESSAGE_START", { messageId, role: "assistant" });
            emit("TEXT_MESSAGE_CONTENT", { messageId, delta: answer.say });
            emit("TEXT_MESSAGE_END", { messageId });
          }
        })
        .catch(() =>
          custom({ error: "The lesson was interrupted. Please try again." }),
        )
        .finally(() => {
          emit("RUN_FINISHED", { threadId, runId });
          sub.complete();
        });
    });
  }
}
const runtime = new CopilotRuntime({
  agents: { default: new Tutor({ description: "Socratic voice tutor" }) },
});
const copilot = createCopilotNodeListener({ runtime, basePath: "/copilot" });
const app = next({ dev: false });
await app.prepare();
const handle = app.getRequestHandler();
const server = createServer((req, res) => {
  if (req.url.startsWith("/lessons")) return handleStorage(req, res);
  if (req.url === "/favicon.ico") {
    res.writeHead(302, { location: "/favicon.svg" });
    res.end();
    return;
  }
  if (req.url.startsWith("/copilot")) {
    if (req.headers["sec-fetch-site"] === "cross-site") {
      res.writeHead(403);
      res.end();
      return;
    }
    return copilot(req, res);
  }
  return handle(req, res);
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 65536 });
server.on("upgrade", (req, socket, head) => {
  if (
    req.url != "/voice" ||
    !req.headers.origin ||
    (req.headers.origin !== process.env.SOCRATES_PREVIEW_ORIGIN &&
      new URL(req.headers.origin).host !==
        (req.headers["x-forwarded-host"] || req.headers.host))
  )
    return socket.destroy();
  wss.handleUpgrade(req, socket, head, (client) =>
    wss.emit("connection", client),
  );
});
wss.on("connection", (socket) => {
  const id = crypto.randomUUID();
  let upstream,
    session,
    queue = [];
  const send = (data) => {
    if (socket.readyState === 1) socket.send(JSON.stringify(data));
  };
  let timer,
    hold,
    fragment = "";
  const discard = () => {
    clearTimeout(timer);
    session?.draft?.abort.abort();
    if (session) session.draft = null;
  };
  const close = () => {
    clearTimeout(hold);
    discard();
    sessions.delete(id);
    session?.controller.abort();
    upstream?.close();
    socket.close();
  };
  socket.on("close", close);
  socket.on("error", close);
  socket.on("message", (buf, binary) => {
    try {
      if (binary) {
        if (session && session.active) {
          let energy = 0;
          for (let i = 0; i + 1 < buf.length; i += 2)
            energy += buf.readInt16LE(i) ** 2;
          session.quiet =
            energy < (buf.length * 220 * 220) / 2 ? session.quiet + 1 : 0;
          if (session.quiet === 1 && session.partial && session.context)
            prepare(session, session.partial);
        }
        const data = JSON.stringify({
          event: "audio_input",
          audio: buf.toString("base64"),
        });
        if (upstream?.readyState === 1) upstream.send(data);
        else if (queue.length < 160) queue.push(data);
        return;
      }
      const msg = JSON.parse(buf);
      if (msg.event === "context" && session) {
        session.context = {
          board: msg.board,
          lang: msg.lang,
          history: msg.history,
        };
        return;
      }
      if (msg.event === "interrupt") {
        session?.controller.abort();
        return;
      }
      if (upstream) return;
      const key = msg.key || process.env.SARVAM_API_KEY;
      session = { socket, key, controller: new AbortController(), turn: 0 };
      sessions.set(id, session);
      fetch("https://api.sarvam.ai/v2/models", {
        signal: AbortSignal.timeout(3500),
      })
        .then((r) => r.arrayBuffer())
        .catch(() => {});
      const lang =
        msg.lang === "unknown"
          ? "auto"
          : msg.lang === "od-IN"
            ? "or-IN"
            : msg.lang;
      upstream = new WebSocket(
        "wss://api.sarvam.ai/speech-to-text-realtime/ws?model=saaras:v4&silence_duration_ms=210&sample_rate=16000&encoding=linear16&language_code=" +
          encodeURIComponent(lang),
        "api-subscription-key." + key,
      );
      upstream.onopen = () => {
        queue.forEach((v) => upstream.send(v));
        queue = [];
      };
      upstream.onmessage = ({ data }) => {
        const event = JSON.parse(data);
        const forward = () =>
          send({ ...event, session: id, turn: session.turn });
        if (event.event === "vad.speech_start") {
          session.active = true;
          session.controller.abort();
          session.controller = new AbortController();
          session.quiet = 0;
          session.partial = null;
          session.judge = null;
          session.attempts = 0;
          clearTimeout(hold);
          discard();
        }
        if (event.event === "transcript.partial" && event.text) {
          if (fragment) event.text = fragment + " " + event.text;
          clearTimeout(timer);
          session.partial = event;
          if (session.draft && session.draft.text !== norm(event.text))
            discard();
          if (
            !session.draft &&
            session.context &&
            (event.text.split(" ").length >= 3 ||
              event.text.length > 12 ||
              /^(yes|no|street|animal|ai)$/i.test(event.text))
          )
            timer = setTimeout(
              () => prepare(session, event),
              session.quiet >= 1 ? 0 : 220,
            );
        }
        if (event.event === "transcript.final" && event.text?.trim()) {
          clearTimeout(timer);
          if (fragment) event.text = fragment + " " + event.text;
          session.active = false;
          const commit = () => {
            fragment = "";
            session.controller.abort();
            session.controller = new AbortController();
            session.turn++;
            forward();
            const ctx = session.context;
            if (ctx) {
              const language =
                ctx.lang === "unknown" ? event.language || "en-IN" : ctx.lang;
              const intro = opening(
                event.text,
                language,
                ctx.board,
                ctx.history,
              );
              if (intro) {
                const { audio, ...detail } = intro;
                send({ event: "cue", index: 0, opening: true, ...detail });
                for (let offset = 0; offset < audio.length; offset += 12000)
                  socket.send(audio.subarray(offset, offset + 12000));
              }
            }
            // Audio stays on the low-latency socket. CopilotKit delivers board and history.
            const d = session.draft;
            if (d && !d.bad && d.text === norm(event.text) && session.context) {
              const lang =
                session.context.lang === "unknown"
                  ? event.language || "en-IN"
                  : session.context.lang;
              if (
                d.id ===
                identity({ ...session.context, user: event.text, lang })
              ) {
                const active = session.controller.signal;
                d.play = (chunk) => {
                  if (!active.aborted && socket.readyState === 1)
                    socket.send(chunk);
                };
                for (const [type, value] of d.queue)
                  if (type === "play") d.play(value);
                d.queue = d.queue.filter(([type]) => type !== "play");
              }
            }
          };
          const decide = (intent) => {
            if (intent === "pause") {
              discard();
              fragment = "";
              send({ event: "pause" });
              return;
            }
            if (intent === "hold" || intent === "uncertain") {
              fragment = event.text.replace(/[.?!]+$/, "");
              send({ event: "waiting", text: fragment });
              hold = setTimeout(commit, intent === "hold" ? 1450 : 450);
            } else commit();
          };
          const intent = classify(event.text, session.context?.history);
          if (intent === "uncertain") {
            const current = session.controller;
            const verdict =
              session.judge?.text === norm(event.text)
                ? session.judge.result
                : semantic(event.text, session);
            fragment = event.text;
            Promise.race([
              verdict,
              new Promise((resolve) =>
                setTimeout(() => resolve("uncertain"), 350),
              ),
            ]).then((result) => {
              if (
                !session.active &&
                session.controller === current &&
                socket.readyState === 1
              )
                decide(result);
            });
          } else decide(intent);
          return;
        }
        forward();
      };
      upstream.onerror = () => {
        send({ event: "error" });
        close();
      };
      upstream.onclose = close;
    } catch {
      close();
    }
  });
});
server.listen(Number(process.argv[2] || 3000), "0.0.0.0");
