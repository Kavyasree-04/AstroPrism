import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import CelestialArtwork from "@/components/celestial-artwork";
import { aboutReadings, guidanceAreas } from "@/data/about-readings";

export const metadata: Metadata = {
  title: "About AstroPrism | Astrology for reflection",
  description: "Learn about AstroPrism's reflective approach to astrology, consultation philosophy, and areas of guidance.",
};



export default function AboutPage() {
  return (
    <main className="site-page about-page" id="about-top">
      <SiteHeader variant="about" />
      <section className="interior-hero about-hero cosmic-surface" aria-labelledby="about-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="interior-hero-copy">
          <p className="eyebrow eyebrow-light"><span /> A little about AstroPrism</p>
          <h1 id="about-title">Astrology with<br />room for <em>you.</em></h1>
          <p>A thoughtful space to explore the sky, your questions, and the meaning you make along the way.</p>
          <Link className="button button-gold" href="/contact">View booking options <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="interior-hero-art"><CelestialArtwork variant="about-observatory" className="cosmic-illustration cosmic-illustration--portrait" /></div>
        <span className="interior-index">ASTROPRISM &nbsp; / &nbsp; ABOUT</span>
      </section>

      <section className="profile-section about-profile-section section-wrap" aria-labelledby="profile-title" data-reveal>
        <div className="profile-art about-profile-art"><CelestialArtwork variant="about-instruments" className="cosmic-illustration cosmic-illustration--service" /></div>
        <div className="profile-copy">
          <p className="eyebrow"><span /> Astrology, with perspective</p>
          <h2 id="profile-title">A reflective practice,<br /><em>centered on you.</em></h2>
          <p>{aboutReadings.practiceIntro}</p>
          <p className="profile-note">{aboutReadings.personalAgencyNote}</p>
          <a className="text-link text-link-dark" href="#approach">Explore the approach <span aria-hidden="true">↓</span></a>
        </div>
      </section>

      <section className="about-approach about-story-section" id="approach" data-reveal>
        <div className="section-wrap about-approach-inner">
          <div className="about-section-heading"><p className="eyebrow"><span /> The AstroPrism approach</p><h2>A chart can be a mirror.<br /><em>Never a mandate.</em></h2></div>
          <div className="approach-details">
            <p>{aboutReadings.approach}</p>
            <p>{aboutReadings.personalChoice}</p>
          </div>
          <div className="philosophy-card"><span className="philosophy-mark" aria-hidden="true">“</span><p>{aboutReadings.philosophy}</p><span className="philosophy-caption">THE CONSULTATION PHILOSOPHY</span></div>
        </div>
      </section>

      <section className="guidance-section about-guidance-section section-wrap" id="guidance">
        <div className="section-heading" data-reveal>
          <div><p className="eyebrow"><span /> What we can explore</p><h2>Guidance for the<br /><em>questions you bring.</em></h2></div>
          <p className="section-intro">{aboutReadings.guidanceIntro}</p>
        </div>
        <div className="guidance-grid">
          {guidanceAreas.map((area) => (
            <article className="guidance-card" key={area.number} data-reveal>
              <div className="guidance-card-top"><span>{area.number} / 03</span><span aria-hidden="true">{area.symbol}</span></div>
              <h3>{area.title}</h3><p>{area.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="about-consultation about-closing cosmic-surface" id="consultation" data-reveal>
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <p className="eyebrow eyebrow-light"><span /> Begin with a conversation</p>
        <h2>Bring your questions.<br /><em>Keep your agency.</em></h2>
        <p>Visit the consultation page to explore a reading and see how the enquiry process works.</p>
        <Link className="button button-gold" href="/contact">View booking options <span aria-hidden="true">↗</span></Link>
      </section>
      <SiteFooter variant="about" />
    </main>
  );
}
