import React, { useState, useEffect } from 'react';
import { storage } from '@/shared/storage';
import type { FeedItem, Article } from '@/shared/types';

const Popup: React.FC = () => {
  const [feedUrl, setFeedUrl] = useState('');
  const [feeds, setFeeds] = useState<FeedItem[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Load feeds and articles on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [storedFeeds, storedArticles] = await Promise.all([
        storage.getFeeds(),
        storage.getArticles()
      ]);
      setFeeds(storedFeeds);
      setArticles(storedArticles);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddFeed = async () => {
    const url = feedUrl.trim();
    if (!url) return;

    // Check if feed already exists
    if (feeds.some((f) => f.url === url)) {
      alert('This feed is already in your list');
      return;
    }

    const newFeed: FeedItem = {
      url,
      title: url,
      addedAt: Date.now()
    };

    const updatedFeeds = [...feeds, newFeed];
    await storage.setFeeds(updatedFeeds);
    setFeeds(updatedFeeds);
    setFeedUrl('');
  };

  const handleRemoveFeed = async (index: number) => {
    const updatedFeeds = feeds.filter((_, i) => i !== index);
    await storage.setFeeds(updatedFeeds);
    setFeeds(updatedFeeds);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAddFeed();
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      // Send message to background to refresh feeds
      await chrome.runtime.sendMessage({ type: 'refresh-feeds' });
      // Reload articles after refresh
      const storedArticles = await storage.getArticles();
      setArticles(storedArticles);
    } catch (error) {
      console.error('Failed to refresh feeds:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleOpenArticle = (link: string) => {
    chrome.tabs.create({ url: link });
  };

  return (
    <div className="w-96 max-h-[600px] overflow-auto font-sans">
      {/* Header */}
      <div className="sticky top-0 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 p-4">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-bold">NewsMind</h1>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isRefreshing ? 'Refreshing...' : '🔄 Refresh'}
          </button>
        </div>

        <div>
          <input
            type="url"
            value={feedUrl}
            onChange={(e) => setFeedUrl(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Add RSS/Atom URL"
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white text-sm"
          />
          <button
            onClick={handleAddFeed}
            className="mt-2 w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          >
            Add Feed
          </button>
        </div>

        {/* Feed List */}
        {feeds.length > 0 && (
          <div className="mt-3 space-y-1">
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-400">Your Feeds:</p>
            {feeds.map((feed, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-1 text-xs"
              >
                <span className="flex-1 truncate" title={feed.url}>
                  {feed.title}
                </span>
                <button
                  onClick={() => handleRemoveFeed(index)}
                  className="ml-2 px-2 py-0.5 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Articles */}
      <div className="p-4">
        {isLoading ? (
          <div className="text-center text-gray-500 dark:text-gray-400 py-8">
            Loading...
          </div>
        ) : articles.length === 0 ? (
          <div className="text-center text-gray-500 dark:text-gray-400 py-8 text-sm">
            {feeds.length === 0 ? (
              <>
                <p className="mb-2">No feeds yet.</p>
                <p>Add an RSS or Atom feed URL above to get started.</p>
              </>
            ) : (
              <>
                <p className="mb-2">No articles yet.</p>
                <p>Click the Refresh button to fetch articles from your feeds.</p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">
              Latest Articles ({articles.length})
            </p>
            {articles.map((article, index) => (
              <div
                key={index}
                className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                onClick={() => handleOpenArticle(article.link)}
              >
                <h3 className="text-sm font-semibold mb-1 line-clamp-2">
                  {article.title}
                </h3>
                {article.description && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 mb-2 line-clamp-2">
                    {article.description.replace(/<[^>]*>/g, '')}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-500">
                  <span className="truncate flex-1" title={article.feedUrl}>
                    {new URL(article.feedUrl).hostname}
                  </span>
                  {article.pubDate && (
                    <span className="ml-2 whitespace-nowrap">
                      {new Date(article.pubDate).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="sticky bottom-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 p-3">
        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
          Visit any article and click the 📰 TL;DR button
        </p>
      </div>
    </div>
  );
};

export default Popup;
