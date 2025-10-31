// MV3 service worker (module)

// Install handler - set up alarms for feed refresh
chrome.runtime.onInstalled.addListener(() => {
  console.log('NewsMind extension installed');

  // Create periodic alarm for feed refresh (every 15 minutes)
  chrome.alarms.create('newsmind-refresh', { periodInMinutes: 15 });
});

// Alarm handler - fetch and update feeds
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'newsmind-refresh') return;

  console.log('Feed refresh triggered');

  // TODO: Fetch RSS feeds and update cache
  // This will be implemented with the offscreen document for IndexedDB access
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

  return true; // Keep channel open for async response
});
