"use client";

import { useRef, useState, type FormEvent } from "react";

type ReflectionArea = "career" | "relationships" | "growth" | "wellbeing";
type AreaResponse = { choices: string[]; notes: string };
type HoroscopeResponse = { areas: Record<ReflectionArea, AreaResponse>; intention: string };

type ZodiacSign = {
  name: string;
  glyph: string;
  element: string;
  prompt: string;
  introduction: string;
  themes: string[];
  reflections: Record<ReflectionArea, string>;
};

const signs: ZodiacSign[] = [
  {
    name: "Aries", glyph: "♈", element: "Fire", prompt: "Where could a little patience help turn your first impulse into a thoughtful next step?",
    introduction: "In traditional astrology, Aries is associated with beginnings, initiative and directness. Consider how you want to use your energy, in ways that feel right for you.",
    themes: ["Initiative", "Courage", "Spontaneity", "Self-direction"],
    reflections: { career: "What is one idea you would like to move from thought into a manageable first step?", relationships: "How can you make room for both direct expression and another person's pace?", growth: "Where might curiosity help you pause before acting?", wellbeing: "What helps you balance activity with enough time to rest?" },
  },
  {
    name: "Taurus", glyph: "♉", element: "Earth", prompt: "Which routines help you feel grounded, and which might be ready for a gentle change?",
    introduction: "Taurus is traditionally linked with steadiness, sensory awareness and tending what matters. These themes can be a prompt to notice where comfort and change meet in your life.",
    themes: ["Steadiness", "Patience", "Practical care", "Appreciation"],
    reflections: { career: "What kind of steady progress would feel meaningful in your work or learning?", relationships: "How do you show care, and how do you like to receive it?", growth: "What familiar habit still serves you, and what might you update?", wellbeing: "Which everyday routine helps you feel more settled?" },
  },
  {
    name: "Gemini", glyph: "♊", element: "Air", prompt: "What conversation or idea deserves more of your attention today?",
    introduction: "Gemini is traditionally associated with curiosity, exchange and learning. You might use these themes to reflect on the ideas and conversations currently shaping your attention.",
    themes: ["Curiosity", "Communication", "Adaptability", "Learning"],
    reflections: { career: "What subject or skill would you enjoy exploring more deeply?", relationships: "Which conversation could benefit from asking one more open question?", growth: "How do you choose which ideas deserve your focus?", wellbeing: "What helps give your mind a little breathing room?" },
  },
  {
    name: "Cancer", glyph: "♋", element: "Water", prompt: "How can you make room for your own needs while caring for the people close to you?",
    introduction: "Cancer is often connected in traditional astrology with care, belonging and emotional awareness. Reflect on the kinds of support and boundaries that help you feel at home in yourself.",
    themes: ["Care", "Belonging", "Sensitivity", "Nurturing"],
    reflections: { career: "What would help your work feel more supportive or sustainable?", relationships: "How can you express a need while remaining open to another perspective?", growth: "What have you learned about caring for yourself as well as others?", wellbeing: "Which small act of comfort or support could you make room for?" },
  },
  {
    name: "Leo", glyph: "♌", element: "Fire", prompt: "What would you create if you gave yourself permission to enjoy the process?",
    introduction: "Leo is traditionally associated with creative expression, warmth and wholehearted participation. These themes invite reflection on what you enjoy sharing, without needing to perform for anyone.",
    themes: ["Creativity", "Generosity", "Confidence", "Playfulness"],
    reflections: { career: "Where could you bring more of your own ideas or creative voice?", relationships: "How do you give appreciation, and what makes you feel appreciated?", growth: "What would you try if the process mattered more than the result?", wellbeing: "What enjoyable activity helps you feel present?" },
  },
  {
    name: "Virgo", glyph: "♍", element: "Earth", prompt: "Where would progress feel better than perfection right now?",
    introduction: "Virgo is traditionally linked with observation, practical care and refinement. You might reflect on how attention to detail can support you while leaving room for imperfection.",
    themes: ["Discernment", "Craft", "Service", "Practicality"],
    reflections: { career: "What is one useful improvement you could make without needing to perfect everything?", relationships: "How can you offer help while checking what support is actually wanted?", growth: "What standard could you soften to make progress more possible?", wellbeing: "Which simple routine helps your day feel more manageable?" },
  },
  {
    name: "Libra", glyph: "♎", element: "Air", prompt: "Which small choice could bring more balance to a relationship or routine?",
    introduction: "Libra is traditionally associated with consideration, aesthetics and relating. These themes can help you think about balance while remembering that your own needs belong in the picture too.",
    themes: ["Consideration", "Balance", "Cooperation", "Aesthetic sense"],
    reflections: { career: "What collaboration or perspective could help you make a thoughtful decision?", relationships: "Where could a clear, kind conversation support mutual understanding?", growth: "How do you include your own point of view when weighing choices?", wellbeing: "What would make your daily environment feel a little more easeful?" },
  },
  {
    name: "Scorpio", glyph: "♏", element: "Water", prompt: "What are you ready to understand more honestly, one step at a time?",
    introduction: "Scorpio is often linked in traditional astrology with depth, privacy and change. Consider what you want to understand more fully, at a pace that feels comfortable and safe for you.",
    themes: ["Depth", "Resourcefulness", "Privacy", "Renewal"],
    reflections: { career: "Which challenge would you like to approach with patience and clear information?", relationships: "What helps you build trust while respecting your boundaries?", growth: "What are you ready to look at with more honesty or gentleness?", wellbeing: "What helps you feel supported when you need time to process?" },
  },
  {
    name: "Sagittarius", glyph: "♐", element: "Fire", prompt: "What new perspective could make a familiar question feel more open?",
    introduction: "Sagittarius is traditionally associated with exploration, perspective and seeking meaning. Use these ideas as an invitation to stay curious while keeping your choices grounded in real circumstances.",
    themes: ["Exploration", "Perspective", "Meaning", "Openness"],
    reflections: { career: "What new perspective or learning opportunity would you like to explore?", relationships: "How might sharing an interest create space for connection?", growth: "Which belief or assumption would you like to examine with curiosity?", wellbeing: "What kind of change of scene or pace helps you reset?" },
  },
  {
    name: "Capricorn", glyph: "♑", element: "Earth", prompt: "Which goal still feels meaningful, and what is one sustainable step toward it?",
    introduction: "Capricorn is traditionally linked with commitment, structure and long-term effort. Reflect on goals that matter to you, including the support and flexibility that make them sustainable.",
    themes: ["Commitment", "Structure", "Responsibility", "Long-term thinking"],
    reflections: { career: "Which long-term aim still feels aligned with what matters to you?", relationships: "How can reliability and warmth both have a place in your connections?", growth: "What have you learned about pacing yourself toward a goal?", wellbeing: "Where might a realistic boundary help protect your time or energy?" },
  },
  {
    name: "Aquarius", glyph: "♒", element: "Air", prompt: "How can you make space for both your individuality and your sense of belonging?",
    introduction: "Aquarius is traditionally associated with originality, ideas and community. You might reflect on how to stay true to your perspective while remaining connected to others.",
    themes: ["Originality", "Community", "Ideas", "Independence"],
    reflections: { career: "What idea would you like to test, share or develop with others?", relationships: "How do you balance independence with the connection you value?", growth: "Which part of your perspective feels worth expressing more clearly?", wellbeing: "What kind of community or shared activity helps you feel included?" },
  },
  {
    name: "Pisces", glyph: "♓", element: "Water", prompt: "What helps you distinguish a useful intuition from a feeling that needs more time?",
    introduction: "Pisces is traditionally connected with imagination, empathy and sensitivity. These themes invite you to value compassion while also making room for clarity and supportive boundaries.",
    themes: ["Imagination", "Empathy", "Sensitivity", "Reflection"],
    reflections: { career: "Where could imagination help you approach a task in a fresh way?", relationships: "How can you show care while staying attentive to your own limits?", growth: "What helps you give an impression time before deciding what it means?", wellbeing: "Which quiet or creative practice helps you feel replenished?" },
  },
];

