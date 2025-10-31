import React, { useState, useEffect } from 'react';
import { storage } from '@/shared/storage';
import type { Settings, ToneOption, LanguageOption } from '@/shared/types';

const Options: React.FC = () => {
  const [settings, setSettings] = useState<Settings>({
    defaultTone: 'neutral',
    defaultLang: '',
    showBiasBadge: true
  });
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Load settings on mount
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const storedSettings = await storage.getSettings();
      setSettings(storedSettings);
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      await storage.setSettings(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  };

  const handleToneChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSettings({ ...settings, defaultTone: e.target.value as ToneOption });
  };

  const handleLangChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSettings({ ...settings, defaultLang: e.target.value as LanguageOption });
  };

  const handleBiasBadgeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSettings({ ...settings, showBiasBadge: e.target.checked });
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <div className="text-center">Loading...</div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">NewsMind Settings</h1>

      <div className="space-y-6">
        {/* Default Tone */}
        <div>
          <label className="block text-sm font-medium mb-2">
            Default Tone
          </label>
          <select
            value={settings.defaultTone}
            onChange={handleToneChange}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white"
          >
            <option value="neutral">Neutral</option>
            <option value="optimistic">Optimistic</option>
            <option value="humorous">Humorous</option>
          </select>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            The default tone for rewriting article headlines
          </p>
        </div>

        {/* Default Language */}
        <div>
          <label className="block text-sm font-medium mb-2">
            Default Language
          </label>
          <select
            value={settings.defaultLang}
            onChange={handleLangChange}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white"
          >
            <option value="">Auto (no translation)</option>
            <option value="vi">Vietnamese</option>
            <option value="en">English</option>
            <option value="ja">Japanese</option>
          </select>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            The default language for translating summaries
          </p>
        </div>

        {/* Show Bias Badge */}
        <div>
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={settings.showBiasBadge}
              onChange={handleBiasBadgeChange}
              className="mr-2 w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-sm font-medium">Show bias classification badge</span>
          </label>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 ml-6">
            Display stance and sensationalism indicators in summaries
          </p>
        </div>

        {/* Save Button */}
        <div className="pt-4">
          <button
            onClick={handleSave}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Save Settings
          </button>
          {saved && (
            <span className="ml-4 text-green-600 dark:text-green-400">
              Settings saved!
            </span>
          )}
        </div>
      </div>

      {/* Info Section */}
      <div className="mt-12 pt-6 border-t border-gray-200 dark:border-gray-700">
        <h2 className="text-xl font-semibold mb-4">About NewsMind</h2>
        <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
          <p>
            NewsMind uses Chrome's built-in AI APIs to provide privacy-first,
            on-device news summarization and analysis.
          </p>
          <p>
            <strong>Privacy:</strong> All AI processing happens on your device.
            No data leaves your browser.
          </p>
          <p>
            <strong>Requirements:</strong> Chrome 138+ with built-in AI APIs enabled.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Options;
