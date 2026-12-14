// Interaction sounds, in swappable packs, synthesized with Web Audio so nothing is downloaded.
//
// Every cue is built from physically-inspired voices rather than bare
// oscillators: struck bars use inharmonic modal partials with per-partial
// decay plus a filtered-noise mallet transient, bells use two-operator FM with
// a decaying index, and pads use detuned saw stacks through a moving low-pass.
// Everything shares one bus: gentle saturation → glue compressor → a short
// generated room reverb, so cues sit together like one instrument family.

export type SoundCue =
  | "message"
  | "mention"
  | "voiceJoin"
  | "voiceLeave"
  | "peerJoin"
  | "peerLeave"
  | "mute"
  | "unmute"
  | "deafen"
  | "undeafen"
  | "ring"
  | "callConnected"
  | "callEnded"
  | "error";

export type SoundSettings = { enabled: boolean; volume: number; pack: string };

const SETTINGS_KEY = "mosh:sound-settings";
const DEFAULT_SETTINGS: SoundSettings = { enabled: true, volume: 0.7, pack: "studio" };

type Bus = { context: AudioContext; input: GainNode; master: GainNode; wet: GainNode };

let bus: Bus | undefined;
let settings: SoundSettings | undefined;
const listeners = new Set<(value: SoundSettings) => void>();
const lastPlayed = new Map<SoundCue, number>();

export function soundSettings(): SoundSettings {
  if (settings) return settings;
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(SETTINGS_KEY) || "null") as Partial<SoundSettings> | null;
    settings = {
      enabled: typeof raw?.enabled === "boolean" ? raw.enabled : DEFAULT_SETTINGS.enabled,
      volume: typeof raw?.volume === "number" && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : DEFAULT_SETTINGS.volume,
      pack: typeof raw?.pack === "string" ? raw.pack : DEFAULT_SETTINGS.pack
    };
  } catch {
    settings = { ...DEFAULT_SETTINGS };
  }
  return settings;
}

export function setSoundSettings(next: Partial<SoundSettings>) {
  settings = { ...soundSettings(), ...next };
  try { globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Settings still apply for this session. */ }
  if (bus) bus.master.gain.setTargetAtTime(masterLevel(settings), bus.context.currentTime, 0.02);
  for (const listener of listeners) listener(settings);
}

export function subscribeSoundSettings(listener: (value: SoundSettings) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function masterLevel(value: SoundSettings) {
  // Perceptual curve so the slider feels even.
  return value.volume * value.volume * 0.9;
}

function impulseResponse(context: AudioContext, seconds: number, decay: number) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let low = 0;
    for (let index = 0; index < length; index += 1) {
      const t = index / length;
      // Low-passed noise with exponential decay and a few early reflections.
      low += 0.35 * ((Math.random() * 2 - 1) - low);
      const early = index < context.sampleRate * 0.03 && index % Math.floor(context.sampleRate * (0.007 + channel * 0.002)) === 0 ? 0.6 : 0;
      data[index] = (low + early) * Math.pow(1 - t, decay);
    }
  }
  return buffer;
}

function saturationCurve() {
  const curve = new Float32Array(1024);
  for (let index = 0; index < curve.length; index += 1) {
    const x = (index / (curve.length - 1)) * 2 - 1;
    curve[index] = Math.tanh(1.4 * x) / Math.tanh(1.4);
  }
  return curve;
}

function ensureBus(): Bus | undefined {
  if (bus) return bus;
  const AudioContextClass = globalThis.AudioContext || (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return undefined;
  try {
    const context = new AudioContextClass({ latencyHint: "interactive" });
    const input = context.createGain();
    const warmth = context.createWaveShaper();
    warmth.curve = saturationCurve();
    warmth.oversample = "2x";
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.18;
    const reverb = context.createConvolver();
    reverb.buffer = impulseResponse(context, 1.6, 3.2);
    const wet = context.createGain();
    wet.gain.value = 0.22;
    const dry = context.createGain();
    dry.gain.value = 1;
    const master = context.createGain();
    master.gain.value = masterLevel(soundSettings());

    input.connect(warmth);
    warmth.connect(compressor);
    compressor.connect(dry);
    compressor.connect(reverb);
    reverb.connect(wet);
    dry.connect(master);
    wet.connect(master);
    master.connect(context.destination);
    bus = { context, input, master, wet };
    return bus;
  } catch {
    return undefined;
  }
}

const noteHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function envelopeGain(context: AudioContext, start: number, peak: number, attack: number, decay: number) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.setTargetAtTime(0.0001, start + attack, decay / 4.5);
  return gain;
}

