// Firebase Functions API endpoints for AceTrack tournaments & rankings (hardened with Firebase ID Token verification)
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

admin.initializeApp();

export const db = admin.firestore();
const ADMIN_EMAIL = "gorodscyflavio@gmail.com";

function col(path: string) {
  return db.collection(path);
}

async function verifyRequestAuth(req: functions.https.Request): Promise<admin.auth.DecodedIdToken | null> {
  const authHeader = String(req.headers?.authorization || "");
  if (!authHeader.startsWith("Bearer ")) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;
  try {
    return await admin.auth().verifyIdToken(idToken);
  } catch {
    return null;
  }
}

function isVerifiedAdmin(token: admin.auth.DecodedIdToken | null): boolean {
  if (!token) return false;
  if ((token as Record<string, unknown>).admin === true) return true;
  return token.email === ADMIN_EMAIL && token.email_verified === true;
}

// ===== TOURNAMENT APIs =====

export const listTournaments = functions.https.onRequest(async (_req, res) => {
  try {
    const snapshot = await col("tournaments").orderBy("createdAt", "desc").limit(50).get();
    const tournaments = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data()
    }) as Record<string, unknown>);
    res.json({ success: true, data: tournaments });
  } catch (error) {
    console.error("listTournaments error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch tournaments" });
  }
});

export const getTournament = functions.https.onRequest(async (req, res) => {
  try {
    const tourneyId = String((req as unknown as { params?: { tourneyId?: string } }).params?.tourneyId || "").trim();
    if (!tourneyId) {
      res.status(400).json({ success: false, error: "Missing tournament ID" });
      return;
    }

    const doc = await col("tournaments").doc(tourneyId).get();
    if (!doc.exists) {
      res.status(404).json({ success: false, error: "Tournament not found" });
      return;
    }

    res.json({ success: true, data: { id: doc.id, ...doc.data() } });
  } catch (error) {
    console.error("getTournament error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch tournament" });
  }
});

export const createTournament = functions.https.onRequest(async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ success: false, error: "Method not allowed" });
    return;
  }

  const decoded = await verifyRequestAuth(req);
  if (!decoded) {
    res.status(401).json({ success: false, error: "Authentication required" });
    return;
  }

  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = String(body.name || "").trim().slice(0, 120);
    const location = String(body.location || "").trim().slice(0, 160);
    const rawFormat = String(body.format || "round_robin");
    const format = ["round_robin", "knockout", "league"].includes(rawFormat) ? rawFormat : "round_robin";
    const organizerUserId = isVerifiedAdmin(decoded) && typeof body.organizerUserId === "string" && body.organizerUserId.trim()
      ? body.organizerUserId.trim()
      : decoded.uid;

    if (!name) {
      res.status(400).json({ success: false, error: "Tournament name is required" });
      return;
    }

    const tourneyData = {
      name,
      location,
      format,
      status: "upcoming" as const,
      organizerUserId,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const docRef = await col("tournaments").add(tourneyData);

    await col("tournamentParticipants").doc(docRef.id).set({
      [organizerUserId]: {
        userId: organizerUserId,
        position: 1,
        finalRating: "",
        matchesPlayed: 0,
        matchesWon: 0,
        tournamentWinner: false,
        earnedPoints: 0
      }
    });

    res.json({ success: true, data: { id: docRef.id, ...tourneyData } });
  } catch (error) {
    console.error("createTournament error:", error);
    res.status(500).json({ success: false, error: "Failed to create tournament" });
  }
});

export const addParticipant = functions.https.onRequest(async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ success: false, error: "Method not allowed" });
    return;
  }

  const decoded = await verifyRequestAuth(req);
  if (!decoded) {
    res.status(401).json({ success: false, error: "Authentication required" });
    return;
  }

  try {
    const tourneyId = String((req as unknown as { params?: { tourneyId?: string } }).params?.tourneyId || req.body?.tourneyId || "").trim();
    const requestedUid = String(req.body?.userId || decoded.uid).trim();
    const userName = String(req.body?.userName || "").trim().slice(0, 100);

    if (!tourneyId) {
      res.status(400).json({ success: false, error: "Missing tourneyId" });
      return;
    }

    // Callers can only add themselves unless they are the tournament organizer or verified admin
    if (requestedUid !== decoded.uid && !isVerifiedAdmin(decoded)) {
      const tourneySnap = await col("tournaments").doc(tourneyId).get();
      if (!tourneySnap.exists || tourneySnap.data()?.organizerUserId !== decoded.uid) {
        res.status(403).json({ success: false, error: "Forbidden" });
        return;
      }
    }

    await col("tournamentParticipants").doc(tourneyId).set(
      {
        [requestedUid]: {
          userId: requestedUid,
          name: userName,
          position: 0,
          matchesPlayed: 0,
          matchesWon: 0,
          tournamentWinner: false,
          earnedPoints: 0
        }
      },
      { merge: true }
    );

    await upsertPlayerRanking(requestedUid);
    res.json({ success: true });
  } catch (error) {
    console.error("addParticipant error:", error);
    res.status(500).json({ success: false, error: "Failed to add participant" });
  }
});

