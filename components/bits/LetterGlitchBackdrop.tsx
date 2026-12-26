'use client';

import { useEffect, useState } from 'react';
import LetterGlitch from './LetterGlitch';

export function LetterGlitchBackdrop() {
  const [lightTheme, setLightTheme] = useState(false);

  useEffect(() => {
    function syncTheme() {
      const mode = document.documentElement.dataset.theme;
      const dark =
        mode === 'dark' ||
        (mode !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      setLightTheme(!dark);
    }
    syncTheme();
    const obs = new MutationObserver(syncTheme);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener?.('change', syncTheme);
    return () => {
      obs.disconnect();
      mq.removeEventListener?.('change', syncTheme);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none"
      style={{ opacity: 0.36 }}
      aria-hidden="true"
    >
      <LetterGlitch
        glitchColors={lightTheme ? ['#18181b', '#0f9f6e'] : ['#ffffff', '#61dca3']}
        glitchAmount={0.5}
        speed={1}
        flow={0.5}
        clickEffect="tear"
        baseColor={lightTheme ? '#18181b' : '#ffffff'}
        fontSize={14}
        spacing={0.6}
        density={0.9}
        baseOpacity={0.22}
        smooth
        edgeFade={0}
        centerFade={0}
        interactive
        cursorRadius={140}
        intro
        lightMode={lightTheme}
      />
    </div>
  );
}
