import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(val => {
        if (active) setReduced(Boolean(val));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', val => {
      setReduced(Boolean(val));
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
