import { useEffect, useRef, useState, type KeyboardEvent } from "react";

// Ripple "Skip", Apple II edition. 280x100 pixel canvas, one phosphor colour.
const W = 280,
  H = 100,
  WATER = 76,
  SX = 46;
const GRAV = 0.24,
  HOP = -4.43;
const BG = "#050a05",
  FG = "#4cff6a",
  DIM = "#1d7a34";

type Mode = "idle" | "play" | "over";
type Obstacle = {
  k: "pad" | "reed" | "fly";
  x: number;
  w: number;
  h: number;
  b: number;
};
type Ring = { x: number; r: number; max: number };

// Sprites as [dx, dy, w, h] rects (h defaults to 1)
const PAD = [
  [4, 0, 13],
  [2, 1, 17],
  [0, 2, 21],
  [2, 3, 17],
];
const STONE = [
  [1, 0, 5],
  [0, 1, 7],
  [1, 2, 5],
];
const WINGS = [
  [
    [2, 2, 4],
    [6, 2, 4],
  ],
  [
    [3, 0, 2, 3],
    [6, 0, 2, 3],
  ],
];

const QUIPS: [number, string[]][] = [
  [5, ["Barely a skip. The pond forgives you.", "That was more of a plop."]],
  [15, ["Respectable. The pond noticed.", "Steady hands. Try again?"]],
  [
    30,
    [
      "Smooth. Even the dragonflies are impressed.",
      "Now that is some skipping.",
    ],
  ],
  [
    Infinity,
    [
      "Small wonder. You are a pond legend.",
      "The pond is rippling in your honor.",
    ],
  ],
];

const rnd = (n: number) => Math.floor(Math.random() * n);
const mod = (a: number, n: number) => ((a % n) + n) % n;
const pad4 = (n: number) => String(n).padStart(4, "0");
const quipFor = (n: number) => {
  const [, list] = QUIPS.find(([max]) => n < max)!;
  return list[rnd(list.length)];
};
const obstacle = (k: Obstacle["k"], w: number, h: number, b = 0): Obstacle => ({
  k,
  x: W + 8,
  w,
  h,
  b,
});
const fresh = (mode: Mode, best = 0) => ({
  mode,
  best,
  y: 0,
  vy: 0,
  grounded: true,
  dist: 0,
  off: 0,
  sc: 0,
  gap: 110,
  rt: 0,
  t: 0,
  overAt: 0,
  obs: [] as Obstacle[],
  rings: [] as Ring[],
});

const Cursor = () => <span className="cur">_</span>;

