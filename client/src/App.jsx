
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, RefreshCw, Globe2, Bookmark,
  ExternalLink, Newspaper, Clock3
} from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const categories = [
  { key: 'All', hi: 'सभी', en: 'All' },
  { key: 'India', hi: 'भारत', en: 'India' },
  { key: 'World', hi: 'दुनिया', en: 'World' },
  { key: 'Business', hi: 'बिजनेस', en: 'Business' },
  { key: 'Sports', hi: 'खेल', en: 'Sports' },
  { key: 'Technology', hi: 'टेक्नोलॉजी', en: 'Technology' },
  { key: 'Entertainment', hi: 'मनोरंजन', en: 'Entertainment' }
];

const translations = {
  hi: {
    tagline: 'दुनिया भर की ताज़ा खबरें',
    live: 'लाइव समाचार',
    refresh: 'रिफ्रेश करें',
    eyebrow: 'आपका दैनिक समाचार मंच',
    heading1: 'हर खबर से',
    heading2: 'रहें अपडेट।',
    subtitle: 'अलग-अलग समाचार प्रकाशकों से खबरें, मूल समाचार के लिंक के साथ।',
    search: 'खबर या स्रोत खोजें...',
    readingList: 'आपकी पढ़ने की सूची',
    latest: 'ताज़ा अपडेट',
    savedHeadlines: 'सेव की गई खबरें',
    topHeadlines: 'मुख्य समाचार',
    headlines: 'की खबरें',
    saved: 'सेव की गईं',
    updated: 'अंतिम अपडेट',
    autoRefresh: 'हर 5 मिनट में अपने आप अपडेट',
    retry: 'दोबारा कोशिश करें',
    loading: 'खबरें लोड हो रही हैं...',
    empty: 'कोई खबर नहीं मिली। दूसरी कैटेगरी या शब्द खोजें।',
    unavailable: 'समय उपलब्ध नहीं',
    new: 'नई खबर',
    original: 'मूल खबर पढ़ें',
    footer1: 'NewsHub · स्वतंत्र समाचार एग्रीगेटर',
    footer2: 'मूल समाचार का अधिकार संबंधित प्रकाशक के पास है।',
    indiaWorld: 'भारत • दुनिया'
  },
  en: {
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
    indiaWorld: 'INDIA • WORLD'
  }
};

const fmt = (value, lang) => {
  if (!value) return translations[lang].unavailable;

  const d = new Date(value);

  if (Number.isNaN(d.getTime())) {
    return translations[lang].unavailable;
  }

  return new Intl.DateTimeFormat(
    lang === 'hi' ? 'hi-IN' : 'en-IN',
    { dateStyle: 'medium', timeStyle: 'short' }
  ).format(d);
};

export default function App() {
  const [language, setLanguage] = useState(
    () => localStorage.getItem('newshub-language') || 'hi'
  );

  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(
    () => JSON.parse(localStorage.getItem('newshub-saved') || '[]')
  );
  const [showSaved, setShowSaved] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const t = translations[language];

  const changeLanguage = (lang) => {
    setLanguage(lang);
    localStorage.setItem('newshub-language', lang);
  };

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
  limit: '80',
  lang: language
});

      const response = await fetch(`${API}/api/news?${params}`);

      if (!response.ok) {
        throw new Error(`API error ${response.status}`);
      }

      const data = await response.json();

      setItems(data.items || []);
      setUpdatedAt(data.updatedAt);
    } catch (e) {
      setError(
        language === 'hi'
          ? 'समाचार सर्वर से कनेक्शन नहीं हो पाया। कृपया दोबारा कोशिश करें।'
          : 'Could not connect to the news server. Please try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [category, query, language]);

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

  const selectedCategory = categories.find(c => c.key === category);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Newspaper size={22} />
          </div>
          <div>
            <b>NewsHub</b>
            <small>{t.tagline}</small>
          </div>
        </div>

        <div className="top-actions">
          <button
            className="tab"
            onClick={() => changeLanguage('hi')}
            style={{
              fontWeight: language === 'hi' ? 'bold' : 'normal',
              borderBottom: language === 'hi' ? '2px solid currentColor' : 'none'
            }}
          >
            हिंदी
          </button>

          <button
            className="tab"
            onClick={() => changeLanguage('en')}
            style={{
              fontWeight: language === 'en' ? 'bold' : 'normal',
              borderBottom: language === 'en' ? '2px solid currentColor' : 'none'
            }}
          >
            English
          </button>

          <span className="live"><i /> {t.live}</span>

          <button
            className="icon-btn"
            onClick={() => load(true)}
            title={t.refresh}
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
            <p className="eyebrow">{t.eyebrow}</p>
            <h1>
              {t.heading1}<br />
              <em>{t.heading2}</em>
            </h1>
            <p className="sub">{t.subtitle}</p>
          </div>

          <div className="intro-mark">
            <Globe2 size={76} />
            <span>{t.indiaWorld}</span>
          </div>
        </section>

        <div className="toolbar">
          <div className="tabs">
            {categories.map(c => (
              <button
                key={c.key}
                className={category === c.key ? 'tab active' : 'tab'}
                onClick={() => {
                  setCategory(c.key);
                  setShowSaved(false);
                }}
              >
                {language === 'hi' ? c.hi : c.en}
              </button>
            ))}
          </div>

          <div className="search-wrap">
            <Search size={17} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t.search}
            />
          </div>
        </div>

        <div className="section-head">
          <div>
            <p className="eyebrow">
              {showSaved ? t.readingList : t.latest}
            </p>

            <h2>
              {showSaved
                ? t.savedHeadlines
                : category === 'All'
                  ? t.topHeadlines
                  : `${selectedCategory
                      ? (language === 'hi'
                        ? selectedCategory.hi
                        : selectedCategory.en)
                      : category} ${t.headlines}`}
            </h2>
          </div>

          <button
            className={showSaved ? 'saved-toggle selected' : 'saved-toggle'}
            onClick={() => setShowSaved(v => !v)}
          >
            <Bookmark size={16} />
            {t.saved} ({saved.length})
          </button>
        </div>

        {updatedAt && (
          <div className="updated">
            <Clock3 size={13} />
            {t.updated} {fmt(updatedAt, language)}
            <span> • {t.autoRefresh}</span>
          </div>
        )}

        {error && (
          <div className="error">
            {error}
            <button onClick={() => load(true)}>{t.retry}</button>
          </div>
        )}

        {loading ? (
          <div className="loading">{t.loading}</div>
        ) : visible.length === 0 ? (
          <div className="empty">{t.empty}</div>
        ) : (
          <div className="news-grid">
            {visible.map(item => (
              <article className="news-card" key={item.id}>
                <div className="card-top">
                  <span className="source">{item.source}</span>
                  {isNew(item.publishedAt) && (
                    <span className="new-tag">{t.new}</span>
                  )}
                </div>

                <h3>{item.title}</h3>

                {item.summary && (
                  <p className="summary">{item.summary}</p>
                )}

                <div className="card-foot">
                  <span>{fmt(item.publishedAt, language)}</span>

                  <div>
                    <button
                      className="save-btn"
                      onClick={() => toggleSave(item)}
                      aria-label={t.saved}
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
                      {t.original}
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <footer>
          <span>{t.footer1}</span>
          <span>{t.footer2}</span>
        </footer>
      </main>
    </div>
  );
}
