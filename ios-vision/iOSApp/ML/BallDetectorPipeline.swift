import CoreML
import CoreVideo
import Foundation
import Vision
import AceTrackVisionCore

/// On-device Core ML ball detection wrapper optimized for Apple Silicon / A13+ Neural Engine.
///
/// Supported bundled model contracts (drop into the Xcode target bundle):
/// 1. **`TrackNetTennis.mlmodelc`** (Preferred for high-speed small-ball tracking):
///    - Input: `frames` `[1, 9, 288, 512]` (3 stacked RGB frames)
///    - Output: `heatmap` `[1, 1, 288, 512]` (Gaussian ball center probability)
/// 2. **`YOLOv8nTennis.mlmodelc`** (Single-frame fallback):
///    - Input: `image` `640×640` RGB
///    - Output: `VNRecognizedObjectObservation` with label `"sports ball"` or `"tennis ball"`
///
/// When neither `.mlmodelc` weights file is bundled yet, this wrapper automatically falls back
/// to a fast downscaled BGRA HSV yellow-green + frame-difference blob detector so the full
/// tracking, bounce, line-call, and scoring pipeline works immediately on-device.
final class BallDetectorPipeline {
    enum ActiveBackend: String {
        case trackNetCoreML = "TrackNet Core ML"
        case yoloCoreML = "YOLOv8n Core ML"
        case hsvMotionFallback = "HSV+Motion Fallback"
    }

    private(set) var backend: ActiveBackend = .hsvMotionFallback
    private var visionModel: VNCoreMLModel?
    private var prevLuma: [UInt8]?
    private var prevWidth: Int = 0
    private var prevHeight: Int = 0

    init() {
        loadBundledModelIfAvailable()
    }

    private func loadBundledModelIfAvailable() {
        let config = MLModelConfiguration()
        config.computeUnits = .all // Neural Engine + GPU + CPU

        let candidates: [(name: String, backend: ActiveBackend)] = [
            ("TrackNetTennis", .trackNetCoreML),
            ("YOLOv8nTennis", .yoloCoreML)
        ]

        for candidate in candidates {
            guard let url = Bundle.main.url(forResource: candidate.name, withExtension: "mlmodelc"),
                  let mlModel = try? MLModel(contentsOf: url, configuration: config),
                  let vnModel = try? VNCoreMLModel(for: mlModel) else {
                continue
            }
            self.visionModel = vnModel
            self.backend = candidate.backend
            return
        }
        self.backend = .hsvMotionFallback
    }

    /// Runs ball detection on one `CVPixelBuffer` frame and returns normalized `(x, y)` coordinates
    /// with origin at top-left (`+y` downward), matching `CourtHomography`.
    func detectBall(in pixelBuffer: CVPixelBuffer, timestamp: TimeInterval) -> BallSample? {
        if let vnModel = visionModel {
            if let coreMLSample = runVisionModel(vnModel, on: pixelBuffer, timestamp: timestamp) {
                return coreMLSample
            }
        }
        return runHSVMotionFallback(on: pixelBuffer, timestamp: timestamp)
    }

    private func runVisionModel(
        _ vnModel: VNCoreMLModel,
        on pixelBuffer: CVPixelBuffer,
        timestamp: TimeInterval
    ) -> BallSample? {
        var detected: BallSample?
        let request = VNCoreMLRequest(model: vnModel) { request, _ in
            // Case 1: YOLOv8-nano object detector output
            if let objects = request.results as? [VNRecognizedObjectObservation] {
                let best = objects
                    .filter { obs in
                        let label = obs.labels.first?.identifier.lowercased() ?? ""
                        return label.contains("ball")
                    }
                    .max(by: { $0.confidence < $1.confidence })

                if let best, best.confidence >= 0.30 {
                    // Vision bounding boxes use bottom-left origin; flip Y for top-left image space.
                    let cx = Double(best.boundingBox.midX)
                    let cy = Double(1.0 - best.boundingBox.midY)
                    detected = BallSample(x: cx, y: cy, timestamp: timestamp, confidence: Double(best.confidence))
                    return
                }
            }

            // Case 2: TrackNet heatmap output (`VNCoreMLFeatureValueObservation`)
            if let featureObs = request.results?.first as? VNCoreMLFeatureValueObservation,
               let heatmap = featureObs.featureValue.multiArrayValue {
                detected = Self.extractPeak(from: heatmap, timestamp: timestamp)
            }
        }
        request.imageCropAndScaleOption = .scaleFill

        let handler = VNImageRequestHandler(cvPixelBuffer: pixelBuffer, orientation: .up, options: [:])
        try? handler.perform([request])
        return detected
    }

