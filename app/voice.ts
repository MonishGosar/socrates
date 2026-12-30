export async function listen(
  run: (msg: any, valid: () => boolean) => Promise<void>,
  status: (s: string) => void,
  fail: (s: string) => void,
  signal: AbortSignal,
  key: string,
  lang: string,
  preview: (s: string) => void,
  context: () => object,
  cue: (value: any) => void,
) {
  const ctx = new AudioContext();
  const socket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/voice",
  );
  socket.binaryType = "arraybuffer";
  let stream: MediaStream | undefined,
    until = 0,
    generation = 0,
    carry: number | undefined,
    thinking = false;
  const nodes = new Set<AudioBufferSourceNode>();
  let marker: any = null;
  const timers = new Set<number>();
  const interrupt = () => {
    timers.forEach((t) => clearTimeout(t));
    timers.clear();
    marker = null;
    cue({ stop: true });

    generation++;
    thinking = false;
    until = 0;
    carry = undefined;
    for (const node of nodes) node.stop();
    nodes.clear();
  };
  signal.onabort = () => {
    interrupt();
    socket.close();
    stream?.getTracks().forEach((t) => t.stop());
    ctx.close();
  };
  socket.onclose = () => {
    if (!signal.aborted)
      fail("Voice connection closed. Tap Talk to reconnect.");
  };
  socket.onopen = () => socket.send(JSON.stringify({ key, lang }));
  let pending = Promise.resolve();
  socket.onmessage = ({ data }) => {
    if (signal.aborted) return;
    if (typeof data === "string") {
      const msg = JSON.parse(data);
      if (msg.event === "cue") {
        marker = msg;
        return;
      }
      if (msg.event === "waiting") {
        status("Listening");
        preview(msg.text);
        return;
      }
      if (msg.event === "pause") {
        interrupt();
        status("Listening");
        preview("");
        return;
      }
      if (msg.event === "error")
        return fail("Voice connection failed. Check your key and reconnect.");
      if (msg.event === "vad.speech_start") {
        socket.send(JSON.stringify({ event: "context", ...context() }));
        interrupt();
        socket.send(JSON.stringify({ event: "interrupt" }));
        status("Listening");
        preview("");
      }
      if (msg.event === "transcript.partial") preview(msg.text);
      if (msg.event === "transcript.final" && msg.text?.trim()) {
        const turn = ++generation;
        const valid = () => !signal.aborted && turn === generation;
        thinking = true;
        preview(msg.text);
        status("Thinking");
        pending = pending
          .then(async () => {
            if (!valid()) return;
            await run(msg, valid);
            if (valid()) {
              thinking = false;
              preview("");
              if (!nodes.size) status("Listening");
            }
          })
          .catch(() => {
            if (valid())
              fail("Tutor connection interrupted. Tap Talk to retry.");
          });
      }
      return;
    }
    if (!thinking && !nodes.size) return;
    let bytes = new Uint8Array(data);
    if (carry !== undefined) {
      const joined = new Uint8Array(bytes.length + 1);
      joined[0] = carry;
      joined.set(bytes, 1);
      bytes = joined;
    }
    carry = bytes.length % 2 ? bytes[bytes.length - 1] : undefined;
    const pcm = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
    if (!pcm.length) return;
    const buffer = ctx.createBuffer(1, pcm.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(gain);
    nodes.add(node);
    node.onended = () => {
      if (nodes.delete(node) && !nodes.size && !thinking) status("Listening");
    };
    until = Math.max(until, ctx.currentTime + 0.025);
    if (marker) {
      const current = marker;
      marker = null;
      const when = until;
      const schedule = () => {
        if (signal.aborted) return;
        const delay = when - ctx.currentTime;
        if (delay <= 0.012) {
          cue(current);
          return;
        }
        const id = window.setTimeout(() => {
          timers.delete(id);
          schedule();
        }, delay * 1000);
        timers.add(id);
      };
      schedule();
    }
    node.start(until);
    until += buffer.duration;
    status("Speaking");
    preview("");
  };
  await ctx.resume();
  await ctx.audioWorklet.addModule("/capture.js");
  stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  if (signal.aborted) {
    stream.getTracks().forEach((t) => t.stop());
    return;
  }
  const capture = new AudioWorkletNode(ctx, "capture");
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  let loud = 0,
    quiet = 0;
  capture.port.onmessage = ({ data }) => {
    if (nodes.size) {
      const rms = Math.sqrt(
        data.reduce((s: number, v: number) => s + v * v, 0) / data.length,
      );
      if (rms > 1100) {
        quiet = 0;
        if (++loud === 2)
          gain.gain.setTargetAtTime(0.08, ctx.currentTime, 0.015);
      } else {
        loud = 0;
        if (++quiet === 5) gain.gain.setTargetAtTime(1, ctx.currentTime, 0.03);
      }
    } else {
      gain.gain.value = 1;
      loud = quiet = 0;
    }
    if (socket.readyState === 1) socket.send(data);
  };
  ctx.createMediaStreamSource(stream).connect(capture);
  capture.connect(ctx.destination);
  status("Listening");
}
