import {
  classifyBounce,
  getCourtSide,
  imageToCourt,
  ITF_COURT,
  type CourtHomography,
  type CourtPoint,
  type CourtSide,
  type ImagePoint,
  type LineCallResult
} from "./courtHomography";

export type BallFrameSample = {
  x: number;
  y: number;
  t: number; // ms
  confidence: number;
};

export type WebBounceEvent = {
  imagePoint: ImagePoint;
  courtPoint: CourtPoint;
  t: number;
  call: LineCallResult;
  side: CourtSide;
  speedMps: number;
};

export type RallyEndReason = "out_bounce" | "double_bounce" | "net_hit" | "ball_lost";

export type BounceEngineEvent =
  | { type: "rallyStart"; t: number }
  | { type: "bounce"; bounce: WebBounceEvent }
  | { type: "outCall"; bounce: WebBounceEvent }
  | {
      type: "rallyEnd";
      t: number;
      startTime: number;
      endTime: number;
      shotCount: number;
      suggestedWinner: 0 | 1;
      endReason: RallyEndReason;
      bounces: WebBounceEvent[];
      reason: string;
    };

export class BounceRallyEngine {
  private samples: BallFrameSample[] = [];
  private lastBounceT = -Infinity;
  private lastSeenT?: number;
  private lastCourtPt?: CourtPoint;
  private lastSide?: CourtSide;
  private inRally = false;
  private rallyStartT = 0;
  private shotCount = 0;
  private rallyBounces: WebBounceEvent[] = [];
  private consecutiveBouncesOnSide = 0;
  private lastBounceSide?: CourtSide;
  private recentNetStallCount = 0;

  public farSidePlayer: 0 | 1;
  public doubles: boolean;
  public playerNames: [string, string];
  public downVelocityThreshold = 0.18; // normalized units / sec (+y is down)
  public upVelocityThreshold = -0.08;  // normalized units / sec (-y is up)
  public bounceCooldownMs = 220;
  public ballLostMs = 1500;
  public serveSpeedThresholdMps = 6.0;

  constructor(options?: {
    farSidePlayer?: 0 | 1;
    doubles?: boolean;
    playerNames?: [string, string];
  }) {
    this.farSidePlayer = options?.farSidePlayer ?? 1;
    this.doubles = options?.doubles ?? false;
    this.playerNames = options?.playerNames ?? ["Player 1", "Player 2"];
  }

  get isRallyActive() {
    return this.inRally;
  }

  private playerOnSide(side: CourtSide): 0 | 1 {
    return side === "far" ? this.farSidePlayer : (this.farSidePlayer === 0 ? 1 : 0);
  }

  reset() {
    this.samples = [];
    this.lastBounceT = -Infinity;
    this.lastSeenT = undefined;
    this.lastCourtPt = undefined;
    this.lastSide = undefined;
    this.inRally = false;
    this.rallyStartT = 0;
    this.shotCount = 0;
    this.rallyBounces = [];
    this.consecutiveBouncesOnSide = 0;
    this.lastBounceSide = undefined;
    this.recentNetStallCount = 0;
  }

  update(
    obs: { t: number; ball?: { x: number; y: number; confidence: number } },
    homography: CourtHomography
  ): BounceEngineEvent[] {
    const events: BounceEngineEvent[] = [];
    const { t, ball } = obs;

    if (ball) {
      const courtPt = imageToCourt(homography, { x: ball.x, y: ball.y });
      if (!courtPt) return events;

      const currentSide = getCourtSide(courtPt);
      let speedMps = 0;
      if (this.lastCourtPt && this.lastSeenT !== undefined && t > this.lastSeenT) {
        const dtSec = (t - this.lastSeenT) / 1000;
        const dist = Math.hypot(courtPt.x - this.lastCourtPt.x, courtPt.y - this.lastCourtPt.y);
        speedMps = dist / dtSec;
      }

      if (!this.inRally) {
        const crossedNet = this.lastSide !== undefined && this.lastSide !== currentSide;
        const fastServe = speedMps >= this.serveSpeedThresholdMps;
        if (crossedNet || fastServe) {
          this.startRally(t);
          events.push({ type: "rallyStart", t });
        }
      } else {
        if (this.lastSide !== undefined && this.lastSide !== currentSide) {
          this.shotCount += 1;
          this.consecutiveBouncesOnSide = 0;
          this.lastBounceSide = undefined;
          this.recentNetStallCount = 0;
        }

        const nearNet = Math.abs(courtPt.y - ITF_COURT.halfLength) <= 0.9;
        if (nearNet && speedMps < 1.2 && this.shotCount >= 1) {
          this.recentNetStallCount += 1;
          if (this.recentNetStallCount >= 3) {
            const winner = this.playerOnSide(currentSide);
            events.push(this.finishRally(t, winner, "net_hit", `Net hit on ${this.playerNames[winner === 0 ? 1 : 0]}'s shot`));
            return events;
          }
        } else {
          this.recentNetStallCount = 0;
        }
      }

      this.lastSeenT = t;
      this.lastCourtPt = courtPt;
      this.lastSide = currentSide;

      if (this.inRally) {
        const bounce = this.detectBounce({ x: ball.x, y: ball.y, t, confidence: ball.confidence }, homography);
        if (bounce) {
          this.rallyBounces.push(bounce);
          events.push({ type: "bounce", bounce });

          if (!bounce.call.isIn) {
            events.push({ type: "outCall", bounce });
            const winner = this.playerOnSide(bounce.side);
            events.push(
              this.finishRally(
                t,
                winner,
                "out_bounce",
                `OUT by ${bounce.call.marginCm}cm on ${this.playerNames[winner]}'s side`
              )
            );
            return events;
          }

          if (this.lastBounceSide === bounce.side) {
            this.consecutiveBouncesOnSide += 1;
          } else {
            this.lastBounceSide = bounce.side;
            this.consecutiveBouncesOnSide = 1;
          }

          if (this.consecutiveBouncesOnSide >= 2) {
            const oppSide: CourtSide = bounce.side === "far" ? "near" : "far";
            const winner = this.playerOnSide(oppSide);
            events.push(
              this.finishRally(
                t,
                winner,
                "double_bounce",
                `Double bounce on ${this.playerNames[this.playerOnSide(bounce.side)]}'s side`
              )
            );
            return events;
          }
        }
      }
    } else if (this.inRally && this.lastSeenT !== undefined && t - this.lastSeenT >= this.ballLostMs) {
      const side: CourtSide = this.lastSide ?? "far";
      const oppSide: CourtSide = side === "far" ? "near" : "far";
      const winner = this.playerOnSide(oppSide);
      events.push(
        this.finishRally(
          t,
          winner,
          "ball_lost",
          `Ball last seen on ${this.playerNames[this.playerOnSide(side)]}'s side`
        )
      );
    }

    return events;
  }

