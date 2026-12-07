<template>
  <div v-if="geometry" class="tempo-staircase">
    <svg :viewBox="`0 0 ${W} ${H}`" width="100%" role="img" :aria-label="summary"
         @pointerleave="picked = -1">
      <!-- Area under the line, then the line, then labels -->
      <path :d="geometry.area" class="area"/>
      <path :d="geometry.line" class="line" :class="{dimmed: activeIndex >= 0}"/>
      <path v-if="activeIndex >= 0 && geometry.steps[activeIndex]" :d="geometry.steps[activeIndex].segment"
            class="line line--active"/>
      <circle v-if="marker" :cx="marker.x" :cy="marker.y" r="4" class="marker"/>

      <text v-for="(s, i) in geometry.steps" v-show="s.labelled" :key="`l${i}`"
            :x="s.mid" :y="s.y - 6" text-anchor="middle" class="label">{{ s.bpm }}</text>
      <line :x1="PAD_L" :x2="W - PAD_R" :y1="BASE" :y2="BASE" class="axis"/>
      <text :x="PAD_L" :y="H - 2" class="label">0</text>
      <text :x="W - PAD_R" :y="H - 2" text-anchor="end" class="label">{{ formatDuration(geometry.total) }}</text>

      <!-- Tap / hover targets: the full height of each step -->
      <rect v-for="(s, i) in geometry.steps" :key="`t${i}`" :x="s.x0" :y="0" :width="Math.max(s.x1 - s.x0, 1)"
            :height="BASE" class="target" @pointerenter="picked = i" @pointerdown="picked = i"/>
    </svg>
    <div class="text-caption text-medium-emphasis text-center">{{ caption }}</div>
  </div>
</template>

<script setup>
import {ref, computed} from 'vue'
import {formatDuration, plural, bpmRange} from '../lib/format'

// A step chart of a session plan: time along the bottom, tempo up the side, one level
// per step. Tapping (or hovering) a step shows its details underneath. While a session
// runs, the current step is highlighted with a marker at the current point.
const props = defineProps({
  steps: {type: Array, required: true},     // [{bpm, seconds}]
  activeIndex: {type: Number, default: -1},
  progress: {type: Number, default: 0},     // 0-1 through the active step
})

const W = 320
const H = 96
const PAD_L = 4
const PAD_R = 4
const TOP = 16       // room for the BPM labels above the highest step
const BASE = H - 14  // the time axis; room below it for its labels
const MIN_LABEL_WIDTH = 24

const picked = ref(-1)

const geometry = computed(() => {
  const steps = props.steps.filter((s) => s.seconds > 0 && s.bpm > 0)
  const total = steps.reduce((sum, s) => sum + s.seconds, 0)
  if (!steps.length || !total) return null

  const bpms = steps.map((s) => s.bpm)
  const low = Math.min(...bpms)
  const high = Math.max(...bpms)
  // Leave headroom so the lowest step still sits above the axis.
  const span = Math.max(high - low, 1)
  const yOf = (bpm) => (high === low
      ? (TOP + BASE) / 2
      : BASE - 8 - ((bpm - low) / span) * (BASE - 8 - TOP))
  const xOf = (sec) => PAD_L + (sec / total) * (W - PAD_L - PAD_R)

  let t = 0
  const out = steps.map((s) => {
    const x0 = xOf(t)
    t += s.seconds
    const x1 = xOf(t)
    const y = yOf(s.bpm)
    return {
      bpm: s.bpm, seconds: s.seconds, x0, x1, y, mid: (x0 + x1) / 2,
      labelled: x1 - x0 >= MIN_LABEL_WIDTH,
      segment: `M${x0},${y}H${x1}`,
    }
  })
  const line = out.map((s, i) => `${i ? 'V' : `M${s.x0},`}${s.y}H${s.x1}`).join('')
  const area = `${line}V${BASE}H${out[0].x0}Z`
  return {steps: out, line, area, total, low, high}
})

const marker = computed(() => {
  const s = geometry.value?.steps[props.activeIndex]
  if (!s) return null
  return {x: s.x0 + (s.x1 - s.x0) * Math.min(1, Math.max(0, props.progress)), y: s.y}
})

const summary = computed(() => {
  const g = geometry.value
  return g ? `Tempo plan: ${plural(g.steps.length, 'step')}, ${bpmRange(g.low, g.high)} bpm, `
      + `${formatDuration(g.total)}` : ''
})

const caption = computed(() => {
  const g = geometry.value
  const i = picked.value >= 0 ? picked.value : props.activeIndex
  const s = g?.steps[i]
  if (!s) return `${plural(g.steps.length, 'step')} · ${bpmRange(g.low, g.high)} bpm · ${formatDuration(g.total)}`
  return `Step ${i + 1} of ${g.steps.length} · ${s.bpm} bpm · ${formatDuration(s.seconds)}`
})
</script>

<style scoped>
.area {
  fill: rgba(var(--v-theme-primary), 0.12);
}

.line {
  fill: none;
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.line.dimmed {
  stroke-opacity: 0.4;
}

.line--active {
  stroke-width: 3;
}

.marker {
  fill: rgb(var(--v-theme-primary));
  stroke: rgb(var(--v-theme-surface));
  stroke-width: 2;
}

.axis {
  stroke: rgba(var(--v-theme-on-surface), 0.2);
  stroke-width: 1;
}

.label {
  font-size: 10px;
  fill: rgba(var(--v-theme-on-surface), 0.65);
}

.target {
  fill: transparent;
}
</style>
