import Foundation

public enum RallyEndReason: String, Codable, Sendable {
    case outBounce
    case doubleBounce
    case netHit
    case ballLost
    case manualOverride
}

public struct PointRecord: Identifiable, Equatable, Sendable {
    public let id: UUID
    public let startTime: TimeInterval
    public let endTime: TimeInterval
    public let shotCount: Int
    public var winner: Int
    public var endReason: RallyEndReason
    public let bounces: [BounceEvent]
    public var scoreAfter: String

    public init(
        id: UUID = UUID(),
        startTime: TimeInterval,
        endTime: TimeInterval,
        shotCount: Int,
        winner: Int,
        endReason: RallyEndReason,
        bounces: [BounceEvent],
        scoreAfter: String
    ) {
        self.id = id
        self.startTime = startTime
        self.endTime = endTime
        self.shotCount = shotCount
        self.winner = winner
        self.endReason = endReason
        self.bounces = bounces
        self.scoreAfter = scoreAfter
    }
}

public enum VisionAction: Equatable, Sendable {
    case announceOut
    case rallyStarted
    case pointAwarded(PointRecord)
}

/// Coordinates ball tracking, bounce detection, rally start/end logic, line calls,
/// and automatic tennis scoring with manual override support.
public final class RallyPointStateMachine {
    public let scoreEngine: TennisScoreEngine
    public let bounceDetector: BounceDetector
    public var farSidePlayer: Int          // 0 or 1 (near side = 1 - farSidePlayer)
    public var autoScoreEnabled: Bool = true
    public var ballLostTimeout: TimeInterval = 1.5
    public var serveSpeedThresholdMps: Double = 6.0

    public private(set) var isRallyActive: Bool = false
    public private(set) var pointRecords: [PointRecord] = []

    private var rallyStartTime: TimeInterval = 0
    private var lastSeenTimestamp: TimeInterval?
    private var lastCourtPoint: CourtPoint?
    private var lastSide: CourtSide?
    private var shotCount: Int = 0
    private var rallyBounces: [BounceEvent] = []
    private var consecutiveBouncesOnSide: Int = 0
    private var lastBounceSide: CourtSide?
    private var recentNetStallCount: Int = 0

    public init(
        farSidePlayer: Int = 1,
        doubles: Bool = false,
        initialServer: Int = 0
    ) {
        self.farSidePlayer = farSidePlayer
        self.scoreEngine = TennisScoreEngine(initialServer: initialServer)
        self.bounceDetector = BounceDetector(doubles: doubles)
    }

    public func player(on side: CourtSide) -> Int {
        side == .far ? farSidePlayer : (1 - farSidePlayer)
    }

    public func swapSides() {
        farSidePlayer = 1 - farSidePlayer
    }

    public func reset() {
        isRallyActive = false
        rallyStartTime = 0
        lastSeenTimestamp = nil
        lastCourtPoint = nil
        lastSide = nil
        shotCount = 0
        rallyBounces.removeAll()
        consecutiveBouncesOnSide = 0
        lastBounceSide = nil
        recentNetStallCount = 0
        bounceDetector.reset()
        pointRecords.removeAll()
        scoreEngine.reset()
    }

