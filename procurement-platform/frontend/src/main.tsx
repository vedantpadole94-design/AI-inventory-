/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/main.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: React DOM Virtual DOM Entrypoint
 * WHY: Mounts the React 18 application into the HTML root element.
 * USED BY: index.html
 * ═══════════════════════════════════════════════════════════════════
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
