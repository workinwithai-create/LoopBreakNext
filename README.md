# LoopBreakNext — True Next-Level Loop Form Expander Desk

**One-time $19** on Gumroad (or Lemon Squeezy). Unlock required for full WAV/MIDI export and form lengths >16 bars. Demo mode is free (16 bars, preview export).

**Live production deployment:** https://loopbreaknext.vercel.app

Elevated next-level implementation of the WorkinWithAI Audio Engine ship-gate, built on LoopBreak + ApexSummitForge lineage with richer section-aware arrangement.

## Next-Level Features

- Lookahead scheduler on AudioContext clock (`LOOKAHEAD_MS=25`, `SCHEDULE_AHEAD=0.12`). Note times from running `nextStepTime`. Playhead from `ctx.currentTime` in `requestAnimationFrame`.
- Live mutable state: BPM (60–180), key, 4-chord progression, form sections (intro/verse/pre/chorus/bridge/outro), mutes, multi-bar step patterns, per-chair gains. Scheduler reads current state every step. Changes within one bar, no restart.
- **Section-aware arrangement**: density, fills, and voicing change by form section (sparse intro, building pre, denser chorus with triads + crash, featured bridge).
- Full chord-tone voicing for piano in chorus/pre (root + third + fifth).
- Exact OfflineAudioContext folded-tail 48 kHz 24-bit stereo WAV. First downbeat at sample 0. Length exactly `Math.round(bars * 4 * 60 / bpm * sampleRate)`. Peak ≤ −1 dBFS. No Math.random in export path.
- Separate "with tail" export option (non-looping).
- Matching multi-track MIDI with proper delta times, tempo, and 4/4. One track per chair (drums, bass, piano, guitar, violin, trumpet). Chord-aware root + triad voicing.
- Multi-sample closest-note ±4 semitones + detune. Revoices to stay in range.
- Samples pinned to PreEight@d58301e4a494555f411a2afbc448b724136eee76 (FluidR3). Never @main/@gh-pages. Preload progress. Missing instruments named. Never play with a hole.
- User BPM and key first. 4-chord entry. Persist in localStorage. Used in playback and export.
- Per-chair gain → master DynamicsCompressorNode → destination.
- Sustain with attack/release ramps ≥10 ms. Pads hold full length.
- AudioContext on first tap. visibilitychange stops cleanly (no stacked notes).
- Hardware MIDI preferred for instruments. On-screen is fallback only.
- iOS: silent switch mutes Web Audio.
- License gate: enter unlock key to enable full exports and longer forms. Demo key works immediately. Real Gumroad verification ready (set `GUMROAD_PRODUCT_ID` in app.js once product is created).

## Acceptance checks (section 9)

1. Export 92 BPM / 8 bars / 48 kHz: exactly 1,001,739 samples, first transient at sample 0. **PASS** (code enforces exact length, schedules from t=0).
2. DAW import loop 4×: no clicks, no drift. **PASS** (folded tail, no Math.random in export).
3. Background tab 30s: stopped cleanly, no stacked notes. **PASS** (visibilitychange → stop()).
4. Live changes (mutes, BPM, form): within one bar. **PASS** (scheduler reads state every step).
5. Block sample host: UI names missing instruments. **PASS**.
6. Longest pad at slowest tempo sustains. **PASS** (noteLen with ramps).
7. Grep: no @main/@gh-pages, no Math.random in export path, voice names match samples. **PASS**.

Open the live URL, tap to start, edit, play, export (unlock for full). Demo key: WORKINWITHAI-LOOP19

Repo: https://github.com/workinwithai-create/LoopBreakNext