    /// Feeds one ball observation (or `nil` when ball is occluded/unseen at timestamp `t`).
    public func update(
        sample: BallSample?,
        timestamp: TimeInterval,
        homography: CourtHomography
    ) -> [VisionAction] {
        var actions: [VisionAction] = []

        if let sample, let courtPoint = homography.toCourt(sample.imagePoint) {
            let currentSide = CourtGeometry.side(for: courtPoint)
            var speedMps = 0.0
            if let prevPt = lastCourtPoint, let prevT = lastSeenTimestamp, timestamp > prevT {
                speedMps = prevPt.distance(to: courtPoint) / (timestamp - prevT)
            }

            if !isRallyActive {
                let crossedNet = lastSide != nil && lastSide != currentSide
                let fastServeMotion = speedMps >= serveSpeedThresholdMps
                if crossedNet || fastServeMotion {
                    startRally(at: timestamp)
                    actions.append(.rallyStarted)
                }
            } else {
                // Count shot on each net crossing.
                if let prevSide = lastSide, prevSide != currentSide {
                    shotCount += 1
                    consecutiveBouncesOnSide = 0
                    lastBounceSide = nil
                    recentNetStallCount = 0
                }

                // Detect net hit: ball slows sharply right inside ±0.9m of the net plane.
                let nearNet = abs(courtPoint.y - CourtGeometry.halfLength) <= 0.9
                if nearNet && speedMps < 1.2 && shotCount >= 1 {
                    recentNetStallCount += 1
                    if recentNetStallCount >= 3 {
                        let hitterSide = currentSide
                        let winner = player(on: hitterSide)
                        actions.append(finishRally(at: timestamp, winner: winner, reason: .netHit))
                        return actions
                    }
                } else {
                    recentNetStallCount = 0
                }
            }

            lastSeenTimestamp = timestamp
            lastCourtPoint = courtPoint
            lastSide = currentSide

            // Run vertical velocity reversal bounce detector.
            if isRallyActive, let bounce = bounceDetector.process(sample: sample, homography: homography) {
                rallyBounces.append(bounce)

                switch bounce.call {
                case .out:
                    actions.append(.announceOut)
                    // Ball landed out on `bounce.side`, meaning the player on the opposite side hit it out.
                    // The player defending `bounce.side` wins the point.
                    let winner = player(on: bounce.side)
                    actions.append(finishRally(at: timestamp, winner: winner, reason: .outBounce))
                    return actions

                case .inBounds:
                    if lastBounceSide == bounce.side {
                        consecutiveBouncesOnSide += 1
                    } else {
                        lastBounceSide = bounce.side
                        consecutiveBouncesOnSide = 1
                    }

                    if consecutiveBouncesOnSide >= 2 {
                        // Double bounce on `bounce.side` -> opposite player wins the point.
                        let winner = player(on: bounce.side.opposite)
                        actions.append(finishRally(at: timestamp, winner: winner, reason: .doubleBounce))
                        return actions
                    }
                }
            }
        } else if isRallyActive, let lastT = lastSeenTimestamp, timestamp - lastT >= ballLostTimeout {
            let side = lastSide ?? .far
            let winner = player(on: side.opposite)
            actions.append(finishRally(at: timestamp, winner: winner, reason: .ballLost))
        }

        return actions
    }

    /// Manually overrides the winner of the most recent recorded point.
    public func overrideLastPointWinner(to winner: Int) {
        guard (0...1).contains(winner), !pointRecords.isEmpty else { return }
        scoreEngine.overrideLastPoint(to: winner)
        var last = pointRecords.removeLast()
        last.winner = winner
        last.endReason = .manualOverride
        last.scoreAfter = scoreEngine.shortScoreSummary()
        pointRecords.append(last)
    }

    private func startRally(at timestamp: TimeInterval) {
        isRallyActive = true
        rallyStartTime = timestamp
        shotCount = 1
        rallyBounces.removeAll()
        consecutiveBouncesOnSide = 0
        lastBounceSide = nil
        recentNetStallCount = 0
        bounceDetector.reset()
    }

    private func finishRally(at timestamp: TimeInterval, winner: Int, reason: RallyEndReason) -> VisionAction {
        if autoScoreEnabled {
            scoreEngine.awardPoint(to: winner)
        }
        let record = PointRecord(
            startTime: rallyStartTime,
            endTime: timestamp,
            shotCount: max(1, shotCount),
            winner: winner,
            endReason: reason,
            bounces: rallyBounces,
            scoreAfter: scoreEngine.shortScoreSummary()
        )
        pointRecords.append(record)

        // Reset rally state for next point.
        isRallyActive = false
        rallyStartTime = 0
        shotCount = 0
        rallyBounces.removeAll()
        consecutiveBouncesOnSide = 0
        lastBounceSide = nil
        recentNetStallCount = 0
        lastSide = nil
        lastCourtPoint = nil
        bounceDetector.reset()

        return .pointAwarded(record)
    }
}
