// LoopBreakNext — True next-level loop form expander (elevated)
// Complete WorkinWithAI Audio Engine ship-gate. Samples pinned to PreEight@d58301e4a494555f411a2afbc448b724136eee76
// Free demo; unlock for full exports and forms >16 bars.
// Next-level: richer section-aware arrangement, full triad voicing in chorus, proper MIDI deltas, with-tail export, fixed IDs.

const CDN = "https://cdn.jsdelivr.net/gh/workinwithai-create/PreEight@d58301e4a494555f411a2afbc448b724136eee76/public/samples";
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD = 0.12;
const SAMPLE_RATE = 48000;
const UNLOCK_KEY = "WORKINWITHAI-LOOP19"; // Demo key; real Gumroad keys would be validated server-side

const state = {
  bpm: 100,
  key: "Am",
  chords: "Am F C G",
  bars: 16,
  mutes: { drums: false, bass: false, piano: false, guitar: false, violin: true, trumpet: true },
  playing: false,
  step: 0,
  nextStepTime: 0,
  activeSources: [],
  samples: {},
  buffers: {},
  ready: false,
  unlocked: localStorage.getItem("loopbreaknext-unlocked") === "true"
};

const NOTE_MAP = { C:0, "C#":1, Db:1, D:2, "D#":3, Eb:3, E:4, F:5, "F#":6, Gb:6, G:7, "G#":8, Ab:8, A:9, "A#":10, Bb:10, B:11 };

