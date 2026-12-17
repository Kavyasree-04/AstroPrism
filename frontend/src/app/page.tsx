import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import CelestialArtwork from "@/components/celestial-artwork";
import { aboutReadings, guidanceAreas } from "@/data/about-readings";
import { astrologyServices } from "@/data/services";
import { commonQuestions } from "@/data/public-content";
import { SectionAnchorLink } from "@/components/public-section-navigation";

export const metadata: Metadata = {
  title: "AstroPrism | Astrology for reflection",
  description: "Explore astrology with curiosity, clear boundaries, and room to choose your own path.",
};

const bookingSteps = [
  { number: "01", title: "Create a customer account or log in", description: "Appointment booking is available from the protected customer dashboard." },
  { number: "02", title: "Check your introductory entitlement", description: "Eligible new customer accounts receive one introductory consultation entitlement." },
  { number: "03", title: "Choose an available time", description: "When your entitlement is available, select a real appointment slot listed in your dashboard." },
  { number: "04", title: "Wait for administrator confirmation", description: "A request remains pending until an administrator confirms it. Its status appears under My Sessions." },
] as const;

export default function Home() {
  return (
    <main className="site-page home-page">
      <div className="announcement"><span aria-hidden="true">✦</span> A little more perspective, written in the stars <span aria-hidden="true">✦</span></div>
      <SiteHeader variant="home" />
      <section className="hero-section home-hero cosmic-surface" id="home" aria-labelledby="home-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="hero-copy">
          <p className="eyebrow eyebrow-light"><span /> Astrology for the beautifully curious</p>
          <h1 id="home-title">The sky is vast.<br /><em>Your path is yours.</em></h1>
          <p className="hero-description">Explore astrology as a language for reflection: a way to notice patterns, ask better questions, and make room for your own point of view.</p>
          <div className="hero-actions">
            <SectionAnchorLink section="services" className="button button-gold">Explore the readings <span aria-hidden="true">↓</span></SectionAnchorLink>
            <SectionAnchorLink section="about" className="button button-quiet">About AstroPrism <span aria-hidden="true">↓</span></SectionAnchorLink>
          </div>
          <div className="hero-principles"><span><i /> Reflective, not prescriptive</span><span><i /> Your choices stay yours</span></div>
        </div>
        <div className="hero-art home-hero-art" data-reveal>
          <div className="home-art-frame">
            <span className="home-art-orbit home-art-orbit-one" aria-hidden="true" />
            <span className="home-art-orbit home-art-orbit-two" aria-hidden="true" />
            <CelestialArtwork variant="home-moon" className="cosmic-illustration cosmic-illustration--hero" />
            <div className="home-art-caption"><span>ASTROPRISM</span><strong>A reflective practice</strong></div>
          </div>
          <span className="hero-art-index">A MAP FOR REFLECTION &nbsp; / &nbsp; NOT A MANDATE</span>
        </div>
        <SectionAnchorLink section="about" className="scroll-cue"><span /> Explore About AstroPrism</SectionAnchorLink>
      </section>

      <section className="home-about-section" id="about" aria-labelledby="home-about-title">
        <div className="home-about-inner section-wrap">
          <div className="home-about-art" data-reveal>
            <CelestialArtwork variant="home-atlas" className="cosmic-illustration cosmic-illustration--service" />
            <span className="panel-index">A REFLECTIVE PRACTICE &nbsp; / &nbsp; YOUR CHOICES FIRST</span>
          </div>
          <div className="home-about-copy" data-reveal>
            <p className="eyebrow"><span /> About AstroPrism</p>
            <h2 id="home-about-title">The stars can offer<br />a <em>perspective.</em><br />You choose the path.</h2>
            <p>{aboutReadings.practiceIntro}</p>
            <p>{aboutReadings.personalAgencyNote}</p>
            <p>{aboutReadings.approach}</p>
            <p>{aboutReadings.personalChoice}</p>
            <blockquote>{aboutReadings.philosophy}</blockquote>
            <div className="home-guidance-grid" aria-label="Areas for reflection">
              {guidanceAreas.map((area) => <article key={area.number}><span>{area.number} / 03</span><h3>{area.title}</h3><p>{area.text}</p></article>)}
            </div>
            <p className="home-about-disclaimer">{aboutReadings.disclaimer}</p>
          </div>
        </div>
      </section>

      <section className="readings-section home-readings" id="services" aria-labelledby="home-readings-title">
        <div className="section-wrap">
          <div className="section-heading" data-reveal>
            <div><p className="eyebrow"><span /> Our readings</p><h2 id="home-readings-title">Choose a lens.<br /><em>Start with a question.</em></h2></div>
            <p className="section-intro">Each theme offers a different starting point. Relationship and Year Ahead are reflective consultation themes; the Birth Chart Calculator is an interactive browser tool.</p>
          </div>
          <div className="reading-grid">
            {astrologyServices.map((service) => (
              <article className="reading-card home-reading-card" data-service={service.slug} key={service.slug} data-reveal>
                <div className="card-topline"><span>{service.number} / READING</span><CelestialArtwork variant={service.slug === "birth-chart" ? "birth-chart-reading" : service.slug === "relationship-reading" ? "relationship-reading" : "year-ahead-reading"} className="home-reading-art" /></div>
                <span className="reading-card-kind">{service.slug === "birth-chart" ? "Customer browser calculator" : "Reflective consultation theme"}</span>
                <h3>{service.title}</h3>
                <p>{service.intro}</p>
                <ul className="home-reading-topics" aria-label={`${service.title} topics`}>
                  {service.topics.map((topic) => <li key={topic.title}><strong>{topic.title}</strong><span>{topic.description}</span></li>)}
                </ul>
                <p className="home-reading-reflection"><strong>A question to begin:</strong> {service.reflection}</p>
                <p className="home-reading-note">{service.note}</p>
                <Link className="card-link" href={`/services/${service.slug}`}>Explore this reading <span aria-hidden="true">↗</span></Link>
              </article>
            ))}
          </div>
          <p className="reading-note"><span aria-hidden="true">✦</span> Readings are for reflection. They do not guarantee events or outcomes or replace professional advice.</p>
        </div>
      </section>

      <section className="home-tools-section" id="tools" aria-labelledby="home-tools-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="section-wrap home-tools-inner">
          <div className="section-heading" data-reveal>
            <div><p className="eyebrow eyebrow-light"><span /> Astrology tools</p><h2 id="home-tools-title">Explore at your<br /><em>own pace.</em></h2></div>
            <p className="section-intro">Both interactive tools require an active customer account. Their purpose and limitations are explained here before you continue.</p>
          </div>
          <div className="home-tools-grid">
            <article className="home-tool-card" data-tool="horoscope" data-reveal>
              <CelestialArtwork variant="horoscope-wheel" className="home-tool-symbol" />
              <p className="eyebrow">Twelve signs / personal reflection</p>
              <h3>Horoscope</h3>
              <p>Explore general traditional Sun-sign themes, reflection prompts for different areas of life, an intention and an editable reflection summary. The date finder uses approximate common ranges; this is not a full birth chart or transit forecast.</p>
              <span className="home-tool-access">Active customer account required</span>
              <Link href="/horoscope" className="button button-quiet">Open Horoscope <span aria-hidden="true">↗</span></Link>
            </article>
            <article className="home-tool-card" data-tool="birth-chart" data-reveal>
              <CelestialArtwork variant="tools-atlas" className="home-tool-symbol" />
              <p className="eyebrow">Tropical zodiac / Whole Sign houses</p>
              <h3>Birth Chart Calculator</h3>
              <p>Enter local birth details and select a birthplace from the offline city list to calculate geocentric planetary positions, the Ascendant, Whole Sign houses and placements. Results include documented limitations and are not guaranteed predictions.</p>
              <span className="home-tool-access">Active customer account required; birth details are used in your browser</span>
              <Link href="/services/birth-chart" className="button button-quiet">Explore the Birth Chart Calculator <span aria-hidden="true">↗</span></Link>
            </article>
          </div>
          <div className="home-tools-account-actions"><span>Ready to explore?</span><Link href="/login">Log in</Link><Link href="/register">Create a customer account</Link></div>
          <p className="home-tools-note">Birth-chart calculations use the browser and offline birthplace data. Birth details are not sent to an external calculation service.</p>
        </div>
      </section>

      <section className="home-booking-section" id="booking" aria-labelledby="home-booking-title">
        <div className="section-wrap home-booking-inner">
          <div className="home-booking-intro" data-reveal>
            <p className="eyebrow"><span /> How booking works</p>
            <h2 id="home-booking-title">A clear next step,<br /><em>when you’re ready.</em></h2>
            <p>Actual appointment requests are made in the protected customer dashboard. The introductory entitlement and real available slots determine whether a request can be placed.</p>
            <div className="home-booking-actions"><Link className="button button-dark" href="/login">Log in to book <span aria-hidden="true">↗</span></Link><Link className="home-secondary-action" href="/register">Create an account</Link></div>
          </div>
          <ol className="home-booking-steps">
            {bookingSteps.map((step) => <li key={step.number} data-reveal><span>{step.number}</span><div><h3>{step.title}</h3><p>{step.description}</p></div></li>)}
          </ol>
        </div>
        <p className="home-booking-disclaimer section-wrap">A submitted request is not a confirmed appointment. Check My Sessions in the customer dashboard for its status.</p>
      </section>

      <section className="home-faq-section" id="faq" aria-labelledby="home-faq-title">
        <div className="section-wrap home-faq-inner">
          <div className="section-heading" data-reveal>
            <div><p className="eyebrow"><span /> A few clear answers</p><h2 id="home-faq-title">Frequently asked<br /><em>questions.</em></h2></div>
            <p className="section-intro">What AstroPrism offers, how the tools work, and what to expect from an appointment request.</p>
          </div>
          <div className="home-faq-list">
            {commonQuestions.map((item) => <details key={item.question}><summary>{item.question}<span aria-hidden="true">+</span></summary><p>{item.answer}</p></details>)}
          </div>
        </div>
      </section>

      <section className="home-contact-section" id="contact" aria-labelledby="home-contact-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="section-wrap home-contact-inner" data-reveal>
          <div className="home-contact-copy">
            <p className="eyebrow eyebrow-light"><span /> Contact / begin with a question</p>
            <h2 id="home-contact-title">Bring a question.<br /><em>Keep your agency.</em></h2>
            <p>AstroPrism does not currently publish a direct contact number or email address. For an actual appointment request, use the customer dashboard after logging in or creating an account. A request stays pending until an administrator confirms it.</p>
            <p>The consultation enquiry form is a demo preview only. It does not send or save information, and a real WhatsApp contact has not been configured.</p>
            <div className="home-contact-actions"><Link className="button button-gold" href="/login">Log in to book <span aria-hidden="true">↗</span></Link><Link className="button button-quiet" href="/register">Sign up</Link><Link className="home-contact-preview-link" href="/consultation">View the enquiry demo preview</Link></div>
          </div>
          <CelestialArtwork variant="contact-note" className="home-contact-orbit" />
        </div>
      </section>

      <SiteFooter variant="home" />
    </main>
  );
}






