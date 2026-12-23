import AVKit
import SwiftUI
import AceTrackVisionCore

/// Plays back only active rally windows (`startTime ... endTime`), automatically trimming dead time,
/// with a TV-style broadcast scorebug overlay and one-tap MP4 highlight reel export.
struct HighlightReelView: View {
    let videoURL: URL?
    let points: [PointRecord]
    let players: (String, String)

    @State private var activeIndex: Int = 0
    @State private var player: AVPlayer?
    @State private var isExporting: Bool = false
    @State private var exportMessage: String?

    private let exporter = HighlightExporter()
    private let neonGreen = Color(red: 0.80, green: 0.92, blue: 0.37)

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                if let player, let current = points[safe: activeIndex] {
                    ZStack(alignment: .topLeading) {
                        VideoPlayer(player: player)
                            .frame(height: 260)
                            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))

                        // TV-style broadcast scorebug
                        VStack(alignment: .leading, spacing: 2) {
                            Text("\(players.0) vs \(players.1)  •  \(current.scoreAfter)")
                                .font(.system(size: 13, weight: .bold, design: .rounded))
                                .foregroundColor(.white)
                            Text("Point: \(current.winner == 0 ? players.0 : players.1)  •  \(current.shotCount) shots  •  \(current.endReason.rawValue)")
                                .font(.system(size: 11, weight: .heavy, design: .rounded))
                                .foregroundColor(neonGreen)
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .background(Color.black.opacity(0.78))
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .padding(12)
                    }
                } else {
                    ContentUnavailableView(
                        "No Active Rallies Yet",
                        systemImage: "video.slash",
                        description: Text("Track points in Live Capture to build a dead-time trimmed highlight reel.")
                    )
                }

                List {
                    ForEach(Array(points.enumerated()), id: \.element.id) { idx, point in
                        Button {
                            playPoint(at: idx)
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text("Point \(idx + 1) • \(point.winner == 0 ? players.0 : players.1)")
                                        .font(.system(size: 15, weight: .bold))
                                        .foregroundColor(.primary)
                                    Text("\(point.shotCount) shots • \(point.endReason.rawValue) • \(point.scoreAfter)")
                                        .font(.system(size: 12))
                                        .foregroundColor(.secondary)
                                }
                                Spacer()
                                if idx == activeIndex {
                                    Image(systemName: "play.fill")
                                        .foregroundColor(neonGreen)
                                }
                            }
                        }
                    }
                }

                if let videoURL, !points.isEmpty {
                    Button {
                        exportHighlightReel(videoURL: videoURL)
                    } label: {
                        HStack {
                            if isExporting { ProgressView().tint(.black) }
                            Text(isExporting ? "Exporting MP4…" : "Export Highlight Reel (Dead-Time Trimmed)")
                                .font(.system(size: 14, weight: .black, design: .rounded))
                        }
                        .foregroundColor(.black)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(neonGreen)
                        .clipShape(Capsule())
                    }
                    .disabled(isExporting)
                    .padding(.horizontal)
                }

                if let exportMessage {
                    Text(exportMessage)
                        .font(.footnote)
                        .foregroundColor(.secondary)
                        .padding(.horizontal)
                }
            }
            .navigationTitle("Highlight Reel")
            .onAppear {
                if let videoURL, !points.isEmpty {
                    player = AVPlayer(url: videoURL)
                    playPoint(at: 0)
                }
            }
        }
    }

    private func playPoint(at index: Int) {
        guard let point = points[safe: index], let player else { return }
        activeIndex = index
        let start = CMTime(seconds: max(0, point.startTime - 0.5), preferredTimescale: 600)
        player.seek(to: start, toleranceBefore: .zero, toleranceAfter: .zero)
        player.play()
    }

    private func exportHighlightReel(videoURL: URL) {
        isExporting = true
        exportMessage = nil
        exporter.exportReel(sourceVideoURL: videoURL, points: points, players: players) { result in
            isExporting = false
            switch result {
            case .success(let outputURL):
                exportMessage = "Saved highlight reel to \(outputURL.lastPathComponent)"
            case .failure(let error):
                exportMessage = error.localizedDescription
            }
        }
    }
}

private extension Array {
    subscript(safe index: Int) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
