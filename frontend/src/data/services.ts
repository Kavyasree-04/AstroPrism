export type AstrologyService = {
  slug: string;
  number: string;
  title: string;
  symbol: string;
  cardDescription: string;
  intro: string;
  topics: { title: string; description: string }[];
  reflection: string;
  note: string;
};

export const astrologyServices: AstrologyService[] = [
  {
    slug: "birth-chart",
    number: "01",
    title: "Birth Chart Reading",
    symbol: "☼",
    cardDescription: "Explore the placements and patterns in a natal chart as a lens for self-reflection.",
    intro: "A birth chart reading explores the symbols associated with the sky at the time and place of birth. It can offer a structured starting point for reflecting on personality, needs, and recurring themes.",
    topics: [
      { title: "Core chart themes", description: "Look at selected placements and chart patterns as traditional astrological symbols." },
      { title: "Sun, Moon, and rising", description: "Explore the familiar trio as three different lenses for reflection, when birth details allow." },
      { title: "Questions you bring", description: "Use the chart as a starting point for the areas of life you want to think about." },
    ],
    reflection: "Which parts of this chart language feel useful to explore in your own experience?",
    note: "Birth time and location can affect chart details. The astrologer can confirm what information is needed before any consultation.",
  },
  {
    slug: "relationship-reading",
    number: "02",
    title: "Relationship Reading",
    symbol: "☾",
    cardDescription: "Reflect on relationship themes with curiosity, care, and respect for each person's agency.",
    intro: "A relationship reading uses astrology as a reflective lens for a conversation about connection, communication, and understanding one another. It does not score compatibility or predict relationship outcomes.",
    topics: [
      { title: "Communication styles", description: "Reflect on different ways of expressing ideas, needs, and feelings." },
      { title: "Needs and boundaries", description: "Consider what helps each person feel understood and respected." },
      { title: "Shared patterns", description: "Notice points of ease or tension as prompts for conversation, not as a score of compatibility." },
    ],
    reflection: "What would you like to understand better about the way you relate?",
    note: "A reading can support reflection and conversation. It cannot decide the future or outcome of a relationship.",
  },
  {
    slug: "year-ahead",
    number: "03",
    title: "Year Ahead Reading",
    symbol: "✳",
    cardDescription: "Reflect on your priorities and intentions for the coming year through a grounded, astrology-informed conversation.",
    intro: "A year-ahead reading is a reflective conversation about themes and priorities you may want to consider over the coming months. Astrology offers an interpretive lens, not a guarantee of events or outcomes.",
    topics: [
      { title: "Themes over time", description: "Review broad cycles as a way to organize questions about the coming months." },
      { title: "Timing for reflection", description: "Explore dates or periods that may invite attention, while keeping plans grounded in your real circumstances." },
      { title: "Your priorities", description: "Bring the parts of life you are considering and shape the conversation around them." },
    ],
    reflection: "What would you like to make more room for in the year ahead?",
    note: "Astrological timing is interpretive. This reading does not promise specific events or outcomes.",
  },
];

