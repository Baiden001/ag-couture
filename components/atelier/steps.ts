export type AtelierStep = {
  readonly kicker: string;
  readonly title: string;
  readonly body: string;
  readonly note?: string;
  readonly cta?: string;
};

export const ATELIER_STEPS: readonly AtelierStep[] = [
  {
    kicker: "Inside the atelier",
    title: "From the cutting table to you.",
    body: "Scroll to follow one Dara dress, from a bolt of fabric to the woman wearing it.",
    note: "— keep scrolling ↓",
  },
  {
    kicker: "Stage 1 · The fabric",
    title: "Unrolled by hand.",
    body: "Every print is unrolled, smoothed and checked across the table before a single cut is made.",
  },
  {
    kicker: "Stage 2 · Pattern & cut",
    title: "Cut with tailor's shears.",
    body: "Paper patterns are pinned down and every panel is cut by hand, so the print falls exactly where it should.",
  },
  {
    kicker: "Stage 3 · Measure & fit",
    title: "Fitted on the form.",
    body: "Waist and bust are measured, then each panel is draped and pinned on the dress form before a stitch is sewn.",
  },
  {
    kicker: "Stage 4 · The sewing",
    title: "Sewn seam by seam.",
    body: "The long seams run through the treadle machine, a lockstitch every few millimetres. Then the pins come out and every button is sewn on by hand.",
  },
  {
    kicker: "Stage 5 · Presentation",
    title: "Every side, finished.",
    body: "Front, back and every seam in between. It looks as good leaving the room as entering it.",
  },
  {
    kicker: "The Dara Girlie Dress",
    title: "Ready to be worn.",
    body: "Not made to compete with the woman wearing it — made to amplify her.",
    cta: "See every print",
  },
];
