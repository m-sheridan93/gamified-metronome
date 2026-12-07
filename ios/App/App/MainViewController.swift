import UIKit
import Capacitor

/// The app's web view: Capacitor's own, plus the plugins written for this app.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(KeepAwakePlugin())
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
