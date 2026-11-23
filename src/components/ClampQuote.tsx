'use client';
import { useState, type ReactNode } from 'react';

/**
 * A verbatim quote in “…” followed by its source. Long quotes are cut to three lines with “展开”; the same long
 * post is often quoted under several bonds on one page, and in full it made the 阿戈尔 page 8,000px tall on a phone.
 * Short quotes render inline as before.
 */
export default function ClampQuote({ text, children, min = 110 }: { text: string; children?: ReactNode; min?: number }) {
  const [open, setOpen] = useState(false);
  if (text.length < min) return <>“{text}”{children}</>;
  return (
    <>
      <span className={open ? undefined : 'qclamp'}>“{text}”</span>{children}
      <button type="button" className="qmore" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? '收起' : '展开全文'}</button>
    </>
  );
}
