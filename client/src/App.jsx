import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, RefreshCw, Globe2, Bookmark, ExternalLink, Menu, Newspaper, Clock3 } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const categories = ['All','India','World','Business','Sports','Technology','Entertainment'];
const fmt = value => {
  if (!value) return 'Time unavailable';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Time unavailable';
  return new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(d);
};
export default function App() {
  const [category,setCategory] = useState('All');
  const [query,setQuery] = useState('');
  const [items,setItems] = useState([]);
  const [updatedAt,setUpdatedAt] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [saved,setSaved] = useState(() => JSON.parse(localStorage.getItem('newshub-saved') || '[]'));
  const [showSaved,setShowSaved] = useState(false);
  const [refreshing,setRefreshing] = useState(false);

  const load = useCallback(async (force=false) => {
    try {
      setRefreshing(true); setError('');
      if (force) await fetch(`${API}/api/refresh`,{method:'POST'});
      const params = new URLSearchParams({category, q:query, limit:'80'});
      const response = await fetch(`${API}/api/news?${params}`);
      if (!response.ok) throw new Error(`API error ${response.status}`);
      const data = await response.json();
      setItems(data.items || []); setUpdatedAt(data.updatedAt);
    } catch (e) {
      setError('समाचार सर्वर से कनेक्शन नहीं हो पाया। API चालू है या नहीं, जांचें।');
    } finally { setLoading(false); setRefreshing(false); }
  },[category,query]);

  useEffect(() => { load(); },[load]);
  useEffect(() => { const timer=setInterval(()=>load(),5*60*1000); return ()=>clearInterval(timer); },[load]);
  useEffect(() => { localStorage.setItem('newshub-saved',JSON.stringify(saved)); },[saved]);

  const visible = useMemo(() => showSaved ? items.filter(x=>saved.includes(x.id)) : items,[items,saved,showSaved]);
  const toggleSave = item => setSaved(old => old.includes(item.id) ? old.filter(x=>x!==item.id) : [...old,item.id]);
  const isNew = date => date && Date.now()-new Date(date).getTime() < 60*60*1000;

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-icon"><Newspaper size={22}/></div><div><b>NewsHub</b><small>HEADLINES FROM THE WORLD</small></div></div><div className="top-actions"><span className="live"><i/> LIVE FEED</span><button className="icon-btn" onClick={()=>load(true)} title="Refresh"><RefreshCw size={18} className={refreshing?'spin':''}/></button></div></header>
    <main className="layout">
      <section className="intro"><div><p className="eyebrow">YOUR DAILY NEWS DESK</p><h1>Stay informed.<br/><em>See every side.</em></h1><p className="sub">Headlines collected from multiple publishers, with links to the original stories.</p></div><div className="intro-mark"><Globe2 size={76}/><span>INDIA <b>•</b> WORLD</span></div></section>
      <div className="toolbar"><div className="tabs">{categories.map(c=><button key={c} className={category===c?'tab active':'tab'} onClick={()=>{setCategory(c);setShowSaved(false)}}>{c}</button>)}</div><div className="search-wrap"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search headlines or sources"/></div></div>
      <div className="section-head"><div><p className="eyebrow">{showSaved?'YOUR READING LIST':'LATEST UPDATES'}</p><h2>{showSaved?'Saved headlines':category==='All'?'Top headlines':`${category} headlines`}</h2></div><button className={showSaved?'saved-toggle selected':'saved-toggle'} onClick={()=>setShowSaved(v=>!v)}><Bookmark size={16}/> Saved ({saved.length})</button></div>
      {updatedAt && <div className="updated"><Clock3 size={13}/> Last updated {fmt(updatedAt)} <span>• Auto refresh every 5 minutes</span></div>}
      {error && <div className="error">{error} <button onClick={()=>load(true)}>Retry</button></div>}
      {loading ? <div className="loading">Loading headlines…</div> : visible.length===0 ? <div className="empty">No headlines found. Try another category or search.</div> :
        <div className="news-grid">{visible.map((item,i)=><article className="news-card" key={item.id}><div className="card-top"><span className="source">{item.source}</span>{isNew(item.publishedAt)&&<span className="new-tag">NEW</span>}</div><h3>{item.title}</h3>{item.summary&&<p className="summary">{item.summary}</p>}<div className="card-foot"><span>{fmt(item.publishedAt)}</span><div><button className="save-btn" onClick={()=>toggleSave(item)} aria-label="Save headline"><Bookmark size={16} fill={saved.includes(item.id)?'currentColor':'none'}/></button><a href={item.url} target="_blank" rel="noopener noreferrer" className="read-link">Original story <ExternalLink size={14}/></a></div></div></article>)}</div>}
      <footer><span>NewsHub · Independent headline aggregator</span><span>Original reporting belongs to each publisher.</span></footer>
    </main>
  </div>;
}
