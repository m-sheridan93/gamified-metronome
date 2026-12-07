import { ref, watch, onScopeDispose } from 'vue'
import { Capacitor } from '@capacitor/core'
import { DEFAULT_METER, cleanMeter, subdivisionPulses } from '../lib/meter'

export const MIN_BPM = 20
export const MAX_BPM = 300

// Sound preferences are shared by every engine (Metronome tab and Session runner),
// so the level picked on the Metronome tab also applies to sessions.
const volume = ref(1)
const soundType = ref('Tick')

// With "accent first beat" on, beat 1 is higher and louder, and the other beats sit a
// little below the volume setting so the accent stands out. Subdivision clicks are the
// same pitch as a beat but much quieter.
const CLICK_HZ = 1000
const ACCENT_HZ = 1500
const BEAT_GAIN_WITH_ACCENT = 0.7
const SUBDIVISION_GAIN = 0.25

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
  const meter = ref(cleanMeter(DEFAULT_METER)) // time signature, accent, subdivision
  const isRunning = ref(false)
  const currentBeat = ref(0)   // index of the most recently sounded beat
  const barBeat = ref(-1)      // position in the bar of that beat (0 = beat 1), -1 when stopped

  let ctx = null
  let schedulerId = null
  let rafId = null
  let beatStartTime = 0        // audio-clock time of the beat being scheduled
  let pulseIndex = 0           // next click within that beat: 0 = the beat, then subdivisions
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
    // iOS mutes web audio with the ring/silent switch by default. In Safari, 'playback'
    // (Audio Session API, iOS 16.4+) makes it behave like a music app: audible with the
    // switch on. The iOS app sets this natively instead, with mixing on so other apps'
    // music keeps playing (MainViewController.swift); setting it here would override
    // that and stop the music. No-op where unsupported.
    if (!Capacitor.isNativePlatform() && navigator.audioSession
        && navigator.audioSession.type !== 'playback') {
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

  /** One click: a tick (quick attack, exponential decay) or a flat beep. */
  function click(frequency, time, loudness) {
    tone(frequency, time, (g, peak) => {
      if (soundType.value !== 'Tick') return 0.05 // Beep: flat tone.
      g.exponentialRampToValueAtTime(peak * 0.3, time + 0.02)
      g.exponentialRampToValueAtTime(0.001, time + 0.07)
      return 0.07
    }, loudness)
  }

  /** A beat at a precise audio-clock time; beat 1 is accented if that's switched on. */
  function scheduleBeat(beatNumber, time) {
    const { beats, accentFirst } = meter.value
    const pos = barPos % beats
    barPos = (pos + 1) % beats
    if (!accentFirst) click(CLICK_HZ, time, 1)
    else if (pos === 0) click(ACCENT_HZ, time, 1)
    else click(CLICK_HZ, time, BEAT_GAIN_WITH_ACCENT)
    notesInQueue.push({ beat: beatNumber, pos, time })
  }

  /**
   * Schedule every click (beats and subdivisions) that falls within the look-ahead
   * window. Subdivisions go through here too, rather than being queued a whole beat
   * ahead, so stopping cuts them off straight away.
   */
  function scheduler() {
    for (;;) {
      const pulses = subdivisionPulses(meter.value.subdivision)
      // Reading bpm here each time makes tempo changes phase-continuous: clicks already
      // scheduled play, later ones use the new tempo.
      const beatLength = 60 / bpm.value
      if (pulseIndex >= pulses.length) {
        beatStartTime += beatLength
        pulseIndex = 0
      }
      const time = beatStartTime + pulses[pulseIndex] * beatLength
      if (time >= ctx.currentTime + SCHEDULE_AHEAD) return
      if (pulseIndex === 0) scheduleBeat(beatCounter++, time)
      // Changing the subdivision or tempo mid-beat can put an in-between click in the
      // past; skip it rather than play it late.
      else if (time >= ctx.currentTime) click(CLICK_HZ, time, SUBDIVISION_GAIN)
      pulseIndex++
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
    beatStartTime = ctx.currentTime + 0.05 // small offset so the first beat isn't clipped
    pulseIndex = 0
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
