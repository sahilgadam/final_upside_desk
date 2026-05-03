import React, { useEffect, useState } from 'react';

const TypewriterText = ({ text = '', speed = 40, className }) => {
  const [shown, setShown] = useState('');
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    setShown('');
    setShowCursor(true);
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(id);
        const t = setTimeout(() => setShowCursor(false), 1500);
        return () => clearTimeout(t);
      }
    }, speed);
    return () => clearInterval(id);
  }, [text, speed]);

  return (
    <span className={className}>
      {shown}
      {showCursor && <span className="vd-typewriter-cursor" aria-hidden>&nbsp;</span>}
    </span>
  );
};

export default TypewriterText;
