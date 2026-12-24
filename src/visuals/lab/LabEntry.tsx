import { SkiaGate } from '../SkiaGate';

/** Loads the lab only when opened: on web, nothing may import Skia before Skia is ready. */
export function LabEntry() {
  return <SkiaGate title="Visual lab" load={() => import('./VisualLab')} />;
}
