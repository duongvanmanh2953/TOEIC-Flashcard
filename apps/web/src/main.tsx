import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const CHUNK_RELOAD_KEY = 'vocabflow:chunk-reload-attempted';

try {
  if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
    window.setTimeout(() => sessionStorage.removeItem(CHUNK_RELOAD_KEY), 15_000);
  }
} catch {
  // Storage can be unavailable in restricted browsing modes.
}

// A tab left open across a deployment can request a hashed chunk that the new
// release no longer contains. Reload once so it picks up the current index.html.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();

  try {
    if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) return;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
    window.location.reload();
  } catch {
    // Storage can be unavailable in restricted browsing modes; the import
    // error will then surface normally rather than risking a reload loop.
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
