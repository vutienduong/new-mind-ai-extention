// Placeholder for IndexedDB/Dexie if you want persistent caches beyond chrome.storage
// Listen for messages from background to read/write cache

console.log('NewsMind offscreen document loaded');

// Message handler for communication with background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Offscreen received message:', message);

  if (message?.type === 'ping-offscreen') {
    sendResponse({ ok: true });
    return true;
  }

  // TODO: Add handlers for IndexedDB operations
  // - Cache summaries
  // - Store feed data
  // - Manage offline content

  return true;
});
