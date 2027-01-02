'use client';
import { useEffect } from 'react';

// Keep the code across sign-in, then open the Friends card.
export default function Invite() {
  useEffect(() => {
    sessionStorage.setItem('mc-invite', location.pathname.split('/').pop() ?? '');
    location.replace('/?friends=1');
  }, []);
  return null;
}
