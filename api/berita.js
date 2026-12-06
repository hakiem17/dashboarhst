// GET /api/berita  ->  pemantauan berita otomatis Kabupaten Hulu Sungai Tengah (permanen & gratis)
// Menggabungkan sumber resmi publik dengan thumbnail asli:
//   1. ANTARA News Kalsel — Rubrik Hulu Sungai Tengah (gratis permanen, gambar HD 800x533)
//   2. Bing News RSS — Media Lokal HST & Barabai (gratis permanen, gambar thumbnail asli)
//   3. Instagram @kominfo_hst (opsional bila INSTAGRAM_FEED_URL / INSTAGRAM_ACCESS_TOKEN masih aktif)
import { getSession, noStore } from './_lib/auth.js';

const ANTARA_HST_RSS = 'https://kalsel.antaranews.com/rss/hulu-sungai-tengah.xml';
const BING_NEWS_URLS = [
  'https://www.bing.com/news/search?q=Barabai+%22Hulu+Sungai+Tengah%22&format=rss&mkt=id-ID',
  'https://www.bing.com/news/search?q=%22Hulu+Sungai+Tengah%22&format=rss&mkt=id-ID',
];
const DEFAULT_IG_USERNAME = 'kominfo_hst';
const CACHE_TTL_MS = 3 * 60 * 1000;
const FETCH_TIMEOUT_MS = 9000;
const BROWSER_UA = 'Mozilla/5.0 (compatible; DashboardHST/1.0; +https://hstkab.go.id)';

let cache = { fetchedAt: 0, payload: null };

