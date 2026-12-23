# AceTrack iOS Vision Prototype (SwingVision-Inspired)

Self-contained **Swift + AVFoundation + Core ML** tennis tracking prototype optimized for Apple Silicon / A13+ devices mounted behind the baseline.

## Folder Structure

```text
ios-vision/
├── Package.swift
├── README.md
├── Sources/
│   └── AceTrackVisionCore/          # Pure Swift (Foundation + simd)
│       ├── CourtGeometry.swift      # Official ITF meters, lines, IN/OUT line call with ball radius
│       ├── Homography.swift         # 4-point DLT solver (8×8 Gaussian elimination) + line projection
│       ├── BounceDetector.swift     # Vertical velocity reversal bounce detector + ground speed
│       ├── TennisScoreEngine.swift  # 0/15/30/40/Deuce/AD, games, tiebreak, sets, undo/override
│       └── RallyPointStateMachine.swift # Serve/net-cross start, out/double-bounce/net/lost end
├── Tests/
│   └── AceTrackVisionCoreTests/
│       └── AceTrackVisionCoreTests.swift
└── iOSApp/                          # Ready-to-drop iOS 17+ Xcode App Target
    ├── AceTrackVisionApp.swift
    ├── Camera/
    │   └── CameraCaptureManager.swift   # AVFoundation 1080p @ 60fps + HEVC AVAssetWriter recording
    ├── ML/
    │   └── BallDetectorPipeline.swift   # Core ML (TrackNet / YOLOv8-nano) + HSV+motion fallback
    ├── Audio/
    │   └── SpeechUmpire.swift           # AVSpeechSynthesizer ("Out!" + score announcements)
    ├── Export/
    │   └── HighlightExporter.swift      # Dead-time trimmed AVMutableComposition + TV scorebug MP4
    ├── Bridge/
    │   └── WatchBridgeSync.swift        # WatchConnectivity sync with apple-watch/AceTrackWatchView.swift
    └── Views/
        ├── CalibrationOverlayView.swift # Pink -> Neon Green 4-point draggable court alignment
        ├── LiveTrackingView.swift       # Camera preview + trajectory + bounce minimap + scorebug
        └── HighlightReelView.swift      # Active-rally-only player + highlight export trigger
```

## Core ML Integration

Drop either compiled model into your Xcode app target bundle (`Build Phases → Copy Bundle Resources`):

1. **`TrackNetTennis.mlmodelc` (recommended for 60fps small-ball recall):**
   - Input: `frames` `[1, 9, 288, 512]` (3 stacked RGB frames)
   - Output: `heatmap` `[1, 1, 288, 512]`
2. **`YOLOv8nTennis.mlmodelc`:**
   - Input: `image` `640×640` RGB
   - Output: `VNRecognizedObjectObservation` labeled `"sports ball"` or `"tennis ball"`

If neither `.mlmodelc` weights file is bundled yet, `BallDetectorPipeline` automatically falls back to a fast downscaled HSV yellow-green + frame-difference detector so the entire calibration, bounce, line-call, scoring, and highlight pipeline runs immediately.

## Building & Testing in Xcode

1. Open Xcode → create a new **iOS 17+ App** target named `AceTrackVision`.
2. Add this folder (`ios-vision/`) as a local Swift Package dependency and link `AceTrackVisionCore`.
3. Copy the files inside `iOSApp/` into your app target.
4. Add `NSCameraUsageDescription` and `NSMicrophoneUsageDescription` (optional) to `Info.plist`.
5. Run `Cmd + U` to execute `AceTrackVisionCoreTests`.
