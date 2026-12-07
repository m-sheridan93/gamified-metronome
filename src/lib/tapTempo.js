/**
 * Tap tempo: turn a series of taps into a BPM.
 *
 * The tempo is the average of the last few gaps between taps. A gap far from that
 * average (you changed your mind, or missed a tap) starts a fresh average from that
 * gap, and a long pause starts over completely.
 */

const MAX_GAPS = 6          // average over this many recent gaps
const RESET_AFTER_MS = 3500 // a pause this long starts over (20 bpm is a 3 s gap)
const MAX_DEVIATION = 0.25  // a gap more than 25% off the average starts a fresh one

export function createTapTempo() {
  let lastTap = null
  let gaps = []

  /** Record a tap at `now` (ms). Returns the new BPM, or null until there are two taps. */
  function tap(now) {
    const gap = lastTap === null ? null : now - lastTap
    lastTap = now
    if (gap === null || gap > RESET_AFTER_MS || gap <= 0) {
      gaps = []
      return null
    }
    const average = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : gap
    if (Math.abs(gap - average) > average * MAX_DEVIATION) gaps = []
    gaps.push(gap)
    if (gaps.length > MAX_GAPS) gaps.shift()
    return 60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)
  }

  return { tap }
}
