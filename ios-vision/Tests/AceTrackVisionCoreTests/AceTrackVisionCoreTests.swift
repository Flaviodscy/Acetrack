import XCTest
import simd
@testable import AceTrackVisionCore

final class AceTrackVisionCoreTests: XCTestCase {
    // Realistic rear-fence camera trapezoid in normalized image space.
    private let sampleImageCorners: [SIMD2<Double>] = [
        SIMD2<Double>(0.24, 0.22), // far-left
        SIMD2<Double>(0.76, 0.22), // far-right
        SIMD2<Double>(0.92, 0.88), // near-right
        SIMD2<Double>(0.08, 0.88)  // near-left
    ]

    func testHomographyRoundTripAccuracy() throws {
        let h = try XCTUnwrap(CourtHomography.solve(imageCorners: sampleImageCorners, doubles: false))
        let testCourtPoints = [
            CourtPoint(x: 0.0, y: 0.0),
            CourtPoint(x: 8.23, y: 0.0),
            CourtPoint(x: 4.115, y: 11.885), // Center net
            CourtPoint(x: 0.0, y: 18.285),   // Near left service corner
            CourtPoint(x: 8.23, y: 23.77)    // Near right baseline corner
        ]

        for pt in testCourtPoints {
            let img = try XCTUnwrap(h.toImage(pt))
            let recovered = try XCTUnwrap(h.toCourt(img))
            XCTAssertLessThan(pt.distance(to: recovered), 0.01, "Round-trip error exceeded 1cm for \(pt)")
        }
    }

    func testRejectsDegenerateOrConcaveCalibrationQuad() {
        let collinear = [
            SIMD2<Double>(0.1, 0.1),
            SIMD2<Double>(0.3, 0.3),
            SIMD2<Double>(0.5, 0.5),
            SIMD2<Double>(0.7, 0.7)
        ]
        XCTAssertFalse(CourtHomography.isValidConvexQuad(collinear))
        XCTAssertNil(CourtHomography.solve(imageCorners: collinear))
    }

    func testClassifyBounceInLineAndOut() {
        // Dead center of court -> IN
        XCTAssertTrue(CourtGeometry.classifyBounce(CourtPoint(x: 4.115, y: 12.0)).isIn)
        // Touching the singles baseline within ball radius (3.3cm) -> IN
        XCTAssertTrue(CourtGeometry.classifyBounce(CourtPoint(x: 4.0, y: -0.02)).isIn)
        // Clearly past far baseline -> OUT
        let outCall = CourtGeometry.classifyBounce(CourtPoint(x: 4.0, y: -0.25))
        XCTAssertFalse(outCall.isIn)
        XCTAssertGreaterThan(outCall.marginCm, 20.0)
        // In doubles alley -> OUT for singles, IN for doubles
        let alleyPt = CourtPoint(x: -0.8, y: 10.0)
        XCTAssertFalse(CourtGeometry.classifyBounce(alleyPt, doubles: false).isIn)
        XCTAssertTrue(CourtGeometry.classifyBounce(alleyPt, doubles: true).isIn)
    }

    func testBounceDetectorDetectsVerticalVelocityReversal() throws {
        let h = try XCTUnwrap(CourtHomography.solve(imageCorners: sampleImageCorners, doubles: false))
        let detector = BounceDetector(doubles: false)

        // Ball dropping downward (+y increasing) then bouncing upward (-y decreasing) around far service line.
        let apexImg = try XCTUnwrap(h.toImage(CourtPoint(x: 4.115, y: 6.0)))
        let samples: [BallSample] = [
            BallSample(x: apexImg.x, y: apexImg.y - 0.10, timestamp: 1.00),
            BallSample(x: apexImg.x, y: apexImg.y - 0.04, timestamp: 1.08),
            BallSample(x: apexImg.x, y: apexImg.y, timestamp: 1.16),
            BallSample(x: apexImg.x, y: apexImg.y - 0.05, timestamp: 1.24)
        ]

        var detected: BounceEvent?
        for s in samples {
            if let event = detector.process(sample: s, homography: h) {
                detected = event
            }
        }
        let bounce = try XCTUnwrap(detected)
        XCTAssertTrue(bounce.call.isIn)
        XCTAssertEqual(bounce.side, .far)
    }

