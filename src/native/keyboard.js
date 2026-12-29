import * as RN from 'react-native';
import { useEffect, useState } from 'react';

/** Er skjermtastaturet oppe? Da skjules fanelinja, så skrivefeltet og forslagene får plassen. */
export function useKeyboard() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const K = RN.Keyboard; if (!K || !K.addListener) return undefined;
    const a = K.addListener('keyboardDidShow', () => setUp(true)), b = K.addListener('keyboardDidHide', () => setUp(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return up;
}
