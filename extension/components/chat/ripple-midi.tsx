import { useEffect, useRef, useState, type KeyboardEvent } from "react";

// Ripple "MIDI", Apple II edition. 280x100 pixel canvas, one phosphor colour.
const W = 280,
  H = 100;
const BG = "#050a05",
  FG = "#4cff6a",
  DIM = "#1d7a34";

type Mode = "idle" | "play";

const midiHz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const pad4 = (n: number) => String(n).padStart(4, "0");
const clampTempo = (n: number) => Math.min(180, Math.max(60, n || 164));
const asSteps = (notes: number[] | number[][]) =>
  notes.map((step) => (Array.isArray(step) ? step : [step]));

const Cursor = () => <span className="cur">_</span>;

export default function RippleMidi({
  notes,
}: {
  notes: number[] | number[][];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const actRef = useRef(() => {});
  const soundRef = useRef(true);
  const beatRef = useRef(true);
  const notesRef = useRef(asSteps(notes));
  const tempoRef = useRef(164);
  const [mode, setMode] = useState<Mode>("idle");
  const [step, setStep] = useState(0);
  const [loop, setLoop] = useState(0);
  const [sound, setSound] = useState(true);
  const [beat, setBeat] = useState(true);
  const [tempo, setTempo] = useState(164);
  soundRef.current = sound;
  beatRef.current = beat;
  notesRef.current = asSteps(notes);
  tempoRef.current = clampTempo(tempo);

  useEffect(() => {
    const c = canvasRef.current,
      ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    c.width = W;
    c.height = H;
    ctx.imageSmoothingEnabled = false;

    let audio: AudioContext | undefined;
    let playing = false;
    let startAt = 0;
    let nextAt = 0;
    let nextStep = 0;
    let loops = 0;
    let shownStep = -1;
    let timer = 0;
    let idleAt = performance.now();
    let alive = true;

    const beat = () => 60 / tempoRef.current;
    const seq = () => notesRef.current;

    let noise: AudioBuffer | undefined;

    const beepAt = (midi: number, t: number, d: number, lead = false) => {
      if (!soundRef.current || midi <= 0 || !audio) return;
      try {
        const o = audio.createOscillator(),
          g = audio.createGain();
        o.type = "square";
        o.frequency.value = midiHz(midi);
        g.gain.setValueAtTime(lead ? 0.055 : 0.03, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + d);
      } catch {
        // audio is optional
      }
    };

    const drumAt = (kind: "kick" | "snare" | "hat", t: number) => {
      if (!beatRef.current || !audio) return;
      try {
        if (kind === "kick") {
          const o = audio.createOscillator(),
            g = audio.createGain();
          o.type = "sine";
          o.frequency.setValueAtTime(150, t);
          o.frequency.exponentialRampToValueAtTime(42, t + 0.08);
          g.gain.setValueAtTime(0.22, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
          o.connect(g).connect(audio.destination);
          o.start(t);
          o.stop(t + 0.18);
          return;
        }

        if (!noise) {
          noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
          const data = noise.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        const src = audio.createBufferSource(),
          filter = audio.createBiquadFilter(),
          g = audio.createGain();
        const hat = kind === "hat";
        src.buffer = noise;
        filter.type = "highpass";
        filter.frequency.value = hat ? 7000 : 1800;
        g.gain.setValueAtTime(hat ? 0.05 : 0.12, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (hat ? 0.04 : 0.12));
        src.connect(filter).connect(g).connect(audio.destination);
        src.start(t);
        src.stop(t + (hat ? 0.05 : 0.14));
      } catch {
        // audio is optional
      }
    };

    const schedule = () => {
      if (!playing || !audio) return;
      const notesNow = seq();
      if (notesNow.length === 0) return;
      const dur = beat();
      while (nextAt < audio.currentTime + 0.12) {
        const chord = notesNow[nextStep] ?? [];
        const lead = chord.length ? Math.max(...chord) : 0;
        for (const midi of chord)
          beepAt(midi, nextAt, dur * 0.85, midi === lead && chord.length > 1);
        const pulse = nextStep % 4;
        if (pulse === 0) drumAt("kick", nextAt);
        else if (pulse === 2) drumAt("snare", nextAt);
        else drumAt("hat", nextAt);
        nextStep += 1;
        if (nextStep >= notesNow.length) {
          nextStep = 0;
          loops += 1;
          setLoop(loops);
        }
        nextAt += dur;
      }
    };

    const start = () => {
      if (!alive || playing) return;
      try {
        audio ??= new AudioContext();
        void audio.resume();
      } catch {
        // audio is optional
      }
      playing = true;
      loops = 0;
      nextStep = 0;
      shownStep = -1;
      startAt = (audio?.currentTime ?? 0) + 0.06;
      nextAt = startAt;
      setLoop(0);
      setStep(0);
      setMode("play");
      schedule();
      timer = window.setInterval(schedule, 25);
    };

    actRef.current = () => {
      if (!playing) start();
    };

    const pitchRange = () => {
      const pitched = seq()
        .flat()
        .filter((n) => n > 0);
      const lo = Math.min(...pitched, 60) - 2;
      const hi = Math.max(...pitched, 72) + 2;
      return { lo, hi };
    };

    const px = (x: number, y: number, w = 1, h = 1) =>
      ctx.fillRect(Math.round(x), Math.round(y), w, h);

    const draw = () => {
      const notesNow = seq();
      const { lo, hi } = pitchRange();
      const span = Math.max(1, hi - lo);
      const colW = W / Math.max(1, notesNow.length);
      const elapsed =
        playing && audio
          ? Math.max(0, audio.currentTime - startAt)
          : ((performance.now() - idleAt) / 1000) * 0.45;
      const pos = notesNow.length ? (elapsed / beat()) % notesNow.length : 0;
      const current = Math.floor(pos);

      ctx.clearRect(0, 0, W, H);

      ctx.fillStyle = DIM;
      for (let row = 0; row < 4; row++) px(0, 18 + row * 18, W);

      notesNow.forEach((chord, i) => {
        ctx.fillStyle = i === current && playing ? FG : DIM;
        for (const midi of chord) {
          if (midi <= 0) continue;
          const y = 8 + ((hi - midi) / span) * (H - 20);
          px(i * colW + 1, y, Math.max(2, colW - 2), 4);
        }
      });

      ctx.fillStyle = FG;
      px(pos * colW, 0, 1, H);
      if (playing && current !== shownStep) {
        shownStep = current;
        setStep(current);
      }
    };

    let raf = 0;
    const loopDraw = () => {
      draw();
      raf = requestAnimationFrame(loopDraw);
    };
    raf = requestAnimationFrame(loopDraw);

    return () => {
      alive = false;
      playing = false;
      window.clearInterval(timer);
      cancelAnimationFrame(raf);
      void audio?.close();
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
      e.preventDefault();
      setTempo(clampTempo(tempo + (e.code === "ArrowRight" ? 4 : -4)));
      return;
    }
    if (!["Space", "Enter"].includes(e.code)) return;
    e.preventDefault();
    if (!e.repeat) actRef.current();
  };

  const dim = { color: DIM };
  const bpm = clampTempo(tempo);
  const [title, hint] =
    mode === "idle"
      ? ["A tiny looping MIDI tune", "Tap to play"]
      : ["Looping", `${notes.length} notes.`];
  const command =
    mode === "play" ? "[LOOP] ON REPEAT" : "[SPACE] OR [TAP] TO PLAY";

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="h-full flex items-center justify-center p-4 outline-none"
      style={{
        background: "rgba(0, 0, 0, 0.6)",
        color: FG,
        fontFamily: "'Courier New', Courier, monospace",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        textShadow: `0 0 6px ${DIM}`,
      }}
    >
      <style>{`@keyframes blink{50%{opacity:0}} .cur{animation:blink 1s steps(1) infinite} @media (prefers-reduced-motion:reduce){.cur{animation:none}}`}</style>
      <div className="w-full" style={{ maxWidth: 760 }}>
        <div className="flex items-center justify-between mb-3 text-sm">
          <div>
            RUN MIDI
            <Cursor />
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2" style={dim}>
              <button
                onClick={() => setTempo(clampTempo(tempo - 4))}
                style={dim}
              >
                [-]
              </button>
              BPM {pad4(bpm)}
              <button
                onClick={() => setTempo(clampTempo(tempo + 4))}
                style={dim}
              >
                [+]
              </button>
            </span>
            <span>
              LOOP {pad4(loop)} STEP {pad4(step + 1)}
            </span>
          </div>
        </div>

        <div
          className="relative cursor-pointer select-none"
          style={{ border: `2px solid ${DIM}`, touchAction: "manipulation" }}
          onPointerDown={() => {
            rootRef.current?.focus({ preventScroll: true });
            actRef.current();
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              width: "100%",
              height: "auto",
              display: "block",
              aspectRatio: `${W} / ${H}`,
              imageRendering: "pixelated",
            }}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 1px, transparent 1px, transparent 3px)",
            }}
          />
          {mode !== "play" && (
            <div className="absolute inset-0 flex items-center justify-center px-4">
              <div
                className="text-center px-4 py-3 text-sm"
                style={{ background: BG, border: `1px solid ${DIM}` }}
              >
                <div>{title}</div>
                <div style={dim} className="mt-1">
                  {hint}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between pt-3 text-sm">
          <span>{command}</span>

          <span className="flex items-center gap-4">
            <button onClick={() => setBeat(!beat)} style={dim}>
              [BEAT {beat ? "ON" : "OFF"}]
            </button>
            <button onClick={() => setSound(!sound)} style={dim}>
              [SOUND {sound ? "ON" : "OFF"}]
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
