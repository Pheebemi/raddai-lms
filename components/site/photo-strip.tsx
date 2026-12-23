'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface StripPhoto {
  src: string;
  caption: string;
}

/** A sideways row of photos: swipe, use the arrow keys, or the two buttons. */
export function PhotoStrip({ photos, label }: { photos: StripPhoto[]; label: string }) {
  const track = useRef<HTMLUListElement>(null);

  const move = (direction: 1 | -1) => {
    const el = track.current;
    const step = el?.firstElementChild?.getBoundingClientRect().width ?? 300;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollBy({ left: direction * (step + 16), behavior: smooth ? 'smooth' : 'auto' });
  };

  return (
    <div>
      <ul
        ref={track}
        tabIndex={0}
        aria-label={label}
        onKeyDown={e => {
          if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
        }}
        className="flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:scroll-px-6 sm:px-6 lg:scroll-px-[max(2rem,calc((100vw-80rem)/2+2rem))] lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))] [&::-webkit-scrollbar]:hidden"
      >
        {photos.map(photo => (
          <li key={photo.src} className="w-[72vw] max-w-[340px] shrink-0 snap-start">
            <div className="relative aspect-3/4 overflow-hidden rounded-2xl bg-muted">
              <Image src={photo.src} alt="" fill sizes="(min-width: 480px) 340px, 72vw" className="object-cover" />
            </div>
            <p className="mt-3 text-muted-foreground">{photo.caption}</p>
          </li>
        ))}
      </ul>
      <div className="mx-auto flex max-w-7xl gap-2 px-4 sm:px-6 lg:px-8">
        <button
          type="button" onClick={() => move(-1)} aria-label="Previous photos"
          className="grid size-12 place-items-center rounded-full border border-border transition-colors hover:bg-muted"
        >
          <ArrowLeft className="size-5" />
        </button>
        <button
          type="button" onClick={() => move(1)} aria-label="Next photos"
          className="grid size-12 place-items-center rounded-full border border-border transition-colors hover:bg-muted"
        >
          <ArrowRight className="size-5" />
        </button>
      </div>
    </div>
  );
}
