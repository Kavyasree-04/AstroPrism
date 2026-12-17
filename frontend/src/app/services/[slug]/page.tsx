import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import CelestialArtwork from "@/components/celestial-artwork";
import BirthChartCalculator from "@/components/birth-chart-calculator";
import RelationshipReflection from "@/components/relationship-reflection";
import YearAheadReflection from "@/components/year-ahead-reflection";
import { astrologyServices } from "@/data/services";
import { BackendApiError, getCurrentUser } from "@/lib/backend-api";

type ServiceParams = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return astrologyServices.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({ params }: ServiceParams): Promise<Metadata> {
  const { slug } = await params;
  const service = astrologyServices.find((item) => item.slug === slug);
  if (!service) return { title: "Reading not found | AstroPrism" };
  return { title: service.title + " | AstroPrism", description: service.intro };
}

export default function ServiceDetailPage({ params }: ServiceParams) {
  return (
    <main className="site-page service-detail-page" id="service-top">
      <SiteHeader variant="service" />
      <Suspense fallback={<ServiceDetailFallback />}>
        <ServiceDetailContent params={params} />
      </Suspense>
      <SiteFooter variant="service" />
    </main>
  );
}

function ServiceDetailFallback() {
  return (
    <section className="service-detail-hero cosmic-surface" aria-live="polite" aria-busy="true">
      <div className="cosmic-surface-stars" aria-hidden="true" />
      <p className="eyebrow eyebrow-light"><span /> AstroPrism reading</p>
      <h1>Preparing your reading...</h1>
      <p>The service details are loading.</p>
    </section>
  );
}

async function ServiceDetailContent({ params }: ServiceParams) {
  const { slug } = await params;
  const service = astrologyServices.find((item) => item.slug === slug);
  if (!service) notFound();
  const birthChartAccess = service.slug === "birth-chart" ? await getBirthChartAccess() : null;

  return (
    <>
      <section className="service-detail-hero interior-hero cosmic-surface" data-service={service.slug} aria-labelledby="service-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="interior-hero-copy">
          <p className="eyebrow eyebrow-light"><span /> Reading {service.number} &nbsp; / &nbsp; ASTROPRISM</p>
          <h1 id="service-title">{service.title}</h1>
          <p>{service.intro}</p>
          {service.slug === "birth-chart" && birthChartAccess?.canCalculate ? (
            <Link className="button button-gold" href="#birth-chart-calculator-title">Use the birth chart calculator <span aria-hidden="true">&#8595;</span></Link>
          ) : service.slug === "birth-chart" ? (
            <Link className="button button-gold" href="#birth-chart-access">{birthChartAccess?.authenticated ? "Customer access required" : "Log in to use the calculator"} <span aria-hidden="true">&#8595;</span></Link>
          ) : service.slug === "relationship-reading" ? (
            <Link className="button button-gold" href="/consultation?service=relationship-reading">Preview enquiry demo <span aria-hidden="true">&#8599;</span></Link>
          ) : service.slug === "year-ahead" ? (
            <Link className="button button-gold" href="/consultation?service=year-ahead">Preview Year Ahead enquiry demo <span aria-hidden="true">&#8599;</span></Link>
          ) : (
            <Link className="button button-gold" href="/consultation">View enquiry demo <span aria-hidden="true">&#8599;</span></Link>
          )}
        </div>
        <div className="interior-hero-art service-detail-art"><CelestialArtwork variant={service.slug === "birth-chart" ? "birth-chart-reading" : service.slug === "relationship-reading" ? "relationship-reading" : "year-ahead-reading"} className="cosmic-illustration cosmic-illustration--service" /></div>
        <span className="interior-index">A REFLECTIVE CONVERSATION</span>
      </section>

      {service.slug === "birth-chart" && birthChartAccess?.canCalculate && <BirthChartCalculator />}
      {service.slug === "birth-chart" && birthChartAccess && !birthChartAccess.canCalculate && (
        <section className="birth-chart-access section-wrap" id="birth-chart-access" aria-labelledby="birth-chart-access-title">
          <div className="birth-chart-access-mark" aria-hidden="true">&#10022;</div>
          <div>
            <p className="eyebrow"><span /> Customer feature</p>
            <h2 id="birth-chart-access-title">Explore your birth chart</h2>
            <p>{birthChartAccess.authenticated
              ? "The interactive calculator is available to active customer accounts."
              : "Create a customer account or log in to access the interactive birth chart calculator from your dashboard."}</p>
            {!birthChartAccess.authenticated && (
              <div className="birth-chart-access-actions">
                <Link className="button button-dark" href="/login">Log in <span aria-hidden="true">&#8599;</span></Link>
                <Link className="button button-gold" href="/register">Create an account <span aria-hidden="true">&#8599;</span></Link>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="service-detail-body service-detail-content section-wrap" data-reveal>
        <div className="service-detail-heading">
          <p className="eyebrow"><span /> What we can explore</p>
          <h2>A conversation shaped<br /><em>around your questions.</em></h2>
        </div>
        <div className="service-topic-list">
          {service.topics.map((topic, index) => (
            <article className="service-topic" data-service={service.slug} key={topic.title}>
              <span className="service-topic-number">0{index + 1}</span>
              <div><h3>{topic.title}</h3><p>{topic.description}</p></div>
            </article>
          ))}
        </div>
      </section>

      {service.slug === "relationship-reading" ? (
        <RelationshipReflection note={service.note} />
      ) : service.slug === "year-ahead" ? (
        <YearAheadReflection note={service.note} />
      ) : (
        <section className="service-reflection" data-service={service.slug} data-reveal>
          <p className="eyebrow"><span /> A question to begin with</p>
          <blockquote>{service.reflection}</blockquote>
          <p className="service-note">{service.note}</p>
        </section>
      )}

      <section className="service-consultation section-wrap" id="consultation" data-reveal>
        <CelestialArtwork variant={service.slug === "birth-chart" ? "birth-chart-reading" : service.slug === "relationship-reading" ? "relationship-reading" : "year-ahead-reading"} className="service-consultation-art" />
        <div>
          <p className="eyebrow"><span /> Keep your perspective at the center</p>
          <h2>Curiosity first.<br /><em>Your choices always.</em></h2>
          <p>Appointment requests are made from your customer dashboard. The enquiry links here open a demo preview and do not send a message.</p>
          {service.slug === "relationship-reading" ? (
            <Link className="button button-dark" href="/consultation?service=relationship-reading">Preview Relationship enquiry demo <span aria-hidden="true">&#8599;</span></Link>
          ) : service.slug === "year-ahead" ? (
            <Link className="button button-dark" href="/consultation?service=year-ahead">Preview Year Ahead enquiry demo <span aria-hidden="true">&#8599;</span></Link>
          ) : (
            <Link className="button button-dark" href="/consultation">Preview enquiry demo <span aria-hidden="true">&#8599;</span></Link>
          )}
          <Link className="text-link text-link-dark service-back-link" href="/contact">View booking options <span aria-hidden="true">?</span></Link>
        </div>
      </section>
    </>
  );
}

async function getBirthChartAccess(): Promise<{ canCalculate: boolean; authenticated: boolean }> {
  await io();
  try {
    const user = await getCurrentUser();
    return {
      canCalculate: user.role === "customer" && user.accountStatus === "active",
      authenticated: true,
    };
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 403) return { canCalculate: false, authenticated: true };
    return { canCalculate: false, authenticated: false };
  }
}
