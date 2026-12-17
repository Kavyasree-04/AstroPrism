"use client";

import { useRef, useState } from "react";
import Link from "next/link";

const sections = [
  {
    id: "communication",
    title: "Communication styles",
    introduction: "Notice what helps you express yourself and feel heard. There is no preferred style or right answer.",
    prompts: [
      {
        id: "helpful-conversation",
        question: "What helps a conversation feel useful to you?",
        choices: ["Time to think before responding", "Clear and gentle language", "Specific examples", "Listening without interruption", "A pause when feelings run high"],
      },
      {
        id: "sharing-thoughts",
        question: "What can make it easier for you to share a difficult thought?",
        choices: ["A calm, private moment", "An open-ended question", "Writing my thoughts first", "Knowing different views are welcome", "I am still figuring this out"],
      },
    ],
  },
  {
    id: "needs",
    title: "Needs and boundaries",
    introduction: "Consider what supports your sense of respect, care and personal agency. Share only what feels comfortable.",
    prompts: [
      {
        id: "feeling-respected",
        question: "What helps you feel respected in a relationship?",
        choices: ["Clear agreements", "Time and space of my own", "Consistency", "Shared decisions", "Having my perspective acknowledged"],
      },
      {
        id: "boundary-topic",
        question: "Which area would you like to reflect on?",
        choices: ["Personal time or space", "Communication expectations", "Privacy", "Emotional availability", "I am not sure yet"],
      },
    ],
  },
  {
    id: "patterns",
    title: "Shared patterns",
    introduction: "Look at recurring dynamics with curiosity. These prompts are not an assessment of either person.",
    prompts: [
      {
        id: "recurring-dynamic",
        question: "What recurring dynamic would you like to understand better?",
        choices: ["How disagreements begin or settle", "Closeness and personal space", "Roles and responsibilities", "How change is handled", "I have not identified one yet"],
      },
      {
        id: "easier-connection",
        question: "When does connection feel easier for you?",
        choices: ["When we have time to listen", "During shared activities", "When expectations are clear", "When there is room for humour", "When support is offered directly"],
      },
    ],
  },
  {
    id: "hopes",
    title: "What I hope to explore",
    introduction: "Choose what would make a reflective conversation useful to you. You can leave this section unanswered.",
    prompts: [
      {
        id: "useful-conversation",
        question: "What would you like to take away from a conversation?",
        choices: ["A clearer sense of my needs", "Ideas for expressing a concern", "Space to think through a change", "Questions to reflect on", "A neutral place to explore a theme"],
      },
      {
        id: "topic-to-bring",
        question: "Which topic might you bring?",
        choices: ["Communication", "Needs or boundaries", "Expectations", "A life transition", "I would decide later"],
      },
    ],
  },
] as const;

type SectionId = (typeof sections)[number]["id"];
type SectionResponse = { answers: Record<string, string[]>; notes: string };
type Responses = Record<SectionId, SectionResponse>;

function createEmptyResponses(): Responses {
  return {
    communication: { answers: {}, notes: "" },
    needs: { answers: {}, notes: "" },
    patterns: { answers: {}, notes: "" },
    hopes: { answers: {}, notes: "" },
  };
}

