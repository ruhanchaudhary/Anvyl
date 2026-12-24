import { Redirect } from 'expo-router';

/**
 * Development-only lab for the body map and the burning anvil. Not a tab; open it at
 * /dev/visual-lab or from the gallery. In a production build it redirects to the app.
 */
export default function VisualLabRoute() {
  if (Lab === null) return <Redirect href="/" />;
  return <Lab />;
}

// Required only in development, so the lab, the artwork and Skia's web files stay out of
// production bundles.
const Lab = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('../../src/visuals/lab/LabEntry') as typeof import('../../src/visuals/lab/LabEntry'))
      .LabEntry
  : null;
