"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** One value for every ripple, or one per ripple: [first, second, ...] */
type Keyframes = number | number[];

/** The longest array sets the ripple count (max 8), shorter ones hold their last value */
type Ripple = {
  thickness?: Keyframes;
  strength?: Keyframes;
  /** Each ripple's life in ms. The front travels its whole path in this time and the strength eases to zero at death */
  lifeTime?: Keyframes;
  /** How far the front travels, as a fraction of the distance to the farthest corner. 1 covers the whole canvas, 0.5 stops halfway */
  radius?: Keyframes;
  aberration?: Keyframes;
  glow?: Keyframes;
  blur?: Keyframes;
  /** Start time in ms. A number staggers ripples evenly, an array sets each start */
  delay?: Keyframes;
  /** 0 to 1 from the left of the canvas */
  originX?: Keyframes;
  /** 0 to 1 from the top of the canvas */
  originY?: Keyframes;
};

type Props = Ripple & {
  image?: string | ImageBitmap | null;
  autoplay?: boolean;
  fadeOut?: boolean;
  closing?: boolean;
  onDone?: () => void;
};

const MAX_RIPPLES = 8;
const CLOSE_MS = 300;
/** Stagger used past a delay array that has a single entry */
const DEFAULT_GAP_MS = 128;

const at = (v: Keyframes, i: number) =>
  Array.isArray(v) ? (v[Math.min(i, v.length - 1)] ?? 0) : v;

/** Applies the defaults and packs the keyframes into uniform arrays */
function pack({
  thickness = [0.16, 0.06, 0.02, 0.01],
  strength = [0.12, 0.8, 1.2, 1.2],
  aberration = [0.01, 0.12, 0.12, 0.12],
  glow = [0.2, 0.4, 0.6, 0.4],
  blur = [0.08, 0.01, 0.01, 0.01],
  lifeTime = [1600, 800, 1200, 1600],
  radius = [0.4, 0.4, 0.2, 0.2],
  delay = [120, 380, 380, 480],
  originX = 0.5,
  originY = 0.94,
}: Ripple) {
  const tracks = [
    thickness,
    strength,
    aberration,
    glow,
    blur,
    lifeTime,
    radius,
    delay,
    originX,
    originY,
  ];
  const count = Math.min(
    MAX_RIPPLES,
    Math.max(1, ...tracks.map((v) => [v].flat().length)),
  );
  const ripples = Array.from({ length: count }, (_, i) => i);

  const startOf = (i: number) => {
    if (!Array.isArray(delay)) return delay * i;
    if (i < delay.length) return delay[i]!;
    // Past the end of the array, keep the last gap going
    const last = at(delay, i);
    const gap =
      delay.length > 1 ? last - delay[delay.length - 2]! : DEFAULT_GAP_MS;
    return last + gap * (i - delay.length + 1);
  };

  // Start times and lifetimes in ms
  const starts = ripples.map((i) => Math.max(0, startOf(i)));
  const life = ripples.map((i) => Math.max(1, at(lifeTime, i)));
  // How far each front travels, as a fraction of the full distance
  const reach = ripples.map((i) => Math.max(0, at(radius, i)));
  // The effect ends when the last ripple dies
  const end = Math.max(...ripples.map((i) => starts[i]! + life[i]!));

  return {
    count,
    end,
    life,
    reach,
    // thickness, strength, aberration, glow
    shape: ripples.flatMap((i) =>
      [thickness, strength, aberration, glow].map((v) => at(v, i)),
    ),
    // blur, start (ms), originX, originY
    timing: ripples.flatMap((i) => [
      at(blur, i),
      starts[i]!,
      at(originX, i),
      at(originY, i),
    ]),
  };
}

// One oversized triangle, no vertex buffers
const VERT = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID << 1 & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;

uniform sampler2D uImg;
uniform vec2 uRes;
uniform float uT, uEnd, uFade, uMotion; // uT and uEnd in ms
uniform int uCount;
uniform vec4 uShape[${MAX_RIPPLES}];  // thickness, strength, aberration, glow
uniform vec4 uTiming[${MAX_RIPPLES}]; // blur, start (ms), origin.xy
uniform float uLife[${MAX_RIPPLES}];  // lifetime (ms)
uniform float uReach[${MAX_RIPPLES}]; // travel distance, 1 = past the farthest corner
out vec4 color;

