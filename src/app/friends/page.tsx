'use client';
import { useEffect } from 'react';

// Deep link and OAuth return: keep any auth parameters and open the card on the map.
export default function Friends() {
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    q.set('friends', '1');
    location.replace(`/?${q}${location.hash}`);
  }, []);
  return null;
}
