import AVFoundation
import Foundation

/// Calls "Out!" immediately on faults and announces the updated score via `AVSpeechSynthesizer`.
final class SpeechUmpire {
    private let synthesizer = AVSpeechSynthesizer()
    var isEnabled: Bool = true

    func announceOut() {
        guard isEnabled else { return }
        synthesizer.stopSpeaking(at: .immediate)
        let utterance = AVSpeechUtterance(string: "Out!")
        utterance.rate = 0.56
        utterance.pitchMultiplier = 1.05
        utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
        synthesizer.speak(utterance)
    }

    func announceScore(_ text: String) {
        guard isEnabled else { return }
        let utterance = AVSpeechUtterance(string: text)
        utterance.rate = 0.50
        utterance.preUtteranceDelay = 0.25
        utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
        synthesizer.speak(utterance)
    }
}
