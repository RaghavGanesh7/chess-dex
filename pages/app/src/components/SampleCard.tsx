import { FormDots } from "./ui";
import type { Outcome } from "../../../../services/types";

const FORM: Outcome[] = [
  "loss",
  "loss",
  "loss",
  "win",
  "draw",
  "win",
  "loss",
  "win",
  "win",
  "loss",
];

const Chip = ({
  label,
  children,
  tone,
}: {
  label: string;
  children: React.ReactNode;
  tone?: "warn";
}) => (
  <span className="inline-flex items-center gap-1.5 rounded bg-raised px-2 py-0.5 text-xs">
    <span className="text-muted">{label}</span>
    <span className={tone === "warn" ? "text-warn" : "text-fg"}>
      {children}
    </span>
  </span>
);

/** A static picture of the in-page card, with made-up example data. */
export const SampleCard = () => (
  <figure className="m-0">
    <div
      className="w-full max-w-md rounded-lg border border-line bg-surface p-3 shadow-sm"
      aria-label="Example ChessDex card"
    >
      <div className="flex items-center gap-2 text-xs">
        <span className="text-sm font-bold text-fg">example_player</span>
        <span className="text-muted">#042</span>
        <span className="font-semibold text-warn">Seen 2× · 1W 1L 0D</span>
      </div>
      <p className="my-1.5 text-sm font-semibold text-fg">
        On a 3-game losing streak · often loses on time
      </p>
      <div className="flex flex-wrap gap-1.5">
        <Chip label="Blitz">1184 · peak 1260</Chip>
        <Chip label="Last 10">
          <span className="inline-flex items-center gap-1.5">
            <FormDots results={FORM} /> 4W 5L 1D
          </span>
        </Chip>
        <Chip label="Account">3 yr</Chip>
        <Chip label="Losses">42% time · 33% resign</Chip>
        <Chip label="As Black">Caro-Kann Defense 55%</Chip>
      </div>
      <p className="mt-2 text-xs text-muted">38 recent blitz games</p>
    </div>
    <figcaption className="mt-1.5 text-xs text-muted">
      Example with made-up data.
    </figcaption>
  </figure>
);
