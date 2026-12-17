"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { astrologyServices } from "@/data/services";

function getField(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

export default function ConsultationForm() {
  const [previewMessage, setPreviewMessage] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const requestedService = searchParams.get("service");
  const initialService = requestedService && astrologyServices.some((service) => service.slug === requestedService)
    ? requestedService
    : "";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const readingValue = getField(formData, "reading");
    const selectedService = astrologyServices.find((service) => service.slug === readingValue);
    const serviceName = selectedService?.title ?? (readingValue === "unsure" ? "Not sure yet" : readingValue);
    const optionalValue = (name: string) => getField(formData, name) || "Not provided";

    const message = [
      "AstroPrism consultation enquiry",
      "",
      "Name: " + getField(formData, "name"),
      "Email: " + getField(formData, "email"),
      "Phone / WhatsApp: " + getField(formData, "phone"),
      "Selected consultation service: " + serviceName,
      "Preferred consultation date: " + optionalValue("preferredDate"),
      "Date of birth: " + optionalValue("birthDate"),
      "Time of birth: " + optionalValue("birthTime"),
      "Place of birth: " + optionalValue("birthPlace"),
      "Additional message: " + optionalValue("message"),
    ].join("\n");

    setPreviewMessage(message);
  }

  return (
    <div className="consultation-form-wrap">
      <form
        className="consultation-form"
        onSubmit={handleSubmit}
        hidden={previewMessage !== null}
      >
        <label htmlFor="enquiry-name">Your name <span aria-hidden="true">*</span></label>
        <input id="enquiry-name" name="name" type="text" autoComplete="name" required />

        <label htmlFor="enquiry-email">Email address <span aria-hidden="true">*</span></label>
        <input id="enquiry-email" name="email" type="email" autoComplete="email" required />

        <label htmlFor="enquiry-phone">Phone / WhatsApp number <span aria-hidden="true">*</span></label>
        <input
          id="enquiry-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          pattern={"\\+?[0-9][0-9 .\\(\\)\\-]{6,19}"}
          title="Enter a phone number using digits and common separators."
          required
        />

        <label htmlFor="enquiry-reading">What would you like to explore? <span aria-hidden="true">*</span></label>
        <select id="enquiry-reading" name="reading" value={selectedService ?? initialService} onChange={(event) => setSelectedService(event.target.value)} required>
          <option value="" disabled>Select a reading</option>
          {astrologyServices.map((service) => (
            <option key={service.slug} value={service.slug}>{service.title}</option>
          ))}
          <option value="unsure">I’m not sure yet</option>
        </select>

        <label htmlFor="preferred-date">Preferred consultation date <span className="optional-label">(optional)</span></label>
        <input id="preferred-date" name="preferredDate" type="date" />

        <fieldset className="consultation-birth-details">
          <legend>Birth details <span className="optional-label">(optional)</span></legend>
          <label htmlFor="birth-date">Date of birth <span className="optional-label">(optional)</span></label>
          <input id="birth-date" name="birthDate" type="date" autoComplete="bday" />

          <label htmlFor="birth-time">Time of birth <span className="optional-label">(optional)</span></label>
          <input id="birth-time" name="birthTime" type="time" />

          <label htmlFor="birth-place">Place of birth <span className="optional-label">(optional)</span></label>
          <input id="birth-place" name="birthPlace" type="text" autoComplete="address-level2" />
        </fieldset>

        <label htmlFor="enquiry-message">Anything you would like to share? <span className="optional-label">(optional)</span></label>
        <textarea id="enquiry-message" name="message" rows={5} />

        <button className="button button-dark consultation-submit" type="submit">
          Preview enquiry <span aria-hidden="true">↗</span>
        </button>
      </form>

      {previewMessage !== null && (
        <section className="consultation-form-status" role="status" aria-live="polite" aria-labelledby="demo-preview-title">
          <p className="eyebrow"><span /> WhatsApp enquiry preview</p>
          <h2 id="demo-preview-title">Demo preview — message not sent</h2>
          <p>The astrologer’s actual WhatsApp contact number will be configured later. This preview is for demonstration only; your information is not sent or saved.</p>
          <div className="whatsapp-message-preview" aria-label="Preview of the enquiry message">
            <pre>{previewMessage}</pre>
          </div>
          <button
            className="button button-dark consultation-submit"
            type="button"
            onClick={() => setPreviewMessage(null)}
          >
            Return to the form
          </button>
        </section>
      )}
    </div>
  );
}