let noiseBuffer: AudioBuffer | undefined;
function noise(context: AudioContext) {
  if (noiseBuffer && noiseBuffer.sampleRate === context.sampleRate) return noiseBuffer;
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

type Voice = { pan?: number; level?: number };

function output(target: Bus, start: number, pan = 0) {
  const panner = target.context.createStereoPanner();
  panner.pan.setValueAtTime(pan, start);
  panner.connect(target.input);
  return panner;
}

// Struck wooden/metal bar: inharmonic partials with independent decays.
function bar(target: Bus, start: number, midi: number, options: Voice & { material?: "wood" | "glass"; length?: number } = {}) {
  const { context } = target;
  const out = output(target, start, options.pan);
  const level = options.level ?? 0.5;
  const length = options.length ?? 1;
  const fundamental = noteHz(midi);
  const partials = options.material === "glass"
    ? [[1, 1, 1.4], [2.76, 0.45, 0.8], [5.4, 0.2, 0.45], [8.93, 0.08, 0.25]]
    : [[1, 1, 0.9], [3.93, 0.32, 0.32], [9.2, 0.12, 0.12], [2, 0.08, 0.5]];
  for (const [ratio, amp, decay] of partials) {
    const frequency = fundamental * ratio;
    if (frequency > context.sampleRate / 2.2) continue;
    const oscillator = context.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency * 1.004, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency, start + 0.04);
    const gain = envelopeGain(context, start, level * amp, 0.002, decay * length);
    oscillator.connect(gain).connect(out);
    oscillator.start(start);
    oscillator.stop(start + decay * length + 0.3);
  }
  // Mallet: a short band-passed noise burst tuned near the bar.
  const mallet = context.createBufferSource();
  mallet.buffer = noise(context);
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = Math.min(fundamental * 4, 9000);
  band.Q.value = 1.2;
  const malletGain = envelopeGain(context, start, level * 0.35, 0.001, 0.03);
  mallet.connect(band).connect(malletGain).connect(out);
  mallet.start(start, Math.random() * 0.5);
  mallet.stop(start + 0.08);
  // Body: a soft low sine thump gives the strike weight.
  const body = context.createOscillator();
  body.frequency.setValueAtTime(fundamental / 2, start);
  const bodyGain = envelopeGain(context, start, level * 0.18, 0.003, 0.12);
  body.connect(bodyGain).connect(out);
  body.start(start);
  body.stop(start + 0.4);
}

// Two-operator FM bell with a decaying modulation index.
function bell(target: Bus, start: number, midi: number, options: Voice & { length?: number } = {}) {
  const { context } = target;
  const out = output(target, start, options.pan);
  const level = options.level ?? 0.35;
  const length = options.length ?? 1.8;
  const carrierHz = noteHz(midi);
  for (const [detune, ratio, weight] of [[0, 3.5, 1], [3, 1.41, 0.5]] as const) {
    const carrier = context.createOscillator();
    carrier.frequency.value = carrierHz;
    carrier.detune.value = detune;
    const modulator = context.createOscillator();
    modulator.frequency.value = carrierHz * ratio;
    const index = context.createGain();
    index.gain.setValueAtTime(carrierHz * 2.2, start);
    index.gain.setTargetAtTime(carrierHz * 0.15, start, length / 6);
    modulator.connect(index).connect(carrier.frequency);
    const gain = envelopeGain(context, start, level * weight, 0.004, length);
    carrier.connect(gain).connect(out);
    carrier.start(start); modulator.start(start);
    carrier.stop(start + length + 0.5); modulator.stop(start + length + 0.5);
  }
}

