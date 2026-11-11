import type { Outcome } from "../../../../services/types";
import type { ButtonHTMLAttributes, ReactNode } from "react";

const Section = ({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) => (
  <section className="rounded-lg border border-line bg-surface p-3">
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <h2 className="text-sm font-semibold text-fg">{title}</h2>
      {note ? <span className="text-xs text-muted">{note}</span> : null}
    </div>
    {children}
  </section>
);

const DOT_CLASS: Record<Outcome, string> = {
  win: "bg-good",
  loss: "bg-bad",
  draw: "bg-draw",
};
const DOT_WORD: Record<Outcome, string> = {
  win: "win",
  loss: "loss",
  draw: "draw",
};

/** Recent results, newest first. */
const FormDots = ({ results }: { results: Outcome[] }) => (
  <span
    className="inline-flex items-center gap-1"
    role="img"
    aria-label={`Recent results, newest first: ${results.map((r) => DOT_WORD[r]).join(", ")}`}
  >
    {results.map((result, i) => (
      <span
        key={i}
        className={`h-2.5 w-2.5 rounded-full ${DOT_CLASS[result]}`}
      />
    ))}
  </span>
);

const Record3 = ({
  win,
  loss,
  draw,
}: {
  win: number;
  loss: number;
  draw: number;
}) => (
  <span className="whitespace-nowrap font-medium tabular-nums">
    <span className="text-good">{win}W</span>{" "}
    <span className="text-bad">{loss}L</span>{" "}
    <span className="text-muted">{draw}D</span>
  </span>
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "plain" | "danger";
};

const Button = ({
  variant = "plain",
  className = "",
  type = "button",
  ...props
}: ButtonProps) => {
  const styles = {
    primary: "bg-accent text-accent-fg hover:opacity-90 border-transparent",
    plain: "bg-surface text-fg hover:bg-raised border-line",
    danger: "bg-surface text-bad hover:bg-raised border-line",
  }[variant];
  return (
    <button
      type={type}
      className={`rounded-md border px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  );
};

const Toggle = ({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) => (
  <label className="flex cursor-pointer items-start justify-between gap-3 py-1.5">
    <span>
      <span className="block text-sm text-fg">{label}</span>
      {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </span>
    <input
      type="checkbox"
      role="switch"
      className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--accent))]"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
    />
  </label>
);

const Tag = ({
  children,
  tone = "plain",
}: {
  children: ReactNode;
  tone?: "plain" | "warn" | "dex";
}) => {
  const styles = {
    plain: "bg-raised text-fg",
    warn: "bg-raised text-warn",
    dex: "bg-raised text-dex",
  }[tone];
  return (
    <span
      className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${styles}`}
    >
      {children}
    </span>
  );
};

const Empty = ({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) => (
  <div className="rounded-lg border border-dashed border-line p-5 text-center">
    <p className="text-sm font-semibold text-fg">{title}</p>
    {children ? (
      <div className="mt-1 text-sm text-muted">{children}</div>
    ) : null}
  </div>
);

const inputClass =
  "w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm text-fg placeholder:text-muted";

const selectClass =
  "rounded-md border border-line bg-surface px-2 py-1.5 text-sm text-fg";

const Logo = ({ size = 20 }: { size?: number }) => (
  <img
    src={chrome.runtime.getURL("icon-128.png")}
    width={size}
    height={size}
    alt=""
    className="rounded"
  />
);

export {
  Section,
  FormDots,
  Record3,
  Button,
  Toggle,
  Tag,
  Empty,
  inputClass,
  selectClass,
  Logo,
};
