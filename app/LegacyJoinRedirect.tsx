'use client';

import { useEffect } from 'react';

// HTTP does not transmit a URL fragment. Preserve legacy outreach links client-side.
export default function LegacyJoinRedirect() {
  useEffect(() => {
    const redirect = () => {
      if (window.location.hash === '#join') window.location.replace('/join' + window.location.search);
    };
    redirect();
    window.addEventListener('hashchange', redirect);
    return () => window.removeEventListener('hashchange', redirect);
  }, []);
  return null;
}
