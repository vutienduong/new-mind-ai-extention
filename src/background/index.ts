// MV3 service worker (module)
import { storage } from '../shared/storage';
import type { Article, FeedItem } from '../shared/types';

// Install handler - set up alarms for feed refresh
chrome.runtime.onInstalled.addListener(() => {
  console.log('NewsMind extension installed');

  // Create periodic alarm for feed refresh (every 15 minutes)
  chrome.alarms.create('newsmind-refresh', { periodInMinutes: 15 });
});

// Parse RSS/Atom feed XML
function parseFeed(xmlText: string, feedUrl: string): Article[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');

  // Check for parsing errors
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    console.error('Feed parsing error:', parseError.textContent);
    return [];
  }

  const articles: Article[] = [];

  // Try RSS format first
  const rssItems = doc.querySelectorAll('item');
  if (rssItems.length > 0) {
    rssItems.forEach(item => {
      const title = item.querySelector('title')?.textContent || 'No title';
      const link = item.querySelector('link')?.textContent || '';
      const description = item.querySelector('description')?.textContent || '';
      const pubDate = item.querySelector('pubDate')?.textContent || '';
      const guid = item.querySelector('guid')?.textContent || '';

      if (link) {
        articles.push({
          title,
          link,
          description,
          pubDate,
          feedUrl,
          guid: guid || link
        });
      }
    });
    return articles;
  }

  // Try Atom format
  const atomEntries = doc.querySelectorAll('entry');
  if (atomEntries.length > 0) {
    atomEntries.forEach(entry => {
      const title = entry.querySelector('title')?.textContent || 'No title';
      const linkEl = entry.querySelector('link[href]');
      const link = linkEl?.getAttribute('href') || '';
      const summary = entry.querySelector('summary')?.textContent || '';
      const updated = entry.querySelector('updated')?.textContent || '';
      const id = entry.querySelector('id')?.textContent || '';

      if (link) {
        articles.push({
          title,
          link,
          description: summary,
          pubDate: updated,
          feedUrl,
          guid: id || link
        });
      }
    });
  }

  return articles;
}

// Fetch a single feed
async function fetchFeed(feedItem: FeedItem): Promise<Article[]> {
  try {
    console.log(`Fetching feed: ${feedItem.url}`);
    const response = await fetch(feedItem.url, {
      headers: {
        'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml'
      }
    });

    if (!response.ok) {
      console.error(`Failed to fetch ${feedItem.url}: ${response.status}`);
      return [];
    }

    const xmlText = await response.text();
    const articles = parseFeed(xmlText, feedItem.url);

    console.log(`Fetched ${articles.length} articles from ${feedItem.url}`);
    return articles;
  } catch (error) {
    console.error(`Error fetching feed ${feedItem.url}:`, error);
    return [];
  }
}

// Fetch all feeds
async function fetchAllFeeds(): Promise<void> {
  const feeds = await storage.getFeeds();

  if (feeds.length === 0) {
    console.log('No feeds to fetch');
    return;
  }

  console.log(`Fetching ${feeds.length} feeds...`);

  // Fetch all feeds in parallel
  const results = await Promise.all(feeds.map(feed => fetchFeed(feed)));

  // Flatten and store articles
  const allArticles = results.flat();

  if (allArticles.length > 0) {
    await storage.addArticles(allArticles);
    console.log(`Successfully added ${allArticles.length} new articles`);
  }
}

// Alarm handler - fetch and update feeds
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'newsmind-refresh') return;

  console.log('Feed refresh triggered');
  await fetchAllFeeds();
});

// Offscreen document helper
export async function ensureOffscreen(): Promise<boolean> {
  if (!chrome.offscreen) return false;

  const exists = await chrome.offscreen.hasDocument?.();
  if (exists) return true;

  try {
    await chrome.offscreen.createDocument({
      url: 'src/offscreen/index.html',
      reasons: ['BLOBS' as chrome.offscreen.Reason],
      justification: 'Potential IndexedDB caching for summaries and feeds.'
    });
    return true;
  } catch (error) {
    console.error('Failed to create offscreen document:', error);
    return false;
  }
}

// Message handling (for future communication with content scripts/popup)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message);

  // Handle different message types
  if (message.type === 'ping') {
    sendResponse({ success: true, message: 'pong' });
  }

  // Manual feed refresh
  if (message.type === 'refresh-feeds') {
    fetchAllFeeds()
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep channel open for async response
  }

  return true; // Keep channel open for async response
});