  private detectBounce(sample: BallFrameSample, homography: CourtHomography): WebBounceEvent | undefined {
    const last = this.samples[this.samples.length - 1];
    if (last && sample.t <= last.t) return undefined;

    this.samples.push(sample);
    if (this.samples.length > 12) this.samples.shift();

    if (this.samples.length < 4) return undefined;
    if (sample.t - this.lastBounceT < this.bounceCooldownMs) return undefined;

    const n = this.samples.length;
    const s0 = this.samples[n - 4];
    const s1 = this.samples[n - 3];
    const s2 = this.samples[n - 2];
    const s3 = this.samples[n - 1];

    const dtIn1 = (s1.t - s0.t) / 1000;
    const dtIn2 = (s2.t - s1.t) / 1000;
    const dtOut = (s3.t - s2.t) / 1000;
    if (dtIn1 <= 0 || dtIn2 <= 0 || dtOut <= 0) return undefined;

    const vyInAvg = 0.5 * ((s1.y - s0.y) / dtIn1 + (s2.y - s1.y) / dtIn2);
    const vyOut = (s3.y - s2.y) / dtOut;

    const isReversal = vyInAvg > this.downVelocityThreshold && vyOut < this.upVelocityThreshold;
    const isLocalMaxY = s2.y >= s1.y && s2.y >= s3.y;
    if (!isReversal || !isLocalMaxY) return undefined;

    const courtPoint = imageToCourt(homography, { x: s2.x, y: s2.y });
    if (!courtPoint) return undefined;

    let speedMps = 0;
    const prevCourt = imageToCourt(homography, { x: s1.x, y: s1.y });
    if (prevCourt && dtIn2 > 0.005) {
      speedMps = Math.min(75, Math.hypot(courtPoint.x - prevCourt.x, courtPoint.y - prevCourt.y) / dtIn2);
    }

    const call = classifyBounce(courtPoint, this.doubles);
    const side = getCourtSide(courtPoint);
    this.lastBounceT = s2.t;

    return {
      imagePoint: { x: s2.x, y: s2.y },
      courtPoint,
      t: s2.t,
      call,
      side,
      speedMps
    };
  }

  private startRally(t: number) {
    this.inRally = true;
    this.rallyStartT = t;
    this.shotCount = 1;
    this.rallyBounces = [];
    this.consecutiveBouncesOnSide = 0;
    this.lastBounceSide = undefined;
    this.recentNetStallCount = 0;
    this.samples = [];
  }

  private finishRally(
    t: number,
    suggestedWinner: 0 | 1,
    endReason: RallyEndReason,
    reason: string
  ): BounceEngineEvent {
    const event: BounceEngineEvent = {
      type: "rallyEnd",
      t,
      startTime: this.rallyStartT,
      endTime: t,
      shotCount: Math.max(1, this.shotCount),
      suggestedWinner,
      endReason,
      bounces: [...this.rallyBounces],
      reason
    };

    this.inRally = false;
    this.rallyStartT = 0;
    this.shotCount = 0;
    this.rallyBounces = [];
    this.consecutiveBouncesOnSide = 0;
    this.lastBounceSide = undefined;
    this.recentNetStallCount = 0;
    this.lastSide = undefined;
    this.lastCourtPt = undefined;
    this.samples = [];

    return event;
  }
}
