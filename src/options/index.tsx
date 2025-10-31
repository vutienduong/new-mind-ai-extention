import React from 'react';
import { createRoot } from 'react-dom/client';
import Options from './Options';
import '@/styles/global.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <Options />
    </React.StrictMode>
  );
}