// Warm pad: detuned saws through a moving low-pass, for joins/leaves.
function pad(target: Bus, start: number, notes: number[], options: Voice & { length?: number; rise?: boolean } = {}) {
  const { context } = target;
  const out = output(target, start, options.pan);
  const level = (options.level ?? 0.16) / Math.sqrt(notes.length);
  const length = options.length ?? 0.9;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 0.9;
  const from = options.rise === false ? 3200 : 500;
  const to = options.rise === false ? 450 : 2600;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length * 0.6);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(level, start + 0.05);
  gain.gain.setTargetAtTime(0.0001, start + length * 0.45, length / 5);
  filter.connect(gain).connect(out);
  for (const midi of notes) {
    for (const detune of [-7, 0, 6]) {
      const oscillator = context.createOscillator();
      oscillator.type = "sawtooth";
      oscillator.frequency.value = noteHz(midi);
      oscillator.detune.value = detune;
      oscillator.connect(filter);
      oscillator.start(start);
      oscillator.stop(start + length * 1.6 + 0.3);
    }
  }
}

// Clean UI blip: a sine with a fast pitch glide into the note and a short
// decay, plus a faint octave for presence. Dry and quick, like Discord's cues.
function blip(target: Bus, start: number, midi: number, options: Voice & { length?: number; glide?: number } = {}) {
  const { context } = target;
  const out = output(target, start, options.pan);
  const level = options.level ?? 0.3;
  const length = options.length ?? 0.12;
  const frequency = noteHz(midi);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(level, start + 0.004);
  gain.gain.setTargetAtTime(0.0001, start + 0.004, length / 3.5);
  gain.connect(out);
  for (const [ratio, amp, type] of [[1, 1, "sine"], [2, 0.12, "triangle"]] as const) {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency * ratio * (options.glide ?? 0.94), start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * ratio, start + 0.025);
    const partial = context.createGain();
    partial.gain.value = amp;
    oscillator.connect(partial).connect(gain);
    oscillator.start(start);
    oscillator.stop(start + length * 2 + 0.1);
  }
}

// Muted mechanical click, like a good toggle switch.
function click(target: Bus, start: number, midi: number, options: Voice = {}) {
  const { context } = target;
  const out = output(target, start, options.pan);
  const level = options.level ?? 0.35;
  const source = context.createBufferSource();
  source.buffer = noise(context);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = noteHz(midi) * 6;
  filter.Q.value = 3;
  const gain = envelopeGain(context, start, level, 0.001, 0.025);
  source.connect(filter).connect(gain).connect(out);
  source.start(start, Math.random() * 0.5);
  source.stop(start + 0.06);
  const thump = context.createOscillator();
  thump.frequency.setValueAtTime(noteHz(midi), start);
  thump.frequency.exponentialRampToValueAtTime(noteHz(midi) * 0.7, start + 0.06);
  const thumpGain = envelopeGain(context, start, level * 0.6, 0.002, 0.07);
  thump.connect(thumpGain).connect(out);
  thump.start(start);
  thump.stop(start + 0.2);
}

// Sleigh-bell shake: a cluster of small detuned metallic FM pings plus a
// high noise rattle, retriggered a few times like a wrist shake.
function jingle(target: Bus, start: number, options: Voice & { shakes?: number } = {}) {
  const { context } = target;
  const out = output(target, start, options.pan);
  const level = options.level ?? 0.12;
  const shakes = options.shakes ?? 3;
  for (let shake = 0; shake < shakes; shake += 1) {
    const at = start + shake * 0.085 + Math.random() * 0.012;
    for (let index = 0; index < 4; index += 1) {
      const carrierHz = 2600 + Math.random() * 1900;
      const carrier = context.createOscillator();
      carrier.frequency.value = carrierHz;
      const modulator = context.createOscillator();
      modulator.frequency.value = carrierHz * 1.47;
      const depth = context.createGain();
      depth.gain.setValueAtTime(carrierHz * 0.9, at);
      depth.gain.setTargetAtTime(0, at, 0.05);
      modulator.connect(depth).connect(carrier.frequency);
      const gain = envelopeGain(context, at, level * (shake === 0 ? 1 : 0.7), 0.001, 0.22);
      carrier.connect(gain).connect(out);
      carrier.start(at); modulator.start(at);
      carrier.stop(at + 0.4); modulator.stop(at + 0.4);
    }
    const rattle = context.createBufferSource();
    rattle.buffer = noise(context);
    const high = context.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 6500;
    const rattleGain = envelopeGain(context, at, level * 0.6, 0.002, 0.06);
    rattle.connect(high).connect(rattleGain).connect(out);
    rattle.start(at, Math.random() * 0.5);
    rattle.stop(at + 0.12);
  }
}

