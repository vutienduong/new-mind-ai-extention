import type { BiasClassification, ToneOption, LanguageOption, AISupport } from './types';

// Feature detection
export const checkAISupport = (): AISupport => ({
  summarizer: typeof self !== 'undefined' && 'Summarizer' in self,
  translator: typeof self !== 'undefined' && 'Translator' in self,
  prompt: typeof self !== 'undefined' && 'LanguageModel' in self,
  rewriter: typeof self !== 'undefined' && 'Rewriter' in self
});

// Summarizer API
export async function summarizeText(
  text: string,
  onProgress?: (status: string) => void
): Promise<string> {
  const support = checkAISupport();
  if (!support.summarizer) {
    throw new Error('Summarizer API unavailable on this device.');
  }

  // @ts-ignore - Chrome AI API types
  const availability = await self.Summarizer.availability();
  if (availability === 'unavailable') {
    throw new Error('Summarizer model unavailable.');
  }

  // @ts-ignore - Chrome AI API types
  const summarizer = await self.Summarizer.create({
    type: 'key-points',
    length: 'short',
    format: 'markdown',
    monitor: (m: any) =>
      m.addEventListener('downloadprogress', (e: any) => {
        if (onProgress) {
          onProgress(`Downloading model… ${e.loaded || ''}`);
        }
      })
  });

  const result = await summarizer.summarize(text, {
    context: 'Audience: general news readers; avoid sensationalism; be balanced.'
  });

  return result;
}

// Rewriter API (tone transformation)
export async function rewriteTone(text: string, tone: ToneOption): Promise<string> {
  const support = checkAISupport();
  if (!support.rewriter || tone === 'neutral') {
    return text;
  }

  try {
    // @ts-ignore - Chrome AI API types
    return await self.Rewriter.rewrite(text, { tone, format: 'headline' });
  } catch {
    return text;
  }
}

// Translator API
export async function translateText(text: string, targetLang: LanguageOption): Promise<string> {
  const support = checkAISupport();
  if (!support.translator || !targetLang) {
    return text;
  }

  try {
    // @ts-ignore - Chrome AI API types
    const translator = await self.Translator.create({
      sourceLanguage: 'auto',
      targetLanguage: targetLang
    });
    return await translator.translate(text);
  } catch {
    return text;
  }
}

// Prompt API (bias classification)
export async function classifyBias(text: string): Promise<BiasClassification> {
  const support = checkAISupport();
  if (!support.prompt) {
    return { stance: 'unknown', sensational: false };
  }

  try {
    // @ts-ignore - Chrome AI API types
    const lm = await self.LanguageModel.create();
    const schema = {
      type: 'object',
      properties: {
        stance: { enum: ['pro', 'neutral', 'con', 'unknown'] },
        sensational: { type: 'boolean' }
      },
      required: ['stance', 'sensational']
    };

    const prompt = `Classify stance and whether the language is sensational. Return JSON only.\nText: ${text.slice(0, 4000)}`;
    // @ts-ignore - Chrome AI API types
    const output = await lm.prompt(prompt, { responseConstraint: schema });

    return JSON.parse(output);
  } catch {
    return { stance: 'unknown', sensational: false };
  }
}

// Text utilities
export function clampText(text: string, maxLength: number = 40000): string {
  return (text || '').replace(/\s+/g, ' ').slice(0, maxLength);
}

export function getArticleText(): string {
  return clampText(document.body?.innerText || '');
}

// Markdown to HTML converter (lightweight)
export function mdToHtml(markdown: string): string {
  return markdown
    .split('\n')
    .map((line) => {
      if (/^\s*[-*•]/.test(line)) {
        return `<li>${line.replace(/^\s*[-*•]\s*/, '')}</li>`;
      }
      return `<p>${line}</p>`;
    })
    .join('')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
}
