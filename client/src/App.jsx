
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, RefreshCw, Globe2, Bookmark,
  ExternalLink, Newspaper, Clock3
} from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const categories = [
  'All',
  'India',
  'World',
  'Business',
  'Sports',
  'Technology',
  'Entertainment'
];

const text = {
  tagline: 'HEADLINES FROM THE WORLD',
  live: 'LIVE FEED',
  refresh: 'Refresh',
  eyebrow: 'YOUR DAILY NEWS DESK',
  heading1: 'Stay informed.',
  heading2: 'See every side.',
  subtitle: 'Headlines collected from multiple publishers, with links to the original stories.',
  search: 'Search headlines or sources...',
  readingList: 'YOUR READING LIST',
  latest: 'LATEST UPDATES',
  savedHeadlines: 'Saved headlines',
  topHeadlines: 'Top headlines',
  headlines: 'headlines',
  saved: 'Saved',
  updated: 'Last updated',
  autoRefresh: 'Auto refresh every 5 minutes',
  retry: 'Retry',
  loading: 'Loading headlines...',
  empty: 'No headlines found. Try another category or search.',
  unavailable: 'Time unavailable',
  new: 'NEW',
  original: 'Original story',
  footer1: 'NewsHub · Independent headline aggregator',
  footer2: 'Original reporting belongs to each publisher.',
  indiaWorld: 'INDIA • WORLD',
  error: 'Could not connect to the news server. Please try again.'
};

const fmt = (value) => {
  if (!value) return text.unavailable;

  const d = new Date(value);

  if (Number.isNaN(d.getTime())) {
    return text.unavailable;
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(d);
};

export default function App() {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('newshub-saved') || '[]');
    } catch {
      return [];
    }
  });

  const [showSaved, setShowSaved] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      setRefreshing(true);
      setError('');

      if (force) {
        const refreshResponse = await fetch(`${API}/api/refresh`, {
          method: 'POST'
        });

        if (!refreshResponse.ok) {
          throw new Error('Refresh failed');
        }
      }

      const params = new URLSearchParams({
        category,
        q: query,
        limit: '80'
      });

      const response = await fetch(`${API}/api/news?${params}`);

      if (!response.ok) {
        throw new Error(`API error ${response.status}`);
      }

      const data = await response.json();

      setItems(data.items || []);
      setUpdatedAt(data.updatedAt);
    } catch (e) {
      setError(text.error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [category, query]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => load(), 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    localStorage.setItem('newshub-saved', JSON.stringify(saved));
  }, [saved]);

  const visible = useMemo(
    () => showSaved
      ? items.filter(x => saved.includes(x.id))
      : items,
    [items, saved, showSaved]
  );

  const toggleSave = (item) => {
    setSaved(old =>
      old.includes(item.id)
        ? old.filter(x => x !== item.id)
        : [...old, item.id]
    );
  };

  const isNew = (date) =>
    date && Date.now() - new Date(date).getTime() < 60 * 60 * 1000;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Newspaper size={22} />
          </div>

          <div>
            <b>NewsHub</b>
            <small>{text.tagline}</small>
          </div>
        </div>

        <div className="top-actions">
          <span className="live"><i /> {text.live}</span>

          <button
            className="icon-btn"
            onClick={() => load(true)}
            title={text.refresh}
          >
            <RefreshCw
              size={18}
              className={refreshing ? 'spin' : ''}
            />
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="intro">
          <div>
            <p className="eyebrow">{text.eyebrow}</p>

            <h1>
              {text.heading1}<br />
              <em>{text.heading2}</em>
            </h1>

            <p className="sub">{text.subtitle}</p>
          </div>

          <div className="intro-mark">
            <Globe2 size={76} />
            <span>{text.indiaWorld}</span>
          </div>
        </section>

        <div className="toolbar">
          <div className="tabs">
            {categories.map(c => (
              <button
                key={c}
                className={category === c ? 'tab active' : 'tab'}
                onClick={() => {
                  setCategory(c);
                  setShowSaved(false);
                }}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="search-wrap">
            <Search size={17} />

            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={text.search}
            />
          </div>
        </div>

        <div className="section-head">
          <div>
            <p className="eyebrow">
              {showSaved ? text.readingList : text.latest}
            </p>

            <h2>
              {showSaved
                ? text.savedHeadlines
                : category === 'All'
                  ? text.topHeadlines
                  : `${category} ${text.headlines}`}
            </h2>
          </div>

          <button
            className={showSaved ? 'saved-toggle selected' : 'saved-toggle'}
            onClick={() => setShowSaved(v => !v)}
          >
            <Bookmark size={16} />
            {text.saved} ({saved.length})
          </button>
        </div>

        {updatedAt && (
          <div className="updated">
            <Clock3 size={13} />
            {text.updated} {fmt(updatedAt)}
            <span> • {text.autoRefresh}</span>
          </div>
        )}

        {error && (
          <div className="error">
            {error}
            <button onClick={() => load(true)}>{text.retry}</button>
          </div>
        )}

        {loading ? (
          <div className="loading">{text.loading}</div>
        ) : visible.length === 0 ? (
          <div className="empty">{text.empty}</div>
        ) : (
          <div className="news-grid">
            {visible.map(item => (
              <article className="news-card" key={item.id}>

                <div className="card-top">
                  <span className="source">{item.source}</span>

                  {isNew(item.publishedAt) && (
                    <span className="new-tag">{text.new}</span>
                  )}
                </div>

                {/* NEWS IMAGE */}
                <div className="news-image-wrap">
                  {item.image ? (
                    <>
                      <img
                        className="news-image"
                        src={item.image}
                        alt={item.title}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';

                          const placeholder = e.currentTarget.nextElementSibling;

                          if (placeholder) {
                            placeholder.style.display = 'flex';
                          }
                        }}
                      />

                      <div
                        className="news-image-placeholder"
                        style={{ display: 'none' }}
                      >
                        Image unavailable
                      </div>
                    </>
                  ) : (
                    <div className="news-image-placeholder">
                      Image unavailable
                    </div>
                  )}
                </div>

                <h3>{item.title}</h3>

                {item.summary && (
                  <p className="summary">{item.summary}</p>
                )}

                <div className="card-foot">
                  <span>{fmt(item.publishedAt)}</span>

                  <div>
                    <button
                      className="save-btn"
                      onClick={() => toggleSave(item)}
                      aria-label={text.saved}
                    >
                      <Bookmark
                        size={16}
                        fill={
                          saved.includes(item.id)
                            ? 'currentColor'
                            : 'none'
                        }
                      />
                    </button>

                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="read-link"
                    >
                      {text.original}
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <footer>
          <span>{text.footer1}</span>
          <span>{text.footer2}</span>
        </footer>
      </main>
    </div>
  );
}
