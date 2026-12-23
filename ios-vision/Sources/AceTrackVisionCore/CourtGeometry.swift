import Foundation
import simd

/// Official ITF tennis court coordinate system in meters.
/// - Origin `(0, 0)` is the far-left **singles** baseline corner.
/// - `x` runs left-to-right across the court width:
///   - Singles: `0 ... 8.23` m
///   - Doubles: `-1.37 ... 9.60` m
/// - `y` runs far-to-near along the court length: `0 ... 23.77` m
///   - Far baseline: `y = 0.0`
///   - Far service line: `y = 5.485`
///   - Net: `y = 11.885`
///   - Near service line: `y = 18.285`
///   - Near baseline: `y = 23.77`
public struct CourtPoint: Equatable, Codable, Sendable {
    public let x: Double
    public let y: Double

    public init(x: Double, y: Double) {
        self.x = x
        self.y = y
    }

    public var simd: SIMD2<Double> { SIMD2<Double>(x, y) }

    public func distance(to other: CourtPoint) -> Double {
        hypot(x - other.x, y - other.y)
    }
}

public enum CourtLineKind: String, Codable, Sendable {
    case baseline
    case singlesSideline
    case doublesSideline
    case serviceLine
    case centerServiceLine
    case net
}

public struct CourtLineSegment: Equatable, Sendable {
    public let start: CourtPoint
    public let end: CourtPoint
    public let kind: CourtLineKind

    public init(start: CourtPoint, end: CourtPoint, kind: CourtLineKind) {
        self.start = start
        self.end = end
        self.kind = kind
    }
}

public enum CourtSide: String, Codable, Sendable {
    case far
    case near

    public var opposite: CourtSide {
        self == .far ? .near : .far
    }
}

public enum LineCall: Equatable, Sendable {
    case inBounds(marginMeters: Double)
    case out(marginMeters: Double)

    public var isIn: Bool {
        if case .inBounds = self { return true }
        return false
    }

    /// Distance in centimeters (positive for both IN inside margin and OUT outside margin).
    public var marginCm: Double {
        switch self {
        case .inBounds(let m), .out(let m):
            return (m * 100.0).rounded()
        }
    }
}

public enum CourtGeometry {
    // Official ITF dimensions in meters.
    public static let singlesWidth: Double = 8.23
    public static let doublesAlleyWidth: Double = 1.37
    public static let doublesWidth: Double = 10.97
    public static let length: Double = 23.77
    public static let halfLength: Double = 11.885
    public static let serviceBoxLength: Double = 6.40
    public static let farServiceLineY: Double = 5.485       // 11.885 - 6.40
    public static let nearServiceLineY: Double = 18.285     // 11.885 + 6.40
    public static let centerX: Double = 4.115               // 8.23 / 2
    public static let ballRadiusMeters: Double = 0.033      // Standard ~6.6cm diameter tennis ball

    public static func xBounds(doubles: Bool) -> ClosedRange<Double> {
        if doubles {
            return (-doublesAlleyWidth)...(singlesWidth + doublesAlleyWidth)
        }
        return 0.0...singlesWidth
    }

    public static func side(for point: CourtPoint) -> CourtSide {
        point.y < halfLength ? .far : .near
    }

    /// Calibration corners ordered clockwise starting at far-left:
    /// `[farLeft, farRight, nearRight, nearLeft]`.
    public static func calibrationCourtCorners(doubles: Bool = false) -> [SIMD2<Double>] {
        let bounds = xBounds(doubles: doubles)
        return [
            SIMD2<Double>(bounds.lowerBound, 0.0),
            SIMD2<Double>(bounds.upperBound, 0.0),
            SIMD2<Double>(bounds.upperBound, length),
            SIMD2<Double>(bounds.lowerBound, length)
        ]
    }

    /// All ITF court lines to project onto the camera overlay.
    public static func allLineSegments(doubles: Bool = false) -> [CourtLineSegment] {
        let outer = xBounds(doubles: doubles)
        var segments: [CourtLineSegment] = [
            // Baselines
            CourtLineSegment(start: CourtPoint(x: outer.lowerBound, y: 0), end: CourtPoint(x: outer.upperBound, y: 0), kind: .baseline),
            CourtLineSegment(start: CourtPoint(x: outer.lowerBound, y: length), end: CourtPoint(x: outer.upperBound, y: length), kind: .baseline),
            // Singles sidelines
            CourtLineSegment(start: CourtPoint(x: 0, y: 0), end: CourtPoint(x: 0, y: length), kind: .singlesSideline),
            CourtLineSegment(start: CourtPoint(x: singlesWidth, y: 0), end: CourtPoint(x: singlesWidth, y: length), kind: .singlesSideline),
            // Service lines (always bounded by singles sidelines)
            CourtLineSegment(start: CourtPoint(x: 0, y: farServiceLineY), end: CourtPoint(x: singlesWidth, y: farServiceLineY), kind: .serviceLine),
            CourtLineSegment(start: CourtPoint(x: 0, y: nearServiceLineY), end: CourtPoint(x: singlesWidth, y: nearServiceLineY), kind: .serviceLine),
            // Center service line
            CourtLineSegment(start: CourtPoint(x: centerX, y: farServiceLineY), end: CourtPoint(x: centerX, y: nearServiceLineY), kind: .centerServiceLine),
            // Net line
            CourtLineSegment(start: CourtPoint(x: outer.lowerBound, y: halfLength), end: CourtPoint(x: outer.upperBound, y: halfLength), kind: .net)
        ]

        if doubles {
            segments.append(
                CourtLineSegment(start: CourtPoint(x: outer.lowerBound, y: 0), end: CourtPoint(x: outer.lowerBound, y: length), kind: .doublesSideline)
            )
            segments.append(
                CourtLineSegment(start: CourtPoint(x: outer.upperBound, y: 0), end: CourtPoint(x: outer.upperBound, y: length), kind: .doublesSideline)
            )
        }

        return segments
    }

    /// Classifies a bounce point as IN or OUT. A ball touching the line counts as IN,
    /// so the valid region is expanded by `ballRadiusMeters`.
    public static func classifyBounce(
        _ point: CourtPoint,
        doubles: Bool = false,
        ballRadiusMeters: Double = ballRadiusMeters
    ) -> LineCall {
        let bounds = xBounds(doubles: doubles)
        let leftClearance = (point.x + ballRadiusMeters) - bounds.lowerBound
        let rightClearance = bounds.upperBound - (point.x - ballRadiusMeters)
        let farClearance = (point.y + ballRadiusMeters) - 0.0
        let nearClearance = length - (point.y - ballRadiusMeters)

        let minClearance = min(leftClearance, rightClearance, farClearance, nearClearance)
        if minClearance >= 0 {
            return .inBounds(marginMeters: minClearance)
        } else {
            return .out(marginMeters: -minClearance)
        }
    }
}
