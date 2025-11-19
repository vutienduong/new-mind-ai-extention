export interface BiasClassification {
  stance: 'pro' | 'neutral' | 'con' | 'unknown';
  sensational: boolean;
  triggers?: string[];
}

export interface SummaryResult {
  summary: string;
  title: string;
  bias: BiasClassification;
}

export interface AISupport {
  summarizer: boolean;
  translator: boolean;
  prompt: boolean;
  rewriter: boolean;
}

export type ToneOption = 'neutral' | 'optimistic' | 'humorous';
export type LanguageOption = '' | 'vi' | 'en' | 'ja';

export interface FeedItem {
  url: string;
  title: string;
  addedAt: number;
}

export interface Settings {
  defaultTone: ToneOption;
  defaultLang: LanguageOption;
  showBiasBadge: boolean;
}

export interface Article {
  title: string;
  link: string;
  description?: string;
  pubDate?: string;
  feedUrl: string;
  guid?: string;
}
