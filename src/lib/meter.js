/**
 * Time signatures ("meters") and per-beat accents.
 *
 * A meter is { beats, unit, accents }: `beats` is the top number (1-16), `unit` the
 * bottom number (4 or 8), and `accents` holds one level per beat. BPM always counts the
 * bottom-number note, so 6/8 at 180 clicks 180 quavers a minute; the accents show how
 * the beats group.
 */

export const ACCENT = 'accent'
export const NORMAL = 'normal'
export const SILENT = 'silent'

/** Tapping a beat steps through these, then back to the start. */
export const BEAT_LEVELS = [ACCENT, NORMAL, SILENT]

export const MIN_BEATS = 1
export const MAX_BEATS = 16
export const BEAT_UNITS = [4, 8]

/** The quick picks; anything else is chosen with "Custom". */
export const QUICK_METERS = [
  { beats: 2, unit: 4 },
  { beats: 3, unit: 4 },
  { beats: 4, unit: 4 },
  { beats: 6, unit: 8 },
]

/**
 * Starting accents: beat 1, plus the start of each group of three in compound time
 * (6/8, 9/8, 12/8, 15/8). Uneven meters such as 5/8 and 7/8 only get beat 1: how they
 * group (2+3, 3+2, ...) is up to the player.
 */
export function defaultAccents(beats, unit) {
  const compound = unit === 8 && beats > 3 && beats % 3 === 0
  return Array.from({ length: beats }, (_, i) => (i === 0 || (compound && i % 3 === 0) ? ACCENT : NORMAL))
}

export function makeMeter(beats, unit) {
  return { beats, unit, accents: defaultAccents(beats, unit) }
}

export const DEFAULT_METER = Object.freeze(makeMeter(4, 4))

/** A valid copy of a stored meter, or 4/4 for anything missing or malformed. */
export function cleanMeter(m) {
  const beats = Math.round(Number(m?.beats))
  const unit = Number(m?.unit)
  if (!(beats >= MIN_BEATS && beats <= MAX_BEATS) || !BEAT_UNITS.includes(unit)) {
    return makeMeter(DEFAULT_METER.beats, DEFAULT_METER.unit)
  }
  const accents = Array.isArray(m.accents) && m.accents.length === beats
      && m.accents.every((a) => BEAT_LEVELS.includes(a))
    ? [...m.accents]
    : defaultAccents(beats, unit)
  return { beats, unit, accents }
}

/** The level after this one, for tapping a beat. */
export function nextLevel(level) {
  return BEAT_LEVELS[(BEAT_LEVELS.indexOf(level) + 1) % BEAT_LEVELS.length]
}

export function meterLabel(m) {
  return `${m.beats}/${m.unit}`
}

export function isQuickMeter(m) {
  return QUICK_METERS.some((q) => q.beats === m.beats && q.unit === m.unit)
}

export function sameMeter(a, b) {
  return JSON.stringify(cleanMeter(a)) === JSON.stringify(cleanMeter(b))
}
