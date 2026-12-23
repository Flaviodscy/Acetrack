import Foundation
import WatchConnectivity

/// Duplex `WatchConnectivity` bridge connecting `LiveTrackingView` with `apple-watch/AceTrackWatchView.swift`.
final class WatchBridgeSync: NSObject, WCSessionDelegate {
    var onRemoteCommand: ((String) -> Void)?

    override init() {
        super.init()
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    func sendScoreUpdate(p1Score: String, p2Score: String, p1Games: Int, p2Games: Int) {
        guard WCSession.default.activationState == .activated else { return }
        let payload: [String: Any] = [
            "p1Score": p1Score,
            "p2Score": p2Score,
            "p1Games": p1Games,
            "p2Games": p2Games,
            "timestamp": Date().timeIntervalSince1970
        ]
        try? WCSession.default.updateApplicationContext(payload)
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) {
        WCSession.default.activate()
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        if let command = message["command"] as? String {
            DispatchQueue.main.async {
                self.onRemoteCommand?(command)
            }
        }
    }
}
