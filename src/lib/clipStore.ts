export type ClipBounceMeta = {
  courtX: number;
  courtY: number;
  isIn: boolean;
  marginCm: number;
};

export type ClipMeta = {
  id: string;
  matchId: string;
  createdAt: string;
  players: [string, string];
  winnerIndex: 0 | 1;
  scoreLabel: string;
  durationMs: number;
  mimeType: string;
  source: "ai-camera";
  startTimeMs?: number;
  endTimeMs?: number;
  shotCount?: number;
  endReason?: string;
  bounces?: ClipBounceMeta[];
};

type StoredClip = ClipMeta & {
  blob: Blob;
};

const DB_NAME = "acetrack-clips";
const DB_VERSION = 1;
const STORE_NAME = "clips";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error ?? new Error("Failed to open clip database."));
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

export async function saveClip(meta: ClipMeta, blob: Blob): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to save clip."));
      tx.objectStore(STORE_NAME).put({ ...meta, blob } satisfies StoredClip);
    });
  } finally {
    db.close();
  }
}

export async function listClips(): Promise<ClipMeta[]> {
  const db = await openDb();
  try {
    const records = await new Promise<StoredClip[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredClip[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error("Failed to list clips."));
    });
    return records
      .map(({ blob: _blob, ...meta }) => meta)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } finally {
    db.close();
  }
}

export async function getClipBlob(id: string): Promise<Blob | undefined> {
  const db = await openDb();
  try {
    const record = await new Promise<StoredClip | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredClip | undefined);
      req.onerror = () => reject(req.error ?? new Error("Failed to read clip."));
    });
    return record?.blob;
  } finally {
    db.close();
  }
}

export async function deleteClip(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to delete clip."));
      tx.objectStore(STORE_NAME).delete(id);
    });
  } finally {
    db.close();
  }
}
