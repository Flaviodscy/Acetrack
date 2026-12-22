export type BallObservation = {
  t: number;
  ball?: {
    x: number;
    y: number;
    confidence: number;
  };
};

export type RallyEvent =
  | { type: "rallyStart"; t: number }
  | { type: "crossing"; t: number; toSide: 0 | 1 }
  | {
      type: "rallyEnd";
      t: number;
      suggestedWinner: 0 | 1;
      lastSide: 0 | 1;
      crossings: number;
      durationMs: number;
      reason: string;
    };

export type RallyTrackerOptions = {
  netX: number;
  leftPlayer: 0 | 1;
  lostMs?: number;
  minRallyFrames?: number;
  crossHysteresis?: number;
  playerNames?: [string, string];
};

type RecentObs = {
  t: number;
  x?: number;
  y?: number;
};

const MOVEMENT_THRESHOLD = 0.01;
const WINDOW_SIZE = 5;

export class RallyTracker {
  private _netX: number;
  private _leftPlayer: 0 | 1;
  private lostMs: number;
  private minRallyFrames: number;
  private crossHysteresis: number;
  private playerNames: [string, string];

  private recent: RecentObs[] = [];
  private inRally = false;
  private rallyStartT = 0;
  private lastSeenT = 0;
  private lastSide: 0 | 1 = 0;
  private confirmedSide?: 0 | 1;
  private crossings = 0;

  constructor(options: RallyTrackerOptions) {
    this._netX = clamp01(options.netX);
    this._leftPlayer = options.leftPlayer;
    this.lostMs = options.lostMs ?? 1500;
    this.minRallyFrames = options.minRallyFrames ?? 3;
    this.crossHysteresis = options.crossHysteresis ?? 0.02;
    this.playerNames = options.playerNames ?? ["Player 1", "Player 2"];
  }

  get netX() {
    return this._netX;
  }

  set netX(value: number) {
    this._netX = clamp01(value);
  }

  get leftPlayer() {
    return this._leftPlayer;
  }

  set leftPlayer(value: 0 | 1) {
    this._leftPlayer = value;
  }

  setPlayerNames(names: [string, string]) {
    this.playerNames = names;
  }

  reset() {
    this.recent = [];
    this.inRally = false;
    this.rallyStartT = 0;
    this.lastSeenT = 0;
    this.lastSide = 0;
    this.confirmedSide = undefined;
    this.crossings = 0;
  }

  get isRallyActive() {
    return this.inRally;
  }

  private sideForX(x: number): 0 | 1 {
    return x < this._netX ? this._leftPlayer : otherSide(this._leftPlayer);
  }

  private hysteresisSideForX(x: number): 0 | 1 | undefined {
    if (x < this._netX - this.crossHysteresis) return this._leftPlayer;
    if (x > this._netX + this.crossHysteresis) return otherSide(this._leftPlayer);
    return undefined;
  }

  update(obs: BallObservation): RallyEvent[] {
    const events: RallyEvent[] = [];
    const { t, ball } = obs;

    this.recent.push(ball ? { t, x: ball.x, y: ball.y } : { t });
    if (this.recent.length > WINDOW_SIZE) {
      this.recent.shift();
    }

    if (ball) {
      this.lastSeenT = t;
      this.lastSide = this.sideForX(ball.x);
      const hystSide = this.hysteresisSideForX(ball.x);

      if (!this.inRally) {
        if (this.shouldStartRally()) {
          this.inRally = true;
          this.rallyStartT = this.recent.find((r) => r.x !== undefined)?.t ?? t;
          this.crossings = 0;
          this.confirmedSide = hystSide ?? this.lastSide;
          events.push({ type: "rallyStart", t });
        }
      } else if (hystSide !== undefined) {
        if (this.confirmedSide === undefined) {
          this.confirmedSide = hystSide;
        } else if (hystSide !== this.confirmedSide) {
          this.confirmedSide = hystSide;
          this.crossings += 1;
          events.push({ type: "crossing", t, toSide: hystSide });
        }
      }
    } else if (this.inRally && t - this.lastSeenT >= this.lostMs) {
      const suggestedWinner = otherSide(this.lastSide);
      const lastSideName = this.playerNames[this.lastSide];
      const durationMs = Math.max(0, this.lastSeenT - this.rallyStartT);

      events.push({
        type: "rallyEnd",
        t,
        suggestedWinner,
        lastSide: this.lastSide,
        crossings: this.crossings,
        durationMs,
        reason: `Ball last seen on ${lastSideName}'s side`
      });

      this.inRally = false;
      this.rallyStartT = 0;
      this.confirmedSide = undefined;
      this.crossings = 0;
      this.recent = [];
    }

    return events;
  }

  private shouldStartRally(): boolean {
    const detections = this.recent.filter((r): r is { t: number; x: number; y: number } => r.x !== undefined && r.y !== undefined);
    if (detections.length < this.minRallyFrames) return false;

    let maxDisplacement = 0;
    for (let i = 1; i < detections.length; i++) {
      const dx = detections[i].x - detections[i - 1].x;
      const dy = detections[i].y - detections[i - 1].y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDisplacement) maxDisplacement = dist;
    }

    return maxDisplacement > MOVEMENT_THRESHOLD;
  }
}

function otherSide(side: 0 | 1): 0 | 1 {
  return side === 0 ? 1 : 0;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
