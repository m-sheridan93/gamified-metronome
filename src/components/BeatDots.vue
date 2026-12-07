<template>
  <div class="beat-dots" :class="{'beat-dots--small': meter.beats > 8, 'beat-dots--playing': activeBeat >= 0}"
       role="img" :aria-label="`${meter.beats} beats in the bar`">
    <div
        v-for="i in meter.beats"
        :key="i"
        class="beat-dot"
        :class="{'beat-dot--accent': i === 1 && meter.accentFirst, 'beat-dot--active': i - 1 === activeBeat}"
    >
      {{ i }}
    </div>
  </div>
</template>

<script setup>
// One numbered dot per beat of the bar. Beat 1 is bigger when it's accented. While
// playing, the beat sounding now is lit and the others dim.
defineProps({
  meter: {type: Object, required: true},
  activeBeat: {type: Number, default: -1}, // 0-based, -1 for none
})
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
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--dot);
  height: var(--dot);
  border-radius: 50%;
  border: 2px solid rgb(var(--v-theme-primary));
  background-color: rgba(var(--v-theme-primary), 0.35);
  color: rgb(var(--v-theme-on-surface));
  font-size: 12px;
  font-weight: 600;
  transform: scale(0.85);
  transition: transform 80ms ease-out, opacity 80ms ease-out;
}

.beat-dot--accent {
  background-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  transform: scale(1.15);
}

.beat-dots--playing .beat-dot:not(.beat-dot--active) {
  opacity: 0.45;
}

.beat-dot--active {
  transform: scale(1.05);
}

.beat-dot--active.beat-dot--accent {
  transform: scale(1.35);
}
</style>
