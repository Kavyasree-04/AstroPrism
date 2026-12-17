import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import CelestialArtwork from "@/components/celestial-artwork";
import { astrologyServices } from "@/data/services";

export const metadata: Metadata = {
  title: "Astrology Readings | AstroPrism",
  description: "Explore AstroPrism's astrology reading themes and find a question to begin with.",
};

export default function ServicesPage() {
  return (
    <main className="site-page services-page" id="service-top">
      <SiteHeader variant="service" />
      <section className="interior-hero services-hero public-services-hero cosmic-surface" aria-labelledby="services-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="interior-hero-copy">
          <p className="eyebrow eyebrow-light"><span /> AstroPrism readings</p>
          <h1 id="services-title">A few ways to<br /><em>look closer.</em></h1>
          <p>Choose a theme that meets your curiosity. Each reading is a reflective conversation shaped around the questions you bring.</p>
          <Link className="button button-gold" href="#available-readings">Explore the readings <span aria-hidden="true">↓</span></Link>
        </div>
        <div className="interior-hero-art"><CelestialArtwork variant="services-atlas" className="cosmic-illustration cosmic-illustration--service" /></div>
        <span className="interior-index">THREE WAYS TO BEGIN</span>
      </section>
      <section className="services-list public-services-list section-wrap" id="available-readings" aria-label="Available reading themes">
        <div className="services-list-intro" data-reveal>
          <div><p className="eyebrow"><span /> Find your starting point</p><h2>One question can<br /><em>open a whole sky.</em></h2></div>
          <p>These descriptions outline possible consultation themes. Prices, duration, and availability will be added when confirmed.</p>
        </div>
        <div className="services-grid">
          {astrologyServices.map((service) => (
            <article className="service-card public-service-card" data-service={service.slug} key={service.slug} data-reveal>
              <div className="service-card-top"><span>{service.number} / 03</span><CelestialArtwork variant={service.slug === "birth-chart" ? "birth-chart-reading" : service.slug === "relationship-reading" ? "relationship-reading" : "year-ahead-reading"} className="service-card-art" /></div>
              <span className="service-card-kind">{service.slug === "birth-chart" ? "Interactive browser calculator" : "Reflective consultation"}</span>
              <h2>{service.title}</h2>
              <p>{service.cardDescription}</p>
              <Link className="service-card-link" href={"/services/" + service.slug}>Explore this reading <span aria-hidden="true">↗</span></Link>
            </article>
          ))}
        </div>
      </section>
      <section className="services-note section-wrap" data-reveal>
        <span className="services-note-mark" aria-hidden="true">✦</span>
        <div><p className="eyebrow"><span /> A note on astrology</p><p>AstroPrism presents astrology as a symbolic tool for personal reflection. Reading themes do not guarantee events or replace professional advice.</p></div>
      </section>
      <SiteFooter variant="service" />
    </main>
  );
}
