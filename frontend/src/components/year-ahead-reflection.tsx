"use client";

import { useRef, useState } from "react";
import Link from "next/link";

const planningSections = [
  {
    id: "priorities",
    title: "Personal goals and priorities",
    introduction: "Start with what matters to you now. Priorities can change, and you do not need to turn every hope into a goal.",
    prompts: [
      { id: "attention", question: "What would you like to give more attention to?", choices: ["Meaningful projects", "Rest and spaciousness", "Organizing commitments", "Relationships and connection", "Creativity or learning", "I am still deciding"] },
      { id: "year-feeling", question: "How would you like the year to feel?", choices: ["Steady", "Curious", "Connected", "Spacious", "Purposeful", "Open to change"] },
    ],
  },
  {
    id: "career",
    title: "Career, education and learning",
    introduction: "Reflect on growth in work or learning at a pace that fits your current circumstances.",
    prompts: [
      { id: "develop", question: "What would you like to develop?", choices: ["A practical skill", "Formal education", "A new area of work", "Confidence in a current role", "A sustainable routine", "I am exploring options"] },
      { id: "next-step", question: "What kind of next step feels realistic?", choices: ["Research possibilities", "Practice a skill", "Ask someone for guidance", "Protect time for learning", "Pause and reassess", "Not sure yet"] },
    ],
  },
  {
    id: "relationships",
    title: "Relationships and connections",
    introduction: "Think about the connections you value and the kind of care or communication you want to make room for.",
    prompts: [
      { id: "nurture", question: "Which connections would you like to nurture?", choices: ["Family or friends", "A partner or close relationship", "Community", "Professional connections", "My relationship with myself", "I would like more connection"] },
      { id: "supports", question: "What helps connection feel supportive to you?", choices: ["Regular check-ins", "Shared time", "Honest expectations", "Mutual support", "Respect for boundaries", "Room to reconnect gradually"] },
    ],
  },
  {
    id: "wellbeing",
    title: "Well-being and personal growth",
    introduction: "Notice everyday practices and qualities that help you feel grounded. This is a reflection prompt, not health advice.",
    prompts: [
      { id: "grounded", question: "What helps you feel more grounded?", choices: ["A regular rest routine", "Time outdoors", "Movement that feels comfortable", "Creative time", "Quiet or reflection", "Supportive community"] },
      { id: "quality", question: "What quality would you like to cultivate?", choices: ["Patience", "Self-trust", "Curiosity", "Consistency", "Flexibility", "Kindness toward myself"] },
    ],
  },
  {
    id: "challenges",
    title: "Challenges and opportunities",
    introduction: "Consider what support or perspective may help you meet uncertainty. No outcome is assumed or promised.",
    prompts: [
      { id: "uncertainty", question: "What could help when plans feel uncertain?", choices: ["Taking one small step", "Asking for support", "Revisiting my priorities", "Allowing more time", "Gathering useful information", "I am not sure yet"] },
      { id: "resource", question: "What resource might you make more room for?", choices: ["Time", "Supportive people", "A skill or experience", "A fresh perspective", "A small experiment", "Rest and recovery"] },
    ],
  },
  {
    id: "intentions",
    title: "Intentions for the year ahead",
    introduction: "Choose an intention as a gentle direction, not a rule. You can adjust it as life changes.",
    prompts: [
      { id: "intention", question: "Which intention feels meaningful to you?", choices: ["Choose a clear focus", "Practice healthy boundaries", "Stay open to learning", "Make room for rest", "Invest in connection", "Take things one step at a time"] },
      { id: "first-step", question: "What might be a small first step?", choices: ["Write down one priority", "Make time for a conversation", "Identify a helpful resource", "Try a manageable change", "Review this intention later", "I will decide when ready"] },
    ],
  },
] as const;

type PlanningSectionId = (typeof planningSections)[number]["id"];
type PlanningResponse = { answers: Record<string, string[]>; notes: string };
type PlanningResponses = Record<PlanningSectionId, PlanningResponse>;

