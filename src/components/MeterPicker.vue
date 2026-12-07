<template>
  <div>
    <div class="text-subtitle-2 mb-1">Time signature</div>
    <v-chip-group :model-value="selected" mandatory selected-class="text-primary" @update:model-value="pick">
      <v-chip v-for="q in QUICK_METERS" :key="meterLabel(q)" :value="meterLabel(q)" filter>
        {{ meterLabel(q) }}
      </v-chip>
      <v-chip value="custom" filter>Custom</v-chip>
    </v-chip-group>

    <div v-if="selected === 'custom'" class="d-flex align-center mt-2" style="gap: 12px;">
      <v-select :model-value="modelValue.beats" :items="BEAT_COUNTS" label="Beats" density="compact"
                hide-details style="max-width: 110px;" @update:model-value="setMeter($event, modelValue.unit)"/>
      <span class="text-h6">/</span>
      <v-select :model-value="modelValue.unit" :items="BEAT_UNITS" label="Note" density="compact"
                hide-details style="max-width: 110px;" @update:model-value="setMeter(modelValue.beats, $event)"/>
    </div>

    <BeatDots class="mt-4" :meter="modelValue" :active-beat="activeBeat" :editable="editable"
              @update:meter="emit('update:modelValue', $event)"/>
    <div v-if="editable" class="text-caption text-medium-emphasis text-center mt-2">
      Tap a beat to change it: accent, normal, or silent.
    </div>
  </div>
</template>

<script setup>
import {ref, computed} from 'vue'
import BeatDots from './BeatDots.vue'
import {
  QUICK_METERS, BEAT_UNITS, MIN_BEATS, MAX_BEATS, makeMeter, meterLabel, isQuickMeter,
} from '../lib/meter'

const props = defineProps({
  modelValue: {type: Object, required: true}, // a meter, see lib/meter.js
  activeBeat: {type: Number, default: -1},
  editable: {type: Boolean, default: true},
})
const emit = defineEmits(['update:modelValue'])

const BEAT_COUNTS = Array.from({length: MAX_BEATS - MIN_BEATS + 1}, (_, i) => MIN_BEATS + i)

// "Custom" stays open once chosen, even if the numbers then match a quick pick.
const customOpen = ref(!isQuickMeter(props.modelValue))
const selected = computed(() => (customOpen.value || !isQuickMeter(props.modelValue)
    ? 'custom'
    : meterLabel(props.modelValue)))

function pick(value) {
  if (value === 'custom') {
    customOpen.value = true
    return
  }
  customOpen.value = false
  const q = QUICK_METERS.find((m) => meterLabel(m) === value)
  if (q) setMeter(q.beats, q.unit)
}

// A new time signature starts from its default accents.
function setMeter(beats, unit) {
  emit('update:modelValue', makeMeter(beats, unit))
}
</script>
