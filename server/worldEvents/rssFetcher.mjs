const DEFAULT_FEEDS = [
  {
    name: 'The Hacker News',
    url: 'https://feeds.feedburner.com/TheHackersNews',
  },
  {
    name: 'Hacker News',
    url: 'https://hnrss.org/frontpage',
  },
];

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(re);
  return match ? decodeXmlEntities(match[1]) : '';
}

/**
 * Parses standard RSS 2.0 <item> or Atom <entry> XML feeds without external dependencies.
 * @param {string} xml
 * @param {string} sourceName
 */
export function parseRssXml(xml, sourceName = 'Live Feed') {
  if (!xml || typeof xml !== 'string') return [];
  const items = [];
  const itemMatches = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];

  for (const rawBlock of itemMatches) {
    const title = extractTag(rawBlock, 'title');
    if (!title) continue;
    const pubDate =
      extractTag(rawBlock, 'pubDate') ||
      extractTag(rawBlock, 'published') ||
      extractTag(rawBlock, 'updated') ||
      new Date().toISOString();
    const linkMatch = rawBlock.match(/<link[^>]*href=["']([^"']+)["']/i);
    const link = extractTag(rawBlock, 'link') || (linkMatch ? linkMatch[1] : '');

    items.push({
      headline: title,
      source: sourceName,
      publishedAt: pubDate,
      link,
    });
    if (items.length >= 10) break;
  }

  return items;
}

/**
 * Fetches latest headlines from public tech/security RSS feeds with short timeout.
 * Gracefully returns [] if offline or blocked.
 */
export async function fetchLiveHeadlines(feeds = DEFAULT_FEEDS) {
  const collected = [];
  for (const feed of feeds) {
    try {
      const res = await fetch(feed.url, {
        headers: { 'User-Agent': 'ZeroDaySyndicate/1.0 (+https://hacker-deduction.toniclab.ai)' },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const xml = await res.text();
      const parsed = parseRssXml(xml, feed.name);
      collected.push(...parsed.slice(0, 4));
    } catch {
      // Offline / network-restricted environments seamlessly fall back to built-in scenarios
    }
  }
  return collected;
}
