import { useCallback, useRef, type ComponentRef } from 'react';
import type { ScrollView } from 'react-native';

/** A ref for a ScrollView, and a function that scrolls it to the top. */
export function useScrollTop() {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const toTop = useCallback(() => ref.current?.scrollTo({ y: 0, animated: true }), []);
  return [ref, toTop] as const;
}
