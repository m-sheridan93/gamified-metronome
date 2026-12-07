import { ref, computed, watch, onScopeDispose } from 'vue'
import { useMetronome } from './useMetronome'
import { useProgress } from './useProgress'
import { beginSession } from './useSessionLog'
import { meterLabel } from '../lib/meter'
import { keepAwakeWhile } from '../lib/keepAwake'

/**
 * Stepped-tempo session runner.
 * A "session" is an ordered list of blocks: { bpm, seconds, label }, played with one
 * time signature and subdivision (`meter`, set before start). Plays each block on the
 * metronome, counts it down, then advances.
 */
export function useSessionRunner(initialBlocks = []) {
    // The runner drives its OWN metronome engine instance.
    const metronome = useMetronome()
    const progress = useProgress()

    const blocks = ref(initialBlocks) // the session plan
    const isActive = ref(false)       // is a session in progress (running or paused)?
    const isPaused = ref(false)       // paused: countdown and metronome stopped, place kept
    const currentIndex = ref(0)       // which block we're on
    const secondsLeft = ref(0)        // countdown within the current block
    const elapsedSeconds = ref(0)     // active (unpaused) time this session

    let countdownId = null
    let log = null                    // handle for the session being logged

    const currentBlock = computed(() => blocks.value[currentIndex.value] ?? null)

    // Start a specific block: set the tempo and reset its countdown.
    function beginBlock(index) {
        const block = blocks.value[index]
        if (!block) { stop(); return }
        // Cue the change when moving INTO a new block mid-session (not the first).
        if (index > 0) metronome.playCue(2000, 0.14)
        currentIndex.value = index
        secondsLeft.value = block.seconds
        metronome.bpm.value = block.bpm            // phase-continuous tempo change
        if (!metronome.isRunning.value) metronome.start()
    }

    // Called once per second while a session runs (never while paused).
    function tick() {
        // Count this second towards lifetime hours, the streak, and challenges
        // (but not the Metronome tab's own session timer).
        progress.tick(1, { session: false })
        elapsedSeconds.value += 1
        secondsLeft.value -= 1
        if (secondsLeft.value <= 0) advance()
    }

    // Move to the next block, or finish after the last one.
    function advance() {
        const next = currentIndex.value + 1
        if (next < blocks.value.length) beginBlock(next)
        else finish()
    }

    function start() {
        if (isActive.value || blocks.value.length === 0) return
        isActive.value = true
        isPaused.value = false
        elapsedSeconds.value = 0
        progress.startSession()
        const bpms = blocks.value.map((b) => b.bpm)
        log = beginSession('runner', {
            blockCount: blocks.value.length,
            bpmLow: Math.min(...bpms),
            bpmHigh: Math.max(...bpms),
            timeSignature: meterLabel(metronome.meter.value),
            subdivision: metronome.meter.value.subdivision,
        })
        beginBlock(0)
        countdownId = setInterval(tick, 1000)
    }

    // Take a break: freeze the countdown and the metronome, keep the current block.
    function pause() {
        if (!isActive.value || isPaused.value) return
        // Set the flag BEFORE stopping the engine, so the watcher below knows this stop
        // is a pause and not the Metronome tab taking over.
        isPaused.value = true
        if (countdownId) { clearInterval(countdownId); countdownId = null }
        metronome.stop()
        log?.pause()
    }

    function resume() {
        if (!isActive.value || !isPaused.value) return
        isPaused.value = false
        log?.resume()
        metronome.start()
        countdownId = setInterval(tick, 1000)
    }

    // Write the log record. Safe to call twice; only the first call saves.
    function closeLog(completed) {
        if (!log) return
        log.end({
            completed,
            blocksPlayed: completed ? blocks.value.length : currentIndex.value + 1,
        })
        log = null
    }

    // Manual stop (the Stop button) or cleanup. Note: no parameters, because
    // `@click="stop"` passes the click event as the first argument.
    function stop() {
        isActive.value = false
        isPaused.value = false
        if (countdownId) { clearInterval(countdownId); countdownId = null }
        metronome.stop()
        closeLog(false)
    }

    // Natural end of the session: a little rising flourish, then stop.
    function finish() {
        metronome.playCue(1500, 0.12, 0)
        metronome.playCue(2000, 0.12, 0.14)
        metronome.playCue(2600, 0.20, 0.28)
        closeLog(true) // log as completed before stop() would log it as stopped early
        stop()
    }

    // Skipping is disabled while paused: moving to a new block restarts the metronome.
    function skip() {
        if (isActive.value && !isPaused.value) advance()
    }

    // Starting the Metronome tab stops this engine (one engine at a time); end the
    // session too, so it doesn't keep counting practice time in silence. A pause also
    // stops the engine, but keeps the session.
    watch(metronome.isRunning, (running) => {
        if (!running && isActive.value && !isPaused.value) stop()
    })

    // Keep the screen on for the whole session, paused or not, so the timer stays visible.
    keepAwakeWhile(isActive, 'session')

    onScopeDispose(stop) // clean up if the component unmounts mid-session

    return {
        blocks, isActive, isPaused, currentIndex, secondsLeft, elapsedSeconds, currentBlock,
        bpm: metronome.bpm, // exposed for display
        meter: metronome.meter, // the plan's time signature etc.; set it before start()
        barBeat: metronome.barBeat, // position in the bar, for the beat display
        start, stop, skip, pause, resume,
    }
}
