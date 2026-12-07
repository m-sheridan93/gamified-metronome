<template>
  <div>
    <!-- Tempo: - / typed BPM / +, a slider, and tap tempo -->
    <div class="d-flex align-center justify-center" style="gap: 20px;">
      <v-btn icon="mdi-minus" variant="outlined" size="large" class="no-callout" aria-label="Slower"
             @pointerdown="startHold($event, -1)" @pointerup="endHold" @pointerleave="endHold"
             @pointercancel="endHold" @click="keyboardOnly($event, () => step(-1))"/>
      <div class="bpm-display">
        <input v-model="draft" type="number" inputmode="numeric" :min="MIN_BPM" :max="MAX_BPM"
               class="bpm-input" aria-label="BPM"
               @focus="editing = true" @blur="commit" @keyup.enter="$event.target.blur()">
        <div class="text-caption text-medium-emphasis">bpm</div>
      </div>
      <v-btn icon="mdi-plus" variant="outlined" size="large" class="no-callout" aria-label="Faster"
             @pointerdown="startHold($event, 1)" @pointerup="endHold" @pointerleave="endHold"
             @pointercancel="endHold" @click="keyboardOnly($event, () => step(1))"/>
    </div>
    <v-slider
        :model-value="bpm"
        @update:modelValue="emit('update:bpm', $event)"
        :min="MIN_BPM"
        :max="MAX_BPM"
        step="1"
        hide-details
        class="mt-2"
        aria-label="BPM slider"
    />
    <div class="text-center mt-2">
      <v-btn color="primary" variant="tonal" size="x-large" min-width="160" class="no-callout"
             @pointerdown.prevent="tap" @click="keyboardOnly($event, tap)">
        Tap
      </v-btn>
    </div>

    <v-slider
        :model-value="volume"
        @update:modelValue="emit('update:volume', $event)"
        :min="0"
        :max="1"
        :step="0.01"
        label="VOL"
        class="mt-6"
    />
    <div class="text-caption mb-2">Volume: {{ Math.round(volume * 100) }}%</div>
    <v-select
        :model-value="soundType"
        @update:modelValue="emit('update:soundType', $event)"
        :items="['Tick', 'Beep']"
        label="Sound Type"
        class="mt-4"
    />
  </div>
</template>

<script setup>
import {ref, watch, nextTick, onUnmounted} from 'vue'
import {MIN_BPM, MAX_BPM} from '../composables/useMetronome'
import {createTapTempo} from '../lib/tapTempo'

const props = defineProps(['bpm', 'volume', 'soundType'])
const emit = defineEmits(['update:bpm', 'update:volume', 'update:soundType'])

const clamp = (v) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(v)))

// The typed BPM only applies when you finish (Enter or tapping away), so typing "120"
// isn't corrected to the minimum after the "1".
const draft = ref(String(props.bpm))
const editing = ref(false)
watch(() => props.bpm, (v) => {
  if (!editing.value) draft.value = String(v)
})

async function commit() {
  editing.value = false
  const typed = Number(draft.value)
  if (typed) emit('update:bpm', clamp(typed))
  await nextTick()
  draft.value = String(props.bpm) // show the value actually used, e.g. 300 after typing 500
}

// - and +: one step per press; holding keeps stepping.
const HOLD_DELAY_MS = 400
const HOLD_REPEAT_MS = 50
let holdDelay = null
let holdRepeat = null

function step(delta) {
  emit('update:bpm', clamp(Number(props.bpm) + delta))
}

function startHold(event, delta) {
  if (event.button) return // ignore right-clicks
  endHold()
  step(delta)
  holdDelay = setTimeout(() => {
    holdRepeat = setInterval(() => step(delta), HOLD_REPEAT_MS)
  }, HOLD_DELAY_MS)
}

function endHold() {
  clearTimeout(holdDelay)
  clearInterval(holdRepeat)
  holdDelay = holdRepeat = null
}

onUnmounted(endHold)

// Tap tempo. Taps register on touch-down rather than release, for accurate timing.
const tapper = createTapTempo()

function tap() {
  const tempo = tapper.tap(performance.now())
  if (tempo) emit('update:bpm', clamp(tempo))
}

// The buttons act on pointer-down; their click handlers only serve the keyboard
// (Enter / Space give a click with no pointer, detail 0), so a press doesn't count twice.
function keyboardOnly(event, action) {
  if (event.detail === 0) action()
}
</script>

<style scoped>
/* No text selection, iOS long-press menu, or double-tap zoom on buttons you press fast
   or hold. */
.no-callout {
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: manipulation;
}

.bpm-display {
  width: 120px;
  text-align: center;
  line-height: 1;
}

/* A plain input styled as a big number; an underline shows while you're typing. */
.bpm-input {
  width: 100%;
  text-align: center;
  font-size: 2.75rem;
  font-weight: 500;
  line-height: 1.1;
  color: inherit;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  outline: none;
  -moz-appearance: textfield;
}

.bpm-input:focus {
  border-bottom-color: rgb(var(--v-theme-primary));
}

/* Hide the number input's spinner arrows; - and + do that job. */
.bpm-input::-webkit-outer-spin-button,
.bpm-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
</style>
