import Foundation

public struct ScoreSnapshot: Equatable, Sendable {
    public var points: [Int]              // Raw points in current game (or tiebreak points)
    public var games: [Int]               // Games in current set
    public var completedSets: [(Int, Int)]
    public var setsWon: [Int]
    public var server: Int                // 0 or 1
    public var isTiebreak: Bool
    public var winner: Int?               // 0 or 1 when match finishes

    public init(
        points: [Int] = [0, 0],
        games: [Int] = [0, 0],
        completedSets: [(Int, Int)] = [],
        setsWon: [Int] = [0, 0],
        server: Int = 0,
        isTiebreak: Bool = false,
        winner: Int? = nil
    ) {
        self.points = points
        self.games = games
        self.completedSets = completedSets
        self.setsWon = setsWon
        self.server = server
        self.isTiebreak = isTiebreak
        self.winner = winner
    }

    public static func == (lhs: ScoreSnapshot, rhs: ScoreSnapshot) -> Bool {
        lhs.points == rhs.points &&
        lhs.games == rhs.games &&
        lhs.setsWon == rhs.setsWon &&
        lhs.server == rhs.server &&
        lhs.isTiebreak == rhs.isTiebreak &&
        lhs.winner == rhs.winner &&
        lhs.completedSets.count == rhs.completedSets.count &&
        zip(lhs.completedSets, rhs.completedSets).allSatisfy { $0 == $1 }
    }
}

/// Complete tennis scoring engine: 0, 15, 30, 40, Deuce, AD, Games, 7-pt Tiebreak at 6-6, Best-of-3 Sets.
public final class TennisScoreEngine {
    public private(set) var state: ScoreSnapshot
    private var history: [ScoreSnapshot] = []
    public let setsToWin: Int

    public init(initialServer: Int = 0, setsToWin: Int = 2) {
        self.state = ScoreSnapshot(server: initialServer)
        self.setsToWin = setsToWin
    }

    public func awardPoint(to player: Int) {
        guard (0...1).contains(player), state.winner == nil else { return }
        history.append(state)

        let other = 1 - player
        state.points[player] += 1

        if state.isTiebreak {
            let p = state.points[player]
            let o = state.points[other]
            let totalPts = p + o
            if totalPts % 2 == 1 {
                state.server = 1 - state.server
            }
            if p >= 7 && (p - o) >= 2 {
                winGame(for: player)
            }
        } else {
            let p = state.points[player]
            let o = state.points[other]
            if p >= 4 && (p - o) >= 2 {
                winGame(for: player)
            }
        }
    }

    private func winGame(for player: Int) {
        let other = 1 - player
        state.points = [0, 0]
        state.games[player] += 1

        let wasTiebreak = state.isTiebreak
        state.isTiebreak = false

        let g = state.games[player]
        let o = state.games[other]

        if wasTiebreak || (g >= 6 && (g - o) >= 2) {
            state.completedSets.append((state.games[0], state.games[1]))
            state.setsWon[player] += 1
            state.games = [0, 0]
            if state.setsWon[player] >= setsToWin {
                state.winner = player
                return
            }
        } else if g == 6 && o == 6 {
            state.isTiebreak = true
        }

        state.server = 1 - state.server
    }

    @discardableResult
    public func undo() -> Bool {
        guard let previous = history.popLast() else { return false }
        state = previous
        return true
    }

    /// Reverts the last awarded point and reassigns it to `player` (manual override / Watch sync).
    public func overrideLastPoint(to player: Int) {
        guard (0...1).contains(player) else { return }
        if !history.isEmpty {
            _ = undo()
        }
        awardPoint(to: player)
    }

    public func reset(initialServer: Int = 0) {
        history.removeAll()
        state = ScoreSnapshot(server: initialServer)
    }

    public func formattedPointScore() -> (String, String) {
        if state.isTiebreak {
            return ("\(state.points[0])", "\(state.points[1])")
        }
        let labels = ["0", "15", "30", "40"]
        let p0 = state.points[0]
        let p1 = state.points[1]
        if p0 >= 3 && p1 >= 3 {
            if p0 == p1 { return ("40", "40") }
            return p0 > p1 ? ("AD", "40") : ("40", "AD")
        }
        return (labels[min(p0, 3)], labels[min(p1, 3)])
    }

    public func shortScoreSummary() -> String {
        let setsText = state.completedSets.map { "\($0.0)-\($0.1)" }.joined(separator: " ")
        let gameText = "\(state.games[0])-\(state.games[1])"
        let (pt0, pt1) = formattedPointScore()
        let parts = [setsText, gameText, "(\(pt0)-\(pt1))"].filter { !$0.isEmpty }
        return parts.joined(separator: " ")
    }

    public func spokenScore(players: (String, String)) -> String {
        if let winner = state.winner {
            let name = winner == 0 ? players.0 : players.1
            return "Game, set, and match, \(name)."
        }

        let (pt0, pt1) = formattedPointScore()
        if state.points == [0, 0] {
            if state.games == [0, 0], let lastSet = state.completedSets.last {
                return "Set, \(lastSet.0) to \(lastSet.1)."
            }
            return "Game. Score is \(state.games[0]) to \(state.games[1])."
        }

        if state.isTiebreak {
            return "Tiebreak, \(pt0) to \(pt1)."
        }

        if state.points[0] >= 3 && state.points[1] >= 3 {
            if pt0 == "40" && pt1 == "40" { return "Deuce." }
            let leader = pt0 == "AD" ? players.0 : players.1
            return "Advantage \(leader)."
        }

        let s = state.server
        let serverWord = speakPoint(s == 0 ? pt0 : pt1)
        let returnWord = speakPoint(s == 0 ? pt1 : pt0)
        return serverWord == returnWord ? "\(serverWord) all." : "\(serverWord), \(returnWord)."
    }

    private func speakPoint(_ label: String) -> String {
        label == "0" ? "Love" : label
    }
}
