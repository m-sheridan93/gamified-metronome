import { watch, onScopeDispose } from 'vue'
import { Capacitor, registerPlugin } from '@capacitor/core'

/**
 * Keep the screen on while practising.
 *
 * In the iOS app this calls the app's own KeepAwake plugin
 * (ios/App/App/MainViewController.swift), which switches off the idle timer. In a
 * browser it uses the Screen Wake Lock API where there is one; elsewhere the screen
 * just sleeps as usual.
 *
 * Several parts of the app can ask at once (the Metronome tab, a session); the screen
 * stays on until none of them need it.
 */

const KeepAwake = registerPlugin('KeepAwake')
const holders = new Set()
let webLock = null

async function apply() {
  const wanted = holders.size > 0
  try {
    if (Capacitor.isNativePlatform()) {
      await (wanted ? KeepAwake.keepAwake() : KeepAwake.allowSleep())
    } else if (wanted && !webLock && navigator.wakeLock) {
      webLock = await navigator.wakeLock.request('screen')
      webLock.addEventListener('release', () => { webLock = null })
      // Everyone may have let go while the request was pending.
      if (holders.size === 0) await webLock.release()
    } else if (!wanted && webLock) {
      await webLock.release()
    }
  } catch {
    // Not supported, or refused (e.g. the page is hidden): the screen sleeps as usual.
  }
}

// Browsers drop a wake lock whenever the page is hidden; take it again on return.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') apply()
})

/** Keep the screen on whenever `source` (a ref or getter) is true, for this component. */
export function keepAwakeWhile(source, holder) {
  watch(source, (on) => {
    if (on) holders.add(holder)
    else holders.delete(holder)
    apply()
  }, { immediate: true })
  onScopeDispose(() => {
    holders.delete(holder)
    apply()
  })
}
