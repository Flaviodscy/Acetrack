import AVFoundation
import SwiftUI
import simd
import AceTrackVisionCore

/// Minimalist, high-contrast Apple-inspired live tracking screen.
struct LiveTrackingView: View {
    @StateObject private var camera = CameraCaptureManager()
    @State private var corners: [SIMD2<Double>] = [
        SIMD2<Double>(0.24, 0.24),
        SIMD2<Double>(0.76, 0.24),
        SIMD2<Double>(0.92, 0.86),
        SIMD2<Double>(0.08, 0.86)
    ]
    @State private var isCourtLocked: Bool = false
    @State private var isDoubles: Bool = false
    @State private var autoScore: Bool = true
    @State private var audioEnabled: Bool = true
    @State private var showHighlights: Bool = false
    @State private var ballTrail: [SIMD2<Double>] = []
    @State private var recentBounces: [BounceEvent] = []
    @State private var statusLine: String = "Align corners to court lines"
    @State private var pointDisplay: (String, String) = ("0", "0")
    @State private var gamesDisplay: (Int, Int) = (0, 0)
    @State private var lastCallText: String?

    private let players = ("Player", "Opponent")
    private let detector = BallDetectorPipeline()
    private let stateMachine = RallyPointStateMachine(farSidePlayer: 1, doubles: false, initialServer: 0)
    private let umpire = SpeechUmpire()
    private let watchBridge = WatchBridgeSync()
    private let neonGreen = Color(red: 0.80, green: 0.92, blue: 0.37)
    private let alertPink = Color(red: 1.0, green: 0.18, blue: 0.47)

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            // Full-bleed rear camera preview
            CameraPreviewLayer(session: camera.session)
                .ignoresSafeArea()

            // Calibration overlay (pink when invalid, neon green + ITF lines when valid)
            CalibrationOverlayView(corners: $corners, isLocked: isCourtLocked, doubles: isDoubles)
                .ignoresSafeArea()

            // Live ball trajectory & bounce dots
            GeometryReader { geo in
                Path { path in
                    guard let first = ballTrail.first else { return }
                    path.move(to: CGPoint(x: first.x * geo.size.width, y: first.y * geo.size.height))
                    for pt in ballTrail.dropFirst() {
                        path.addLine(to: CGPoint(x: pt.x * geo.size.width, y: pt.y * geo.size.height))
                    }
                }
                .stroke(neonGreen.opacity(0.9), style: StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round))

                ForEach(Array(recentBounces.suffix(6).enumerated()), id: \.offset) { _, bounce in
                    Circle()
                        .fill(bounce.call.isIn ? neonGreen : alertPink)
                        .frame(width: 14, height: 14)
                        .overlay(Circle().stroke(Color.white, lineWidth: 2))
                        .position(
                            x: bounce.imagePoint.x * geo.size.width,
                            y: bounce.imagePoint.y * geo.size.height
                        )
                }
            }
            .allowsHitTesting(false)
            .ignoresSafeArea()

            // Minimalist HUD
            VStack(spacing: 12) {
                topScoreHUD
                Spacer()
                if let lastCallText {
                    Text(lastCallText)
                        .font(.system(size: 16, weight: .black, design: .rounded))
                        .foregroundColor(lastCallText.contains("OUT") ? .white : .black)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 8)
                        .background(lastCallText.contains("OUT") ? alertPink : neonGreen)
                        .clipShape(Capsule())
                }
                bottomControlsBar
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .onAppear {
            wirePipeline()
            camera.requestAndStart()
            camera.startRecording()
        }
        .onDisappear {
            camera.stop()
        }
        .sheet(isPresented: $showHighlights) {
            HighlightReelView(
                videoURL: camera.recordedVideoURL,
                points: stateMachine.pointRecords,
                players: players
            )
        }
    }

    private var topScoreHUD: some View {
        HStack(alignment: .top, spacing: 12) {
            // Broadcast scorebug
            VStack(alignment: .leading, spacing: 6) {
                scoreRow(name: players.0, games: gamesDisplay.0, pts: pointDisplay.0, isServing: stateMachine.scoreEngine.state.server == 0)
                scoreRow(name: players.1, games: gamesDisplay.1, pts: pointDisplay.1, isServing: stateMachine.scoreEngine.state.server == 1)
            }
            .padding(12)
            .background(.ultraThinMaterial)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(neonGreen.opacity(0.6), lineWidth: 1))

            Spacer()

            // Compact 2D court bounce minimap
            CourtMinimapView(bounces: Array(recentBounces.suffix(8)), doubles: isDoubles)
                .frame(width: 68, height: 112)
                .padding(6)
                .background(.ultraThinMaterial)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
    }

    private func scoreRow(name: String, games: Int, pts: String, isServing: Bool) -> some View {
        HStack(spacing: 10) {
            Circle()
                .fill(isServing ? neonGreen : Color.clear)
                .frame(width: 7, height: 7)
            Text(name)
                .font(.system(size: 14, weight: .bold))
                .foregroundColor(.white)
                .frame(width: 82, alignment: .leading)
            Text("\(games)")
                .font(.system(size: 15, weight: .heavy, design: .rounded))
                .foregroundColor(.white.opacity(0.8))
                .frame(width: 18)
            Text(pts)
                .font(.system(size: 16, weight: .black, design: .rounded))
                .foregroundColor(.black)
                .frame(width: 34, height: 24)
                .background(neonGreen)
                .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
        }
    }

    private var bottomControlsBar: some View {
        VStack(spacing: 8) {
            HStack {
                Text("\(detector.backend.rawValue) • \(statusLine)")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(.white.opacity(0.85))
                Spacer()
            }

            HStack(spacing: 8) {
                Button(isCourtLocked ? "Recalibrate" : "Lock Court") {
                    isCourtLocked.toggle()
                    statusLine = isCourtLocked ? "Tracking live" : "Align corners to court lines"
                }
                .buttonStyle(AcePillButtonStyle(active: isCourtLocked, accent: neonGreen))

                Button("Undo") {
                    stateMachine.scoreEngine.undo()
                    refreshScoreState()
                }
                .buttonStyle(AcePillButtonStyle(active: false, accent: neonGreen))

                Button("Override") {
                    guard let last = stateMachine.pointRecords.last else { return }
                    stateMachine.overrideLastPointWinner(to: 1 - last.winner)
                    refreshScoreState()
                }
                .buttonStyle(AcePillButtonStyle(active: false, accent: alertPink))

                Button("Highlights") {
                    showHighlights = true
                }
                .buttonStyle(AcePillButtonStyle(active: !stateMachine.pointRecords.isEmpty, accent: neonGreen))
            }
        }
        .padding(12)
        .background(.ultraThinMaterial)
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private func wirePipeline() {
        umpire.isEnabled = audioEnabled
        stateMachine.autoScoreEnabled = autoScore

        watchBridge.onRemoteCommand = { cmd in
            switch cmd {
            case "undo":
                stateMachine.scoreEngine.undo()
            case "override":
                if let last = stateMachine.pointRecords.last {
                    stateMachine.overrideLastPointWinner(to: 1 - last.winner)
                }
            default:
                break
            }
            refreshScoreState()
        }

        camera.onVideoFrame = { pixelBuffer, timestamp in
            guard isCourtLocked,
                  let homography = CourtHomography.solve(imageCorners: corners, doubles: isDoubles) else {
                return
            }

            let sample = detector.detectBall(in: pixelBuffer, timestamp: timestamp)
            let actions = stateMachine.update(sample: sample, timestamp: timestamp, homography: homography)

            DispatchQueue.main.async {
                if let sample {
                    ballTrail.append(sample.imagePoint)
                    if ballTrail.count > 18 { ballTrail.removeFirst() }
                }

                for action in actions {
                    switch action {
                    case .announceOut:
                        lastCallText = "OUT"
                        umpire.announceOut()
                    case .rallyStarted:
                        statusLine = "Rally live"
                        lastCallText = nil
                    case .pointAwarded(let record):
                        recentBounces.append(contentsOf: record.bounces)
                        if let lastBounce = record.bounces.last {
                            lastCallText = lastBounce.call.isIn
                                ? "IN • \(Int(lastBounce.call.marginCm))cm"
                                : "OUT • \(Int(lastBounce.call.marginCm))cm"
                        }
                        refreshScoreState()
                        umpire.announceScore(stateMachine.scoreEngine.spokenScore(players: players))
                        statusLine = "Point saved (\(record.shotCount) shots)"
                    }
                }
            }
        }
    }

    private func refreshScoreState() {
        pointDisplay = stateMachine.scoreEngine.formattedPointScore()
        let games = stateMachine.scoreEngine.state.games
        gamesDisplay = (games[0], games[1])
        watchBridge.sendScoreUpdate(p1Score: pointDisplay.0, p2Score: pointDisplay.1, p1Games: games[0], p2Games: games[1])
    }
}

