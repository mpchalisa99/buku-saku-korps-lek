/**
 * Vercel Serverless Function: /api/news
 * Menarik feed Google News RSS publik berdasarkan kategori:
 *  - tniau  : "TNI AU OR Angkatan Udara"
 *  - tni    : "TNI OR Kementerian Pertahanan"
 *  - global : "perang dunia OR konflik militer OR pertahanan udara"
 *
 * Output JSON:
 * { items: [{ id, title, source, publishedAt, summary, url, category }], category, fetchedAt }
 */

const RSS_QUERIES = {
  tniau: {
    query: 'TNI AU OR Angkatan Udara',
    hl: 'id',
    gl: 'ID',
    ceid: 'ID:id',
  },
  tni: {
    query: 'TNI OR Kementerian Pertahanan',
    hl: 'id',
    gl: 'ID',
    ceid: 'ID:id',
  },
  global: {
    query: 'perang dunia OR konflik militer OR pertahanan udara',
    hl: 'id',
    gl: 'ID',
    ceid: 'ID:id',
  },
};

const MAX_ITEMS_PER_CATEGORY = 20;
const FETCH_TIMEOUT_MS = 8500;

function decodeXmlEntities(input) {
  if (!input) return '';
  return String(input)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function stripHtmlTags(raw) {
  const decoded = decodeXmlEntities(raw);
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeHttpUrl(rawUrl) {
  const candidate = decodeXmlEntities(rawUrl).trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function extractTag(block, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match ? match[1] : '';
}

function makeStableId(category, url, title) {
  const input = `${category}|${url}|${title}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `rss-${category}-${(hash >>> 0).toString(36)}`;
}

function parseRssXml(xmlText, category) {
  const items = [];
  const itemMatches = xmlText.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const rawItem of itemMatches) {
    if (items.length >= MAX_ITEMS_PER_CATEGORY) break;

    const rawTitle = stripHtmlTags(extractTag(rawItem, 'title'));
    const rawLink = extractTag(rawItem, 'link');
    const url = sanitizeHttpUrl(rawLink);
    if (!rawTitle || !url) continue;

    const rawSource = stripHtmlTags(extractTag(rawItem, 'source'));
    const rawPubDate = stripHtmlTags(extractTag(rawItem, 'pubDate'));
    const rawDescription = stripHtmlTags(extractTag(rawItem, 'description'));

    // Google News titles often append " - Source Name"; clean duplicate tail
    let cleanTitle = rawTitle;
    let source = rawSource;
    const dashIndex = rawTitle.lastIndexOf(' - ');
    if (dashIndex > 20 && (!source || rawTitle.slice(dashIndex + 3).toLowerCase() === source.toLowerCase())) {
      if (!source) source = rawTitle.slice(dashIndex + 3).trim();
      cleanTitle = rawTitle.slice(0, dashIndex).trim();
    }

    // Avoid repeating title/source inside summary
    let summary = rawDescription;
    if (summary.toLowerCase().startsWith(cleanTitle.toLowerCase())) {
      summary = summary.slice(cleanTitle.length).replace(/^[\s\-–—:]+/, '').trim();
    }
    if (source && summary.toLowerCase() === source.toLowerCase()) {
      summary = '';
    }
    if (summary.length > 280) {
      summary = `${summary.slice(0, 277).trim()}...`;
    }

    let publishedAt = new Date().toISOString();
    if (rawPubDate) {
      const parsedDate = Date.parse(rawPubDate);
      if (Number.isFinite(parsedDate)) {
        publishedAt = new Date(parsedDate).toISOString();
      }
    }

    items.push({
      id: makeStableId(category, url, cleanTitle),
      title: cleanTitle,
      source: source || 'Google News',
      publishedAt,
      summary,
      url,
      category,
    });
  }

  return items;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');

  if (req.method !== 'GET') {
    return res.status(405).json({
      items: [],
      error: 'Metode tidak diizinkan. Gunakan GET.',
    });
  }

  const rawCategory = String(req.query?.category || 'tniau').toLowerCase().trim();
  const category = Object.prototype.hasOwnProperty.call(RSS_QUERIES, rawCategory)
    ? rawCategory
    : 'tniau';
  const cfg = RSS_QUERIES[category];

  const rssUrl = new URL('https://news.google.com/rss/search');
  rssUrl.searchParams.set('q', cfg.query);
  rssUrl.searchParams.set('hl', cfg.hl);
  rssUrl.searchParams.set('gl', cfg.gl);
  rssUrl.searchParams.set('ceid', cfg.ceid);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(rssUrl.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': 'BukuAgendaLek/2.0 (RSS Reader)',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9',
      },
    });

    if (!response.ok) {
      return res.status(502).json({
        category,
        fetchedAt: new Date().toISOString(),
        items: [],
        error: 'Sumber berita sedang sibuk. Silakan coba muat ulang beberapa saat lagi.',
      });
    }

    const xml = await response.text();
    const items = parseRssXml(xml, category);

    return res.status(200).json({
      category,
      fetchedAt: new Date().toISOString(),
      items,
    });
  } catch {
    return res.status(504).json({
      category,
      fetchedAt: new Date().toISOString(),
      items: [],
      error: 'Tidak dapat terhubung ke layanan berita saat ini. Menampilkan berita tersimpan jika tersedia.',
    });
  } finally {
    clearTimeout(timeout);
  }
}
