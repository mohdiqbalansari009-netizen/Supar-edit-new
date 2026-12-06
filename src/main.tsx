import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    __SUPER_EDIT_MOUNTED__?: boolean;
  }
}

const rootEl = document.getElementById('root');

if (!rootEl) {
  throw new Error('Root container #root was not found in index.html.');
}

window.__SUPER_EDIT_MOUNTED__ = true;

createRoot(rootEl).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
