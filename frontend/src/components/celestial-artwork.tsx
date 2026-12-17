import Image from "next/image";

export type CelestialArtworkVariant = "home-moon" | "home-atlas" | "about-observatory" | "about-instruments" | "services-atlas" | "birth-chart-reading" | "relationship-reading" | "year-ahead-reading" | "horoscope-wheel" | "tools-atlas" | "faq-starbook" | "contact-note" | "consultation-note";

const artwork: Record<CelestialArtworkVariant, string> = {
  "home-moon": "/artwork/home-moon.svg",
  "home-atlas": "/artwork/home-atlas.svg",
  "about-observatory": "/artwork/about-observatory.svg",
  "about-instruments": "/artwork/about-instruments.svg",
  "services-atlas": "/artwork/services-atlas.svg",
  "birth-chart-reading": "/artwork/birth-chart-reading.svg",
  "relationship-reading": "/artwork/relationship-reading.svg",
  "year-ahead-reading": "/artwork/year-ahead-reading.svg",
  "horoscope-wheel": "/artwork/horoscope-wheel.svg",
  "tools-atlas": "/artwork/tools-atlas.svg",
  "faq-starbook": "/artwork/faq-starbook.svg",
  "contact-note": "/artwork/contact-note.svg",
  "consultation-note": "/artwork/consultation-note.svg",
};

type CelestialArtworkProps = {
  variant: CelestialArtworkVariant;
  className?: string;
};

export default function CelestialArtwork({ variant, className = "" }: CelestialArtworkProps) {
  return (
    <div className={`celestial-artwork ${className}`} aria-hidden="true">
      <Image
        src={artwork[variant]}
        alt=""
        width={640}
        height={640}
        unoptimized
        draggable={false}
        loading={variant === "home-moon" ? "eager" : "lazy"}
        fetchPriority={variant === "home-moon" ? "high" : "auto"}
      />
    </div>
  );
}
