import React, { useState, useEffect } from 'react';
import type { BiasClassification, ToneOption, LanguageOption, Settings } from '@/shared/types';
import { storage } from '@/shared/storage';
import {
  summarizeText,
  rewriteTone,
  translateText,
  classifyBias,
  getArticleText,
  mdToHtml
} from '@/shared/ai';

const NewsMindPanel: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState('Ready');
  const [output, setOutput] = useState('');
  const [tone, setTone] = useState<ToneOption>('neutral');
  const [lang, setLang] = useState<LanguageOption>('');
  const [isLoading, setIsLoading] = useState(false);
  const [settings, setSettings] = useState<Settings>({
    defaultTone: 'neutral',
    defaultLang: '',
    showBiasBadge: true
  });

  // Load settings on mount
  useEffect(() => {
    const loadSettings = async () => {
      const storedSettings = await storage.getSettings();
      setSettings(storedSettings);
      setTone(storedSettings.defaultTone);
      setLang(storedSettings.defaultLang);
    };
    loadSettings();
  }, []);

  const handleSummarize = async () => {
    setIsOpen(true);
    setIsLoading(true);
    setStatus('Summarizing…');
    setOutput('');

    try {
      const articleText = getArticleText();

      // Get summary
      const summary = await summarizeText(articleText, (progress: string) => {
        setStatus(progress);
      });

      // Get bias classification
      const bias: BiasClassification = await classifyBias(articleText);

      // Process title with tone
      let title = document.title || '';
      if (tone && tone !== 'neutral') {
        title = await rewriteTone(title, tone);
      }

      // Translate if needed
      const finalSummary = await translateText(summary, lang);

      // Render output with bias badge (if enabled)
      const biasChip = settings.showBiasBadge
        ? `<span class="inline-block text-xs bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-full px-2 py-1 mr-2 border border-gray-200 dark:border-gray-700">${bias.stance || 'neutral'}${bias.sensational ? ' • sensational' : ''}</span>`
        : '';

      setStatus('Done');
      setOutput(`<h3 class="text-base font-semibold my-2">${biasChip}${title}</h3>${mdToHtml(finalSummary)}`);
    } catch (error) {
      setStatus('Error');
      setOutput(`<p class="text-red-600 dark:text-red-400">${error instanceof Error ? error.message : String(error)}</p>`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-4 z-[2147483647] font-sans">
      {/* Floating Action Button */}
      <button
        onClick={handleSummarize}
        disabled={isLoading}
        className="bg-gray-900 dark:bg-gray-800 text-white border-0 px-4 py-2 rounded-full shadow-lg hover:brightness-110 cursor-pointer font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
        title="NewsMind TL;DR"
      >
        📰 TL;DR
      </button>

      {/* Panel */}
      {isOpen && (
        <div className="fixed right-4 bottom-[66px] w-[min(520px,90vw)] max-h-[70vh] overflow-auto bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800">
          {/* Header */}
          <div className="flex justify-between items-center p-3 border-b border-gray-200 dark:border-gray-800 sticky top-0 bg-white dark:bg-gray-900 rounded-t-2xl">
            <span className="font-bold">NewsMind</span>
            <div className="flex items-center gap-2">
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as ToneOption)}
                className="text-sm bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded px-2 py-1"
                disabled={isLoading}
              >
                <option value="neutral">Neutral</option>
                <option value="optimistic">Optimistic</option>
                <option value="humorous">Humorous</option>
              </select>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as LanguageOption)}
                className="text-sm bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded px-2 py-1"
                disabled={isLoading}
              >
                <option value="">Lang: auto</option>
                <option value="vi">Vietnamese</option>
                <option value="en">English</option>
                <option value="ja">Japanese</option>
              </select>
              <button
                onClick={() => setIsOpen(false)}
                className="bg-transparent border-0 text-lg cursor-pointer hover:opacity-70"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-3">
            <div className="text-xs text-gray-600 dark:text-gray-400 mb-2">
              {status}
            </div>
            <div
              className="leading-relaxed prose prose-sm dark:prose-invert max-w-none"
              dangerouslySetInnerHTML={{ __html: output }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default NewsMindPanel;
