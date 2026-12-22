import React, { useEffect, useState } from 'react';
import { registerRootComponent } from 'expo';
import { hydrateStorage } from './src/services/storage';

// Saved settings load first; the app (and its themed styles) is only required
// after that, so every module can read them synchronously.
function Root() {
  const [App, setApp] = useState(null);
  useEffect(() => {
    hydrateStorage().finally(() => setApp(() => require('./App').default));
  }, []);
  return App ? React.createElement(App) : null;
}

registerRootComponent(Root);
