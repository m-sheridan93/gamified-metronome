import UIKit
import AVFoundation
import Capacitor

/// The app's web view: Capacitor's own, plus the plugins and native settings this app
/// needs.
class MainViewController: CAPBridgeViewController {
    private var launchCover: UIView?

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(KeepAwakePlugin())
        bridge?.registerPluginInstance(LaunchPlugin())
        configureAudioSession()
    }

    override open func viewDidLoad() {
        super.viewDidLoad()
        showLaunchCover()
    }

    /// Covers the web view with the launch screen until the web app has drawn, so opening
    /// the app goes straight from the logo to the app, without a blank page in between.
    /// The web app removes it (LaunchPlugin.hide, called from main.js); a timer removes
    /// it anyway in case that never comes.
    private func showLaunchCover() {
        guard let cover = UIStoryboard(name: "LaunchScreen", bundle: nil)
            .instantiateInitialViewController()?.view else { return }
        cover.frame = view.bounds
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(cover)
        launchCover = cover
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in
            self?.hideLaunchCover()
        }
    }

    func hideLaunchCover() {
        guard let cover = launchCover else { return }
        launchCover = nil
        UIView.animate(withDuration: 0.25, animations: { cover.alpha = 0 }) { _ in
            cover.removeFromSuperview()
        }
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

/// Lets the web app say it has drawn its first screen, so the launch cover can go.
@objc(LaunchPlugin)
public class LaunchPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LaunchPlugin"
    public let jsName = "Launch"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "hide", returnType: CAPPluginReturnPromise),
    ]

    @objc func hide(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            (self.bridge?.viewController as? MainViewController)?.hideLaunchCover()
            call.resolve()
        }
    }
}