// Pipe organ: additive drawbar partials with a slow tremulant and chiff.
function organ(target: Bus, start: number, notes: number[], options: Voice & { length?: number } = {}) {
  const { context } = target;
  const out = output(target, start, options.pan);
  const level = (options.level ?? 0.12) / Math.sqrt(notes.length);
  const length = options.length ?? 1.1;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(level, start + 0.06);
  gain.gain.setValueAtTime(level, start + length * 0.6);
  gain.gain.setTargetAtTime(0.0001, start + length * 0.6, 0.12);
  const tremolo = context.createOscillator();
  tremolo.frequency.value = 5.2;
  const tremoloDepth = context.createGain();
  tremoloDepth.gain.value = level * 0.18;
  tremolo.connect(tremoloDepth).connect(gain.gain);
  tremolo.start(start); tremolo.stop(start + length + 1);
  gain.connect(out);
  for (const midi of notes) {
    for (const [ratio, amp] of [[0.5, 0.6], [1, 1], [2, 0.5], [3, 0.25], [4, 0.18], [6, 0.08]] as const) {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = noteHz(midi) * ratio;
      const partial = context.createGain();
      partial.gain.value = amp;
      oscillator.connect(partial).connect(gain);
      oscillator.start(start);
      oscillator.stop(start + length + 1);
    }
  }
  const chiff = context.createBufferSource();
  chiff.buffer = noise(context);
  const chiffFilter = context.createBiquadFilter();
  chiffFilter.type = "bandpass";
  chiffFilter.frequency.value = noteHz(notes[0]) * 8;
  const chiffGain = envelopeGain(context, start, level * 0.5, 0.004, 0.05);
  chiff.connect(chiffFilter).connect(chiffGain).connect(out);
  chiff.start(start, Math.random() * 0.5); chiff.stop(start + 0.1);
}

// Theremin: sine with delayed vibrato and portamento between pitches.
function theremin(target: Bus, start: number, from: number, to: number, options: Voice & { length?: number } = {}) {
  const { context } = target;
  const out = output(target, start, options.pan);
  const level = options.level ?? 0.12;
  const length = options.length ?? 0.8;
  const oscillator = context.createOscillator();
  oscillator.frequency.setValueAtTime(noteHz(from), start);
  oscillator.frequency.exponentialRampToValueAtTime(noteHz(to), start + length * 0.55);
  const vibrato = context.createOscillator();
  vibrato.frequency.value = 6.1;
  const vibratoDepth = context.createGain();
  vibratoDepth.gain.setValueAtTime(0, start);
  vibratoDepth.gain.linearRampToValueAtTime(noteHz(to) * 0.018, start + length * 0.5);
  vibrato.connect(vibratoDepth).connect(oscillator.frequency);
  const second = context.createOscillator();
  second.frequency.setValueAtTime(noteHz(from) * 2, start);
  second.frequency.exponentialRampToValueAtTime(noteHz(to) * 2, start + length * 0.55);
  const secondGain = context.createGain();
  secondGain.gain.value = 0.12;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(level, start + 0.12);
  gain.gain.setTargetAtTime(0.0001, start + length * 0.7, length / 6);
  oscillator.connect(gain); second.connect(secondGain).connect(gain);
  gain.connect(out);
  for (const node of [oscillator, vibrato, second]) { node.start(start); node.stop(start + length + 0.8); }
}

type Cue = (target: Bus, now: number) => void;

export type SoundPack = { id: string; name: string; description: string; cues: Record<SoundCue, Cue>; reverb?: number };