export default function RippleSkip() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const actRef = useRef(() => {});
  const soundRef = useRef(true);
  const [mode, setMode] = useState<Mode>("idle");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [quip, setQuip] = useState("");
  const [sound, setSound] = useState(true);
  soundRef.current = sound;

  useEffect(() => {
    const c = canvasRef.current,
      ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    c.width = W;
    c.height = H;
    ctx.imageSmoothingEnabled = false;

    let audio: AudioContext | undefined;
    const beep = (f: number, d = 0.07, v = 0.04) => {
      if (!soundRef.current) return;
      try {
        audio ??= new AudioContext();
        const t = audio.currentTime,
          o = audio.createOscillator(),
          g = audio.createGain();
        o.type = "square";
        o.frequency.value = f;
        g.gain.setValueAtTime(v, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(audio.destination);
        o.start();
        o.stop(t + d);
      } catch {
        // audio is optional
      }
    };

    let s = fresh("idle");
    const ring = (x: number, max: number) => s.rings.push({ x, r: 2, max });
    const hop = () => {
      s.vy = HOP;
      s.grounded = false;
    };
    const start = () => {
      s = fresh("play", s.best);
      hop();
      setScore(0);
      setMode("play");
    };
    const die = () => {
      s.mode = "over";
      s.overAt = performance.now();
      s.best = Math.max(s.best, s.sc);
      ring(SX, 35);
      beep(110, 0.3, 0.06);
      setQuip(quipFor(s.sc) ?? "");
      setBest(s.best);
      setMode("over");
    };
    const spawn = () => {
      const r = Math.random();
      s.obs.push(
        s.sc >= 8 && r < 0.28
          ? obstacle("fly", 12, 6, 10 + rnd(4))
          : r < 0.64
            ? obstacle("pad", 21, 4)
            : obstacle("reed", 6, 18 + rnd(7)),
      );
    };

    actRef.current = () => {
      if (
        s.mode === "idle" ||
        (s.mode === "over" && performance.now() - s.overAt > 300)
      )
        start();
      else if (s.mode === "play" && s.grounded) hop();
    };

    const step = (dt: number) => {
      s.t += dt;
      const playing = s.mode === "play";
      const speed = playing
        ? Math.min(2.3 + s.dist / 4600, 4.9)
        : s.mode === "idle"
          ? 0.8
          : 0;
      s.off += speed * 0.8 * dt;

      if (playing) {
        s.dist += speed * dt;
        if (!s.grounded) {
          s.vy += GRAV * dt;
          s.y -= s.vy * dt;
          if (s.y <= 0) {
            Object.assign(s, { y: 0, vy: 0, grounded: true });
            setScore((s.sc += 1));
            ring(SX, 19);
            beep(300 + Math.random() * 120);
          }
        }
        if ((s.gap -= speed * dt) <= 0) {
          spawn();
          s.gap = 110 + speed * 12 + Math.random() * 95;
        }
        s.obs.forEach((o) => (o.x -= speed * dt));
        s.obs = s.obs.filter((o) => o.x + o.w > -10);
        const hit = s.obs.some(
          (o) =>
            SX + 3 > o.x + 1 &&
            SX - 3 < o.x + o.w - 1 &&
            s.y + 3 > o.b &&
            s.y < o.b + o.h - 1,
        );
        if (hit) die();
      }

      if (s.mode !== "over" && (s.rt += dt) > 16 && s.grounded) {
        s.rt = 0;
        ring(SX - 5, 10);
      }
      for (const r of s.rings) {
        r.r += 0.35 * dt;
        r.x -= speed * 0.7 * dt;
      }
      s.rings = s.rings.filter((r) => r.r < r.max);
    };

    const px = (x: number, y: number, w = 1, h = 1) =>
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    const blit = (x: number, y: number, rects: number[][]) =>
      rects.forEach(([dx, dy, w, h]) => px(x + (dx ?? 0), y + (dy ?? 0), w, h));

    const draw = () => {
      ctx.clearRect(0, 0, W, H);

      // water: surface line and drifting dashes
      ctx.fillStyle = DIM;
      px(0, WATER, W);
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 6; i++)
          px(
            mod(i * 53 + row * 19 - s.off * (1 + row * 0.3), W + 20) - 10,
            WATER + 7 + row * 6,
            6 + row * 2,
          );

      // ripples as dotted ellipses, thinning as they fade
      for (const r of s.rings) {
        const stride = r.r / r.max > 0.6 ? 2 : 1;
        for (let k = 0; k < 16; k += stride) {
          const a = (k * Math.PI) / 8;
          px(r.x + Math.cos(a) * r.r, WATER + 4 + Math.sin(a) * r.r * 0.26);
        }
      }

      // obstacles
      ctx.fillStyle = FG;
      for (const o of s.obs) {
        const top = WATER - o.b - o.h;
        if (o.k === "pad") blit(o.x, top, PAD);
        else if (o.k === "reed")
          blit(o.x, top, [
            [1, 0, 4, 7],
            [2, 7, 2, o.h - 7],
          ]);
        else
          blit(o.x, top, [
            [0, 3, 10],
            [10, 3, 2, 2],
            ...(WINGS[Math.floor(s.t / 5) % 2] ?? []),
          ]);
      }

      // stone and its shadow
      ctx.fillStyle = DIM;
      if (s.y < 12) px(SX - 2, WATER + 2, 5);
      ctx.fillStyle = s.mode === "over" ? DIM : FG;
      blit(SX - 3, WATER - 3 - Math.round(s.y), STONE);
    };

    let raf = 0,
      last = performance.now();
    const loop = (now: number) => {
      step(Math.min((now - last) / 16.667, 2.5));
      last = now;
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowUp"].includes(e.code)) return;
    e.preventDefault();
    if (!e.repeat) actRef.current();
  };

  const dim = { color: DIM };
  const [title, hint] =
    mode === "idle"
      ? ["A small wonder of a game", "Tap to skip"]
      : [quip, `${score} skips.`];
  const command =
    mode === "play"
      ? "[↑] HOP"
      : mode === "over"
        ? "[↑] OR [TAP] TO SKIP AGAIN"
        : "[↑] OR [TAP] TO BEGIN";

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
            RUN SKIP
            <Cursor />
          </div>
          <div className="flex items-center gap-4">
            <span style={dim}>HI {pad4(best)}</span>
            <span>SCORE {pad4(score)}</span>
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
                  <Cursor />
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between pt-3">
          <span style={dim}>{command}</span>

          <button onClick={() => setSound((v) => !v)} style={dim}>
            [SOUND {sound ? "ON" : "OFF"}]
          </button>
        </div>
      </div>
    </div>
  );
}
