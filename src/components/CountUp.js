import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { still } from '../native/motion';
import { Txt } from './ui';

const seen = new Set();
/**
 * Et tall som teller seg fram til ny verdi: første gang det vises i økten, og når det endrer seg (bytte av periode).
 * fmt lager teksten av tallet, så enheter og komma alltid er riktige underveis. id = hva tallet er.
 */
export default function CountUp({ value, fmt = String, id, style, w = 'x', children, ...rest }) {
  const from = useRef(id && !seen.has(id) && !still() ? 0 : value);
  const [shown, setShown] = useState(from.current);
  useEffect(() => {
    if (id) seen.add(id);
    const a0 = from.current;
    if (a0 === value) { setShown(value); return undefined; }
    if (still()) { from.current = value; setShown(value); return undefined; }
    const a = new Animated.Value(0);
    let last = null;
    const sub = a.addListener(({ value: t }) => { const v = Math.round(a0 + (value - a0) * t); from.current = v; if (v !== last) { last = v; setShown(v); } });
    Animated.timing(a, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(({ finished }) => { if (finished) { from.current = value; setShown(value); } });
    return () => { a.removeListener(sub); a.stopAnimation(); };
  }, [value]);
  return <Txt w={w} {...rest} accessibilityLabel={fmt(value)} style={[{ fontVariant: ['tabular-nums'] }, style]}>{fmt(shown)}{children}</Txt>;
}
