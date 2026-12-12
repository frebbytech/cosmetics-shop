'use client';

import React, { useEffect, useRef } from 'react';

type RevealAnimation = 'fadeInUp' | 'fadeInLeft' | 'fadeInRight' | 'fadeIn';

interface RevealProps extends React.HTMLAttributes<HTMLElement> {
  /** Original template animation name (WOW.js / animate.css) */
  animation?: RevealAnimation;
  /** Stagger delay in seconds, e.g. 0.3 (the original used .3s / .5s / .7s steps) */
  delay?: number;
  as?: React.ElementType;
}

/**
 * Scroll-triggered entrance, replacing the template's WOW.js.
 * Content stays visible without JS; it is only "armed" (hidden) once mounted
 * and the element is below the fold, so there is no flash or layout shift.
 */
export function Reveal({
  animation = 'fadeInUp',
  delay = 0,
  as: Tag = 'div',
  className = '',
  style,
  children,
  ...rest
}: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = el.getBoundingClientRect();
    // Arm only when below the fold; above-the-fold content animates immediately.
    el.dataset.armed = 'true';
    if (rect.top < window.innerHeight * 0.95) {
      el.dataset.revealed = 'true';
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            el.dataset.revealed = 'true';
            io.disconnect();
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      data-anim={animation}
      className={`reveal ${className}`}
      style={{ ...style, ['--reveal-delay' as string]: `${delay}s` }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