// Default pack, modelled on Discord: short dry sine blips. Nothing plays when
// you send; joins rise, leaves fall, mute/deafen are quick two-note flicks.
const studio: Record<SoundCue, Cue> = {
  message: (b, t) => { blip(b, t, 81, { level: 0.26, length: 0.09 }); blip(b, t + 0.05, 88, { level: 0.22, length: 0.14 }); },
  mention: (b, t) => { blip(b, t, 81, { level: 0.3, length: 0.09 }); blip(b, t + 0.05, 88, { level: 0.26, length: 0.16 }); },
  voiceJoin: (b, t) => { blip(b, t, 67, { level: 0.3 }); blip(b, t + 0.09, 74, { level: 0.3, length: 0.18 }); },
  voiceLeave: (b, t) => { blip(b, t, 74, { level: 0.3 }); blip(b, t + 0.09, 67, { level: 0.28, length: 0.18 }); },
  peerJoin: (b, t) => { blip(b, t, 67, { level: 0.24 }); blip(b, t + 0.09, 74, { level: 0.24, length: 0.18 }); },
  peerLeave: (b, t) => { blip(b, t, 74, { level: 0.24 }); blip(b, t + 0.09, 67, { level: 0.22, length: 0.18 }); },
  mute: (b, t) => { blip(b, t, 72, { level: 0.24, length: 0.06 }); blip(b, t + 0.06, 65, { level: 0.24, length: 0.1 }); },
  unmute: (b, t) => { blip(b, t, 65, { level: 0.24, length: 0.06 }); blip(b, t + 0.06, 72, { level: 0.24, length: 0.1 }); },
  deafen: (b, t) => { blip(b, t, 67, { level: 0.26, length: 0.06 }); blip(b, t + 0.06, 60, { level: 0.26, length: 0.12 }); },
  undeafen: (b, t) => { blip(b, t, 60, { level: 0.26, length: 0.06 }); blip(b, t + 0.06, 67, { level: 0.26, length: 0.12 }); },
  ring: (b, t) => { for (const [offset, midi] of [[0, 76], [0.14, 79], [0.28, 84], [0.42, 79], [0.7, 76], [0.84, 79], [0.98, 84], [1.12, 79]] as const) blip(b, t + offset, midi, { level: 0.22, length: 0.16 }); },
  callConnected: (b, t) => { blip(b, t, 67, { level: 0.3 }); blip(b, t + 0.09, 74, { level: 0.3, length: 0.18 }); },
  callEnded: (b, t) => { blip(b, t, 74, { level: 0.3 }); blip(b, t + 0.09, 67, { level: 0.28 }); blip(b, t + 0.18, 62, { level: 0.24, length: 0.2 }); },
  error: (b, t) => { blip(b, t, 58, { level: 0.3, length: 0.08 }); blip(b, t + 0.1, 57, { level: 0.28, length: 0.12 }); }
};

// Christmas: celesta (glass bars), sleigh bells and church bells in G major.
const winter: Record<SoundCue, Cue> = {
  ...studio,
  message: (b, t) => { bar(b, t, 79, { level: 0.34, material: "glass" }); bar(b, t + 0.09, 83, { level: 0.28, material: "glass" }); jingle(b, t, { level: 0.05, shakes: 1 }); },
  mention: (b, t) => { jingle(b, t, { level: 0.09, shakes: 3 }); for (const [o, m] of [[0, 79], [0.12, 83], [0.24, 86], [0.36, 91]] as const) bar(b, t + o, m, { level: 0.26, material: "glass" }); },
  voiceJoin: (b, t) => { jingle(b, t, { level: 0.08, shakes: 4 }); pad(b, t, [67, 71, 74, 79], { level: 0.15 }); bell(b, t + 0.1, 79, { level: 0.18 }); },
  voiceLeave: (b, t) => { pad(b, t, [67, 71, 74], { level: 0.13, rise: false }); bell(b, t, 74, { level: 0.18 }); bell(b, t + 0.18, 67, { level: 0.16 }); },
  peerJoin: (b, t) => { bar(b, t, 74, { level: 0.22, material: "glass", pan: 0.15 }); bar(b, t + 0.08, 79, { level: 0.2, material: "glass", pan: 0.15 }); },
  peerLeave: (b, t) => { bar(b, t, 79, { level: 0.2, material: "glass", pan: -0.15 }); bar(b, t + 0.08, 74, { level: 0.18, material: "glass", pan: -0.15 }); },
  // "Jingle bells" opening rhythm on church bells, kept short so it doesn't grate.
  ring: (b, t) => { for (const [o, m] of [[0, 76], [0.2, 76], [0.4, 76], [0.8, 76], [1, 76], [1.2, 76]] as const) bell(b, t + o, m, { level: 0.18, length: 1 }); jingle(b, t, { level: 0.06, shakes: 6 }); },
  callConnected: (b, t) => { jingle(b, t, { level: 0.07, shakes: 2 }); bar(b, t, 79, { level: 0.28, material: "glass" }); bar(b, t + 0.1, 86, { level: 0.28, material: "glass" }); },
  callEnded: (b, t) => { for (const [o, m] of [[0, 86], [0.13, 83], [0.26, 79]] as const) bar(b, t + o, m, { level: 0.24, material: "glass" }); },
  error: (b, t) => { bell(b, t, 62, { level: 0.2, length: 1.4 }); }
};