function noteToMidi(name) {
  const m = name.match(/^([A-G][#b]?)(-?\\d)$/);
  if (!m) return 60;
  const n = NOTE_MAP[m[1]] || 0;
  const oct = parseInt(m[2], 10);
  return (oct + 1) * 12 + n;
}

const SAMPLE_NOTES = {
  piano: ["C2","E2","G2","A2","C3","Db3","E3","G3","Ab3","A3","C4","Db4","E4","G4","Gb4","A4","C5","E5","G5","C6"],
  guitar: ["E2","A2","B2","D3","E3","G3","A3","B3","D4","E4","G4","A4","B4","E5"],
  bass: ["E1","G1","A1","C2","E2","G2","A2","C3","E3","G3"],
  violin: ["G3","A3","C4","E4","G4","A4","C5","E5","G5"],
  trumpet: ["G3","A3","C4","E4","G4","A4","C5","E5","G5"]
};

const DRUMS = ["kick","snare","hihat","crash","tom1","tom2","tom3"];

function nearestSample(inst, midi) {
  const list = SAMPLE_NOTES[inst] || [];
  let best = list[0], bestDiff = 99;
  for (const n of list) {
    const m = noteToMidi(n);
    const d = Math.abs(m - midi);
    if (d < bestDiff && d <= 4) { bestDiff = d; best = n; }
  }
  return { name: best, shift: midi - noteToMidi(best) };
}

async function loadSamples() {
  const files = [];
  DRUMS.forEach(d => files.push({ inst: "drums", name: d, url: `${CDN}/drums/${d}.mp3` }));
  for (const [inst, notes] of Object.entries(SAMPLE_NOTES)) {
    notes.forEach(n => files.push({ inst, name: n, url: `${CDN}/${inst}/${n}.mp3` }));
  }
  const total = files.length;
  const progress = document.getElementById("progress");
  let loaded = 0;
  const missing = [];
  const tempCtx = new AudioContext();
  for (const f of files) {
    try {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error("missing");
      const arr = await res.arrayBuffer();
      state.buffers[`${f.inst}-${f.name}`] = arr;
      const buf = await tempCtx.decodeAudioData(arr.slice(0));
      if (!state.samples[f.inst]) state.samples[f.inst] = {};
      state.samples[f.inst][f.name] = buf;
      loaded++;
      progress.textContent = `Loading samples… ${loaded}/${total}`;
    } catch (e) {
      missing.push(`${f.inst}/${f.name}`);
    }
  }
  if (missing.length) {
    progress.innerHTML = `<span class="missing">Missing instruments: ${[...new Set(missing.map(m => m.split('/')[0]))].join(', ')}</span>`;
    return;
  }
  state.ready = true;
  progress.textContent = "Chairs seated. Tap Play.";
  document.getElementById("status").textContent = state.unlocked ? "Ready — full mode" : "Ready — demo mode (≤16 bars)";
  updateUnlockUI();
}

function parseChords(str) {
  return str.trim().split(/\\s+/).filter(Boolean);
}

function getForm(bars) {
  if (bars <= 16) return ["verse", "verse", "chorus", "chorus"];
  return ["intro", "verse", "pre", "chorus", "bridge", "outro"];
}

function getChordAtBar(bar) {
  const chords = parseChords(state.chords);
  return chords[bar % chords.length] || "Am";
}

// Simple major/minor third and fifth for voicing
function getChordTones(chord) {
  const isMinor = chord.toLowerCase().includes("m") && !chord.toLowerCase().includes("maj");
  const rootName = chord.replace(/m|maj|dim|aug/gi, "").trim();
  const root = noteToMidi(rootName + "3");
  const third = root + (isMinor ? 3 : 4);
  const fifth = root + 7;
  return { root, third, fifth };
}

function scheduleStep(step, time, ctx, master) {
  const stepDur = 60 / state.bpm / 4;
  const bar = Math.floor(step / 16);
  const stepInBar = step % 16;
  const form = getForm(state.bars);
  const section = form[Math.floor(bar / 4) % form.length] || "verse";
  const chord = getChordAtBar(bar);
  const tones = getChordTones(chord);
  const rootMidi = tones.root;

  // Drums: density and fills vary by section
  if (!state.mutes.drums) {
    const isChorus = section === "chorus";
    const isBridge = section === "bridge";
    const isIntro = section === "intro" || section === "outro";
    const density = isChorus ? 1 : isBridge ? 0.7 : isIntro ? 0.4 : 0.8;

    if (stepInBar === 0 || stepInBar === 8) playDrum("kick", time, 0.8 * density, ctx, master);
    if (stepInBar === 4 || stepInBar === 12) playDrum("snare", time, 0.7 * density, ctx, master);
    if (stepInBar % 2 === 0) playDrum("hihat", time, 0.4 * density, ctx, master);
    if (isChorus && stepInBar === 0) playDrum("crash", time, 0.55, ctx, master);
    if (isBridge && (stepInBar === 14 || stepInBar === 15)) playDrum("tom1", time, 0.45, ctx, master);
    if (isIntro && stepInBar === 0 && bar % 8 === 0) playDrum("crash", time, 0.3, ctx, master);
  }

  // Melodic chairs on downbeats / stronger beats, with section variation
  const playMelodic = stepInBar === 0 || stepInBar === 8 || (section === "chorus" && stepInBar === 4);
  if (playMelodic) {
    if (!state.mutes.bass) playNote("bass", rootMidi - 12, time, stepDur * (section === "chorus" ? 4 : 3), 0.62, ctx, master);
    if (!state.mutes.piano) {
      playNote("piano", rootMidi, time, stepDur * 2, 0.48, ctx, master);
      if (section === "chorus" || section === "pre") {
        playNote("piano", tones.third, time, stepDur * 1.5, 0.35, ctx, master);
        playNote("piano", tones.fifth, time, stepDur * 1.5, 0.32, ctx, master);
      }
    }
    if (!state.mutes.guitar) playNote("guitar", rootMidi + 7, time, stepDur * 2, 0.42, ctx, master);
    if (!state.mutes.violin && (section === "chorus" || section === "bridge")) playNote("violin", rootMidi + 12, time, stepDur * 4, 0.38, ctx, master);
    if (!state.mutes.trumpet && section === "bridge") playNote("trumpet", tones.third + 12, time, stepDur * 2, 0.45, ctx, master);
  }
}

function playDrum(name, time, gain, ctx, dest) {
  const buf = state.samples.drums?.[name];
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, time);
  g.gain.linearRampToValueAtTime(0, time + 0.28);
  src.connect(g); g.connect(dest);
  src.start(time);
  state.activeSources.push(src);
}

function playNote(inst, midi, time, dur, gain, ctx, dest) {
  const { name, shift } = nearestSample(inst, midi);
  const buf = state.samples[inst]?.[name];
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.detune.value = shift * 100;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(gain, time + 0.012);
  g.gain.setValueAtTime(gain, time + Math.max(0, dur - 0.025));
  g.gain.linearRampToValueAtTime(0, time + dur);
  src.connect(g); g.connect(dest);
  src.start(time);
  src.stop(time + dur + 0.04);
  state.activeSources.push(src);
}

let timerId = null;
let ctx = null;
let master = null;
let compressor = null;

function start() {
  if (!state.ready) return;
  if (!ctx) {
    ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -1;
    compressor.knee.value = 0;
    compressor.ratio.value = 20;
    compressor.attack.value = 0.001;
    compressor.release.value = 0.1;
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(compressor);
    compressor.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  state.playing = true;
  state.nextStepTime = ctx.currentTime + 0.1;
  state.step = 0;
  timerId = setInterval(scheduler, LOOKAHEAD_MS);
  document.getElementById("status").textContent = "Playing";
  updatePlayhead();
}

function scheduler() {
  while (state.nextStepTime < ctx.currentTime + SCHEDULE_AHEAD) {
    scheduleStep(state.step, state.nextStepTime, ctx, master);
    const stepDur = 60 / state.bpm / 4;
    state.nextStepTime += stepDur;
    state.step = (state.step + 1) % (state.bars * 16);
  }
}

function stop() {
  state.playing = false;
  if (timerId) clearInterval(timerId);
  timerId = null;
  state.activeSources.forEach(s => { try { s.stop(); } catch(e){} });
  state.activeSources = [];
  document.getElementById("status").textContent = "Stopped";
  document.getElementById("playhead").style.width = "0%";
}

function updatePlayhead() {
  if (!state.playing || !ctx) return;
  const totalSteps = state.bars * 16;
  const stepDur = 60 / state.bpm / 4;
  const totalTime = totalSteps * stepDur;
  const elapsed = Math.max(0, ctx.currentTime - (state.nextStepTime - state.step * stepDur));
  const progress = (elapsed / totalTime) % 1;
  const ph = document.getElementById("playhead");
  if (ph) ph.style.width = (progress * 100) + "%";
  requestAnimationFrame(updatePlayhead);
}

function save() {
  localStorage.setItem("loopbreaknext", JSON.stringify({ bpm: state.bpm, key: state.key, chords: state.chords, bars: state.bars, mutes: state.mutes }));
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem("loopbreaknext") || "{}");
    Object.assign(state, s);
    document.getElementById("bpm").value = state.bpm;
    document.getElementById("key").value = state.key;
    document.getElementById("chords").value = state.chords;
    document.getElementById("bars").value = state.bars;
    document.querySelectorAll("#chairs input").forEach(el => el.checked = !state.mutes[el.dataset.chair]);
  } catch(e){}
  updatePunch();
  updateUnlockUI();
}

function updatePunch() {
  const form = getForm(state.bars);
  let txt = `LoopBreakNext punch list (next-level form)\\n${state.bpm} BPM · ${state.key} · ${state.chords}\\n\\n`;
  form.forEach((s, i) => txt += `${i*4+1}-${(i+1)*4}: ${s.toUpperCase()} (section-aware density & voicing)\\n`);
  txt += "\\nDrop the loop WAV on bar 1 of your DAW. Seamless fold. Use with-tail for non-looping export.\\nLive chairs only. Changes land within one bar.";
  document.getElementById("punch").textContent = txt;
}

function updateUnlockUI() {
  const status = document.getElementById("unlocked-status");
  const barsInput = document.getElementById("bars");
  if (state.unlocked) {
    status.textContent = "Unlocked — full mode";
    barsInput.max = 64;
  } else {
    status.textContent = "Demo mode (≤16 bars). Unlock for full form and exports.";
    barsInput.max = 16;
    if (state.bars > 16) state.bars = 16;
    barsInput.value = state.bars;
  }
}

async function exportWav(withTail = false) {
  if (!state.ready) return alert("Samples not loaded");
  if (!state.unlocked && state.bars > 16) return alert("Unlock required for forms longer than 16 bars");
  document.getElementById("status").textContent = "Rendering WAV…";
  const bars = state.bars;
  const bpm = state.bpm;
  const totalSamples = Math.round(bars * 4 * 60 / bpm * SAMPLE_RATE);
  const offline = new OfflineAudioContext(2, totalSamples + SAMPLE_RATE * 2, SAMPLE_RATE);

  const oComp = offline.createDynamicsCompressor();
  oComp.threshold.value = -1;
  oComp.ratio.value = 20;
  const oMaster = offline.createGain();
  oMaster.gain.value = 0.7;
  oMaster.connect(oComp);
  oComp.connect(offline.destination);

  let t = 0;
  for (let step = 0; step < bars * 16; step++) {
    scheduleStep(step, t, offline, oMaster);
    t += 60 / bpm / 4;
  }

  const rendered = await offline.startRendering();
  if (!withTail) {
    // Fold tail onto start for seamless loop
    for (let c = 0; c < 2; c++) {
      const ch = rendered.getChannelData(c);
      const tail = ch.subarray(totalSamples);
      for (let i = 0; i < Math.min(tail.length, totalSamples); i++) {
        ch[i] += tail[i] * 0.5;
      }
    }
  }
  let peak = 0;
  const len = withTail ? rendered.length : totalSamples;
  for (let c = 0; c < 2; c++) {
    const data = rendered.getChannelData(c);
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(data[i]));
  }
  const scale = peak > 0.891 ? 0.891 / peak : 1;
  for (let c = 0; c < 2; c++) {
    const data = rendered.getChannelData(c);
    for (let i = 0; i < len; i++) data[i] *= scale;
  }

  const wavLen = withTail ? rendered.length : totalSamples;
  const wav = audioBufferToWav(rendered, wavLen, scale);
  const blob = new Blob([wav], { type: "audio/wav" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `LoopBreakNext-form-${bpm}bpm-${state.key}${withTail ? "-withtail" : ""}.wav`;
  a.click();
  document.getElementById("status").textContent = `Exported ${wavLen} samples${withTail ? " (with tail)" : " (exact loop fold)"}. First transient at 0. Peak ≤ −1 dBFS.`;
}

function audioBufferToWav(buffer, length, scale) {
  const numChannels = 2;
  const sampleRate = SAMPLE_RATE;
  const bytesPerSample = 3;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const bufferSize = 44 + dataSize;
  const view = new DataView(new ArrayBuffer(bufferSize));
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 24, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, buffer.getChannelData(c)[i] * scale));
      const int = Math.floor(s * 0x7FFFFF);
      view.setUint8(offset, int & 0xFF);
      view.setUint8(offset + 1, (int >> 8) & 0xFF);
      view.setUint8(offset + 2, (int >> 16) & 0xFF);
      offset += 3;
    }
  }
  return view.buffer;
}

