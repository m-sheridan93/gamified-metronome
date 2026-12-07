import UIKit
import AVFoundation
import Capacitor

/// The app's web view: Capacitor's own, plus the plugins and native settings this app
/// needs.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(KeepAwakePlugin())
        configureAudioSession()
    }

    /// Play like a music app, so the click is heard with the silent switch on, but
    /// alongside other apps' audio instead of stopping it, so you can play along to a
    /// track. The web view's own audio session setting can't ask for both, so the
    /// metronome leaves it alone in the app (see ensureContext in useMetronome.js).
    private func configureAudioSession() {
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
        } catch {
            CAPLog.print("Could not set the audio session: \(error)")
        }
    }
}

/// Keeps the screen on while practising, by switching off iOS's idle timer (the same
/// thing video and music apps do). Called from src/lib/keepAwake.js.
@objc(KeepAwakePlugin)
public class KeepAwakePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "KeepAwakePlugin"
    public let jsName = "KeepAwake"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "allowSleep", returnType: CAPPluginReturnPromise),
    ]

    @objc func keepAwake(_ call: CAPPluginCall) {
        setIdleTimerDisabled(true, call)
    }

    @objc func allowSleep(_ call: CAPPluginCall) {
        setIdleTimerDisabled(false, call)
    }

    // UIKit must be used from the main thread; plugin calls arrive on another one.
    private func setIdleTimerDisabled(_ disabled: Bool, _ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = disabled
            call.resolve()
        }
    }
}
