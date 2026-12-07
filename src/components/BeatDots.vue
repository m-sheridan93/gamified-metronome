<template>
  <div class="beat-dots" :class="{'beat-dots--small': meter.beats > 8, 'beat-dots--playing': activeBeat >= 0}">
    <button
        v-for="(level, i) in meter.accents"
        :key="i"
        type="button"
        class="beat-dot"
        :class="[`beat-dot--${level}`, {'beat-dot--active': i === activeBeat}]"
        :disabled="!editable"
        :aria-label="`Beat ${i + 1}: ${level}${editable ? '. Tap to change' : ''}`"
        @click="cycle(i)"
    >
      {{ i + 1 }}
    </button>
  </div>
</template>

<script setup>
import {nextLevel} from '../lib/meter'

// One dot per beat of the bar: big and filled for an accent, smaller for a normal
// beat, an empty outline for a silent one. The beat playing now is lit up.
const props = defineProps({
  meter: {type: Object, required: true},
  activeBeat: {type: Number, default: -1}, // 0-based, -1 for none
  editable: {type: Boolean, default: true},
})
const emit = defineEmits(['update:meter'])

function cycle(i) {
  const accents = [...props.meter.accents]
  accents[i] = nextLevel(accents[i])
  emit('update:meter', {...props.meter, accents})
}
</script>

<style scoped>
.beat-dots {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 8px;
  --dot: 30px;
}

.beat-dots--small {
  gap: 6px;
  --dot: 26px;
}

.beat-dot {
  width: var(--dot);
  height: var(--dot);
  border-radius: 50%;
  border: 2px solid rgb(var(--v-theme-primary));
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  transition: transform 80ms ease-out, opacity 80ms ease-out;
}

.beat-dot:disabled {
  cursor: default;
}

.beat-dot--accent {
  background-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  transform: scale(1.15);
}

.beat-dot--normal {
  background-color: rgba(var(--v-theme-primary), 0.35);
  color: rgb(var(--v-theme-on-surface));
  transform: scale(0.85);
}

.beat-dot--silent {
  background-color: transparent;
  border-style: dashed;
  color: rgba(var(--v-theme-on-surface), 0.6);
  transform: scale(0.85);
}

/* While playing, the other beats dim and the one sounding is full strength and a
   little bigger. */
.beat-dots--playing .beat-dot:not(.beat-dot--active) {
  opacity: 0.45;
}

.beat-dot--active.beat-dot--accent {
  transform: scale(1.35);
}

.beat-dot--active.beat-dot--normal,
.beat-dot--active.beat-dot--silent {
  transform: scale(1.05);
}
</style>
