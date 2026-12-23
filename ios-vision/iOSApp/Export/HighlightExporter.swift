import AVFoundation
import CoreImage
import QuartzCore
import UIKit
import AceTrackVisionCore

/// Stitches only active rally segments `[point.startTime, point.endTime]` into a single
/// dead-time trimmed MP4 highlight reel with a TV-style broadcast scorebug overlay.
final class HighlightExporter {
    func exportReel(
        sourceVideoURL: URL,
        points: [PointRecord],
        players: (String, String),
        completion: @escaping (Result<URL, Error>) -> Void
    ) {
        guard !points.isEmpty else {
            completion(.failure(NSError(domain: "AceTrack", code: 1, userInfo: [NSLocalizedDescriptionKey: "No points recorded to export."])))
            return
        }

        let asset = AVURLAsset(url: sourceVideoURL)
        let composition = AVMutableComposition()
        guard let compVideoTrack = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid),
              let sourceVideoTrack = asset.tracks(withMediaType: .video).first else {
            completion(.failure(NSError(domain: "AceTrack", code: 2, userInfo: [NSLocalizedDescriptionKey: "Unable to read source video track."])))
            return
        }

        let videoSize = sourceVideoTrack.naturalSize
        var cursor: CMTime = .zero
        var segments: [(point: PointRecord, start: CMTime, end: CMTime)] = []

        for point in points {
            let start = CMTime(seconds: max(0, point.startTime - 0.5), preferredTimescale: 600)
            let end = CMTime(seconds: min(CMTimeGetSeconds(asset.duration), point.endTime + 0.8), preferredTimescale: 600)
            let duration = CMTimeSubtract(end, start)
            guard CMTimeGetSeconds(duration) > 0.4 else { continue }

            do {
                try compVideoTrack.insertTimeRange(CMTimeRange(start: start, duration: duration), of: sourceVideoTrack, at: cursor)
                let segEnd = CMTimeAdd(cursor, duration)
                segments.append((point, cursor, segEnd))
                cursor = segEnd
            } catch {
                continue
            }
        }

        guard !segments.isEmpty else {
            completion(.failure(NSError(domain: "AceTrack", code: 3, userInfo: [NSLocalizedDescriptionKey: "No valid rally windows found."])))
            return
        }

        // TV-style broadcast scorebug overlay using Core Animation layers.
        let parentLayer = CALayer()
        let videoLayer = CALayer()
        parentLayer.frame = CGRect(origin: .zero, size: videoSize)
        videoLayer.frame = parentLayer.bounds
        parentLayer.addSublayer(videoLayer)

        for seg in segments {
            let bug = Self.makeScorebugLayer(
                point: seg.point,
                players: players,
                videoSize: videoSize,
                beginTime: max(AVCoreAnimationBeginTimeAtZero, CMTimeGetSeconds(seg.start)),
                duration: CMTimeGetSeconds(CMTimeSubtract(seg.end, seg.start))
            )
            parentLayer.addSublayer(bug)
        }

        let videoComposition = AVMutableVideoComposition()
        videoComposition.renderSize = videoSize
        videoComposition.frameDuration = CMTime(value: 1, timescale: 30)
        videoComposition.animationTool = AVVideoCompositionCoreAnimationTool(
            postProcessingAsVideoLayer: videoLayer,
            in: parentLayer
        )

        let instruction = AVMutableVideoCompositionInstruction()
        instruction.timeRange = CMTimeRange(start: .zero, duration: cursor)
        let layerInstruction = AVMutableVideoCompositionLayerInstruction(assetTrack: compVideoTrack)
        instruction.layerInstructions = [layerInstruction]
        videoComposition.instructions = [instruction]

        let outputURL = FileManager.default.temporaryDirectory
            .appendingPathComponent("acetrack-highlights-\(UUID().uuidString).mp4")
        try? FileManager.default.removeItem(at: outputURL)

        guard let exportSession = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetHighestQuality) else {
            completion(.failure(NSError(domain: "AceTrack", code: 4, userInfo: [NSLocalizedDescriptionKey: "Export session unavailable."])))
            return
        }
        exportSession.outputURL = outputURL
        exportSession.outputFileType = .mp4
        exportSession.videoComposition = videoComposition
        exportSession.exportAsynchronously {
            DispatchQueue.main.async {
                if exportSession.status == .completed {
                    completion(.success(outputURL))
                } else {
                    completion(.failure(exportSession.error ?? NSError(domain: "AceTrack", code: 5, userInfo: nil)))
                }
            }
        }
    }

    private static func makeScorebugLayer(
        point: PointRecord,
        players: (String, String),
        videoSize: CGSize,
        beginTime: TimeInterval,
        duration: TimeInterval
    ) -> CALayer {
        let card = CALayer()
        let width = min(560, videoSize.width * 0.42)
        let height: CGFloat = 78
        card.frame = CGRect(x: 32, y: 32, width: width, height: height)
        card.backgroundColor = UIColor(red: 0.08, green: 0.11, blue: 0.06, alpha: 0.88).cgColor
        card.cornerRadius = 14
        card.borderColor = UIColor(red: 0.80, green: 0.92, blue: 0.37, alpha: 1.0).cgColor
        card.borderWidth = 2

        let title = CATextLayer()
        title.frame = CGRect(x: 16, y: 40, width: width - 32, height: 26)
        title.string = "\(players.0) vs \(players.1)  •  \(point.scoreAfter)"
        title.fontSize = 20
        title.foregroundColor = UIColor.white.cgColor
        title.contentsScale = 2.0

        let subtitle = CATextLayer()
        subtitle.frame = CGRect(x: 16, y: 12, width: width - 32, height: 24)
        let winnerName = point.winner == 0 ? players.0 : players.1
        subtitle.string = "Point: \(winnerName)  •  \(point.shotCount) shots  •  \(point.endReason.rawValue)"
        subtitle.fontSize = 15
        subtitle.foregroundColor = UIColor(red: 0.80, green: 0.92, blue: 0.37, alpha: 1.0).cgColor
        subtitle.contentsScale = 2.0

        card.addSublayer(title)
        card.addSublayer(subtitle)

        // Show only during this point's trimmed window.
        let opacity = CAKeyframeAnimation(keyPath: "opacity")
        opacity.values = [1, 1, 0]
        opacity.keyTimes = [0, 0.98, 1.0]
        opacity.beginTime = beginTime
        opacity.duration = duration
        opacity.isRemovedOnCompletion = false
        opacity.fillMode = .both
        card.opacity = 0
        card.add(opacity, forKey: "windowVisibility")

        return card
    }
}
