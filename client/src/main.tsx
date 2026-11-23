import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.tsx';

// Security: Immediately purge any legacy tokens and auth persistence from localStorage
try {
  localStorage.removeItem('novise_token');
  localStorage.removeItem('auth-storage');
  localStorage.removeItem('persist:auth');
} catch { }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