const signStartDates = [
  { month: 1, day: 20, name: "Aquarius" },
  { month: 2, day: 19, name: "Pisces" },
  { month: 3, day: 21, name: "Aries" },
  { month: 4, day: 20, name: "Taurus" },
  { month: 5, day: 21, name: "Gemini" },
  { month: 6, day: 21, name: "Cancer" },
  { month: 7, day: 23, name: "Leo" },
  { month: 8, day: 23, name: "Virgo" },
  { month: 9, day: 23, name: "Libra" },
  { month: 10, day: 23, name: "Scorpio" },
  { month: 11, day: 22, name: "Sagittarius" },
  { month: 12, day: 22, name: "Capricorn" },
];

const reflectionAreas: { id: ReflectionArea; title: string; prompt: (sign: ZodiacSign) => string; options: string[] }[] = [
  { id: "career", title: "Career and learning", prompt: (sign) => sign.reflections.career, options: ["Clarity", "Learning", "Collaboration", "A manageable next step", "Time to reconsider"] },
  { id: "relationships", title: "Relationships", prompt: (sign) => sign.reflections.relationships, options: ["Listening", "Honest conversation", "Connection", "Boundaries", "Patience"] },
  { id: "growth", title: "Personal growth", prompt: (sign) => sign.reflections.growth, options: ["Curiosity", "Consistency", "Self-kindness", "Confidence", "Openness to change"] },
  { id: "wellbeing", title: "Well-being", prompt: (sign) => sign.reflections.wellbeing, options: ["Rest", "Support", "A gentle routine", "Creative time", "Fewer commitments"] },
];

