<template>
  <div class="meter-picker text-center">
    <div class="text-subtitle-2 mb-1">Time signature</div>
    <v-chip-group :model-value="selected" mandatory column selected-class="text-primary"
                  @update:model-value="pick">
      <v-chip v-for="q in QUICK_METERS" :key="meterLabel(q)" :value="meterLabel(q)" filter>
        {{ meterLabel(q) }}
      </v-chip>
      <v-chip value="custom" filter>Custom</v-chip>
    </v-chip-group>

    <div v-if="selected === 'custom'" class="d-flex align-center justify-center mt-2" style="gap: 12px;">
      <v-select :model-value="modelValue.beats" :items="BEAT_COUNTS" label="Beats" density="compact"
                hide-details style="max-width: 110px;" @update:model-value="update({beats: $event})"/>
      <span class="text-h6">/</span>
      <v-select :model-value="modelValue.unit" :items="BEAT_UNITS" label="Note" density="compact"
                hide-details style="max-width: 110px;" @update:model-value="update({unit: $event})"/>
    </div>

    <div class="d-flex justify-center mt-2">
      <v-switch :model-value="modelValue.accentFirst" label="Accent first beat" color="primary"
                density="compact" hide-details class="flex-grow-0"
                @update:model-value="update({accentFirst: !!$event})"/>
    </div>

    <div class="text-subtitle-2 mt-3 mb-1">Subdivision</div>
    <v-chip-group :model-value="modelValue.subdivision" mandatory column selected-class="text-primary"
                  @update:model-value="update({subdivision: $event})">
      <v-chip v-for="s in SUBDIVISIONS" :key="s.value" :value="s.value" filter>
        {{ s.names[modelValue.unit] }}
      </v-chip>
    </v-chip-group>

    <BeatDots class="mt-4" :meter="modelValue" :active-beat="activeBeat"/>
  </div>
</template>

<script setup>
import {ref, computed} from 'vue'
import BeatDots from './BeatDots.vue'
import {
  QUICK_METERS, SUBDIVISIONS, BEAT_UNITS, MIN_BEATS, MAX_BEATS, meterLabel, isQuickMeter,
} from '../lib/meter'

const props = defineProps({
  modelValue: {type: Object, required: true}, // a meter, see lib/meter.js
  activeBeat: {type: Number, default: -1},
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
  if (q) update({beats: q.beats, unit: q.unit})
}

// Changing one setting keeps the others.
function update(changes) {
  emit('update:modelValue', {...props.modelValue, ...changes})
}
</script>

<style scoped>
/* Centre the chip rows (Vuetify left-aligns them). */
.meter-picker :deep(.v-slide-group__content) {
  justify-content: center;
}
</style>
