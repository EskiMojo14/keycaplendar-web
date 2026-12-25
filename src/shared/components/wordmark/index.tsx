import { useEffect, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "./copy";
import logoUrl from "./logo.webp";

const bem = BEMHelper("wordmark");

export function Wordmark() {
  const wordmarkRef = useRef<HTMLSpanElement>(null);
  const logoRef = useRef<HTMLImageElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [compact, setCompact] = useState(true);

  useEffect(() => {
    const wordmark = wordmarkRef.current;
    const logo = logoRef.current;
    const text = textRef.current;
    if (!wordmark || !logo || !text) return undefined;

    const updateCompact = () => {
      const gap = Number.parseFloat(getComputedStyle(wordmark).columnGap);
      const requiredWidth =
        logo.getBoundingClientRect().width + gap + text.getBoundingClientRect().width;
      setCompact(requiredWidth > wordmark.clientWidth);
    };
    const observer = new ResizeObserver(updateCompact);
    observer.observe(wordmark);
    observer.observe(logo);
    observer.observe(text);
    updateCompact();
    return () => observer.disconnect();
  }, []);

  return (
    <span {...bem()} ref={wordmarkRef} data-compact={compact || undefined}>
      <img {...bem("logo")} ref={logoRef} src={logoUrl} alt={copy.name} width={40} height={45} />
      <span {...bem("text")} ref={textRef} aria-hidden="true">
        {copy.name}
      </span>
    </span>
  );
}
