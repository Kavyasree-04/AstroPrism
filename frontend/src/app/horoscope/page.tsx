import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import CelestialArtwork from "@/components/celestial-artwork";
import HoroscopeExplorer from "@/components/horoscope-explorer";
import { requireCustomerProfile } from "@/lib/authorization";

export const metadata: Metadata = {
  title: "Personal Horoscope & Self-Reflection | AstroPrism",
  description: "Explore general Sun-sign themes, personal reflection prompts and a daily intention guide.",
};

export default function HoroscopePage() {
  return (
    <Suspense fallback={<HoroscopeLoading />}>
      <AuthorizedHoroscopePage />
    </Suspense>
  );
}

async function AuthorizedHoroscopePage() {
  await io();
  const access = await requireCustomerProfile();
  if ("profileError" in access) redirect("/login");
  if ("suspended" in access) redirect("/dashboard");

  return (
    <main className="site-page horoscope-page" id="horoscope-top">
      <SiteHeader variant="horoscope" />
      <section className="interior-hero horoscope-hero cosmic-surface" aria-labelledby="horoscope-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="interior-hero-copy">
          <p className="eyebrow eyebrow-light"><span /> A moment with the stars</p>
          <h1 id="horoscope-title">A personal horoscope.<br /><em>Your own reflection.</em></h1>
          <p>Explore general Sun-sign themes, then shape a few optional reflections and an intention in your own words.</p>
          <Link className="button button-gold" href="#horoscope-selector">Explore your sign <span aria-hidden="true">↓</span></Link>
        </div>
        <div className="interior-hero-art"><CelestialArtwork variant="horoscope-wheel" className="horoscope-hero-artwork" /></div>
        <span className="interior-index">TWELVE SIGNS &nbsp; / &nbsp; ONE SKY</span>
      </section>
      <HoroscopeExplorer />
      <section className="horoscope-services section-wrap" aria-labelledby="horoscope-services-title">
        <div className="section-heading" data-reveal>
          <div><p className="eyebrow"><span /> Go a little deeper</p><h2 id="horoscope-services-title">Explore an astrology<br /><em>reading.</em></h2></div>
          <p className="section-intro">For a fuller conversation, explore the reading themes already available on AstroPrism.</p>
        </div>
        <div className="horoscope-service-links">
          <Link href="/services/birth-chart"><span>Birth Chart Reading</span><span aria-hidden="true">↗</span></Link>
          <Link href="/services/relationship-reading"><span>Relationship Reading</span><span aria-hidden="true">↗</span></Link>
          <Link href="/services/year-ahead"><span>Year Ahead Reading</span><span aria-hidden="true">↗</span></Link>
        </div>
      </section>
      <section className="horoscope-disclaimer"><p>Sign descriptions are general traditional interpretations, not personalized astrological calculations. The date-of-birth finder uses approximate common date ranges; it is not a full birth chart. This page does not calculate planetary transits or predict events. Your reflections and daily intention are kept in temporary page memory only.</p></section>
      <SiteFooter variant="horoscope" />
    </main>
  );
}


function HoroscopeLoading() {
  return (
    <main className="site-page horoscope-page" id="horoscope-top">
      <SiteHeader variant="horoscope" />
      <section className="interior-hero horoscope-hero cosmic-surface" aria-busy="true">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="interior-hero-copy">
          <p className="eyebrow eyebrow-light"><span /> AstroPrism reflections</p>
          <h1>Loading your horoscope...</h1>
        </div>
      </section>
      <SiteFooter variant="horoscope" />
    </main>
  );
}
