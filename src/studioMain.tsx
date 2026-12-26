import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StandaloneMobileStudioWindow } from './components/windows/StandaloneMobileStudioWindow';
import { hydrateUserFonts } from './lib/userFontLibrary';
import './lib/studioFontImports';

registerSW({
  immediate: true,
});

void hydrateUserFonts();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <StandaloneMobileStudioWindow />
  </ErrorBoundary>
);
