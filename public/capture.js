class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frames = new Int16Array(800);
    this.index = 0;
    this.phase = 0;
  }
  process(inputs) {
    for (const sample of inputs[0][0] || []) {
      this.phase += 16000;
      if (this.phase >= sampleRate) {
        this.phase -= sampleRate;
        this.frames[this.index++] = Math.max(
          -32768,
          Math.min(32767, sample * 32767),
        );
        if (this.index === 800) {
          this.port.postMessage(this.frames);
          this.index = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("capture", Capture);