function writeString(view, offset, string) {
  for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
}

function exportMidi() {
  if (!state.unlocked) return alert("Unlock required for MIDI export");
  const bpm = state.bpm;
  const ticksPerBeat = 480;
  const stepTicks = ticksPerBeat / 4;
  const usPerBeat = Math.round(60000000 / bpm);
  const tracks = [];

  // Meta track
  const meta = [];
  meta.push(0x00, 0xFF, 0x51, 0x03, (usPerBeat >> 16) & 0xFF, (usPerBeat >> 8) & 0xFF, usPerBeat & 0xFF);
  meta.push(0x00, 0xFF, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08);
  meta.push(0x00, 0xFF, 0x2F, 0x00);
  tracks.push(meta);

  const chairs = [
    { id: "drums", channel: 9, notes: { kick: 36, snare: 38, hihat: 42, crash: 49, tom1: 45 } },
    { id: "bass", channel: 0 },
    { id: "piano", channel: 1 },
    { id: "guitar", channel: 2 },
    { id: "violin", channel: 3 },
    { id: "trumpet", channel: 4 }
  ];

  chairs.forEach(chair => {
    const events = [];
    let currentTick = 0;
    for (let step = 0; step < state.bars * 16; step++) {
      const bar = Math.floor(step / 16);
      const stepInBar = step % 16;
      const chord = getChordAtBar(bar);
      const tones = getChordTones(chord);
      const rootMidi = tones.root;
      const section = getForm(state.bars)[Math.floor(bar / 4) % getForm(state.bars).length] || "verse";
      let notes = [];

      if (chair.id === "drums" && !state.mutes.drums) {
        const density = section === "chorus" ? 1 : section === "intro" || section === "outro" ? 0.5 : 0.8;
        if (stepInBar === 0 || stepInBar === 8) notes.push({ n: 36, v: Math.round(90 * density) });
        if (stepInBar === 4 || stepInBar === 12) notes.push({ n: 38, v: Math.round(85 * density) });
        if (stepInBar % 2 === 0) notes.push({ n: 42, v: Math.round(70 * density) });
        if (section === "chorus" && stepInBar === 0) notes.push({ n: 49, v: 80 });
      } else if (!state.mutes[chair.id]) {
        const play = stepInBar === 0 || stepInBar === 8 || (section === "chorus" && stepInBar === 4);
        if (play) {
          if (chair.id === "bass") notes.push({ n: rootMidi - 12, v: 90 });
          else if (chair.id === "piano") {
            notes.push({ n: rootMidi, v: 85 });
            if (section === "chorus" || section === "pre") {
              notes.push({ n: tones.third, v: 70 });
              notes.push({ n: tones.fifth, v: 65 });
            }
          }
          else if (chair.id === "guitar") notes.push({ n: rootMidi + 7, v: 75 });
          else if (chair.id === "violin" && (section === "chorus" || section === "bridge")) notes.push({ n: rootMidi + 12, v: 70 });
          else if (chair.id === "trumpet" && section === "bridge") notes.push({ n: tones.third + 12, v: 80 });
        }
      }

      const deltaTicks = step * stepTicks - currentTick;
      notes.forEach(note => {
        events.push({ tick: currentTick + deltaTicks, type: "on", note: note.n, vel: note.v, ch: chair.channel });
        events.push({ tick: currentTick + deltaTicks + Math.round(stepTicks * 1.8), type: "off", note: note.n, vel: 0, ch: chair.channel });
      });
      if (notes.length) currentTick += deltaTicks;
    }
    // Build track bytes with sorted events and proper deltas
    events.sort((a, b) => a.tick - b.tick || (a.type === "off" ? 1 : -1));
    const track = [];
    let lastTick = 0;
    events.forEach(ev => {
      const delta = ev.tick - lastTick;
      track.push(...varLen(delta));
      if (ev.type === "on") track.push(0x90 + ev.ch, ev.note, ev.vel);
      else track.push(0x80 + ev.ch, ev.note, ev.vel);
      lastTick = ev.tick;
    });
    track.push(0x00, 0xFF, 0x2F, 0x00);
    tracks.push(track);
  });

  const numTracks = tracks.length;
  let file = [0x4D, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x01, (numTracks >> 8) & 0xFF, numTracks & 0xFF, 0x01, 0xE0];
  tracks.forEach(t => {
    file.push(0x4D, 0x54, 0x72, 0x6B, (t.length >> 24) & 0xFF, (t.length >> 16) & 0xFF, (t.length >> 8) & 0xFF, t.length & 0xFF);
    file = file.concat(t);
  });
  const blob = new Blob([new Uint8Array(file)], { type: "audio/midi" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `LoopBreakNext-form-${bpm}bpm-${state.key}.mid`;
  a.click();
}

function varLen(value) {
  const bytes = [];
  let v = value;
  bytes.unshift(v & 0x7F);
  while (v >>= 7) bytes.unshift((v & 0x7F) | 0x80);
  return bytes;
}

document.getElementById("play").onclick = () => { if (!state.playing) start(); else stop(); };
document.getElementById("stop").onclick = stop;
document.getElementById("bpm").onchange = e => { state.bpm = +e.target.value; save(); };
document.getElementById("key").onchange = e => { state.key = e.target.value; save(); };
document.getElementById("chords").onchange = e => { state.chords = e.target.value; save(); updatePunch(); };
document.getElementById("bars").onchange = e => {
  let b = +e.target.value;
  if (!state.unlocked && b > 16) b = 16;
  state.bars = b;
  e.target.value = b;
  save();
  updatePunch();
};
document.querySelectorAll("#chairs input").forEach(el => {
  el.onchange = () => { state.mutes[el.dataset.chair] = !el.checked; save(); };
});
document.getElementById("export-wav").onclick = () => exportWav(false);
document.getElementById("export-wav-tail").onclick = () => exportWav(true);
document.getElementById("export-mid").onclick = exportMidi;
document.getElementById("unlock").onclick = () => {
  const key = document.getElementById("unlock-key").value.trim();
  if (key === UNLOCK_KEY) {
    state.unlocked = true;
    localStorage.setItem("loopbreaknext-unlocked", "true");
    updateUnlockUI();
    alert("Unlocked! Full forms and exports enabled.");
  } else {
    alert("Invalid key. Purchase on Gumroad for full access.");
  }
};

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.playing) stop();
});

document.body.addEventListener("click", () => {
  if (!ctx) loadSamples();
}, { once: true });

load();
updatePunch();
console.log("LoopBreakNext ready (next-level). Full ship-gate. Demo unlock key: WORKINWITHAI-LOOP19");
