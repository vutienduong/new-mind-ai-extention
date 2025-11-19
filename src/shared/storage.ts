import type { Settings, FeedItem, Article } from './types';

export const storage = {
  async get<T>(key: string, fallback?: T): Promise<T | undefined> {
    const result = await chrome.storage.local.get(key);
    return (result[key] as T) ?? fallback;
  },

  async set<T>(key: string, value: T): Promise<void> {
    await chrome.storage.local.set({ [key]: value });
  },

  async getSettings(): Promise<Settings> {
    const settings = await this.get<Settings>('settings', {
      defaultTone: 'neutral',
      defaultLang: '',
      showBiasBadge: true
    });
    return settings ?? {
      defaultTone: 'neutral',
      defaultLang: '',
      showBiasBadge: true
    };
  },

  async setSettings(settings: Partial<Settings>): Promise<void> {
    const current = await this.getSettings();
    await this.set('settings', { ...current, ...settings });
  },

  async getFeeds(): Promise<FeedItem[]> {
    const feeds = await this.get<FeedItem[]>('feeds', []);
    return feeds ?? [];
  },

  async setFeeds(feeds: FeedItem[]): Promise<void> {
    await this.set('feeds', feeds);
  },

  async getArticles(): Promise<Article[]> {
    const articles = await this.get<Article[]>('articles', []);
    return articles ?? [];
  },

  async setArticles(articles: Article[]): Promise<void> {
    await this.set('articles', articles);
  },

  async addArticles(newArticles: Article[]): Promise<void> {
    const existing = await this.getArticles();
    const existingGuids = new Set(existing.map(a => a.guid || a.link));

    // Filter out duplicates and add new articles
    const toAdd = newArticles.filter(article =>
      !existingGuids.has(article.guid || article.link)
    );

    if (toAdd.length > 0) {
      const updated = [...toAdd, ...existing].slice(0, 200); // Keep max 200 articles
      await this.setArticles(updated);
    }
  }
};
