import React from 'react';
import ReactDOM from 'react-dom/client';
import './App.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { tryReloadForStaleChunk } from './utils/lazyWithRetry.js';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    if (tryReloadForStaleChunk(event?.payload || new Error('Failed to fetch dynamically imported module'))) {
      event.preventDefault();
    }
  });

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
