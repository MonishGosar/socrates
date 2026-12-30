// Inputs are Wilder's smoothed gains and loss magnitudes, not counts of up/down days.
export function indexValue(gain, loss) {
  if (![gain, loss].every((x) => Number.isFinite(x) && x >= 0))
    throw new RangeError("Use nonnegative averages");
  if (!gain && !loss) return null;
  return Number((100 * (gain / (gain + loss))).toFixed(2));
}
export function selection(gain, loss) {
  return (
    "rsi market gain=" +
    gain +
    " loss=" +
    loss +
    " RSI=" +
    (indexValue(gain, loss) ?? "undefined")
  );
}
export function values(board, scene = {}) {
  const match = String(board).match(
    /^rsi market gain=(\d+(?:\.\d+)?) loss=(\d+(?:\.\d+)?)/,
  );
  return match
    ? { gain: Number(match[1]), loss: Number(match[2]) }
    : { gain: scene.gain ?? 2, loss: scene.loss ?? 1 };
}