function decodeHtml(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&#8216;|&#8217;/g, "'")
    .replace(/&#8220;|&#8221;/g, '"');
}

function stripTags(html) {
  return decodeHtml(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function getTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeHtml(m[1]).trim() : '';
}

function toIsoDate(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function cleanHeadline(text) {
  const first = String(text || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).find(Boolean) || '';
  return first.replace(/^\*+(.+?)\*+$/, '$1').trim();
}

// 1. ANTARA News Kalsel — Rubrik Hulu Sungai Tengah
async function fetchAntaraHst() {
  const res = await fetch(ANTARA_HST_RSS, {
    headers: { 'User-Agent': BROWSER_UA },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Antara HTTP ${res.status}`);
  const xml = await res.text();
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  return blocks.slice(0, 20).map((block) => {
    const title = stripTags(getTag(block, 'title'));
    const link = getTag(block, 'link');
    const pubDate = toIsoDate(getTag(block, 'pubDate'));
    const rawDesc = getTag(block, 'description');
    const rawImg = rawDesc.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] || '';
    const fallbackThumb = decodeHtml(rawImg);
    // Tingkatkan resolusi thumbnail Antara dari 255x170 ke 800x533 HD
    const hdThumb = fallbackThumb ? fallbackThumb.replace('/255x170/', '/800x533/') : '';
    const summary = stripTags(rawDesc);

    return {
      id: `antara-${link || title}`,
      title,
      summary,
      caption: summary,
      thumbnailUrl: hdThumb || fallbackThumb,
      fallbackThumbUrl: fallbackThumb,
      mediaUrl: hdThumb || fallbackThumb,
      mediaType: 'IMAGE',
      permalink: link,
      timestamp: pubDate,
      sourceName: 'ANTARA Kalsel',
      sourceType: 'antara',
      username: 'ANTARA Kalsel',
    };
  });
}

// 2. Bing News RSS — Media Lokal HST & Barabai (menyertakan <News:Image> asli)
async function fetchBingNewsHst() {
  const results = await Promise.allSettled(
    BING_NEWS_URLS.map(async (u) => {
      const res = await fetch(u, {
        headers: { 'User-Agent': BROWSER_UA },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`Bing HTTP ${res.status}`);
      return res.text();
    })
  );

  const items = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const blocks = r.value.match(/<item\b[\s\S]*?<\/item>/gi) || [];
    for (const block of blocks) {
      const title = stripTags(getTag(block, 'title'));
      const rawLink = getTag(block, 'link');
      let permalink = rawLink;
      try {
        const parsed = new URL(rawLink);
        const realUrl = parsed.searchParams.get('url');
        if (realUrl && /^https?:\/\//i.test(realUrl)) permalink = realUrl;
      } catch {
        // pakai rawLink
      }

      const sourceName = stripTags(getTag(block, 'News:Source')) || 'Media Lokal HST';
      const rawImg = getTag(block, 'News:Image');
      let thumb = rawImg ? rawImg.replace(/^http:\/\//i, 'https://') : '';
      const fallbackThumb = thumb;
      if (thumb && thumb.includes('bing.com/th')) {
        // Minta ukuran thumbnail tajam 640x420 dari Bing CDN
        const sep = thumb.includes('?') ? '&' : '?';
        thumb = `${thumb}${sep}w=640&h=420&c=7&rs=1`;
      }

      const summary = stripTags(getTag(block, 'description'));
      const pubDate = toIsoDate(getTag(block, 'pubDate'));

      items.push({
        id: `media-${permalink || title}`,
        title,
        summary,
        caption: summary,
        thumbnailUrl: thumb,
        fallbackThumbUrl: fallbackThumb,
        mediaUrl: thumb,
        mediaType: 'IMAGE',
        permalink,
        timestamp: pubDate,
        sourceName,
        sourceType: 'media',
        username: sourceName,
      });
    }
  }
  return items;
}

// 3. Instagram @kominfo_hst (opsional, gagal diam-diam bila expired/tidak dikonfigurasi)
async function fetchOptionalInstagram(forceRefresh) {
  const username = (process.env.INSTAGRAM_USERNAME || DEFAULT_IG_USERNAME).replace(/^@/, '').trim();
  const feedUrl = (process.env.INSTAGRAM_FEED_URL || '').trim();
  const token = (process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
  const userId = (process.env.INSTAGRAM_USER_ID || '').trim();

  if (!feedUrl && !token) return [];

  if (token) {
    const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,username';
    const base = userId
      ? `https://graph.facebook.com/v21.0/${encodeURIComponent(userId)}/media`
      : 'https://graph.instagram.com/me/media';
    const res = await fetch(`${base}?fields=${fields}&limit=10&access_token=${encodeURIComponent(token)}`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.data || []).map((it) => {
      const caption = String(it.caption || '').trim();
      const thumb = it.thumbnail_url || it.media_url || '';
      return {
        id: `ig-${it.id}`,
        title: cleanHeadline(caption) || `Postingan @${username}`,
        summary: caption,
        caption,
        thumbnailUrl: thumb,
        fallbackThumbUrl: thumb,
        mediaUrl: it.media_url || thumb,
        mediaType: String(it.media_type || 'IMAGE').toUpperCase(),
        permalink: it.permalink || `https://www.instagram.com/${username}/`,
        timestamp: toIsoDate(it.timestamp),
        sourceName: `@${username}`,
        sourceType: 'instagram',
        username: `@${username}`,
      };
    });
  }

  let parsed = new URL(feedUrl);
  const rssPreview = parsed.hostname === 'rss.app' && parsed.pathname.match(/^\/r\/feed\/([A-Za-z0-9_-]+)/);
  if (rssPreview) parsed = new URL(`https://rss.app/feeds/v1.1/${rssPreview[1]}.json`);
  if (parsed.hostname === 'rss.app') {
    parsed.searchParams.set('_t', String(forceRefresh ? Date.now() : Math.floor(Date.now() / CACHE_TTL_MS)));
  }

  const res = await fetch(parsed.toString(), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) return [];
  const data = await res.json();
  const list = Array.isArray(data) ? data : data.items || data.posts || data.data || [];
  return list.slice(0, 10).map((it) => {
    const caption = String(it.content_text || it.caption || it.title || '').trim();
    const thumb = it.thumbnail_url || it.thumbnailUrl || it.image || it.attachments?.[0]?.url || '';
    const permalink = it.permalink || it.url || `https://www.instagram.com/${username}/`;
    return {
      id: `ig-${it.id || permalink}`,
      title: cleanHeadline(caption) || `Postingan @${username}`,
      summary: caption,
      caption,
      thumbnailUrl: thumb,
      fallbackThumbUrl: thumb,
      mediaUrl: it.media_url || thumb,
      mediaType: /\/reel\//i.test(permalink) ? 'VIDEO' : 'IMAGE',
      permalink,
      timestamp: toIsoDate(it.date_published || it.timestamp),
      sourceName: `@${username}`,
      sourceType: 'instagram',
      username: `@${username}`,
    };
  });
}

function dedupeAndSort(allItems) {
  const seen = new Set();
  const unique = [];
  for (const item of allItems) {
    if (!item.title) continue;
    const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique.sort((a, b) => {
    const ta = a.timestamp ? Date.parse(a.timestamp) : 0;
    const tb = b.timestamp ? Date.parse(b.timestamp) : 0;
    return tb - ta;
  });
}

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' });

  const urlObj = new URL(req.url || '/api/berita', 'http://localhost');
  const forceRefresh = urlObj.searchParams.get('refresh') === '1';

  if (!forceRefresh && cache.payload && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return res.status(200).json({ ...cache.payload, cached: true });
  }

  const [antaraRes, bingRes, igRes] = await Promise.allSettled([
    fetchAntaraHst(),
    fetchBingNewsHst(),
    fetchOptionalInstagram(forceRefresh),
  ]);

  const antara = antaraRes.status === 'fulfilled' ? antaraRes.value : [];
  const media = bingRes.status === 'fulfilled' ? bingRes.value : [];
  const instagram = igRes.status === 'fulfilled' ? igRes.value : [];

  const items = dedupeAndSort([...antara, ...media, ...instagram]);
  const igUsername = (process.env.INSTAGRAM_USERNAME || DEFAULT_IG_USERNAME).replace(/^@/, '').trim();

  const payload = {
    fetchedAt: new Date().toISOString(),
    username: igUsername,
    profileUrl: `https://www.instagram.com/${igUsername}/`,
    sources: {
      antara: antara.length,
      media: media.length,
      instagram: instagram.length,
    },
    items,
  };

  if (items.length > 0) {
    cache = { fetchedAt: Date.now(), payload };
  }

  return res.status(200).json(payload);
}