export default function RelationshipReflection({ note }: { note: string }) {
  const [responses, setResponses] = useState<Responses>(createEmptyResponses);
  const [openSection, setOpenSection] = useState<SectionId | null>("communication");
  const sectionButtons = useRef<Partial<Record<SectionId, HTMLButtonElement | null>>>({});
  const answeredSections = sections.filter(({ id }) => {
    const response = responses[id];
    return response.notes.trim().length > 0 || Object.values(response.answers).some((choices) => choices.length > 0);
  }).length;

  function toggleAnswer(sectionId: SectionId, promptId: string, choice: string) {
    setResponses((current) => {
      const answers = { ...current[sectionId].answers };
      const selected = answers[promptId] ?? [];
      answers[promptId] = selected.includes(choice)
        ? selected.filter((item) => item !== choice)
        : [...selected, choice];
      return { ...current, [sectionId]: { ...current[sectionId], answers } };
    });
  }

  function setNotes(sectionId: SectionId, notes: string) {
    setResponses((current) => ({ ...current, [sectionId]: { ...current[sectionId], notes } }));
  }

  function editSection(sectionId: SectionId) {
    setOpenSection(sectionId);
    window.requestAnimationFrame(() => sectionButtons.current[sectionId]?.focus());
  }

  function resetReflections() {
    if (!window.confirm("Clear all of your reflection answers and notes from this page?")) return;
    setResponses(createEmptyResponses());
    setOpenSection("communication");
    window.requestAnimationFrame(() => sectionButtons.current.communication?.focus());
  }

  return (
    <section className="relationship-reflection" aria-labelledby="relationship-reflection-title">
      <div className="relationship-reflection-inner section-wrap">
        <header className="relationship-reflection-intro">
          <p className="eyebrow"><span /> Relationship Reflection Studio</p>
          <h2 id="relationship-reflection-title">A little space to<br /><em>notice what matters.</em></h2>
          <p>Use these optional prompts to reflect on your own experience and what you may want to discuss. This is a personal reflection tool, not a compatibility test or relationship assessment.</p>
          <aside className="relationship-reflection-privacy">
            <span aria-hidden="true">&#10022;</span>
            <p><strong>Private to this page.</strong> Answers and notes stay in temporary React memory. They are not saved, sent to a service, or included in the consultation enquiry. Please do not enter identifying details about another person.</p>
          </aside>
        </header>

        <div className="relationship-reflection-progress">
          <div className="relationship-reflection-progress-copy"><strong>Your reflection</strong><span>{answeredSections} of {sections.length} sections answered</span></div>
          <div className="relationship-reflection-progress-track" role="progressbar" aria-label="Reflection sections answered" aria-valuemin={0} aria-valuemax={sections.length} aria-valuenow={answeredSections}>
            <span style={{ width: `${(answeredSections / sections.length) * 100}%` }} />
          </div>
        </div>

        <div className="relationship-reflection-sections">
          {sections.map((section, sectionIndex) => {
            const isOpen = openSection === section.id;
            const response = responses[section.id];
            const hasResponse = response.notes.trim().length > 0 || Object.values(response.answers).some((choices) => choices.length > 0);
            const panelId = `relationship-reflection-panel-${section.id}`;
            const headingId = `relationship-reflection-heading-${section.id}`;

            return (
              <article className="relationship-reflection-section" key={section.id}>
                <h3 id={headingId}>
                  <button
                    ref={(node) => { sectionButtons.current[section.id] = node; }}
                    className="relationship-reflection-toggle"
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenSection(isOpen ? null : section.id)}
                  >
                    <span className="relationship-reflection-index">0{sectionIndex + 1}</span>
                    <span className="relationship-reflection-heading-copy"><strong>{section.title}</strong><small>{hasResponse ? "Reflections added" : "Not answered yet · optional"}</small></span>
                    <span className="relationship-reflection-chevron" aria-hidden="true">{isOpen ? "−" : "+"}</span>
                  </button>
                </h3>
                <div id={panelId} className="relationship-reflection-panel" aria-labelledby={headingId} hidden={!isOpen}>
                  <p className="relationship-reflection-section-intro">{section.introduction}</p>
                  {section.prompts.map((prompt) => (
                    <fieldset className="relationship-reflection-question" key={prompt.id}>
                      <legend>{prompt.question} <span>(optional, choose any)</span></legend>
                      <div className="relationship-reflection-choices">
                        {prompt.choices.map((choice, choiceIndex) => {
                          const inputId = `reflection-${section.id}-${prompt.id}-${choiceIndex}`;
                          const checked = response.answers[prompt.id]?.includes(choice) ?? false;
                          return (
                            <label htmlFor={inputId} key={choice}>
                              <input id={inputId} type="checkbox" checked={checked} onChange={() => toggleAnswer(section.id, prompt.id, choice)} />
                              <span>{choice}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}
                  <label className="relationship-reflection-notes-label" htmlFor={`reflection-notes-${section.id}`}>Personal notes <span>(optional)</span></label>
                  <textarea id={`reflection-notes-${section.id}`} rows={3} maxLength={1200} value={response.notes} onChange={(event) => setNotes(section.id, event.target.value)} placeholder="Write only what you feel comfortable keeping on this page." />
                </div>
              </article>
            );
          })}
        </div>

        <section className="relationship-reflection-summary" aria-labelledby="relationship-reflection-summary-title">
          <div className="relationship-reflection-summary-heading">
            <div><p className="eyebrow"><span /> Your notes, at a glance</p><h3 id="relationship-reflection-summary-title">Reflection summary</h3></div>
            <button className="relationship-reflection-reset" type="button" onClick={resetReflections}>Reset reflections</button>
          </div>
          <p className="relationship-reflection-summary-intro">This summary reflects only the options and notes you chose to add. Unanswered sections are left open for another time.</p>
          <div className="relationship-reflection-summary-grid">
            {sections.map((section) => {
              const response = responses[section.id];
              const hasResponse = response.notes.trim().length > 0 || Object.values(response.answers).some((choices) => choices.length > 0);
              return (
                <article className="relationship-reflection-summary-card" key={section.id}>
                  <div className="relationship-reflection-summary-card-heading"><div><span>{section.title}</span><small>{hasResponse ? "Answered" : "Not answered"}</small></div><button type="button" onClick={() => editSection(section.id)}>Edit</button></div>
                  {hasResponse ? (
                    <div className="relationship-reflection-summary-content">
                      {section.prompts.map((prompt) => {
                        const choices = response.answers[prompt.id] ?? [];
                        return choices.length ? <p key={prompt.id}><strong>{prompt.question}</strong><span>{choices.join(", ")}</span></p> : null;
                      })}
                      {response.notes.trim() && <p><strong>Personal notes</strong><span>{response.notes.trim()}</span></p>}
                    </div>
                  ) : <p className="relationship-reflection-unanswered">No reflections added yet.</p>}
                </article>
              );
            })}
          </div>
          <p className="relationship-reflection-note">{note}</p>
        </section>

        <section className="relationship-reflection-actions" aria-labelledby="relationship-reflection-actions-title">
          <div><p className="eyebrow"><span /> If you would like to continue</p><h3 id="relationship-reflection-actions-title">Take the next step<br /><em>at your own pace.</em></h3><p>Your reflections are not carried into either option below.</p></div>
          <div className="relationship-reflection-action-buttons">
            <Link className="button button-gold" href="/consultation?service=relationship-reading">Preview an enquiry <span aria-hidden="true">&#8599;</span></Link>
            <Link className="button button-dark" href="/dashboard#appointment-booking">Go to appointment booking <span aria-hidden="true">&#8599;</span></Link>
            <p>The enquiry is a local demo preview and is not sent or saved. Appointment requests use the existing customer dashboard and require sign-in.</p>
          </div>
        </section>
      </div>
    </section>
  );
}
