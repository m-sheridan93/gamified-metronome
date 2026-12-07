/**
 * How the metronome counts: time signature, accent and subdivision.
 *
 * A meter is { beats, unit, accentFirst, subdivision }. `beats` is the top number
 * (1-16) and `unit` the bottom number (4 or 8). BPM always counts the bottom-number note,
 * so 6/8 at 180 clicks 180 quavers a minute. `accentFirst` makes beat 1 of each bar
 * higher and louder. `subdivision` adds quiet clicks between the beats.
 */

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
 * Subdivisions of one beat. `pulses` are where the clicks fall, as fractions of the
 * beat: the first is the beat itself, the rest are the quiet in-between clicks.
 * `names` are the note values for a crotchet beat and a quaver beat.
 */
export const SUBDIVISIONS = [
  { value: 'none', pulses: [0], names: { 4: 'None', 8: 'None' } },
  { value: 'duplets', pulses: [0, 1 / 2], names: { 4: 'Quavers', 8: 'Semiquavers' } },
  { value: 'triplets', pulses: [0, 1 / 3, 2 / 3], names: { 4: 'Triplets', 8: 'Triplets' } },
  { value: 'quadruplets', pulses: [0, 1 / 4, 1 / 2, 3 / 4], names: { 4: 'Semiquavers', 8: 'Demisemiquavers' } },
  // Crotchet-quaver triplet: the beat, then the third note of the triplet.
  { value: 'swing', pulses: [0, 2 / 3], names: { 4: 'Swing', 8: 'Swing' } },
]

const SUBDIVISION_VALUES = SUBDIVISIONS.map((s) => s.value)

export function subdivisionPulses(value) {
  return (SUBDIVISIONS.find((s) => s.value === value) ?? SUBDIVISIONS[0]).pulses
}

export function makeMeter(beats, unit, { accentFirst = true, subdivision = 'none' } = {}) {
  return { beats, unit, accentFirst, subdivision }
}

export const DEFAULT_METER = Object.freeze(makeMeter(4, 4))

/** A valid copy of a stored meter, or 4/4 for anything missing or malformed. */
export function cleanMeter(m) {
  const beats = Math.round(Number(m?.beats))
  const unit = Number(m?.unit)
  const valid = beats >= MIN_BEATS && beats <= MAX_BEATS && BEAT_UNITS.includes(unit)
  return makeMeter(valid ? beats : DEFAULT_METER.beats, valid ? unit : DEFAULT_METER.unit, {
    accentFirst: typeof m?.accentFirst === 'boolean' ? m.accentFirst : true,
    subdivision: SUBDIVISION_VALUES.includes(m?.subdivision) ? m.subdivision : 'none',
  })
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