const areaLabels: Record<ReflectionArea, string> = {
  career: "Career and learning",
  relationships: "Relationships",
  growth: "Personal growth",
  wellbeing: "Well-being",
};

function createEmptyResponse(): HoroscopeResponse {
  return {
    areas: {
      career: { choices: [], notes: "" },
      relationships: { choices: [], notes: "" },
      growth: { choices: [], notes: "" },
      wellbeing: { choices: [], notes: "" },
    },
    intention: "",
  };
}

function estimateSignFromDate(dateValue: string): { sign: ZodiacSign; nearTransition: boolean } | null {
  const [year, month, day] = dateValue.split("-").map(Number);
  if (!year || !month || !day) return null;

  const dateKey = month * 100 + day;
  const signName = [...signStartDates]
    .filter((start) => start.month * 100 + start.day <= dateKey)
    .sort((a, b) => b.month * 100 + b.day - (a.month * 100 + a.day))[0]?.name ?? "Capricorn";
  const sign = signs.find((item) => item.name === signName);
  if (!sign) return null;

  const birthDay = Date.UTC(year, month - 1, day);
  const nearTransition = signStartDates.some((start) => {
    const transition = Date.UTC(year, start.month - 1, start.day);
    return Math.abs(birthDay - transition) <= 2 * 24 * 60 * 60 * 1000;
  });

  return { sign, nearTransition };
}

