import { useState, useEffect, useRef } from "react";
import { Play, Pause, RotateCcw } from "lucide-react";

export default function Gravity({
  g,
  change,
  details,
  settings,
  cue,
}: {
  g: number;
  change: (n: number) => void;
  cue: any;
  details: (s: string) => void;
  settings: any;
}) {
  const [time, setTime] = useState(0),
    [run, play] = useState(true),
    [height, H] = useState(
      Math.max(2, Math.min(40, +settings?.height || 19.6)),
    ),
    [mass, M] = useState(Math.max(1, Math.min(10, +settings?.mass || 1))),
    [slow, Slow] = useState(false),
    [panel, P] = useState("fall");
  const moon = 1.62,
    end = Math.sqrt((2 * height) / Math.min(g, moon)),
    limit = Math.sqrt((2 * height) / g);
  const last = useRef(0);
  useEffect(() => {
    if (settings?.height)
      H(Math.max(2, Math.min(40, +settings.height || 19.6)));
    if (settings?.mass) M(Math.max(1, Math.min(10, +settings.mass || 1)));
  }, [settings]);
  useEffect(() => {
    details("gravity g=" + g + " height=" + height + " mass=" + mass);
  }, [height, mass, g, settings]);
  function reset() {
    setTime(0);
    play(true);
  }
  useEffect(() => {
    if (!cue) return;
    if (cue.stop) {
      play(false);
      return;
    }
    const t = cue.text.toLowerCase();
    if (/force|mass|newton|weight|heavier/.test(t)) P("force");
    else if (/chart|graph|curve|speed|accelerat|second/.test(t)) P("graph");
    else P("fall");
    if (cue.index === 0 || /release|again|replay/.test(t)) reset();
  }, [cue]);
  useEffect(() => {
    if (!run) return;
    let id = 0;
    last.current = performance.now();
    function tick(now: number) {
      const step = ((now - last.current) / 1000) * (slow ? 0.25 : 1);
      last.current = now;
      setTime((t) => Math.min(end, t + step));
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [run, end, slow]);
  useEffect(() => {
    if (time >= end) play(false);
  }, [time, end]);
  const distance = (a: number, t: number) => Math.min(height, 0.5 * a * t * t);
  const fmt = (v: number) => Number(v.toFixed(2));
  const focus = panel === "force";
  return (
    <div className="lab">
      <div className="labtop">
        <span>Free fall · no air resistance</span>
        <strong>{time.toFixed(2)} s</strong>
      </div>
      <svg
        viewBox="0 0 660 286"
        aria-label="Drop from rest in two gravitational fields, with live motion graph"
      >
        <defs>
          <radialGradient id="ball" cx=".28" cy=".25" r=".8">
            <stop stopColor="#c3e5df" />
            <stop offset="1" stopColor="#175850" />
          </radialGradient>
        </defs>
        {[g, moon].map((a, i) => {
          const x = 83 + i * 126,
            t = Math.min(time, Math.sqrt((2 * height) / a)),
            y = 56 + (154 * distance(a, t)) / height;
          return (
            <g key={i}>
              <text x={x} y="20" textAnchor="middle" fontWeight="bold">
                {i ? "Moon" : g === 9.8 ? "Earth" : "Your world"}
              </text>
              <text x={x} y="38" textAnchor="middle">
                {a} m/s²
              </text>
              <path stroke="#acbbb8" strokeDasharray="3 4" d={`M${x} 56V210`} />
              {Array.from({ length: Math.floor(t * 4) + 1 }, (_, k) => (
                <circle
                  key={k}
                  cx={x}
                  cy={56 + (154 * distance(a, k / 4)) / height}
                  r="2.6"
                  fill="#91b5ae"
                />
              ))}
              <circle
                cx={x}
                cy={y}
                r="10"
                fill={i ? "#595775" : "url(#ball)"}
              />
              {focus && (
                <path
                  d={`M${x + 17} ${y - 10}v${5 + a * mass * 0.55}l-4 -5m4 5 4-5`}
                  stroke="#b36c38"
                  strokeWidth="2"
                  fill="none"
                />
              )}
              <path
                d={`M${x - 48} 221q48 -5 96 0`}
                stroke="#343a42"
                strokeWidth="2"
                fill="none"
              />
              <text x={x} y="244" textAnchor="middle">
                {fmt(distance(a, t))} m
              </text>
              <text x={x} y="264" textAnchor="middle">
                {t < Math.sqrt((2 * height) / a)
                  ? fmt(a * t) + " m/s"
                  : "Landed · " + t.toFixed(2) + " s"}
              </text>
            </g>
          );
        })}
        <path d="M289 15V270" stroke="#e1e4e6" />
        <g transform="translate(326,0)">
          <text x="0" y="23" fontWeight="bold">
            {focus ? "Weight at rest · N" : "Distance fallen · m"}
          </text>
          {focus ? (
            [g, moon].map((a, i) => (
              <g key={i} transform={`translate(0,${68 + i * 80})`}>
                <text>
                  {i ? "Moon" : "Your world"} · {fmt(mass * a)} N
                </text>
                <rect
                  y="12"
                  width={mass * a * 2.8}
                  height="14"
                  rx="4"
                  fill={i ? "#595775" : "#20665f"}
                />
              </g>
            ))
          ) : (
            <>
              {[0, 0.5, 1].map((k) => (
                <g key={k}>
                  <path d={`M35 ${215 - 156 * k}h255`} stroke="#e3e7ea" />
                  <text x="29" y={220 - 156 * k} textAnchor="end">
                    {fmt(height * k)}
                  </text>
                </g>
              ))}
              <path d="M35 50V215H290" fill="none" stroke="#9098a0" />
              {[g, moon].map((a, i) => {
                const t = Math.min(time, Math.sqrt((2 * height) / a));
                return (
                  <polyline
                    key={i}
                    points={Array.from({ length: 65 }, (_, k) => {
                      const v = (t * k) / 64;
                      return (
                        35 +
                        (255 * v) / end +
                        "," +
                        (215 - (156 * distance(a, v)) / height)
                      );
                    }).join(" ")}
                    stroke={i ? "#595775" : "#20665f"}
                    strokeWidth={panel === "graph" ? 4 : 2.6}
                    fill="none"
                  />
                );
              })}
              <text x="35" y="234">
                0 s
              </text>
              <text x="290" y="234" textAnchor="end">
                {fmt(end)} s
              </text>
            </>
          )}
          <text x="0" y="266" fill="#175850">
            {focus ? "F = mg   ·   a = F/m = g" : "d = ½gt²    ·    v = gt"}
          </text>
        </g>
      </svg>
      <div className="transport">
        <button
          aria-label={run ? "Pause drop" : "Play drop"}
          onClick={() => (time >= end ? reset() : play(!run))}
        >
          {run ? <Pause /> : <Play />}
        </button>
        <button aria-label="Replay drop" onClick={reset}>
          <RotateCcw />
        </button>
        <input
          aria-label="Experiment time"
          type="range"
          min={0}
          step=".01"
          max={end}
          value={time}
          onChange={(e) => {
            play(false);
            setTime(+e.target.value);
          }}
        />
        <button aria-pressed={slow} onClick={() => Slow(!slow)}>
          ¼×
        </button>
      </div>
      <div className="labvars">
        {[
          ["Gravity", g, 1, 10, "m/s²"],
          ["Height", height, 2, 40, "m"],
          ["Mass", mass, 1, 10, "kg"],
        ].map(([name, value, min, max, unit], i) => (
          <label key={name}>
            {name} · {value} {unit}
            <input
              type="range"
              min={min}
              max={max}
              step={i === 2 ? 1 : 0.1}
              value={value}
              onChange={(e) => {
                const v = +e.target.value;
                [change, H, M][i](v);
                P(i === 2 ? "force" : "graph");
                reset();
              }}
            />
          </label>
        ))}
      </div>
      <div className="insight">
        {focus
          ? "Mass changes the pull and inertia together. Try doubling it."
          : `At ${fmt(g)} m/s², the drop takes ${limit.toFixed(2)} s. Dots mark equal quarter-second intervals.`}
      </div>
    </div>
  );
}
