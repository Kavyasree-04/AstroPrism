import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import CelestialArtwork from "@/components/celestial-artwork";
import ConsultationForm from "@/components/consultation-form";

export const metadata: Metadata = {
  title: "Consultation Enquiry | AstroPrism",
  description: "Share what you would like to explore in an AstroPrism consultation.",
};

export default function ConsultationPage() {
  return (
    <main className="site-page consultation-page" id="consultation-top">
      <SiteHeader variant="consultation" />
      <section className="interior-hero consultation-hero cosmic-surface" aria-labelledby="consultation-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="interior-hero-copy">
          <p className="eyebrow eyebrow-light"><span /> Start with a question</p>
          <h1 id="consultation-title">Let’s talk about<br /><em>what’s on your mind.</em></h1>
          <p>Complete the form to view a local demo confirmation. Nothing is sent or saved.</p>
          <Link className="button button-gold" href="/dashboard">Book a Consultation <span aria-hidden="true">&#8599;</span></Link>
        </div>
        <div className="interior-hero-art consultation-hero-art"><CelestialArtwork variant="consultation-note" className="consultation-hero-artwork" /></div>
        <span className="interior-index">YOUR DETAILS STAY WITH YOU</span>
      </section>
      <section className="consultation-form-section section-wrap" id="enquiry-form" aria-labelledby="enquiry-title">
        <div className="consultation-form-intro" data-reveal>
          <p className="eyebrow"><span /> Consultation enquiry</p>
          <h2 id="enquiry-title">A thoughtful place<br />to begin.</h2>
          <p>Choose a reading theme and add any context you would like to share. Birth date, time, and place are optional; share only what you are comfortable including.</p>
          <div className="consultation-preview-note">
            <span aria-hidden="true">✦</span>
            <p><strong>Demo confirmation only</strong><br />Your form details are not stored. WhatsApp booking can be enabled after the astrologer’s real contact number is configured.</p>
          </div>
          <aside className="demo-contact" aria-label="WhatsApp contact status">
            <span className="demo-badge">CONTACT TO BE CONFIGURED</span>
            <p>The astrologer’s real WhatsApp contact number will be configured before live enquiries are enabled.</p>
          </aside>
        </div>
        <Suspense fallback={<div className="consultation-form-wrap" role="status" aria-busy="true">Preparing the enquiry form...</div>}>
          <ConsultationForm />
        </Suspense>
      </section>
      <SiteFooter variant="consultation" />
    </main>
  );
}