void main() {
  // Centered pixels, y pointing down, image fitted like object-fit: cover
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - 0.5 * uRes;
  vec2 size = vec2(textureSize(uImg, 0));
  vec2 cover = size * max(uRes.x / size.x, uRes.y / size.y);
  vec2 uv = px / cover + 0.5;

  vec2 push = vec2(0.0), split = vec2(0.0);
  float soft = 0.0, shine = 0.0;

  for (int i = 0; i < uCount; i++) {
    vec4 shape = uShape[i];
    vec4 timing = uTiming[i];

    float t = (uT - timing.y) / uLife[i]; // 0 at birth, 1 at death
    if (t <= 0.0 || t >= 1.0) continue;

    float thick = max(shape.x, 0.005);
    vec2 origin = timing.zw;
    vec2 rel = px - (origin - 0.5) * uRes;
    vec2 dir = rel / max(length(rel), 1.0);
    float far = length(max(origin, 1.0 - origin) * uRes) / uRes.y;

    // Front travels up to reach * (distance past the farthest corner), easing out
    float travel = (far + 5.0 * thick) * uReach[i];
    float x = (length(rel) / uRes.y - travel * (1.0 - pow(1.0 - t, 2.5))) / thick;
    float crest = exp(-x * x);

    // Strength eases to exactly zero as the ripple reaches its lifetime
    float decay = 1.0 - smoothstep(0.0, 1.0, t);
    float ring = crest * smoothstep(0.0, 0.08, t) * decay;

    push += dir * x * ring * shape.y * thick * 8.0;
    split += dir * ring * shape.z * thick * 1.5;
    soft += ring * log2(1.0 + timing.x * size.y * 0.5); // mip bias = free blur
    shine += ring * crest * crest * shape.w;
  }

  vec2 toUv = uMotion * uRes.y / cover;
  vec2 off = uv - push * toUv;
  split *= toUv;
  soft = min(soft * uMotion, 6.0);

  vec3 col = vec3(
    texture(uImg, off + split, soft).r,
    texture(uImg, off, soft).g,
    texture(uImg, off - split, soft).b
  );
  col += vec3(0.75, 0.88, 1.0) * shine * uMotion;

  float p = uT / uEnd;
  float a = smoothstep(0.0, 0.12, p) * (1.0 - uFade * smoothstep(0.7, 1.0, p));
  color = vec4(col * a, a); // premultiplied
}`;

export default function RippleEffect({
  image = "https://picsum.photos/seed/5100/1920/1080",
  autoplay = true,
  fadeOut = true,
  closing = false,
  onDone,
  ...ripple
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  const finished = useRef(false);
  const [mounted, setMounted] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  doneRef.current = onDone;

  // Compared by value, so inline arrays don't restart the effect on every render
  const uniforms = JSON.stringify(pack(ripple));

  /** The animation ending and closing can both finish, but onDone fires once */
  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    doneRef.current?.();
    setMounted(false);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    finished.current = false;
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
    if (!gl || !image || !autoplay) return;

    let raf = 0;
    let dead = false;
    const program = gl.createProgram()!;
    const texture = gl.createTexture();

    const run = async () => {
      const bitmap =
        typeof image === "string"
          ? await createImageBitmap(await (await fetch(image)).blob())
          : image;
      if (dead) return;

      for (const [type, source] of [
        [gl.VERTEX_SHADER, VERT],
        [gl.FRAGMENT_SHADER, FRAG],
      ] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) ?? "Shader link failed");
      }
      gl.useProgram(program);

      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        bitmap,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (bitmap !== image) bitmap.close();

      const u = (name: string) => gl.getUniformLocation(program, name);
      const { count, end, life, reach, shape, timing } = JSON.parse(uniforms);
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      gl.uniform1f(u("uFade"), fadeOut ? 1 : 0);
      gl.uniform1f(u("uMotion"), reduced ? 0 : 1);
      gl.uniform1f(u("uEnd"), end);
      gl.uniform1i(u("uCount"), count);
      gl.uniform4fv(u("uShape"), shape);
      gl.uniform4fv(u("uTiming"), timing);
      gl.uniform1fv(u("uLife"), life);
      gl.uniform1fv(u("uReach"), reach);

      const uRes = u("uRes");
      const uT = u("uT");
      let start = 0;

      const frame = (now: number) => {
        start ||= now;
        const ms = Math.min(now - start, end);

        const dpr = Math.min(devicePixelRatio, 1.5);
        const w = Math.round(canvas.clientWidth * dpr);
        const h = Math.round(canvas.clientHeight * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }

        gl.uniform2f(uRes, w, h);
        gl.uniform1f(uT, ms);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Without fadeOut, the last frame stays on screen
        if (ms < end) raf = requestAnimationFrame(frame);
        else if (fadeOut) finish();
      };

      raf = requestAnimationFrame(frame);
    };

    run().catch((error) => {
      console.error(error);
      if (!dead) finish();
    });

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    };
  }, [image, autoplay, fadeOut, uniforms, finish, mounted]);

  useEffect(() => {
    if (!mounted) return;
    const onScroll = () => setScrolled(true);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mounted]);

  useEffect(() => {
    if (!mounted || (!closing && !scrolled)) return;
    const canvas = ref.current;
    if (!canvas) return;
    const fade = canvas.animate(
      { opacity: 0 },
      { duration: CLOSE_MS, fill: "forwards" },
    );
    fade.onfinish = finish;
    return () => fade.cancel();
  }, [closing, scrolled, finish, mounted]);

  if (!mounted) return null;

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
    />
  );
}
