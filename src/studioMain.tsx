import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StandaloneMobileStudioWindow } from './components/windows/StandaloneMobileStudioWindow';
import './lib/studioFontImports';

registerSW({
  immediate: true,
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <StandaloneMobileStudioWindow />
  </ErrorBoundary>
);
