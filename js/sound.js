// Tiny chiptune sound effects made with Web Audio: no audio files to download.
let ctx = null, on = true;
export const setSound = v => (on = !!v);

function tone(freq, start, dur, type = "square", vol = 0.06) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(vol, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.02);
}

const SONGS = {
  coin: [[988, 0, 0.08], [1319, 0.08, 0.2]],
  hit: [[180, 0, 0.12, "sawtooth"], [110, 0.06, 0.15, "sawtooth"]],
  undo: [[440, 0, 0.08], [330, 0.08, 0.12]],
  seal: [[523, 0, 0.1, "triangle"], [392, 0.1, 0.18, "triangle"]],
  level: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.35]],
  badge: [[784, 0, 0.1], [988, 0.1, 0.1], [1175, 0.2, 0.3]],
  win: [[392, 0, 0.15], [523, 0.15, 0.15], [659, 0.3, 0.15], [784, 0.45, 0.4]],
  lose: [[392, 0, 0.2, "triangle"], [330, 0.2, 0.2, "triangle"], [262, 0.4, 0.4, "triangle"]],
};

export function play(name) {
  if (!on || !SONGS[name]) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    SONGS[name].forEach(([f, s, d, t]) => tone(f, s, d, t));
  } catch (e) { /* sound is optional */ }
}
