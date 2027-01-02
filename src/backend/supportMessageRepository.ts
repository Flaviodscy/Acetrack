import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where
} from "firebase/firestore";
import { getFirebaseDb } from "./firebaseClient";
import { safeRandomId } from "../lib/safeId";
import type {
  SupportMessage,
  SupportMessageCategory,
  SupportMessageStatus
} from "../types/domain";

const LOCAL_SUPPORT_KEY = "acetrack:support-messages";
const MAX_LOCAL_MESSAGES = 50;

function readLocalSupportMessages(): SupportMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_SUPPORT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SupportMessage[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSupportMessages(items: SupportMessage[]) {
  try {
    localStorage.setItem(LOCAL_SUPPORT_KEY, JSON.stringify(items.slice(0, MAX_LOCAL_MESSAGES)));
  } catch {
    // Ignore storage errors
  }
}

function mergeSupportMessages(primary: SupportMessage[], secondary: SupportMessage[]): SupportMessage[] {
  const byId = new Map<string, SupportMessage>();
  for (const item of [...secondary, ...primary]) {
    if (item?.id) byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export async function submitSupportMessage(input: {
  userId?: string;
  userName: string;
  userEmail?: string;
  category: SupportMessageCategory;
  message: string;
  mascotName?: string;
  recentContext?: string;
}): Promise<{ item: SupportMessage; syncedToCloud: boolean }> {
  const now = new Date().toISOString();
  const cleanedMessage = input.message.trim().slice(0, 2000);
  if (!cleanedMessage) {
    throw new Error("Please enter a message before sending.");
  }

  const item: SupportMessage = {
    id: `sup-${safeRandomId()}`,
    userId: input.userId || "guest",
    userName: (input.userName || "AceTrack Player").trim().slice(0, 80),
    ...(input.userEmail ? { userEmail: input.userEmail.trim().slice(0, 160) } : {}),
    category: input.category,
    message: cleanedMessage,
    ...(input.mascotName ? { mascotName: input.mascotName.trim().slice(0, 40) } : {}),
    ...(input.recentContext ? { recentContext: input.recentContext.trim().slice(0, 1500) } : {}),
    status: "open",
    createdAt: now,
    updatedAt: now
  };

  let syncedToCloud = false;
  const db = await getFirebaseDb();
  if (db && input.userId && input.userId !== "guest") {
    try {
      await setDoc(doc(db, "supportMessages", item.id), item);
      syncedToCloud = true;
    } catch {
      // Fall back gracefully to local storage so the user's message is never lost
    }
  }

  const existing = readLocalSupportMessages();
  writeLocalSupportMessages(mergeSupportMessages([item], existing));
  return { item, syncedToCloud };
}

export async function listMySupportMessages(userId?: string): Promise<SupportMessage[]> {
  const local = readLocalSupportMessages().filter((m) => !userId || m.userId === userId || m.userId === "guest");
  const db = await getFirebaseDb();
  if (!db || !userId || userId === "guest") {
    return local;
  }

  try {
    const q = query(
      collection(db, "supportMessages"),
      where("userId", "==", userId),
      limit(30)
    );
    const snap = await getDocs(q);
    const cloud = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportMessage, "id">) }));
    const merged = mergeSupportMessages(cloud, local);
    writeLocalSupportMessages(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function listAllSupportMessages(): Promise<SupportMessage[]> {
  const local = readLocalSupportMessages();
  const db = await getFirebaseDb();
  if (!db) {
    return local;
  }

  try {
    const q = query(collection(db, "supportMessages"), orderBy("createdAt", "desc"), limit(100));
    const snap = await getDocs(q);
    const cloud = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportMessage, "id">) }));
    return mergeSupportMessages(cloud, local);
  } catch {
    // Fallback without orderBy index if needed
    try {
      const snap = await getDocs(query(collection(db, "supportMessages"), limit(100)));
      const cloud = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportMessage, "id">) }));
      return mergeSupportMessages(cloud, local);
    } catch {
      return local;
    }
  }
}

export async function replyToSupportMessage(
  messageId: string,
  adminReply: string,
  status: SupportMessageStatus = "replied"
): Promise<void> {
  const now = new Date().toISOString();
  const trimmedReply = adminReply.trim().slice(0, 2000);
  const patch: Partial<SupportMessage> = {
    status,
    updatedAt: now,
    ...(trimmedReply ? { adminReply: trimmedReply, repliedAt: now } : {})
  };

  const db = await getFirebaseDb();
  if (db) {
    try {
      await updateDoc(doc(db, "supportMessages", messageId), patch);
    } catch {
      // Also update local cache below
    }
  }

  const local = readLocalSupportMessages();
  const updated = local.map((item) => (item.id === messageId ? { ...item, ...patch } : item));
  writeLocalSupportMessages(updated);
}