export default function HoroscopeExplorer() {
  const [selectedName, setSelectedName] = useState("Aries");
  const [birthDate, setBirthDate] = useState("");
  const [estimateNote, setEstimateNote] = useState<string | null>(null);
  const [responsesBySign, setResponsesBySign] = useState<Record<string, HoroscopeResponse>>({});
  const [openArea, setOpenArea] = useState<ReflectionArea | null>("career");
  const areaButtons = useRef<Partial<Record<ReflectionArea, HTMLButtonElement | null>>>({});
  const selectedSign = signs.find((sign) => sign.name === selectedName) ?? signs[0];
  const response = responsesBySign[selectedSign.name] ?? createEmptyResponse();
  const answeredAreas = reflectionAreas.filter(({ id }) => response.areas[id].choices.length > 0 || response.areas[id].notes.trim().length > 0).length;

  function selectSign(name: string) {
    setSelectedName(name);
    setEstimateNote(null);
  }

  function handleBirthDateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = estimateSignFromDate(birthDate);
    if (!result) return;

    selectSign(result.sign.name);
    setEstimateNote(
      result.nearTransition
        ? `Your date-based estimate is ${result.sign.name}. Your birthday is close to a commonly listed sign change, so the exact Sun sign may depend on your birth year, time, and time zone. This date-only estimate may be uncertain.`
        : `Your date-based Sun sign estimate is ${result.sign.name}. Common calendar ranges are approximate; exact transition dates can vary by year and time zone.`,
    );
  }

  function updateArea(area: ReflectionArea, nextArea: AreaResponse) {
    setResponsesBySign((current) => {
      const currentResponse = current[selectedSign.name] ?? createEmptyResponse();
      return { ...current, [selectedSign.name]: { ...currentResponse, areas: { ...currentResponse.areas, [area]: nextArea } } };
    });
  }

  function toggleChoice(area: ReflectionArea, choice: string) {
    const currentArea = response.areas[area];
    const choices = currentArea.choices.includes(choice)
      ? currentArea.choices.filter((item) => item !== choice)
      : [...currentArea.choices, choice];
    updateArea(area, { ...currentArea, choices });
  }

  function updateIntention(intention: string) {
    setResponsesBySign((current) => {
      const currentResponse = current[selectedSign.name] ?? createEmptyResponse();
      return { ...current, [selectedSign.name]: { ...currentResponse, intention } };
    });
  }

  function editArea(area: ReflectionArea) {
    setOpenArea(area);
    window.requestAnimationFrame(() => areaButtons.current[area]?.focus());
  }

  function resetReflection() {
    if (!window.confirm(`Clear your ${selectedSign.name} reflection notes and intention from this page?`)) return;
    setResponsesBySign((current) => ({ ...current, [selectedSign.name]: createEmptyResponse() }));
    setOpenArea("career");
    window.requestAnimationFrame(() => areaButtons.current.career?.focus());
  }

  return (
    <section className="horoscope-explorer section-wrap" id="horoscope-selector" aria-labelledby="sign-selector-title">
      <div className="horoscope-selector-head" data-reveal>
        <p className="eyebrow"><span /> Your sign, your reflection</p>
        <h2 id="sign-selector-title">Personal Horoscope &amp; Self-Reflection Guide</h2>
        <p>Choose a Sun sign to explore general traditional themes and optional prompts for your own reflection.</p>
      </div>

      <div className="horoscope-sign-finder">
        <p className="horoscope-sign-finder-title">Not sure of your sign?</p>
        <form onSubmit={handleBirthDateSubmit}>
          <div>
            <label htmlFor="horoscope-birth-date">Date of birth</label>
            <input
              id="horoscope-birth-date"
              name="horoscopeBirthDate"
              type="date"
              value={birthDate}
              onChange={(event) => {
                setBirthDate(event.target.value);
                setEstimateNote(null);
              }}
              required
            />
          </div>
          <button className="button button-dark" type="submit">Find my Sun sign</button>
        </form>
        <p className="horoscope-sign-finder-note">This private, date-based estimate is not saved. Common date ranges are approximate, especially near sign changes; birth time and time zone can affect the exact Sun sign. This is not a full birth chart.</p>
        {estimateNote && <p className="horoscope-sign-estimate" role="status" aria-live="polite">{estimateNote}</p>}
      </div>

      <div className="sign-grid" role="group" aria-label="Choose your Sun sign">
        {signs.map((sign) => (
          <button
            className={"sign-button" + (selectedSign.name === sign.name ? " is-selected" : "")}
            type="button"
            key={sign.name}
            aria-pressed={selectedSign.name === sign.name}
            aria-controls="horoscope-reading"
            onClick={() => selectSign(sign.name)}
          >
            <span className="sign-glyph" aria-hidden="true">{sign.glyph}</span>
            <span>{sign.name}</span>
          </button>
        ))}
      </div>

      <article key={selectedSign.name} className="horoscope-reading horoscope-sign-profile" id="horoscope-reading" aria-live="polite" aria-labelledby="horoscope-sign-name">
        <div className="horoscope-reading-mark" aria-hidden="true">{selectedSign.glyph}</div>
        <div className="horoscope-sign-profile-copy">
          <p className="horoscope-sign-meta">{selectedSign.element} sign · General traditional themes</p>
          <h3 id="horoscope-sign-name">{selectedSign.name}</h3>
          <p className="horoscope-sign-introduction">{selectedSign.introduction}</p>
          <ul className="horoscope-theme-list" aria-label={`${selectedSign.name} general themes`}>
            {selectedSign.themes.map((theme) => <li key={theme}>{theme}</li>)}
          </ul>
          <blockquote className="horoscope-prompt"><span>A prompt to carry into your day</span>{selectedSign.prompt}</blockquote>
        </div>
        <span className="horoscope-reading-spark" aria-hidden="true">✦</span>
      </article>

      <section className="horoscope-reflection" aria-labelledby="horoscope-reflection-title">
        <div className="horoscope-reflection-heading">
          <div><p className="eyebrow"><span /> Your own perspective comes first</p><h3 id="horoscope-reflection-title">Explore what feels relevant</h3><p>These prompts are general and reflective. Your sign selection does not calculate a personalized chart or predict events.</p></div>
          <div className="horoscope-reflection-progress">
            <strong>{answeredAreas} / {reflectionAreas.length}</strong><span>areas explored</span>
            <div role="progressbar" aria-label="Reflection areas explored" aria-valuemin={0} aria-valuemax={reflectionAreas.length} aria-valuenow={answeredAreas}><span style={{ width: `${(answeredAreas / reflectionAreas.length) * 100}%` }} /></div>
          </div>
        </div>

        <div className="horoscope-reflection-sections">
          {reflectionAreas.map((area, index) => {
            const isOpen = openArea === area.id;
            const areaResponse = response.areas[area.id];
            const hasResponse = areaResponse.choices.length > 0 || areaResponse.notes.trim().length > 0;
            const panelId = `horoscope-reflection-panel-${area.id}`;
            const headingId = `horoscope-reflection-heading-${area.id}`;
            return (
              <article className="horoscope-reflection-area" key={area.id}>
                <h4 id={headingId}>
                  <button
                    ref={(node) => { areaButtons.current[area.id] = node; }}
                    className="horoscope-reflection-toggle"
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenArea(isOpen ? null : area.id)}
                  >
                    <span className="horoscope-reflection-number">0{index + 1}</span>
                    <span><strong>{area.title}</strong><small>{hasResponse ? "Reflections added" : "Optional · not answered yet"}</small></span>
                    <span aria-hidden="true" className="horoscope-reflection-toggle-mark">{isOpen ? "−" : "+"}</span>
                  </button>
                </h4>
                <div id={panelId} className="horoscope-reflection-panel" aria-labelledby={headingId} hidden={!isOpen}>
                  <p className="horoscope-reflection-question">{area.prompt(selectedSign)}</p>
                  <fieldset>
                    <legend>What would support this area for you? <span>(optional, choose any)</span></legend>
                    <div className="horoscope-reflection-choices">
                      {area.options.map((option, optionIndex) => {
                        const inputId = `horoscope-${selectedSign.name}-${area.id}-${optionIndex}`;
                        return (
                          <label htmlFor={inputId} key={option}>
                            <input id={inputId} type="checkbox" checked={areaResponse.choices.includes(option)} onChange={() => toggleChoice(area.id, option)} />
                            <span>{option}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                  <label className="horoscope-reflection-notes-label" htmlFor={`horoscope-notes-${selectedSign.name}-${area.id}`}>Personal notes <span>(optional)</span></label>
                  <textarea id={`horoscope-notes-${selectedSign.name}-${area.id}`} rows={3} maxLength={1000} value={areaResponse.notes} onChange={(event) => updateArea(area.id, { ...areaResponse, notes: event.target.value })} placeholder="Write a thought for yourself, or leave this blank." />
                </div>
              </article>
            );
          })}
        </div>

        <section className="horoscope-daily-intention" aria-labelledby="horoscope-intention-title">
          <div><p className="eyebrow"><span /> A small focus for today</p><h4 id="horoscope-intention-title">Set a daily intention</h4><p>{selectedSign.prompt}</p></div>
          <label htmlFor="horoscope-daily-intention">My intention <span>(optional)</span></label>
          <input id="horoscope-daily-intention" type="text" maxLength={180} value={response.intention} onChange={(event) => updateIntention(event.target.value)} placeholder="Today, I would like to..." />
        </section>

        <section className="horoscope-reflection-summary" aria-labelledby="horoscope-summary-title">
          <div className="horoscope-reflection-summary-heading"><div><p className="eyebrow"><span /> Your notes, at a glance</p><h4 id="horoscope-summary-title">{selectedSign.name} reflection summary</h4></div><button className="horoscope-reflection-reset" type="button" onClick={resetReflection}>Reset this sign&apos;s notes</button></div>
          <p className="horoscope-reflection-summary-intro">This editable summary contains only the choices and notes you add. Unanswered areas are fine to leave blank.</p>
          <div className="horoscope-reflection-summary-grid">
            {reflectionAreas.map((area) => {
              const areaResponse = response.areas[area.id];
              const hasResponse = areaResponse.choices.length > 0 || areaResponse.notes.trim().length > 0;
              return (
                <article className="horoscope-reflection-summary-card" key={area.id}>
                  <div><strong>{areaLabels[area.id]}</strong><small>{hasResponse ? "Answered" : "Not answered"}</small></div>
                  {hasResponse ? <p>{[...areaResponse.choices, ...(areaResponse.notes.trim() ? [areaResponse.notes.trim()] : [])].join(" · ")}</p> : <p className="horoscope-reflection-empty">No notes added yet.</p>}
                  <button type="button" onClick={() => editArea(area.id)}>Edit</button>
                </article>
              );
            })}
            <article className="horoscope-reflection-summary-card horoscope-intention-summary"><div><strong>Daily intention</strong><small>{response.intention.trim() ? "Set" : "Not set"}</small></div><p>{response.intention.trim() || "No intention added yet."}</p><button type="button" onClick={() => document.getElementById("horoscope-daily-intention")?.focus()}>Edit</button></article>
          </div>
          <p className="horoscope-reflection-privacy-note">Your reflections are held in temporary page memory only and are not saved or sent anywhere.</p>
        </section>
      </section>
    </section>
  );
}
