import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, Headphones, Newspaper, RefreshCw, X } from "lucide-react";
import { fetchTennisFeed, formatNewsAge, type TennisNewsItem, type TennisNewsSource } from "../lib/tennisNews";

export function TennisNewsHomeCard() {
  const [items, setItems] = useState<TennisNewsItem[]>([]);
  const [sources, setSources] = useState<TennisNewsSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetchTennisFeed("news", { limit: 40 })
      .then((data) => {
        if (!active || !data) return;
        setItems(data.items ?? []);
        setSources(data.sources ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refreshNews() {
    setLoading(true);
    try {
      const data = await fetchTennisFeed("news", { limit: 40, force: true });
      if (data) {
        setItems(data.items ?? []);
        setSources(data.sources ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  const previewItems = items.slice(0, 4);

  return (
    <>
      <article className="tennis-news-card" aria-label="Tennis News">
        <div className="section-row">
          <div className="tennis-news-title-group">
            <Newspaper size={18} aria-hidden="true" />
            <h2>Tennis News</h2>
          </div>
          {items.length > 0 && (
            <button type="button" onClick={() => setModalOpen(true)}>
              View all
            </button>
          )}
        </div>

        {loading && items.length === 0 ? (
          <p className="tennis-news-muted">Loading latest headlines…</p>
        ) : previewItems.length === 0 ? (
          <p className="tennis-news-muted">News is temporarily unavailable. Check back shortly.</p>
        ) : (
          <ul className="tennis-news-list">
            {previewItems.map((item) => (
              <li key={item.id}>
                <a
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tennis-news-item"
                >
                  <div className="tennis-news-meta">
                    <span className="tennis-news-source">{item.source}</span>
                    <span className="tennis-news-time">{formatNewsAge(item.publishedAt)}</span>
                  </div>
                  <strong className="tennis-news-headline">
                    <span>{item.title}</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </strong>
                </a>
              </li>
            ))}
          </ul>
        )}
      </article>

      {modalOpen && (
        <TennisNewsModal
          items={items}
          sources={sources}
          loading={loading}
          onRefresh={() => void refreshNews()}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  );
}

function TennisNewsModal({
  items,
  sources,
  loading,
  onRefresh,
  onClose
}: {
  items: TennisNewsItem[];
  sources: TennisNewsSource[];
  loading: boolean;
  onRefresh: () => void;
  onClose: () => void;
}) {
  const [selectedSource, setSelectedSource] = useState<string>("all");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    if (selectedSource === "all") return items;
    return items.filter((item) => item.sourceId === selectedSource);
  }, [items, selectedSource]);

  return (
    <div
      className="tennis-news-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="All Tennis News"
      onClick={onClose}
    >
      <div className="tennis-news-modal" onClick={(e) => e.stopPropagation()}>
        <header className="tennis-news-modal-header">
          <div>
            <h2>Tennis News</h2>
            <p className="tennis-news-muted">Headlines only · opens original source</p>
          </div>
          <div className="tennis-news-modal-actions">
            <button
              type="button"
              className="icon-button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh news"
            >
              <RefreshCw size={18} className={loading ? "spin-icon" : undefined} />
            </button>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close news">
              <X size={20} />
            </button>
          </div>
        </header>

        {sources.length > 1 && (
          <div className="tennis-news-filters" role="tablist" aria-label="Filter by source">
            <button
              type="button"
              role="tab"
              aria-selected={selectedSource === "all"}
              className={selectedSource === "all" ? "news-filter-chip active" : "news-filter-chip"}
              onClick={() => setSelectedSource("all")}
            >
              All
            </button>
            {sources.map((src) => (
              <button
                type="button"
                role="tab"
                key={src.id}
                aria-selected={selectedSource === src.id}
                className={selectedSource === src.id ? "news-filter-chip active" : "news-filter-chip"}
                onClick={() => setSelectedSource(src.id)}
              >
                {src.name}
              </button>
            ))}
          </div>
        )}

        <ul className="tennis-news-list tennis-news-modal-list">
          {filtered.map((item) => (
            <li key={item.id}>
              <a
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                className="tennis-news-item"
              >
                <div className="tennis-news-meta">
                  <span className="tennis-news-source">{item.source}</span>
                  <span className="tennis-news-time">{formatNewsAge(item.publishedAt)}</span>
                </div>
                <strong className="tennis-news-headline">
                  <span>{item.title}</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </strong>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function CoachingTipsCard() {
  const [items, setItems] = useState<TennisNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchTennisFeed("coaching", { limit: 6 })
      .then((data) => {
        if (!active || !data) return;
        setItems(data.items ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loading && items.length === 0) return null;

  return (
    <aside className="coach-builder-card coaching-tips-card" aria-label="Coaching Tips">
      <button
        type="button"
        className="coach-builder-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className="coach-builder-label">
          <Headphones size={16} />
          <strong>Coaching Tips</strong>
        </span>
        {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {expanded && (
        <div className="coaching-tips-body">
          {loading ? (
            <p className="tennis-news-muted">Loading Essential Tennis tips…</p>
          ) : (
            <ul className="tennis-news-list">
              {items.slice(0, 6).map((item) => (
                <li key={item.id}>
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tennis-news-item"
                  >
                    <div className="tennis-news-meta">
                      <span className="tennis-news-source">{item.source}</span>
                      <span className="tennis-news-time">{formatNewsAge(item.publishedAt)}</span>
                    </div>
                    <strong className="tennis-news-headline">
                      <span>{item.title}</span>
                      <ExternalLink size={14} aria-hidden="true" />
                    </strong>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
