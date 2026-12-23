import Foundation
import simd

/// 4-point planar homography mapping normalized image coordinates `(u, v) ∈ [0, 1]`
/// to official ITF court coordinates `(X, Y)` in meters, and back.
public struct CourtHomography: Sendable {
    public let imageToCourt: simd_double3x3
    public let courtToImage: simd_double3x3

    public init?(imageToCourt: simd_double3x3) {
        let det = imageToCourt.determinant
        guard abs(det) > 1e-12, det.isFinite else { return nil }
        self.imageToCourt = imageToCourt
        self.courtToImage = imageToCourt.inverse
    }

    /// Solves the homography from 4 clockwise normalized image corners:
    /// `[farLeft, farRight, nearRight, nearLeft]`.
    public static func solve(
        imageCorners: [SIMD2<Double>],
        doubles: Bool = false
    ) -> CourtHomography? {
        guard imageCorners.count == 4, isValidConvexQuad(imageCorners) else {
            return nil
        }
        let courtCorners = CourtGeometry.calibrationCourtCorners(doubles: doubles)
        guard let matrix = computeHomographyDLT(src: imageCorners, dst: courtCorners) else {
            return nil
        }
        return CourtHomography(imageToCourt: matrix)
    }

    /// Projects a normalized image point `(u, v)` onto court meters `(X, Y)`.
    public func toCourt(_ imagePoint: SIMD2<Double>) -> CourtPoint? {
        let result = imageToCourt * SIMD3<Double>(imagePoint.x, imagePoint.y, 1.0)
        guard abs(result.z) > 1e-9, result.x.isFinite, result.y.isFinite, result.z.isFinite else {
            return nil
        }
        return CourtPoint(x: result.x / result.z, y: result.y / result.z)
    }

    /// Projects a court point `(X, Y)` in meters back to normalized image coordinates `(u, v)`.
    public func toImage(_ courtPoint: CourtPoint) -> SIMD2<Double>? {
        let result = courtToImage * SIMD3<Double>(courtPoint.x, courtPoint.y, 1.0)
        guard abs(result.z) > 1e-9, result.x.isFinite, result.y.isFinite, result.z.isFinite else {
            return nil
        }
        return SIMD2<Double>(result.x / result.z, result.y / result.z)
    }

    /// Projects all ITF court lines into normalized image coordinates for overlay rendering.
    public func projectCourtLines(doubles: Bool = false) -> [(SIMD2<Double>, SIMD2<Double>, CourtLineKind)] {
        CourtGeometry.allLineSegments(doubles: doubles).compactMap { segment in
            guard let p0 = toImage(segment.start), let p1 = toImage(segment.end) else {
                return nil
            }
            return (p0, p1, segment.kind)
        }
    }

    /// Verifies that 4 corners form a non-degenerate convex quadrilateral with minimum area.
    /// Used by the calibration overlay to switch between pink (invalid) and neon green (locked).
    public static func isValidConvexQuad(_ pts: [SIMD2<Double>]) -> Bool {
        guard pts.count == 4 else { return false }
        for p in pts {
            guard p.x.isFinite && p.y.isFinite else { return false }
        }

        var positiveCount = 0
        var negativeCount = 0
        for i in 0..<4 {
            let a = pts[i]
            let b = pts[(i + 1) % 4]
            let c = pts[(i + 2) % 4]
            let ab = b - a
            let bc = c - b
            let cross = ab.x * bc.y - ab.y * bc.x
            if abs(cross) < 1e-5 { return false }
            if cross > 0 { positiveCount += 1 }
            else { negativeCount += 1 }
        }

        guard positiveCount == 4 || negativeCount == 4 else { return false }

        // Shoelace area check to reject tiny pinched quads.
        var area2 = 0.0
        for i in 0..<4 {
            let p1 = pts[i]
            let p2 = pts[(i + 1) % 4]
            area2 += p1.x * p2.y - p2.x * p1.y
        }
        return abs(area2) * 0.5 >= 0.02
    }

    /// Pure Swift 8×8 Direct Linear Transform (DLT) solver using Gaussian elimination
    /// with partial pivoting. Avoids any platform-specific LAPACK/C pointer dependencies.
    private static func computeHomographyDLT(
        src: [SIMD2<Double>],
        dst: [SIMD2<Double>]
    ) -> simd_double3x3? {
        // 8 equations for h0..h7 with h8 fixed to 1.
        var a = Array(repeating: Array(repeating: 0.0, count: 9), count: 8)

        for i in 0..<4 {
            let sx = src[i].x
            let sy = src[i].y
            let dx = dst[i].x
            let dy = dst[i].y

            a[2 * i] = [sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy, dx]
            a[2 * i + 1] = [0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy, dy]
        }

        // Forward elimination with partial pivoting.
        for col in 0..<8 {
            var pivotRow = col
            var maxVal = abs(a[col][col])
            for row in (col + 1)..<8 {
                let candidate = abs(a[row][col])
                if candidate > maxVal {
                    maxVal = candidate
                    pivotRow = row
                }
            }
            guard maxVal > 1e-12 else { return nil }
            if pivotRow != col {
                a.swapAt(col, pivotRow)
            }

            let pivot = a[col][col]
            for j in col...8 {
                a[col][j] /= pivot
            }
            for row in 0..<8 where row != col {
                let factor = a[row][col]
                if factor == 0 { continue }
                for j in col...8 {
                    a[row][j] -= factor * a[col][j]
                }
            }
        }

        let h = a.map { $0[8] }
        // simd_double3x3 initializes column-major.
        return simd_double3x3(columns: (
            SIMD3<Double>(h[0], h[3], h[6]),
            SIMD3<Double>(h[1], h[4], h[7]),
            SIMD3<Double>(h[2], h[5], 1.0)
        ))
    }
}
