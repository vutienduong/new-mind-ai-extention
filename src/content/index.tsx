import React from 'react';
import { createRoot } from 'react-dom/client';
import NewsMindPanel from './NewsMindPanel';
import '@/styles/global.css';

// Create a root element for the React component
const init = () => {
  // Create root container
  const rootId = 'newsmind-root';

  // Check if already injected
  if (document.getElementById(rootId)) {
    return;
  }

  const root = document.createElement('div');
  root.id = rootId;
  document.documentElement.appendChild(root);

  // Mount React component
  const reactRoot = createRoot(root);
  reactRoot.render(
    <React.StrictMode>
      <NewsMindPanel />
    </React.StrictMode>
  );
};

// Wait for DOM to be ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
