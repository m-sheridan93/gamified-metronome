<template>
  <div>
    <div class="text-caption text-medium-emphasis mb-1">Song length (optional)</div>
    <div class="d-flex align-center" style="gap: 8px;">
      <select v-model="minutes" class="wheel" aria-label="Song length, minutes" @change="emitLength">
        <option value="">–</option>
        <option v-for="m in MINUTES" :key="m" :value="String(m)">{{ m }}</option>
      </select>
      <span class="text-body-2">min</span>
      <select v-model="seconds" class="wheel" :disabled="minutes === ''" aria-label="Song length, seconds"
              @change="emitLength">
        <option v-for="s in SECONDS" :key="s" :value="String(s)">{{ String(s).padStart(2, '0') }}</option>
      </select>
      <span class="text-body-2">sec</span>
      <v-btn v-if="modelValue" icon="mdi-close" variant="text" size="small" aria-label="Clear song length"
             @click="clear"/>
    </div>
  </div>
</template>

<script setup>
import {ref, watch} from 'vue'

// Minutes and seconds as two native selects: on iPhone they open as iOS scroll wheels,
// on a computer as ordinary drop-downs. The value is the length in seconds, or null for
// no song.
const props = defineProps({
  modelValue: {type: Number, default: null},
})
const emit = defineEmits(['update:modelValue'])

const MINUTES = Array.from({length: 21}, (_, i) => i) // 0-20
const SECONDS = Array.from({length: 60}, (_, i) => i)

const minutes = ref('')
const seconds = ref('0')

// Follow the value when it's set or cleared from outside.
watch(() => props.modelValue, (total) => {
  if (total === currentTotal()) return
  minutes.value = total ? String(Math.floor(total / 60)) : ''
  seconds.value = total ? String(total % 60) : '0'
}, {immediate: true})

function currentTotal() {
  if (minutes.value === '') return null
  const total = Number(minutes.value) * 60 + Number(seconds.value)
  return total > 0 ? total : null
}

function emitLength() {
  emit('update:modelValue', currentTotal())
}

function clear() {
  minutes.value = ''
  seconds.value = '0'
  emitLength()
}
</script>

<style scoped>
.wheel {
  min-width: 72px;
  padding: 8px 12px;
  border-radius: 4px 4px 0 0;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.38);
  background-color: rgba(var(--v-theme-on-surface), 0.06);
  color: inherit;
  /* At least 16px, or iOS zooms the page when the field is tapped. */
  font-size: 16px;
  text-align: center;
}

.wheel:focus {
  outline: none;
  border-bottom: 2px solid rgb(var(--v-theme-primary));
}

.wheel:disabled {
  opacity: 0.5;
}
</style>