    private static func extractPeak(from heatmap: MLMultiArray, timestamp: TimeInterval) -> BallSample? {
        let count = heatmap.count
        guard count > 0, heatmap.shape.count >= 2 else { return nil }
        let height = heatmap.shape[heatmap.shape.count - 2].intValue
        let width = heatmap.shape[heatmap.shape.count - 1].intValue
        guard width > 0, height > 0 else { return nil }

        let ptr = heatmap.dataPointer.assumingMemoryBound(to: Float32.self)
        var maxVal: Float32 = 0.45
        var bestIdx: Int = -1
        for i in 0..<min(count, width * height) {
            let v = ptr[i]
            if v > maxVal {
                maxVal = v
                bestIdx = i
            }
        }
        guard bestIdx >= 0 else { return nil }
        let x = Double(bestIdx % width) / Double(width)
        let y = Double(bestIdx / width) / Double(height)
        return BallSample(x: x, y: y, timestamp: timestamp, confidence: Double(min(1.0, maxVal)))
    }

    /// Lightweight fallback detector: samples a ~160px-wide grid for fast-moving neon yellow-green pixels.
    private func runHSVMotionFallback(on pixelBuffer: CVPixelBuffer, timestamp: TimeInterval) -> BallSample? {
        CVPixelBufferLockBaseAddress(pixelBuffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pixelBuffer, .readOnly) }

        guard let base = CVPixelBufferGetBaseAddress(pixelBuffer) else { return nil }
        let srcW = CVPixelBufferGetWidth(pixelBuffer)
        let srcH = CVPixelBufferGetHeight(pixelBuffer)
        let bytesPerRow = CVPixelBufferGetBytesPerRow(pixelBuffer)
        let stride = max(1, srcW / 160)
        let w = srcW / stride
        let h = srcH / stride
        let total = w * h

        if prevLuma == nil || prevWidth != w || prevHeight != h {
            prevLuma = [UInt8](repeating: 0, count: total)
            prevWidth = w
            prevHeight = h
        }

        let buf = base.assumingMemoryBound(to: UInt8.self)
        var currentLuma = [UInt8](repeating: 0, count: total)
        var sumX = 0.0
        var sumY = 0.0
        var count = 0

        for gy in 0..<h {
            let rowPtr = buf.advanced(by: gy * stride * bytesPerRow)
            for gx in 0..<w {
                let px = gx * stride * 4
                let b = Double(rowPtr[px])
                let g = Double(rowPtr[px + 1])
                let r = Double(rowPtr[px + 2])
                let lum = UInt8(min(255, (0.299 * r + 0.587 * g + 0.114 * b)))
                let idx = gy * w + gx
                currentLuma[idx] = lum

                if let prev = prevLuma {
                    let motion = abs(Int(lum) - Int(prev[idx]))
                    if motion > 25 && Self.isTennisBallColor(r: r, g: g, b: b) {
                        sumX += Double(gx) / Double(w)
                        sumY += Double(gy) / Double(h)
                        count += 1
                    }
                }
            }
        }

        prevLuma = currentLuma
        guard count >= 4 else { return nil }
        return BallSample(x: sumX / Double(count), y: sumY / Double(count), timestamp: timestamp, confidence: 0.42)
    }

    private static func isTennisBallColor(r: Double, g: Double, b: Double) -> Bool {
        let rn = r / 255.0
        let gn = g / 255.0
        let bn = b / 255.0
        let maxC = max(rn, gn, bn)
        let minC = min(rn, gn, bn)
        let delta = maxC - minC
        guard maxC > 0.45, delta > 0 else { return false }
        let sat = delta / maxC
        guard sat > 0.35 else { return false }

        var hue = 0.0
        if maxC == rn {
            hue = 60.0 * (((gn - bn) / delta).truncatingRemainder(dividingBy: 6.0))
        } else if maxC == gn {
            hue = 60.0 * (((bn - rn) / delta) + 2.0)
        } else {
            hue = 60.0 * (((rn - gn) / delta) + 4.0)
        }
        if hue < 0 { hue += 360.0 }
        return hue >= 45.0 && hue <= 85.0
    }
}
