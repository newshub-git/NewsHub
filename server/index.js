
import express from "express";
import cors from "cors";
import Parser from "rss-parser";
import feeds from "./feeds.json" with { type: "json" };

const app = express();

const parser = new Parser({
  timeout: 12000,
  headers: {
    "User-Agent": "NewsHubAggregator/1.0 (RSS reader)"
  },
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["content:encoded", "contentEncoded"],
      ["enclosure", "rssEnclosure", { keepArray: true }]
    ]
  }
});

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const CACHE_MS = Number(process.env.CACHE_MS || 5 * 60 * 1000);

let cache = { at: 0, items: [], sources: [] };

function cleanText(value = "") {
  return String(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

// Extract image from RSS news item
function extractImage(item) {
  const candidates = [];

  // RSS enclosure
  const enclosures = [
    item.enclosure,
    item.rssEnclosure
  ].flat().filter(Boolean);

  for (const enclosure of enclosures) {
    if (enclosure.url) candidates.push(enclosure.url);
    if (enclosure.$?.url) candidates.push(enclosure.$.url);
  }

  // RSS media:content
  const mediaContent = [
    item.mediaContent
  ].flat().filter(Boolean);

  for (const media of mediaContent) {
    if (media?.$.url) candidates.push(media.$.url);
    if (media?.url) candidates.push(media.url);
  }

  // RSS media:thumbnail
  const thumbnails = [
    item.mediaThumbnail
  ].flat().filter(Boolean);

  for (const thumb of thumbnails) {
    if (thumb?.$.url) candidates.push(thumb.$.url);
    if (thumb?.url) candidates.push(thumb.url);
  }

  // RSS image field
  if (item.image?.url) {
    candidates.push(item.image.url);
  }

  // HTML content or description
  const html =
    item.contentEncoded ||
    item.content ||
    item.description ||
    item.summary ||
    "";

  if (typeof html === "string") {
    const match = html.match(
      /<img[^>]+src=["']([^"']+)["']/i
    );

    if (match?.[1]) {
      candidates.push(match[1]);
    }
  }

  // Return first valid image URL
  for (const candidate of candidates) {
    try {
      const imageUrl = new URL(candidate, item.link);

      if (
        imageUrl.protocol === "https:" ||
        imageUrl.protocol === "http:"
      ) {
        return imageUrl.href;
      }
    } catch {
      continue;
    }
  }

  return null;
}

function normalize(item, feed) {
  const url = item.link || item.guid || "";
  const title = cleanText(item.title || "");
  const date = item.isoDate || item.pubDate || null;

  if (!title || !url) return null;

  const summary = cleanText(
    item.contentSnippet ||
    item.summary ||
    item.description ||
    ""
  ).slice(0, 240);

  return {
    id: url,
    image: extractImage(item),
    title,
    url,
    source: feed.name,
    category: feed.category || "Latest",
    country: feed.country || "International",
    publishedAt:
      date && !Number.isNaN(Date.parse(date))
        ? new Date(date).toISOString()
        : null,
    summary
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
    sources: feeds.map((feed, index) => ({
      name: feed.name,
      category: feed.category,
      ok: settled[index].status === "fulfilled"
    }))
  };

  return cache;
}

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "NewsHub API",
    language: "English"
  });
});

// News sources
app.get("/api/sources", async (_req, res) => {
  try {
    if (!cache.at || Date.now() - cache.at > CACHE_MS) {
      await refresh();
    }

    res.json(cache.sources);
  } catch (error) {
    console.error("Sources API error:", error);

    res.status(502).json({
      error: "Could not load news sources."
    });
  }
});

// News API
app.get("/api/news", async (req, res) => {
  try {
    if (!cache.at || Date.now() - cache.at > CACHE_MS) {
      await refresh();
    }

    const category = String(req.query.category || "All");
    const q = String(req.query.q || "").toLowerCase().trim();

    const requestedLimit = Number(req.query.limit || 60);
    const limit = Math.min(
      100,
      Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 60)
    );

    let items = cache.items;

    if (category !== "All") {
      items = items.filter(
        item =>
          item.category.toLowerCase() === category.toLowerCase()
      );
    }

    if (q) {
      items = items.filter(item =>
        `${item.title} ${item.source} ${item.summary}`
          .toLowerCase()
          .includes(q)
      );
    }

    items = items.slice(0, limit);

    res.json({
      items,
      language: "en",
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

// Manual refresh
app.post("/api/refresh", async (_req, res) => {
  try {
    await refresh();

    res.json({
      ok: true,
      updatedAt: new Date(cache.at).toISOString(),
      count: cache.items.length
    });

  } catch (error) {
    console.error("Refresh API error:", error);

    res.status(502).json({
      ok: false,
      error: error.message
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(
    `NewsHub API listening on http://localhost:${PORT}`
  );
});
