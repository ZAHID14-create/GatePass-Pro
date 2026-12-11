import { useEffect, useState } from 'react';

export function useClock() {
  const [dateTimeText, setDateTimeText] = useState(() => formatNow());

  useEffect(() => {
    const timer = setInterval(() => {
      setDateTimeText(formatNow());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return dateTimeText;
}

function formatNow() {
  const now = new Date();
  const options = {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  };
  return now.toLocaleDateString('en-US', options);
}
