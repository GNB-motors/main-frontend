import { useEffect, useState } from 'react';

/**
 * The current time, re-read every `everyMs` so time down and loss so far tick
 * on screen. Nothing is written: the board works the live numbers out from
 * each episode's start and the truck's earning per day from the server.
 */
export default function useNow(everyMs = 60000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}
