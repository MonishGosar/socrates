import { useEffect, useRef, useState } from "react";
import {
  Download,
  Trash2,
  ArrowUpRight,
  Search,
  ThumbsUp,
  ThumbsDown,
  Check,
  MessagesSquare,
} from "lucide-react";
import "./chats.css";
type Meta = { id: string; title: string; count: number; updated: number };
export async function api(id = "", init?: RequestInit) {
  const response = await fetch("/lessons" + (id ? "/" + id : ""), {
    cache: "no-store",
    ...init,
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Chat storage unavailable");
  return data;
}
export function useChats() {
  const [items, set] = useState<Meta[]>([]),
    [problem, warn] = useState(""),
    [saving, busy] = useState(false);
  const queue = useRef(Promise.resolve()),
    seq = useRef(0);
  const run = (fn: () => Promise<void>) => {
    const job = ++seq.current;
    busy(true);
    queue.current = queue.current
      .then(fn)
      .catch((e) => warn(e.message))
      .finally(() => {
        if (job === seq.current) busy(false);
      });
  };
  function refresh() {
    run(async () => set((await api()).lessons));
  }
  useEffect(refresh, []);
  function save(id: string, snapshot: any) {
    const title = String(
      snapshot.turns[0].answer.title || snapshot.turns[0].user,
    )
      .trim()
      .slice(0, 100);
    const body = JSON.stringify({ title, snapshot });
    run(async () => {
      await api(id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body,
      });
      const rows = (await api()).lessons;
      if (!rows.some((v: Meta) => v.id === id))
        throw Error("Allow site cookies to save chats.");
      set(rows);
      warn("");
    });
  }
  function remove(id: string, done: () => void) {
    run(async () => {
      await api(id, { method: "DELETE" });
      set((old) => old.filter((m) => m.id !== id));
      warn("");
      done();
    });
  }
  return { items, problem, saving, save, remove, refresh, run };
}
export function Chats({
  items,
  active,
  load,
  remove,
}: {
  items: Meta[];
  active: string;
  load: (id: string) => void;
  remove: (id: string) => void;
}) {
  const [q, Q] = useState(""),
    [confirm, C] = useState("");
  const list = items.filter((i) =>
    i.title.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <p className="hint">
        Saved in this browser’s private history. Reopen a lesson and tap Talk to
        continue.
      </p>
      <label className="filter">
        <Search size={17} />
        <input
          aria-label="Search chats"
          placeholder="Search chats"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      </label>
      {!list.length && (
        <p className="empty">
          {q
            ? "No matching chats."
            : "Your first chat will appear here after Socrates replies."}
        </p>
      )}
      {list.map((item) => (
        <div className="chatrow" key={item.id}>
          {confirm === item.id ? (
            <>
              <span>Delete this chat permanently?</span>
              <button onClick={() => C("")}>Cancel</button>
              <button
                className="danger"
                onClick={() => {
                  remove(item.id);
                  C("");
                }}
              >
                Delete
              </button>
            </>
          ) : (
            <>
              <button className="chatname" onClick={() => load(item.id)}>
                <MessagesSquare size={18} />
                <span>
                  {item.title}
                  <small>
                    {active === item.id ? "Current · " : ""}
                    {item.count} {item.count === 1 ? "turn" : "turns"} ·{" "}
                    {new Date(item.updated).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </small>
                </span>
                <ArrowUpRight size={15} />
              </button>
              <button
                onClick={() => C(item.id)}
                title="Delete chat"
                aria-label="Delete chat"
              >
                <Trash2 size={16} />
              </button>
            </>
          )}
        </div>
      ))}
    </>
  );
}
export function Transcript({
  log,
  selection,
  update,
}: {
  log: any[];
  selection: string;
  update: (turns: any[]) => void;
}) {
  function download(json: boolean) {
    const value = json
      ? JSON.stringify(
          { schema: 1, currentBoard: selection, turns: log },
          null,
          2,
        )
      : log
          .map((m) =>
            [
              "You",
              m.user,
              "",
              "Socrates",
              m.say,
              m.report || "",
              m.feedback || "",
            ].join("\n"),
          )
          .join("\n\n");
    const a = document.createElement("a");
    a.download =
      "Socrates-" +
      new Date().toISOString().slice(0, 10) +
      (json ? ".json" : ".txt");
    a.href = URL.createObjectURL(
      new Blob([value], { type: json ? "application/json" : "text/plain" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  if (!log.length) return <p>Start talking to see your conversation here.</p>;
  return (
    <>
      <div className="export">
        <button onClick={() => download(false)}>
          <Download />
          Text
        </button>
        <button onClick={() => download(true)}>
          <Download />
          Evaluation JSON
        </button>
      </div>
      {log.map((m, j) => {
        const rate = (v: string) =>
          update(
            log.map((t, i) =>
              i === j ? { ...t, feedback: t.feedback === v ? "" : v } : t,
            ),
          );
        return (
          <div className="turn" key={j} lang={m.answer?.lang}>
            <small>YOU · {j + 1}</small>
            <p>{m.user}</p>
            <small>SOCRATES</small>
            <p>{m.say}</p>
            {typeof m.report === "string" && m.report && <pre>{m.report}</pre>}
            <div className="ratings">
              {["Helpful", "Too advanced", "Wrong visual", "Incorrect"].map(
                (label, i) => (
                  <button
                    key={label}
                    aria-pressed={m.feedback === label}
                    onClick={() => rate(label)}
                  >
                    {m.feedback === label ? (
                      <Check />
                    ) : !i ? (
                      <ThumbsUp />
                    ) : i === 1 ? (
                      <ThumbsDown />
                    ) : null}
                    {label}
                  </button>
                ),
              )}
            </div>
          </div>
        );
      })}
      <small>
        Feedback stays with this chat and is included in the evaluation export.
      </small>
    </>
  );
}
