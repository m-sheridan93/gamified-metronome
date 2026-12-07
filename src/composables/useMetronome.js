import { ref, watch, onScopeDispose } from 'vue'
import { ACCENT, SILENT, DEFAULT_METER, cleanMeter } from '../lib/meter'

export const MIN_BPM = 20
export const MAX_BPM = 300

// Sound preferences are shared by every engine (Metronome tab and Session runner),
// so the level picked on the Metronome tab also applies to sessions.
const volume = ref(1)
const soundType = ref('Tick')

// Accented beats are higher and louder than normal ones (silent beats don't sound).
// Normal clicks sit a little below the volume setting so an accent can stand out.
const CLICK_HZ = 1000
const ACCENT_HZ = 1500
const NORMAL_GAIN = 0.7

// Only one engine sounds at a time: starting one stops whichever was running, so the
// two tabs never click over each other or count the same practice time twice.
let stopActiveEngine = null

/**
 * Metronome audio engine.
 *
 * Uses one long-lived AudioContext and a look-ahead scheduler (the classic
 * "A Tale of Two Clocks" pattern): a cheap timer wakes every LOOKAHEAD_MS and
 * schedules any beats falling inside SCHEDULE_AHEAD seconds against the audio
 * hardware clock. Beat timing therefore comes from the audio clock, not from
 * setInterval, so it does not drift.
 */
export function useMetronome() {
  const LOOKAHEAD_MS = 25      // how often the scheduler wakes
  const SCHEDULE_AHEAD = 0.1   // how far ahead (seconds) we schedule audio

  const bpm = ref(100)
  const meter = ref(cleanMeter(DEFAULT_METER)) // time signature and per-beat accents
  const isRunning = ref(false)
  const currentBeat = ref(0)   // index of the most recently sounded beat
  const barBeat = ref(-1)      // position in the bar of that beat (0 = beat 1), -1 when stopped

  let ctx = null
  let schedulerId = null
  let rafId = null
  let nextNoteTime = 0         // audio-clock time of the next beat
  let beatCounter = 0
  let barPos = 0               // position in the bar of the next beat to schedule
  const notesInQueue = []      // scheduled beats awaiting their moment (for visuals)
  const beatCallbacks = new Set()

  // Keep BPM sane so 60 / bpm can never blow up.
  watch(bpm, (v) => {
    const clamped = Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(v || 0)))
    if (clamped !== v) bpm.value = clamped
  })

  // A new time signature starts a fresh bar on the next beat, instead of landing
  // part-way through one.
  watch(() => [meter.value.beats, meter.value.unit], () => {
    barPos = 0
  })

  /** Register a callback fired once per beat (arg: beat index). Returns an unsubscribe fn. */
  function onBeat(cb) {
    beatCallbacks.add(cb)
    return () => beatCallbacks.delete(cb)
  }

  function ensureContext() {
    // iOS treats web audio as ambient sound by default, so the ring/silent switch mutes
    // it. 'playback' (Audio Session API, Safari and iOS web views 16.4+) makes it behave
    // like a music app instead: audible with the switch on. No-op where unsupported.
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
      try {
        navigator.audioSession.type = 'playback'
      } catch {
        // Unsupported value on this platform: keep the default behaviour.
      }
    }
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
    // iOS/Safari suspend the context until a user gesture; resume on start.
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  }

  /**
   * Play a sine tone at an audio-clock time, at `loudness` times the volume setting.
   * `shape(gainParam, level)` adds any envelope after the initial level is set and
   * returns the tone's duration in seconds.
   */
  function tone(frequency, time, shape, loudness = 1) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = frequency
    // exponentialRampToValueAtTime cannot touch 0, so floor the level.
    const level = Math.max(volume.value * loudness, 0.0001)
    gain.gain.setValueAtTime(level, time)
    const duration = shape(gain.gain, level)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + duration)
  }

  /** Synthesise one click at a precise audio-clock time, as its beat's accent says. */
  function scheduleClick(beatNumber, time) {
    const { beats, accents } = meter.value
    const pos = barPos % beats
    barPos = (pos + 1) % beats
    const level = accents[pos]
    if (level !== SILENT) {
      const accented = level === ACCENT
      tone(accented ? ACCENT_HZ : CLICK_HZ, time, (g, peak) => {
        if (soundType.value !== 'Tick') return 0.05 // Beep: flat tone.
        // Traditional click: quick attack then exponential decay.
        g.exponentialRampToValueAtTime(peak * 0.3, time + 0.02)
        g.exponentialRampToValueAtTime(0.001, time + 0.07)
        return 0.07
      }, accented ? 1 : NORMAL_GAIN)
    }
    // Silent beats still count, so the beat display keeps its place in the bar.
    notesInQueue.push({ beat: beatNumber, pos, time })
  }

  /** Schedule every beat that falls within the look-ahead window. */
  function scheduler() {
    while (nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD) {
      scheduleClick(beatCounter, nextNoteTime)
      // Reading bpm here each loop makes tempo changes phase-continuous:
      // already-scheduled beats play, future beats use the new tempo.
      nextNoteTime += 60 / bpm.value
      beatCounter++
    }
  }

  /**
   * Visual sync loop: because audio is scheduled ahead of time, drive UI off
   * the queue: advance currentBeat only once a beat's time has actually passed.
   */
  function drawLoop() {
    const now = ctx ? ctx.currentTime : 0
    while (notesInQueue.length && notesInQueue[0].time <= now) {
      const note = notesInQueue.shift()
      currentBeat.value = note.beat
      barBeat.value = note.pos
      beatCallbacks.forEach((cb) => cb(note.beat))
    }
    rafId = requestAnimationFrame(drawLoop)
  }

  function start() {
    if (isRunning.value) return
    if (stopActiveEngine) stopActiveEngine()
    stopActiveEngine = stop
    ensureContext()
    beatCounter = 0
    barPos = 0
    currentBeat.value = 0
    barBeat.value = -1
    notesInQueue.length = 0
    nextNoteTime = ctx.currentTime + 0.05 // small offset so the first beat isn't clipped
    schedulerId = setInterval(scheduler, LOOKAHEAD_MS)
    rafId = requestAnimationFrame(drawLoop)
    isRunning.value = true
  }

  function stop() {
    if (!isRunning.value) return
    clearInterval(schedulerId)
    schedulerId = null
    cancelAnimationFrame(rafId)
    rafId = null
    notesInQueue.length = 0
    barBeat.value = -1
    isRunning.value = false
    if (stopActiveEngine === stop) stopActiveEngine = null
  }

  function toggle() {
    isRunning.value ? stop() : start()
  }

  /** Call after returning from background (iOS may suspend the context). */
  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume()
  }

  /** Play a one-off cue tone (block change / session end), through the same context. */
  function playCue(frequency = 2000, duration = 0.15, delay = 0) {
    const t = ensureContext().currentTime + delay
    tone(frequency, t, (g) => {
      g.exponentialRampToValueAtTime(0.001, t + duration)
      return duration
    })
  }

  // Tear down timers and the audio context when the owning scope unmounts.
  onScopeDispose(() => {
    stop()
    if (ctx) {
      ctx.close()
      ctx = null
    }
  })

  return {
    // state
    bpm,
    meter,
    volume,
    soundType,
    isRunning,
    currentBeat,
    barBeat,
    // controls
    start,
    stop,
    toggle,
    resume,
    onBeat,
    playCue,
  }
}
