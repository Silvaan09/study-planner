import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { UiProvider } from './ui';
import { applyInitialTheme } from './theme';
import { applyInitialBarStyle } from './barStyle';
import './styles.css';

applyInitialTheme();
applyInitialBarStyle();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UiProvider>
      <App />
    </UiProvider>
  </StrictMode>,
);