    func testOutBounceEndsRallyAndAwardsPoint() throws {
        let h = try XCTUnwrap(CourtHomography.solve(imageCorners: sampleImageCorners, doubles: false))
        let machine = RallyPointStateMachine(farSidePlayer: 1, doubles: false, initialServer: 0)

        // Start rally near net, then bounce OUT beyond far baseline (y = -0.6m).
        let startImg = try XCTUnwrap(h.toImage(CourtPoint(x: 4.115, y: 15.0)))
        let midImg = try XCTUnwrap(h.toImage(CourtPoint(x: 4.115, y: 9.0)))
        let outImg = try XCTUnwrap(h.toImage(CourtPoint(x: 4.115, y: -0.6)))

        _ = machine.update(sample: BallSample(x: startImg.x, y: startImg.y, timestamp: 0.0), timestamp: 0.0, homography: h)
        let startActions = machine.update(sample: BallSample(x: midImg.x, y: midImg.y, timestamp: 0.2), timestamp: 0.2, homography: h)
        XCTAssertTrue(startActions.contains(.rallyStarted))

        // Feed downward -> upward bounce at outImg
        let seq = [
            BallSample(x: outImg.x, y: outImg.y - 0.08, timestamp: 0.40),
            BallSample(x: outImg.x, y: outImg.y - 0.03, timestamp: 0.46),
            BallSample(x: outImg.x, y: outImg.y, timestamp: 0.52),
            BallSample(x: outImg.x, y: outImg.y - 0.04, timestamp: 0.58)
        ]

        var allActions: [VisionAction] = []
        for s in seq {
            allActions.append(contentsOf: machine.update(sample: s, timestamp: s.timestamp, homography: h))
        }

        XCTAssertTrue(allActions.contains(.announceOut))
        let awarded = allActions.compactMap { action -> PointRecord? in
            if case .pointAwarded(let rec) = action { return rec }
            return nil
        }.first
        let record = try XCTUnwrap(awarded)
        XCTAssertEqual(record.endReason, .outBounce)
        XCTAssertEqual(record.winner, 1) // Far player wins when near player hits long out
        XCTAssertEqual(machine.scoreEngine.formattedPointScore().1, "15")
    }

    func testDoubleBounceAwardsPointToOppositeSide() throws {
        let h = try XCTUnwrap(CourtHomography.solve(imageCorners: sampleImageCorners, doubles: false))
        let machine = RallyPointStateMachine(farSidePlayer: 1, doubles: false, initialServer: 0)

        let pStart = try XCTUnwrap(h.toImage(CourtPoint(x: 4.115, y: 15.0)))
        let pCross = try XCTUnwrap(h.toImage(CourtPoint(x: 4.115, y: 8.0)))
        let b1 = try XCTUnwrap(h.toImage(CourtPoint(x: 3.0, y: 5.0)))
        let b2 = try XCTUnwrap(h.toImage(CourtPoint(x: 3.0, y: 2.5)))

        _ = machine.update(sample: BallSample(x: pStart.x, y: pStart.y, timestamp: 0.0), timestamp: 0.0, homography: h)
        _ = machine.update(sample: BallSample(x: pCross.x, y: pCross.y, timestamp: 0.2), timestamp: 0.2, homography: h)

        let frames = [
            BallSample(x: b1.x, y: b1.y - 0.08, timestamp: 0.40),
            BallSample(x: b1.x, y: b1.y - 0.03, timestamp: 0.46),
            BallSample(x: b1.x, y: b1.y, timestamp: 0.52),
            BallSample(x: b1.x, y: b1.y - 0.05, timestamp: 0.58),
            // Second bounce on same (far) side after cooldown
            BallSample(x: b2.x, y: b2.y - 0.07, timestamp: 0.85),
            BallSample(x: b2.x, y: b2.y - 0.02, timestamp: 0.91),
            BallSample(x: b2.x, y: b2.y, timestamp: 0.97),
            BallSample(x: b2.x, y: b2.y - 0.04, timestamp: 1.03)
        ]

        var awarded: PointRecord?
        for f in frames {
            for act in machine.update(sample: f, timestamp: f.timestamp, homography: h) {
                if case .pointAwarded(let rec) = act { awarded = rec }
            }
        }
        let rec = try XCTUnwrap(awarded)
        XCTAssertEqual(rec.endReason, .doubleBounce)
        XCTAssertEqual(rec.winner, 0) // Near player wins on double bounce on far side
    }

    func testTennisScoreDeuceAdvantageAndOverride() {
        let engine = TennisScoreEngine(initialServer: 0)
        // Reach 40-40 (Deuce)
        for p in [0, 0, 0, 1, 1, 1] { engine.awardPoint(to: p) }
        XCTAssertEqual(engine.formattedPointScore().0, "40")
        XCTAssertEqual(engine.formattedPointScore().1, "40")
        XCTAssertEqual(engine.spokenScore(players: ("Alex", "Jordan")), "Deuce.")

        // Player 0 gets AD
        engine.awardPoint(to: 0)
        XCTAssertEqual(engine.formattedPointScore().0, "AD")

        // Override last point to Player 1 -> AD Jordan
        engine.overrideLastPoint(to: 1)
        XCTAssertEqual(engine.formattedPointScore().1, "AD")
        XCTAssertEqual(engine.spokenScore(players: ("Alex", "Jordan")), "Advantage Jordan.")

        // Player 1 wins game -> 0-1
        engine.awardPoint(to: 1)
        XCTAssertEqual(engine.state.games, [0, 1])
        XCTAssertEqual(engine.state.server, 1)
    }
}
