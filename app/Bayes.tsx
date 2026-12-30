import { useState } from "react";
export default function Bayes({
  scene,
  onChange,
}: {
  scene: any;
  onChange: (v: string) => void;
}) {
  const [prior, set] = useState(Number(scene.prior) || 20);
  const a = prior * 8,
    b = (100 - prior) * 2;
  return (
    <div className="prob">
      <label>
        Prior probability of rain · {prior}%
        <input
          type="range"
          min="1"
          max="99"
          value={prior}
          onChange={(e) => {
            set(+e.target.value);
            onChange("bayes forecast prior=" + e.target.value);
          }}
        />
      </label>
      <div className="prob-grid">
        {[
          ["Rainy days", 10 * prior, a],
          ["Dry days", 1000 - prior * 10, b],
        ].map(([name, population, hits]) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{population}</strong>
            <div>
              <i style={{ width: (+hits / +population) * 100 + "%" }} />
            </div>
            <span>{hits} rain forecasts</span>
          </div>
        ))}
      </div>
      <p>
        Among {a + b} forecasts of rain, it actually rains on {a} days.
      </p>
      <div className="posterior">
        <span>Updated probability</span>
        <strong>{((100 * a) / (a + b)).toFixed(1)}%</strong>
      </div>
      <small>
        Illustrative model with 1,000 days · 80% true positive rate · 20% false
        positive rate
      </small>
    </div>
  );
}