private struct AcePillButtonStyle: ButtonStyle {
    let active: Bool
    let accent: Color

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 12, weight: .bold, design: .rounded))
            .foregroundColor(active ? .black : .white)
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity)
            .background(active ? accent : Color.white.opacity(0.14))
            .clipShape(Capsule())
            .scaleEffect(configuration.isPressed ? 0.96 : 1.0)
    }
}

struct CourtMinimapView: View {
    let bounces: [BounceEvent]
    let doubles: Bool

    private let neonGreen = Color(red: 0.80, green: 0.92, blue: 0.37)
    private let alertPink = Color(red: 1.0, green: 0.18, blue: 0.47)

    var body: some View {
        GeometryReader { geo in
            let padX: CGFloat = 6
            let padY: CGFloat = 6
            let courtW = geo.size.width - padX * 2
            let courtH = geo.size.height - padY * 2
            let xSpan = CourtGeometry.xBounds(doubles: doubles)
            let totalW = xSpan.upperBound - xSpan.lowerBound

            func map(_ p: CourtPoint) -> CGPoint {
                let nx = (p.x - xSpan.lowerBound) / totalW
                let ny = p.y / CourtGeometry.length
                return CGPoint(x: padX + nx * courtW, y: padY + ny * courtH)
            }

            ZStack {
                RoundedRectangle(cornerRadius: 4)
                    .fill(Color(red: 0.11, green: 0.24, blue: 0.15))
                ForEach(Array(CourtGeometry.allLineSegments(doubles: doubles).enumerated()), id: \.offset) { _, seg in
                    Path { path in
                        path.move(to: map(seg.start))
                        path.addLine(to: map(seg.end))
                    }
                    .stroke(seg.kind == .net ? neonGreen : Color.white.opacity(0.8), lineWidth: seg.kind == .net ? 1.5 : 0.8)
                }
                ForEach(Array(bounces.enumerated()), id: \.offset) { _, bounce in
                    Circle()
                        .fill(bounce.call.isIn ? neonGreen : alertPink)
                        .frame(width: 6, height: 6)
                        .position(map(bounce.courtPoint))
                }
            }
        }
    }
}

struct CameraPreviewLayer: UIViewRepresentable {
    let session: AVCaptureSession

    func makeUIView(context: Context) -> PreviewUIView {
        let view = PreviewUIView()
        view.previewLayer.session = session
        view.previewLayer.videoGravity = .resizeAspectFill
        return view
    }

    func updateUIView(_ uiView: PreviewUIView, context: Context) {}

    final class PreviewUIView: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var previewLayer: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }
}
