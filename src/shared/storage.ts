import type { Settings, FeedItem } from './types';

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
  }
};
