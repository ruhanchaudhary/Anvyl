import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** Long enough that the click which moved the focus lands before the layout changes. */
const WEB_CLOSE_DELAY_MS = 250;

/** True while the keyboard is up. Browsers don't say, so there it means a field has the focus. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const isField = (target: EventTarget | null) => target instanceof HTMLInputElement;
      const focus = (e: FocusEvent) => {
        // A button taking the focus still means the keyboard is closing.
        if (!isField(e.target)) return;
        clearTimeout(timer);
        setOpen(true);
      };
      const blur = () => {
        clearTimeout(timer);
        timer = setTimeout(() => setOpen(false), WEB_CLOSE_DELAY_MS);
      };
      document.addEventListener('focusin', focus);
      document.addEventListener('focusout', blur);
      return () => {
        clearTimeout(timer);
        document.removeEventListener('focusin', focus);
        document.removeEventListener('focusout', blur);
      };
    }
    // iPhones say before the keyboard moves; Android only after.
    const ios = Platform.OS === 'ios';
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return open;
}
