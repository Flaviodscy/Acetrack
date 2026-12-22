import { useEffect, useState } from "react";
import { Download, Share2, Trash2, Video } from "lucide-react";
import { deleteClip, getClipBlob, listClips, type ClipMeta } from "../lib/clipStore";

type ClipEntry = {
  meta: ClipMeta;
  url: string;
  blob: Blob;
};

function formatDuration(ms: number): string {
  const sec = Math.max(1, Math.round(ms / 1000));
  return `${sec}s`;
}

export function CameraClipsSection({
  clipsVersion,
  onAction
}: {
  clipsVersion: number;
  onAction: (message: string) => void;
}) {
  const [entries, setEntries] = useState<ClipEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const createdUrls: string[] = [];

    async function loadAll() {
      setLoading(true);
      try {
        const metas = await listClips();
        const loaded: ClipEntry[] = [];
        for (const meta of metas) {
          const blob = await getClipBlob(meta.id);
          if (!blob) continue;
          const url = URL.createObjectURL(blob);
          createdUrls.push(url);
          loaded.push({ meta, url, blob });
        }
        if (active) {
          setEntries(loaded);
        } else {
          createdUrls.forEach((url) => URL.revokeObjectURL(url));
        }
      } catch (error) {
        console.warn("Could not load camera clips.", error);
        if (active) setEntries([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAll();
    return () => {
      active = false;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [clipsVersion]);

  function downloadEntry(entry: ClipEntry) {
    const ext = entry.meta.mimeType.includes("mp4") ? "mp4" : "webm";
    const a = document.createElement("a");
    a.href = entry.url;
    a.download = `acetrack-point-${entry.meta.id.slice(0, 8)}.${ext}`;
    a.click();
  }

  async function shareEntry(entry: ClipEntry) {
    const ext = entry.meta.mimeType.includes("mp4") ? "mp4" : "webm";
    const file = new File([entry.blob], `acetrack-point-${entry.meta.id.slice(0, 8)}.${ext}`, {
      type: entry.meta.mimeType || `video/${ext}`
    });

    if (navigator.canShare?.({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({
          title: `${entry.meta.players[entry.meta.winnerIndex]} won the point`,
          text: entry.meta.scoreLabel,
          files: [file]
        });
        return;
      } catch {
        // User cancelled or share failed; fall through
        return;
      }
    }

    downloadEntry(entry);
    onAction("Clip downloaded (share not supported on this browser)");
  }

  async function handleDelete(entry: ClipEntry) {
    try {
      await deleteClip(entry.meta.id);
      URL.revokeObjectURL(entry.url);
      setEntries((current) => current.filter((item) => item.meta.id !== entry.meta.id));
      onAction("Clip deleted");
    } catch {
      onAction("Could not delete clip");
    }
  }

  return (
    <section className="camera-clips-section">
      <div className="section-row">
        <h2>Camera clips</h2>
        {entries.length > 0 && <span className="badge">{entries.length}</span>}
      </div>

      {loading ? (
        <p className="camera-clips-loading">Loading saved camera clips…</p>
      ) : entries.length === 0 ? (
        <div className="empty-state">
          <span><Video size={22} /></span>
          <strong>No camera clips yet</strong>
          <p>Turn on AI Camera during a match to record real point clips</p>
        </div>
      ) : (
        <div className="camera-clips-grid">
          {entries.map((entry) => {
            const winner = entry.meta.players[entry.meta.winnerIndex];
            const dateLabel = new Date(entry.meta.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric"
            });
            return (
              <article className="camera-clip-card" key={entry.meta.id}>
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={entry.url}
                  className="camera-clip-video"
                />
                <div className="camera-clip-body">
                  <strong>{winner} won the point</strong>
                  <p>
                    {entry.meta.scoreLabel} · {dateLabel} · {formatDuration(entry.meta.durationMs)}
                  </p>
                  <div className="camera-clip-actions">
                    <button className="ghost-button" type="button" onClick={() => shareEntry(entry)}>
                      <Share2 size={15} /> Share
                    </button>
                    <button className="ghost-button" type="button" onClick={() => downloadEntry(entry)}>
                      <Download size={15} /> Download
                    </button>
                    <button
                      className="ghost-button danger-text"
                      type="button"
                      onClick={() => handleDelete(entry)}
                      aria-label="Delete clip"
                    >
                      <Trash2 size={15} /> Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
