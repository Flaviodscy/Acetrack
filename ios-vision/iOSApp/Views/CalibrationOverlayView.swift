import SwiftUI
import simd
import AceTrackVisionCore

/// Full-screen camera alignment overlay with 4 draggable corner handles.
/// - Renders **hot pink (`#FF2D78`)** when the quad is uncalibrated/invalid.
/// - Snaps to **neon tennis-ball green (`#CDEA5F`)** and projects official ITF court lines
///   (baselines, sidelines, service lines, center service line, and net) once locked/valid.
struct CalibrationOverlayView: View {
    @Binding var corners: [SIMD2<Double>] // [farLeft, farRight, nearRight, nearLeft] normalized 0...1
    let isLocked: Bool
    let doubles: Bool

    private let neonGreen = Color(red: 0.80, green: 0.92, blue: 0.37)
    private let alertPink = Color(red: 1.0, green: 0.18, blue: 0.47)

    var body: some View {
        GeometryReader { geo in
            let size = geo.size
            let isValid = CourtHomography.isValidConvexQuad(corners)
            let activeColor = isValid ? neonGreen : alertPink
            let homography = isValid ? CourtHomography.solve(imageCorners: corners, doubles: doubles) : nil

            ZStack {
                // Projected ITF court lines when homography is valid
                if let homography {
                    let segments = homography.projectCourtLines(doubles: doubles)
                    ForEach(Array(segments.enumerated()), id: \.offset) { _, seg in
                        Path { path in
                            path.move(to: CGPoint(x: seg.0.x * size.width, y: seg.0.y * size.height))
                            path.addLine(to: CGPoint(x: seg.1.x * size.width, y: seg.1.y * size.height))
                        }
                        .stroke(
                            seg.2 == .net ? Color.white.opacity(0.9) : activeColor.opacity(isLocked ? 0.9 : 0.72),
                            style: StrokeStyle(
                                lineWidth: seg.2 == .net ? 2.5 : (seg.2 == .baseline || seg.2 == .singlesSideline ? 2.2 : 1.5),
                                dash: seg.2 == .net ? [8, 6] : []
                            )
                        )
                    }
                } else {
                    // Uncalibrated outer box in hot pink
                    Path { path in
                        guard corners.count == 4 else { return }
                        path.move(to: CGPoint(x: corners[0].x * size.width, y: corners[0].y * size.height))
                        for i in 1..<4 {
                            path.addLine(to: CGPoint(x: corners[i].x * size.width, y: corners[i].y * size.height))
                        }
                        path.closeSubpath()
                    }
                    .stroke(alertPink, style: StrokeStyle(lineWidth: 2.5, dash: [8, 6]))
                }

                // Draggable 4-corner handles (hidden once court is locked)
                if !isLocked {
                    let labels = ["FL", "FR", "NR", "NL"]
                    ForEach(0..<4, id: \.self) { idx in
                        let pt = CGPoint(x: corners[idx].x * size.width, y: corners[idx].y * size.height)
                        ZStack {
                            Circle()
                                .fill(activeColor.opacity(0.28))
                                .frame(width: 44, height: 44)
                            Circle()
                                .fill(activeColor)
                                .frame(width: 18, height: 18)
                                .overlay(Circle().stroke(Color.black.opacity(0.8), lineWidth: 2))
                            Text(labels[idx])
                                .font(.system(size: 9, weight: .black, design: .rounded))
                                .foregroundColor(.black)
                                .offset(y: -26)
                        }
                        .position(pt)
                        .gesture(
                            DragGesture(minimumDistance: 0)
                                .onChanged { value in
                                    let nx = min(0.98, max(0.02, value.location.x / size.width))
                                    let ny = min(0.98, max(0.02, value.location.y / size.height))
                                    corners[idx] = SIMD2<Double>(nx, ny)
                                }
                        )
                    }
                }
            }
        }
    }
}