// Halloween: pipe organ in D minor, theremin swoops, a tolling low bell.
const halloween: Record<SoundCue, Cue> = {
  ...studio,
  message: (b, t) => { theremin(b, t, 69, 74, { level: 0.1, length: 0.55 }); },
  mention: (b, t) => { organ(b, t, [62, 65, 69], { level: 0.12, length: 0.7 }); theremin(b, t + 0.1, 74, 81, { level: 0.08, length: 0.8 }); },
  voiceJoin: (b, t) => { organ(b, t, [50, 62, 65, 69], { level: 0.13, length: 0.9 }); },
  voiceLeave: (b, t) => { organ(b, t, [49, 61, 64, 67], { level: 0.12, length: 0.9 }); bell(b, t + 0.2, 50, { level: 0.14, length: 2 }); },
  peerJoin: (b, t) => { theremin(b, t, 64, 69, { level: 0.08, length: 0.45, pan: 0.2 }); },
  peerLeave: (b, t) => { theremin(b, t, 69, 62, { level: 0.08, length: 0.45, pan: -0.2 }); },
  ring: (b, t) => { for (const o of [0, 1]) bell(b, t + o, 50, { level: 0.22, length: 2 }); organ(b, t, [62, 65, 69, 73], { level: 0.08, length: 1.6 }); },
  callConnected: (b, t) => { organ(b, t, [62, 65, 69, 74], { level: 0.12, length: 0.7 }); },
  callEnded: (b, t) => { bell(b, t, 50, { level: 0.2, length: 2 }); theremin(b, t, 69, 57, { level: 0.08, length: 0.9 }); },
  error: (b, t) => { organ(b, t, [50, 56], { level: 0.12, length: 0.6 }); }
};

export const SOUND_PACKS: readonly SoundPack[] = [
  { id: "studio", name: "Classic", description: "Short, clean blips.", cues: studio, reverb: 0 },
  { id: "winter", name: "Winter holidays", description: "Celesta, sleigh bells and church bells.", cues: winter, reverb: 0.22 },
  { id: "halloween", name: "Halloween", description: "Pipe organ, theremin and a tolling bell.", cues: halloween, reverb: 0.22 }
];

function activePack(): SoundPack {
  return SOUND_PACKS.find((pack) => pack.id === soundSettings().pack) || SOUND_PACKS[0];
}

// Floor between repeats so bursts (e.g. a backlog arriving) don't machine-gun.
const MIN_GAP_MS: Partial<Record<SoundCue, number>> = { message: 900, mention: 600, peerJoin: 300, peerLeave: 300 };

export function playSound(cue: SoundCue) {
  const current = soundSettings();
  if (!current.enabled || current.volume <= 0) return;
  const nowMs = Date.now();
  if (nowMs - (lastPlayed.get(cue) || 0) < (MIN_GAP_MS[cue] ?? 80)) return;
  lastPlayed.set(cue, nowMs);
  const target = ensureBus();
  if (!target) return;
  const run = () => {
    try {
      const pack = activePack();
      target.wet.gain.setValueAtTime(pack.reverb ?? 0, target.context.currentTime);
      pack.cues[cue](target, target.context.currentTime + 0.01);
    } catch { /* Audio is best-effort. */ }
  };
  if (target.context.state === "suspended") void target.context.resume().then(run, () => undefined);
  else run();
}

/** Plays a cue regardless of rate limits; used to audition the settings. */
export function previewSound(cue: SoundCue = "message") {
  lastPlayed.delete(cue);
  playSound(cue);
}