function createEmptyResponses(): PlanningResponses {
  return {
    priorities: { answers: {}, notes: "" },
    career: { answers: {}, notes: "" },
    relationships: { answers: {}, notes: "" },
    wellbeing: { answers: {}, notes: "" },
    challenges: { answers: {}, notes: "" },
    intentions: { answers: {}, notes: "" },
  };
}

export default function YearAheadReflection({ note }: { note: string }) {
  const [responses, setResponses] = useState<PlanningResponses>(createEmptyResponses);
  const [openSection, setOpenSection] = useState<PlanningSectionId | null>("priorities");
  const sectionButtons = useRef<Partial<Record<PlanningSectionId, HTMLButtonElement | null>>>({});
  const answeredSections = planningSections.filter(({ id }) => {
    const response = responses[id];
    return response.notes.trim().length > 0 || Object.values(response.answers).some((choices) => choices.length > 0);
  }).length;

  function toggleAnswer(sectionId: PlanningSectionId, promptId: string, choice: string) {
    setResponses((current) => {
      const answers = { ...current[sectionId].answers };
      const selected = answers[promptId] ?? [];
      answers[promptId] = selected.includes(choice)
        ? selected.filter((item) => item !== choice)
        : [...selected, choice];
      return { ...current, [sectionId]: { ...current[sectionId], answers } };
    });
  }

  function setNotes(sectionId: PlanningSectionId, notes: string) {
    setResponses((current) => ({ ...current, [sectionId]: { ...current[sectionId], notes } }));
  }

  function editSection(sectionId: PlanningSectionId) {
    setOpenSection(sectionId);
    window.requestAnimationFrame(() => sectionButtons.current[sectionId]?.focus());
  }

  function resetPlanner() {
    if (!window.confirm("Clear all of your Year Ahead reflections and notes from this page?")) return;
    setResponses(createEmptyResponses());
    setOpenSection("priorities");
    window.requestAnimationFrame(() => sectionButtons.current.priorities?.focus());
  }

  return (
    <section className="year-ahead-planner" aria-labelledby="year-ahead-planner-title">
      <div className="year-ahead-planner-inner section-wrap">
        <header className="year-ahead-planner-intro">
          <p className="eyebrow"><span /> Year Ahead Reflection Planner</p>
          <h2 id="year-ahead-planner-title">Make room for<br /><em>what matters next.</em></h2>
          <p>Use these optional prompts to think through the coming year at your own pace. This planner organizes your reflections; it does not calculate personal transits or forecast what will happen.</p>
          <aside className="year-ahead-planner-privacy">
            <span aria-hidden="true">&#10022;</span>
            <p><strong>Your reflections stay here for this visit.</strong> Answers and notes are held only in temporary React memory. They are not saved, sent to a service, or attached to an enquiry.</p>
          </aside>
        </header>

        <div className="year-ahead-planner-progress">
          <div><strong>Planning at your pace</strong><span>{answeredSections} of {planningSections.length} sections answered</span></div>
          <div className="year-ahead-planner-progress-track" role="progressbar" aria-label="Planner sections answered" aria-valuemin={0} aria-valuemax={planningSections.length} aria-valuenow={answeredSections}>
            <span style={{ width: `${(answeredSections / planningSections.length) * 100}%` }} />
          </div>
        </div>

        <div className="year-ahead-planner-sections">
          {planningSections.map((section, sectionIndex) => {
            const isOpen = openSection === section.id;
            const response = responses[section.id];
            const hasResponse = response.notes.trim().length > 0 || Object.values(response.answers).some((choices) => choices.length > 0);
            const panelId = `year-ahead-panel-${section.id}`;
            const headingId = `year-ahead-heading-${section.id}`;

            return (
              <article className="year-ahead-planner-section" key={section.id}>
                <h3 id={headingId}>
                  <button
                    ref={(node) => { sectionButtons.current[section.id] = node; }}
                    className="year-ahead-planner-toggle"
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenSection(isOpen ? null : section.id)}
                  >
                    <span className="year-ahead-planner-index">{String(sectionIndex + 1).padStart(2, "0")}</span>
                    <span className="year-ahead-planner-heading-copy"><strong>{section.title}</strong><small>{hasResponse ? "Reflections added" : "Not answered yet · optional"}</small></span>
                    <span className="year-ahead-planner-chevron" aria-hidden="true">{isOpen ? "−" : "+"}</span>
                  </button>
                </h3>
                <div id={panelId} className="year-ahead-planner-panel" aria-labelledby={headingId} hidden={!isOpen}>
                  <p className="year-ahead-planner-section-intro">{section.introduction}</p>
                  {section.prompts.map((prompt) => (
                    <fieldset className="year-ahead-planner-question" key={prompt.id}>
                      <legend>{prompt.question} <span>(optional, choose any)</span></legend>
                      <div className="year-ahead-planner-choices">
                        {prompt.choices.map((choice, choiceIndex) => {
                          const inputId = `year-ahead-${section.id}-${prompt.id}-${choiceIndex}`;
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
                  <label className="year-ahead-planner-notes-label" htmlFor={`year-ahead-notes-${section.id}`}>Personal notes <span>(optional)</span></label>
                  <textarea id={`year-ahead-notes-${section.id}`} rows={3} maxLength={1200} value={response.notes} onChange={(event) => setNotes(section.id, event.target.value)} placeholder="Add a thought or leave this blank for now." />
                </div>
              </article>
            );
          })}
        </div>

        <section className="year-ahead-planner-summary" aria-labelledby="year-ahead-summary-title">
          <div className="year-ahead-planner-summary-heading">
            <div><p className="eyebrow"><span /> Bring your thoughts together</p><h3 id="year-ahead-summary-title">Your year-ahead summary</h3></div>
            <button className="year-ahead-planner-reset" type="button" onClick={resetPlanner}>Reset planner</button>
          </div>
          <p className="year-ahead-planner-summary-intro">This is a summary of what you selected or wrote. Unanswered sections remain clearly marked and are always optional.</p>
          <div className="year-ahead-planner-summary-grid">
            {planningSections.map((section) => {
              const response = responses[section.id];
              const hasResponse = response.notes.trim().length > 0 || Object.values(response.answers).some((choices) => choices.length > 0);
              return (
                <article className="year-ahead-planner-summary-card" key={section.id}>
                  <div className="year-ahead-planner-summary-card-heading"><div><span>{section.title}</span><small>{hasResponse ? "Answered" : "Not answered"}</small></div><button type="button" onClick={() => editSection(section.id)}>Edit</button></div>
                  {hasResponse ? (
                    <div className="year-ahead-planner-summary-content">
                      {section.prompts.map((prompt) => {
                        const choices = response.answers[prompt.id] ?? [];
                        return choices.length ? <p key={prompt.id}><strong>{prompt.question}</strong><span>{choices.join(", ")}</span></p> : null;
                      })}
                      {response.notes.trim() && <p><strong>Personal notes</strong><span>{response.notes.trim()}</span></p>}
                    </div>
                  ) : <p className="year-ahead-planner-unanswered">You can return to this section whenever you like.</p>}
                </article>
              );
            })}
          </div>
          <p className="year-ahead-planner-note">{note}</p>
        </section>

        <section className="year-ahead-planner-actions" aria-labelledby="year-ahead-actions-title">
          <div><p className="eyebrow"><span /> Continue if it feels useful</p><h3 id="year-ahead-actions-title">A thoughtful next step,<br /><em>on your terms.</em></h3><p>Your planner responses are not included in either option.</p></div>
          <div className="year-ahead-planner-action-buttons">
            <Link className="button button-gold" href="/consultation?service=year-ahead">Preview a Year Ahead enquiry <span aria-hidden="true">&#8599;</span></Link>
            <Link className="button button-dark" href="/dashboard#appointment-booking">Go to appointment booking <span aria-hidden="true">&#8599;</span></Link>
            <p>The enquiry is a local demo preview, not a sent or saved message. Appointment requests use the existing customer dashboard and require sign-in.</p>
          </div>
        </section>
      </div>
    </section>
  );
}
