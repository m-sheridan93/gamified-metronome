<template>
  <v-card class="mx-auto" style="width: 100%; max-width: 600px;">
    <v-card-title>
      Metronome
    </v-card-title>
    <v-card-text>
      <MetronomeControls
          :bpm="bpm"
          @update:bpm="bpm = $event"
          :volume="volume"
          @update:volume="volume = $event"
          :soundType="soundType"
          @update:soundType="soundType = $event"
      />
      <MeterPicker v-model="meter" :active-beat="barBeat" class="mt-4"/>

      <div class="text-center mt-4">
        <v-btn color="primary" @click="toggle">
          {{ isRunning ? 'Stop' : 'Start' }}
        </v-btn>
      </div>

      <v-card class="mt-4" variant="outlined">
        <v-card-title class="text-h6">Session Timer</v-card-title>
        <v-card-text>
          <div class="text-h4 text-center mb-2">{{ formattedTime }}</div>
          <div class="text-center">
            <v-chip
                :color="isRunning ? 'success' : 'default'"
                variant="outlined"
                class="mb-2"
            >
              {{ isRunning ? 'Active' : 'Paused' }}
            </v-chip>
            <br>
            <v-btn
                color="warning"
                variant="outlined"
                size="small"
                @click="resetSession"
            >
              Reset Session
            </v-btn>
          </div>
        </v-card-text>
      </v-card>
    </v-card-text>
  </v-card>
</template>

<script setup>
import {watch, onUnmounted} from 'vue'
import MetronomeControls from './MetronomeControls.vue'
import MeterPicker from './MeterPicker.vue'
import {useMetronome} from '../composables/useMetronome'
import {useProgress, state, persistNow} from '../composables/useProgress'
import {beginSession} from '../composables/useSessionLog'
import {cleanMeter, meterLabel} from '../lib/meter'
import {keepAwakeWhile} from '../lib/keepAwake'

// Audio engine (single AudioContext + look-ahead scheduler).
const {bpm, meter, volume, soundType, isRunning, toggle, barBeat} = useMetronome()

// Keep the screen on while the metronome plays.
keepAwakeWhile(isRunning, 'metronome')

// Remember the time signature, accent and subdivision between launches.
meter.value = cleanMeter(state.settings.metronomeMeter)
watch(meter, (m) => {
  state.settings.metronomeMeter = m
  persistNow()
})

// Session time tracking (shared, persisted). Points logic still runs under the
// hood in useProgress; we just no longer surface the points UI here.
const {formattedTime, tick, startSession, resetSession} = useProgress()

// Feed practice time to the progress store while the metronome runs, and log each
// start/stop as a free practice session. The audio itself is handled by useMetronome.
let timerIntervalId = null
let lastTickAt = 0
let practiceLog = null
watch(isRunning, (running) => {
  if (running) {
    startSession()
    practiceLog = beginSession('free')
    lastTickAt = Date.now()
    timerIntervalId = setInterval(() => {
      const now = Date.now()
      tick((now - lastTickAt) / 1000)
      lastTickAt = now
    }, 100)
  } else {
    if (timerIntervalId) {
      clearInterval(timerIntervalId)
      timerIntervalId = null
    }
    practiceLog?.end(logDetails())
    practiceLog = null
  }
})

function logDetails() {
  return {bpm: bpm.value, timeSignature: meterLabel(meter.value), subdivision: meter.value.subdivision}
}

onUnmounted(() => {
  if (timerIntervalId) clearInterval(timerIntervalId)
  practiceLog?.end(logDetails())
})
</script>
