import Image from 'next/image';
import { cn } from '@/lib/utils';

// The outline of the school crest, drawn in a 0..1 box so it can clip any photo.
const SHIELD =
  'M.04 .015 L.2 0 Q.35 .075 .5 .02 Q.65 .075 .8 0 L.96 .015 Q.93 .09 .985 .17 Q1.01 .48 .93 .68 Q.82 .88 .5 1 Q.18 .88 .07 .68 Q-.01 .48 .015 .17 Q.07 .09 .04 .015Z';

/** A photo cut to the shape of the school crest, on an ochre shield. */
export function ShieldPhoto({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={cn('relative aspect-[5/6]', className)}>
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
        <defs>
          <clipPath id="crest-shield" clipPathUnits="objectBoundingBox">
            <path d={SHIELD} />
          </clipPath>
        </defs>
        <path d={SHIELD} className="fill-white" />
      </svg>
      <div className="absolute inset-[2.2%]" style={{ clipPath: 'url(#crest-shield)' }}>
        <Image
          src={src}
          alt={alt}
          fill
          priority
          sizes="(min-width: 1024px) 540px, 90vw"
          className="object-cover"
        />
      </div>
    </div>
  );
}
