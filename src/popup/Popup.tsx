import React, { useState, useEffect } from 'react';
import { storage } from '@/shared/storage';
import type { FeedItem } from '@/shared/types';

const Popup: React.FC = () => {
  const [feedUrl, setFeedUrl] = useState('');
  const [feeds, setFeeds] = useState<FeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load feeds on mount
  useEffect(() => {
    loadFeeds();
  }, []);

  const loadFeeds = async () => {
    try {
      const storedFeeds = await storage.getFeeds();
      setFeeds(storedFeeds);
    } catch (error) {
      console.error('Failed to load feeds:', error);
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

  return (
    <div className="w-80 p-4 font-sans">
      <h1 className="text-lg font-bold mb-3">NewsMind</h1>

      <div className="mb-4">
        <input
          type="url"
          value={feedUrl}
          onChange={(e) => setFeedUrl(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Add RSS/Atom URL"
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white"
        />
        <button
          onClick={handleAddFeed}
          className="mt-2 w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Add Feed
        </button>
      </div>

      <div className="space-y-2">
        {isLoading ? (
          <div className="text-center text-gray-500 dark:text-gray-400 py-4">
            Loading feeds...
          </div>
        ) : feeds.length === 0 ? (
          <div className="text-center text-gray-500 dark:text-gray-400 py-4 text-sm">
            No feeds yet. Add an RSS or Atom feed URL above to get started.
          </div>
        ) : (
          feeds.map((feed, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-2 border-b border-gray-200 dark:border-gray-700"
            >
              <span className="text-sm flex-1 truncate" title={feed.url}>
                {feed.title}
              </span>
              <button
                onClick={() => handleRemoveFeed(index)}
                className="ml-2 px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
          Visit any article and click the 📰 TL;DR button
        </p>
      </div>
    </div>
  );
};

export default Popup;
