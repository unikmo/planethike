import Image from 'next/image';

export default function OfficialFanPreview({ className = '' }: { className?: string }) {
  return (
    <figure className={`officialFanPreview ${className}`.trim()}>
      <Image
        src="/visuals/PlanetHikeFan_OfficialDesign.webp"
        alt="Official Chaos Fan Edition 001 design: One Day Many Soles, Different Together, on a navy, coral, yellow and teal fabric fan with natural bamboo ribs"
        width={1800}
        height={1275}
        sizes="(max-width: 760px) 100vw, 54vw"
        unoptimized
        priority
      />
      <figcaption>Official design preview · Physical sample and final production pending.</figcaption>
    </figure>
  );
}
