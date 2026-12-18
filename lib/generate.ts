// Soundforge Generate: an in-browser generative music engine.
// Prompt + genre + mood seed a chord progression, bassline, drums and melody,
// rendered with OfflineAudioContext to a downloadable WAV. No API key needed;
// a hosted AI model (Suno/MusicGen via API) can replace renderTrack later.
export type GenerateOptions = { prompt: string; genre: string; mood: string; tempo: number; seconds?: number };

function seedFrom(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let s = seed || 1;
  return () => { s = Math.imul(s ^ (s >>> 15), 2246822519); s ^= s >>> 13; return ((s >>> 0) % 100000) / 100000; };
}
const SCALES: Record<string, number[]> = {
  Afrobeats: [0, 2, 4, 7, 9], "Hip-hop": [0, 3, 5, 7, 10], "R&B": [0, 2, 3, 7, 9],
  Pop: [0, 2, 4, 5, 7, 9, 11], Gospel: [0, 2, 4, 7, 9], Cinematic: [0, 2, 3, 5, 7, 8, 10],
  EDM: [0, 2, 3, 5, 7, 8, 10], "Lo-fi": [0, 2, 3, 7, 9],
};
const ROOTS: Record<string, number> = { Afrobeats: 49, "Hip-hop": 45, "R&B": 46, Pop: 48, Gospel: 50, Cinematic: 43, EDM: 41, "Lo-fi": 47 };
const PROGRESSIONS = [[0, 5, 3, 4], [0, 3, 4, 4], [5, 3, 0, 4], [0, 4, 5, 3]];
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export async function renderTrack(opts: GenerateOptions): Promise<Blob> {
  const seconds = opts.seconds ?? 24;
  const sampleRate = 44100;
  const ctx = new OfflineAudioContext(1, sampleRate * seconds, sampleRate);
  const rand = rng(seedFrom(`${opts.prompt}|${opts.genre}|${opts.mood}`));
  const scale = SCALES[opts.genre] ?? SCALES.Pop;
  const root = ROOTS[opts.genre] ?? 48;
  const prog = PROGRESSIONS[Math.floor(rand() * PROGRESSIONS.length)];
  const beat = 60 / opts.tempo;
  const bar = beat * 4;
  const bars = Math.floor(seconds / bar);
  const master = ctx.createGain(); master.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp); comp.connect(ctx.destination);
  const note = (m: number) => root + scale[((m % scale.length) + scale.length) % scale.length] + 12 * Math.floor(m / scale.length);

  const tone = (freq: number, t: number, dur: number, type: OscillatorType, vol: number, glide = 0) => {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + glide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  };
  const noise = (t: number, dur: number, vol: number, freq: number, q = 1) => {
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buf = ctx.createBuffer(1, len, sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  };

  for (let b = 0; b < bars; b++) {
    const t0 = b * bar;
    const chordRoot = prog[b % prog.length];
    // Pad chords
    [0, 2, 4].forEach((deg) => tone(midi(note(chordRoot + deg) + 12), t0, bar * 1.05, "triangle", 0.07));
    // Bass on beats
    for (let i = 0; i < 4; i++) {
      if (opts.genre === "EDM" || i % 2 === 0 || rand() > 0.4)
        tone(midi(note(chordRoot) - 12), t0 + i * beat, beat * 0.9, "sine", 0.22);
    }
    // Drums
    for (let i = 0; i < 8; i++) {
      const t = t0 + i * beat / 2;
      if (i % 2 === 0) tone(120, t, 0.18, "sine", 0.5, -80); // kick
      if (i === 2 || i === 6) noise(t, 0.12, 0.18, 1800); // snare/clap
      noise(t + beat / 4, 0.04, opts.genre === "Lo-fi" ? 0.03 : 0.06, 8000, 2); // hat
      if (opts.genre === "Afrobeats" && i % 2 === 1) tone(midi(note(chordRoot + 4) + 12), t, 0.15, "square", 0.03);
    }
    // Melody: pentatonic walk, denser when mood is energetic
    const density = opts.mood === "Energetic" ? 0.75 : opts.mood === "Chill" ? 0.35 : 0.55;
    let deg = chordRoot + 4;
    for (let i = 0; i < 8; i++) {
      if (rand() < density) {
        deg += Math.floor(rand() * 5) - 2;
        tone(midi(note(deg) + 24), t0 + i * beat / 2, beat * 0.7, opts.genre === "Cinematic" ? "sine" : "triangle", 0.12);
      }
    }
  }
  const buffer = await ctx.startRendering();
  return wavBlob(buffer);
}

function wavBlob(buffer: AudioBuffer): Blob {
  const ch = Math.min(2, buffer.numberOfChannels);
  const len = buffer.length * ch * 2 + 44;
  const out = new DataView(new ArrayBuffer(len));
  const wstr = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  wstr(0, "RIFF"); out.setUint32(4, len - 8, true); wstr(8, "WAVEfmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, buffer.sampleRate, true); out.setUint32(28, buffer.sampleRate * ch * 2, true);
  out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); wstr(36, "data");
  out.setUint32(40, len - 44, true);
  const chans = Array.from({ length: ch }, (_, i) => buffer.getChannelData(i));
  let o = 44;
  for (let i = 0; i < buffer.length; i++) for (let c = 0; c < ch; c++) {
    const v = Math.max(-1, Math.min(1, chans[c][i]));
    out.setInt16(o, v * 32767, true); o += 2;
  }
  return new Blob([out.buffer], { type: "audio/wav" });
}

export const LOCAL_TRACKS_KEY = "soundforge-local-tracks";
export type LocalTrack = { id: string; title: string; artist_name: string; genre: string; description: string; duration_seconds: number; created_at: string; audio_url: string };
export function loadLocalTracks(): LocalTrack[] {
  try { return JSON.parse(window.localStorage.getItem(LOCAL_TRACKS_KEY) ?? "[]") as LocalTrack[]; } catch { return []; }
}
export function saveLocalTrack(track: LocalTrack) {
  const all = [track, ...loadLocalTracks()].slice(0, 20);
  try { window.localStorage.setItem(LOCAL_TRACKS_KEY, JSON.stringify(all)); } catch { /* storage full: keep session only */ }
}
