const STEPS: Record<string, number> = {
  c: 0,
  d: 2,
  e: 4,
  f: 5,
  g: 7,
  a: 9,
  b: 11,
};

const CHORDS: Record<string, number[]> = {
  "": [0, 4, 7],
  maj: [0, 4, 7],
  m: [0, 3, 7],
  min: [0, 3, 7],
  "7": [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  min7: [0, 3, 7, 10],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
};

const DEFAULT_STEPS = [
  [48, 52, 55, 60],
  [52, 55, 59, 64],
  [55, 59, 62, 67],
  [48, 52, 55, 72],
  [55, 59, 62, 67],
  [52, 55, 59, 64],
  [50, 53, 57, 62],
  [48, 52, 55, 60],
];
const MIN_STEPS = 4;
const MAX_STEPS = 32;
const MAX_CHORD = 6;
const EMBEDDED_NOTE = /-?\d+(?:\.\d+)?|[a-g](?:#|b|♯|♭)?\d+/gi;
const CHORD_TOKEN =
  /^([a-g])([#b♯♭]?)(maj7|min7|m7|maj|min|dim|aug|sus2|sus4|m|7)$/i;

const clampMidi = (n: number) => Math.min(127, Math.max(0, Math.round(n)));

const parseNoteToken = (token: string, allowBare = false): number | null => {
  const t = token.trim().toLowerCase();
  if (!t) return null;
  if (t === "0" || t === "r" || t === "rest" || t === "_") return 0;
  if (/^-?\d+(?:\.\d+)?$/.test(t)) return clampMidi(Number(t));

  const named = t.match(/^([a-g])([#b♯♭]?)(-?\d+)?$/);
  if (!named) return null;
  if (!named[2] && !named[3] && !allowBare) return null;

  const octave = named[3] ? Number(named[3]) : 4;
  let midi = (octave + 1) * 12 + (STEPS[named[1]!] ?? 0);
  if (named[2] === "#" || named[2] === "♯") midi += 1;
  if (named[2] === "b" || named[2] === "♭") midi -= 1;
  return clampMidi(midi);
};

const parseChordToken = (
  token: string,
  allowBare: boolean,
  bareAsChord: boolean,
): number[] | null => {
  const t = token.trim();
  if (!t) return null;
  if (/^(0|r|rest|_)$/i.test(t)) return [];

  if (t.includes("+")) {
    const notes = t
      .split("+")
      .map((part) => parseNoteToken(part, true))
      .filter((note): note is number => note !== null && note > 0);
    return notes.length ? notes.slice(0, MAX_CHORD) : null;
  }

  const chord = t.match(CHORD_TOKEN);
  if (chord) {
    const root = parseNoteToken(`${chord[1]}${chord[2] ?? ""}3`, true);
    if (root === null) return null;
    return (CHORDS[chord[3]!.toLowerCase()] ?? CHORDS[""]!).map((step) =>
      clampMidi(root + step),
    );
  }

  if (bareAsChord && /^[a-g][#b♯♭]?$/i.test(t)) {
    const root = parseNoteToken(t, true);
    if (root !== null && root > 0)
      return (CHORDS[""] ?? []).map((step) => clampMidi(root - 12 + step));
  }

  const note = parseNoteToken(t, allowBare);
  return note === null ? null : note > 0 ? [note] : [];
};

const collectSteps = (raw: string) => {
  const grouped = raw.replace(/\[([^\]]+)\]/g, (_, inner: string) =>
    inner.trim().replace(/[\s,]+/g, "+"),
  );

  const tokens = grouped
    .replace(/notes?\s*[:=]/gi, " ")
    .replace(/\s*\+\s*/g, "+")
    .replace(/[\[\]{}()'"`]/g, " ")
    .replace(/[,;|/\\]+/g, " ")
    .replace(/(\d)-(\d)/g, "$1 $2")
    .replace(/([a-g](?:#|b|♯|♭)?-?\d*)-([a-g0-9])/gi, "$1 $2")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const allowBare = tokens.every(
    (token) => parseChordToken(token, true, false) !== null,
  );
  const bareAsChord = tokens.some((token) => CHORD_TOKEN.test(token));

  const steps: number[][] = [];
  for (const token of tokens) {
    const parsed = parseChordToken(token, allowBare, bareAsChord);
    if (parsed !== null) {
      steps.push(parsed);
      continue;
    }
    if (!allowBare) {
      for (const part of token.match(EMBEDDED_NOTE) ?? []) {
        const note = parseNoteToken(part, false);
        if (note !== null) steps.push(note > 0 ? [note] : []);
      }
    }
  }
  return steps;
};

const withLead = (step: number[]) => {
  if (step.length === 0) return step;

  if (step.length === 1) {
    const lead = step[0]!;
    const root = clampMidi(lead - 12);
    return [root, clampMidi(root + 4), clampMidi(root + 7), lead];
  }

  const chord = [...new Set(step)].sort((a, b) => a - b);
  if (chord[chord.length - 1]! - chord[0]! >= 12) return chord.slice(0, MAX_CHORD);

  const lead = clampMidi(chord[chord.length - 1]! + 12);
  if (!chord.includes(lead)) chord.push(lead);
  return chord.slice(0, MAX_CHORD);
};

export const parseNoteSequence = (raw?: string | null) => {
  const steps = raw?.trim() ? collectSteps(raw) : [];
  if (steps.length === 0) return DEFAULT_STEPS.map((step) => [...step]);

  while (steps.length < MIN_STEPS)
    steps.push([...(steps[steps.length % steps.length] ?? DEFAULT_STEPS[0]!)]);
  return steps.slice(0, MAX_STEPS).map(withLead);
};