export const listParticipants = functions.https.onRequest(async (req, res) => {
  try {
    const tourneyId = String((req as unknown as { params?: { tourneyId?: string } }).params?.tourneyId || "").trim();
    if (!tourneyId) {
      res.status(400).json({ success: false, error: "Missing tournament ID" });
      return;
    }
    const snapshot = await col("tournamentParticipants").doc(tourneyId).get();
    if (!snapshot.exists) {
      res.json({ success: true, data: {} });
      return;
    }
    res.json({ success: true, data: snapshot.data() || {} });
  } catch (error) {
    console.error("listParticipants error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch participants" });
  }
});

// ===== PLAYER RANKING APIs =====

async function upsertPlayerRanking(userId: string) {
  const ref = col("playerRankings").doc(userId);
  const snap = await ref.get();
  const profileSnap = await db.doc(`users/${userId}/profile/main`).get();

  let points = 0;
  if (profileSnap.exists) {
    const rating = typeof profileSnap.data()?.rating === "string" ? profileSnap.data()?.rating : "0 Ace XP";
    points = parseInt(String(rating).replace(/[^\d]/g, ""), 10) || 0;
  }

  if (snap.exists) {
    await ref.update({
      tournamentsPlayed: admin.firestore.FieldValue.increment(1),
      ratingTrend: "stable",
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    });
  } else {
    await ref.set({
      userId,
      totalPoints: points,
      tournamentsPlayed: 1,
      tournamentsWon: 0,
      ratingTrend: "stable",
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    });
  }
}

export const listRankings = functions.https.onRequest(async (_req, res) => {
  const decoded = await verifyRequestAuth(_req);
  if (!decoded) {
    res.status(401).json({ success: false, error: "Authentication required" });
    return;
  }

  try {
    const snapshot = await col("playerRankings").orderBy("totalPoints", "desc").limit(100).get();
    const rankings = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data()
    }) as Record<string, unknown>);
    res.json({ success: true, data: rankings });
  } catch (error) {
    console.error("listRankings error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch player rankings" });
  }
});

export const getRanking = functions.https.onRequest(async (req, res) => {
  const decoded = await verifyRequestAuth(req);
  if (!decoded) {
    res.status(401).json({ success: false, error: "Authentication required" });
    return;
  }

  try {
    const userId = String((req as unknown as { params?: { userId?: string } }).params?.userId || "").trim();
    if (!userId) {
      res.status(400).json({ success: false, error: "Missing user ID" });
      return;
    }

    const doc = await col("playerRankings").doc(userId).get();
    if (!doc.exists) {
      res.status(404).json({ success: false, error: "Player ranking not found" });
      return;
    }

    res.json({ success: true, data: { id: doc.id, ...doc.data() } });
  } catch (error) {
    console.error("getRanking error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch player ranking" });
  }
});

export const updateRating = functions.https.onRequest(async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ success: false, error: "Method not allowed" });
    return;
  }

  const decoded = await verifyRequestAuth(req);
  if (!isVerifiedAdmin(decoded)) {
    res.status(403).json({ success: false, error: "Admin authorization required" });
    return;
  }

  try {
    const userId = String((req as unknown as { params?: { userId?: string } }).params?.userId || req.body?.userId || "").trim();
    const { ratingBefore, ratingAfter, tournamentId, won } = (req.body || {}) as Record<string, unknown>;

    if (!userId || ratingBefore === undefined || ratingAfter === undefined) {
      res.status(400).json({ success: false, error: "Missing required fields: userId, ratingBefore, ratingAfter" });
      return;
    }

    const parseRating = (r: unknown) => parseInt(String(r).replace(/[^\d]/g, ""), 10) || 0;
    const pointsGained = Math.max(-5000, Math.min(5000, parseRating(ratingAfter) - parseRating(ratingBefore)));
    const isTournamentEvent = Boolean(tournamentId);
    const ref = col("playerRankings").doc(userId);

    const updateData: Record<string, unknown> = {
      totalPoints: admin.firestore.FieldValue.increment(pointsGained),
      tournamentsPlayed: isTournamentEvent
        ? admin.firestore.FieldValue.increment(1)
        : admin.firestore.FieldValue.increment(0),
      ratingTrend: pointsGained > 0 ? "up" : pointsGained < 0 ? "down" : "stable",
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    };

    if (isTournamentEvent) {
      updateData.tournamentsWon = won
        ? admin.firestore.FieldValue.increment(1)
        : admin.firestore.FieldValue.increment(0);
    }

    await ref.set({ userId, ...updateData }, { merge: true });
    res.json({ success: true });
  } catch (error) {
    console.error("updateRating error:", error);
    res.status(500).json({ success: false, error: "Failed to update player ranking" });
  }
});

export const getUserPosition = functions.https.onRequest(async (req, res) => {
  const decoded = await verifyRequestAuth(req);
  if (!decoded) {
    res.status(401).json({ success: false, error: "Authentication required" });
    return;
  }

  try {
    const userId = String((req as unknown as { params?: { userId?: string } }).params?.userId || "").trim();
    if (!userId) {
      res.status(400).json({ success: false, error: "Missing user ID" });
      return;
    }

    const snapshot = await col("playerRankings").orderBy("totalPoints", "desc").limit(500).get();
    let rank = 1;
    for (const doc of snapshot.docs) {
      if (doc.id === userId) {
        res.json({ success: true, data: { position: rank } });
        return;
      }
      rank++;
    }
    res.json({ success: true, data: { position: snapshot.docs.length + 1 } });
  } catch (error) {
    console.error("getUserPosition error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch user rank position" });
  }
});
