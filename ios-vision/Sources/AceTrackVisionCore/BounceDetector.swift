import Foundation
import simd

public struct BallSample: Equatable, Sendable {
    public let x: Double          // Normalized image x ∈ [0, 1]
    public let y: Double          // Normalized image y ∈ [0, 1] (+y downward)
    public let timestamp: TimeInterval
    public let confidence: Double

    public init(x: Double, y: Double, timestamp: TimeInterval, confidence: Double = 1.0) {
        self.x = x
        self.y = y
        self.timestamp = timestamp
        self.confidence = confidence
    }

    public var imagePoint: SIMD2<Double> { SIMD2<Double>(x, y) }
}

public struct BounceEvent: Equatable, Sendable {
    public let imagePoint: SIMD2<Double>
    public let courtPoint: CourtPoint
    public let timestamp: TimeInterval
    public let call: LineCall
    public let side: CourtSide
    public let speedMps: Double

    public init(
        imagePoint: SIMD2<Double>,
        courtPoint: CourtPoint,
        timestamp: TimeInterval,
        call: LineCall,
        side: CourtSide,
        speedMps: Double
    ) {
        self.imagePoint = imagePoint
        self.courtPoint = courtPoint
        self.timestamp = timestamp
        self.call = call
        self.side = side
        self.speedMps = speedMps
    }
}

/// Detects tennis ball bounces from sudden downward-to-upward vertical velocity reversals
/// in normalized image space and projects each bounce onto the calibrated 2D court map.
public final class BounceDetector {
    private var samples: [BallSample] = []
    private let maxSamples = 12
    private var lastBounceTimestamp: TimeInterval = -.infinity

    public var downVelocityThreshold: Double = 0.18   // norm units / sec (+y is down)
    public var upVelocityThreshold: Double = -0.08    // norm units / sec (-y is up)
    public var bounceCooldown: TimeInterval = 0.22
    public var doubles: Bool

    public init(doubles: Bool = false) {
        self.doubles = doubles
    }

    public func reset() {
        samples.removeAll()
        lastBounceTimestamp = -.infinity
    }

    public func process(sample: BallSample, homography: CourtHomography) -> BounceEvent? {
        if let last = samples.last, sample.timestamp <= last.timestamp {
            return nil
        }
        samples.append(sample)
        if samples.count > maxSamples {
            samples.removeFirst(samples.count - maxSamples)
        }

        // Need at least 4 samples to compare incoming downward velocity vs outgoing upward velocity.
        guard samples.count >= 4 else { return nil }
        guard sample.timestamp - lastBounceTimestamp >= bounceCooldown else { return nil }

        let n = samples.count
        let s0 = samples[n - 4]
        let s1 = samples[n - 3]
        let s2 = samples[n - 2] // Candidate bounce apex (lowest point in image = highest y)
        let s3 = samples[n - 1]

        let dtIn1 = s1.timestamp - s0.timestamp
        let dtIn2 = s2.timestamp - s1.timestamp
        let dtOut = s3.timestamp - s2.timestamp
        guard dtIn1 > 0, dtIn2 > 0, dtOut > 0 else { return nil }

        let vyIn1 = (s1.y - s0.y) / dtIn1
        let vyIn2 = (s2.y - s1.y) / dtIn2
        let vyInAvg = 0.5 * (vyIn1 + vyIn2)
        let vyOut = (s3.y - s2.y) / dtOut

        // Local maximum in y (downward -> upward reversal).
        let isReversal = vyInAvg > downVelocityThreshold && vyOut < upVelocityThreshold
        let isLocalMaxY = s2.y >= s1.y && s2.y >= s3.y
        guard isReversal && isLocalMaxY else { return nil }

        guard let courtPoint = homography.toCourt(s2.imagePoint) else { return nil }

        // Ground speed estimate in m/s between previous sample and bounce point.
        var speedMps = 0.0
        if let prevCourt = homography.toCourt(s1.imagePoint), dtIn2 > 0.005 {
            speedMps = min(75.0, prevCourt.distance(to: courtPoint) / dtIn2)
        }

        let call = CourtGeometry.classifyBounce(courtPoint, doubles: doubles)
        let side = CourtGeometry.side(for: courtPoint)
        lastBounceTimestamp = s2.timestamp

        return BounceEvent(
            imagePoint: s2.imagePoint,
            courtPoint: courtPoint,
            timestamp: s2.timestamp,
            call: call,
            side: side,
            speedMps: speedMps
        )
    }
}
