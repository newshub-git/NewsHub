
import express from "express";
import cors from "cors";
import Parser from "rss-parser";
import feeds from "./feeds.json" with { type: "json" };

const app = express();
const parser = new Parser({
  timeout: 12000,
  headers: {
    "User-Agent": "NewsHubAggregator/1.0 (RSS reader)"
  }
});

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const CACHE_MS = Number(process.env.CACHE_MS || 5 * 60 * 1000);

let cache = { at: 0, items: [], sources: [] };

// Translation cache
const translationCache = new Map();

function cleanText(value = "") {
  return String(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function normalize(item, feed) {
  const url = item.link || item.guid || "";
  const title = cleanText(item.title || "");
  const date = item.isoDate || item.pubDate || null;

  if (!title || !url) return null;

  const summary = cleanText(
    item.contentSnippet || item.summary || ""
  ).slice(0, 240);

  return {
    id: url,
    title,
    originalTitle: title,
    url,
    source: feed.name,
    category: feed.category || "Latest",
    country: feed.country || "International",
    publishedAt:
      date && !Number.isNaN(Date.parse(date))
        ? new Date(date).toISOString()
        : null,
    summary,
    originalSummary: summary
  };
}

// Translate text using MyMemory
async function translateText(text) {
  if (!text) return text;

  if (translationCache.has(text)) {
    return translationCache.get(text);
  }

  try {
    const params = new URLSearchParams({
      q: text,
      langpair: "en|hi"
    });

    const response = await fetch(
      `https://api.mymemory.translated.net/get?${params}`
    );

    if (!response.ok) {
      throw new Error("Translation service unavailable");
    }

    const data = await response.json();

    if (data.responseStatus !== 200) {
      throw new Error("Translation limit reached or translation failed");
    }

    const translated = cleanText(
      data.responseData?.translatedText || text
    );

    translationCache.set(text, translated);

    return translated;
  } catch (error) {
    console.error("Translation error:", error.message);
    return text;
  }
}

// Translate a news item
async function translateNewsItem(item) {
  const separator = " NEWSHUBSUMMARYSEPARATOR ";

  const combinedText =
    `${item.originalTitle}${separator}${item.originalSummary || ""}`;

  const translated = await translateText(combinedText);

  const parts = translated.split(separator);

  return {
    ...item,
    title: parts[0]?.trim() || item.originalTitle,
    summary: parts[1]?.trim() || item.originalSummary
  };
}

async function refresh() {
  const settled = await Promise.allSettled(
    feeds.map(async feed => {
      const parsed = await parser.parseURL(feed.url);

      return (parsed.items || [])
        .map(item => normalize(item, feed))
        .filter(Boolean);
    })
  );

  const all = settled.flatMap(result =>
    result.status === "fulfilled" ? result.value : []
  );

  const unique = new Map();

  for (const item of all) {
    const key = item.url || item.title.toLowerCase();

    if (!unique.has(key)) {
      unique.set(key, item);
    }
  }

  const items = [...unique.values()].sort((a, b) => {
    const da = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const db = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return db - da;
  });

  cache = {
    at: Date.now(),
    items,
    sources: feeds.map((f, i) => ({
      name: f.name,
      category: f.category,
      ok: settled[i].status === "fulfilled"
    }))
  };

  return cache;
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "NewsHub API"
  });
});

app.get("/api/sources", async (_req, res) => {
  try {
    if (!cache.at || Date.now() - cache.at > CACHE_MS) {
      await refresh();
    }

    res.json(cache.sources);
  } catch (error) {
    res.status(502).json({
      error: "Could not load news sources."
    });
  }
});

app.get("/api/news", async (req, res) => {
  try {
    if (!cache.at || Date.now() - cache.at > CACHE_MS) {
      await refresh();
    }

    const category = String(req.query.category || "All");
    const q = String(req.query.q || "").toLowerCase().trim();
    const language = String(req.query.lang || "en").toLowerCase();

    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit || 60))
    );

    let items = cache.items;

    if (category !== "All") {
      items = items.filter(
        x => x.category.toLowerCase() === category.toLowerCase()
      );
    }

    if (q) {
      items = items.filter(x =>
        `${x.title} ${x.source} ${x.summary}`
          .toLowerCase()
          .includes(q)
      );
    }

    items = items.slice(0, limit);

    // Hindi translation
    if (language === "hi") {
      const translatedItems = [];

      for (const item of items) {
        translatedItems.push(await translateNewsItem(item));
      }

      items = translatedItems;
    }

    res.json({
      items,
      language,
      updatedAt: new Date(cache.at).toISOString(),
      total: items.length,
      sources: cache.sources
    });

  } catch (error) {
    console.error("News API error:", error);

    res.status(502).json({
      error: "News feeds could not be refreshed.",
      detail: error.message,
      items: []
    });
  }
});

app.post("/api/refresh", async (_req, res) => {
  try {
    await refresh();

    res.json({
      ok: true,
      updatedAt: new Date(cache.at).toISOString(),
      count: cache.items.length
    });

  } catch (error) {
    res.status(502).json({
      ok: false,
      error: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`NewsHub API listening on http://localhost:${PORT}`);
});
