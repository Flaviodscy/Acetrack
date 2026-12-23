// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "AceTrackVision",
    platforms: [
        .iOS(.v17),
        .macOS(.v14)
    ],
    products: [
        .library(
            name: "AceTrackVisionCore",
            targets: ["AceTrackVisionCore"]
        )
    ],
    targets: [
        .target(
            name: "AceTrackVisionCore",
            dependencies: []
        ),
        .testTarget(
            name: "AceTrackVisionCoreTests",
            dependencies: ["AceTrackVisionCore"]
        )
    ]
)
