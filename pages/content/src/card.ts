import type { CardView, Outcome, Settings } from "../../../services/types";

/**
 * The in-page card: a small pill beside the opponent's name and a card with a
 * verdict line and a few chips. Plain DOM inside a shadow root, so the host
 * page's styles and scripts are untouched and nothing here loads a framework.
 */

const CSS = `
:host{all:initial}
.r{font:12px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--bg:#262522;--fg:#ecebe9;--mut:#a8a6a2;--bd:#45423e;--chip:#33312e;--good:#81b64c;--bad:#e5695f;--warn:#e3aa3d;--draw:#8f8d8a;--link:#a6c8ff}
.r.light{--bg:#fff;--fg:#1d1d1b;--mut:#5c5b58;--bd:#d6d5d2;--chip:#f1f0ee;--good:#3c8a2e;--bad:#c2382f;--warn:#9a6200;--draw:#9b9a97;--link:#1757a6}
.pill,.card{position:fixed;z-index:2147483000;box-sizing:border-box;background:var(--bg);color:var(--fg);border:1px solid var(--bd);box-shadow:0 2px 10px rgba(0,0,0,.28)}
.pill{display:flex;align-items:center;gap:6px;height:24px;padding:0 9px;border-radius:12px;cursor:pointer;font-weight:600;user-select:none;white-space:nowrap}
.pill:focus-visible,button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid var(--link);outline-offset:1px}
.pill b{color:var(--mut);font-weight:700;letter-spacing:.02em}
.card{width:300px;max-width:calc(100vw - 16px);border-radius:8px;padding:8px 10px 7px}
.hd{display:flex;align-items:center;gap:6px;cursor:grab;min-height:20px}
.hd a{color:var(--fg);font-weight:700;font-size:13px;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd a:hover{text-decoration:underline}
.no,.seen{color:var(--mut);white-space:nowrap}
.seen{color:var(--warn);font-weight:600}
.sp{flex:1}
button{font:inherit;color:var(--mut);background:none;border:0;padding:2px 5px;border-radius:4px;cursor:pointer}
button:hover{color:var(--fg);background:var(--chip)}
.verdict{font-size:13px;font-weight:600;margin:4px 0 7px}
.chips{display:flex;flex-wrap:wrap;gap:5px}
.chip{display:inline-flex;align-items:center;gap:5px;background:var(--chip);border-radius:5px;padding:2px 7px;color:var(--fg);text-decoration:none;max-width:100%}
a.chip:hover{outline:1px solid var(--bd)}
.k{color:var(--mut)}
.v{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.good .v{color:var(--good)}.bad .v{color:var(--bad)}.warn .v{color:var(--warn)}
.dots{display:inline-flex;gap:2px}
.d{width:7px;height:7px;border-radius:50%;background:var(--draw)}
.d.win{background:var(--good)}.d.loss{background:var(--bad)}
.ft{display:flex;align-items:center;gap:6px;margin-top:6px;color:var(--mut)}
.note{margin-top:5px;color:var(--mut);white-space:pre-wrap;overflow-wrap:anywhere;max-height:3.6em;overflow:hidden}
.msg{margin:4px 0}
.wide{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;column-gap:12px;row-gap:5px;padding:6px 10px}
.wide .verdict{margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wide .ft{margin:0}
.wide .chips,.wide .note,.wide .msg,.wide form{grid-column:1/-1;margin:0}
.wide .chips{grid-row:2}
.wide .go{justify-self:start}
.nonote .note{display:none}
.wide .sn{display:none}
form{display:flex;gap:5px;margin-top:5px}
input{flex:1;min-width:0;font:inherit;color:var(--fg);background:var(--chip);border:1px solid var(--bd);border-radius:4px;padding:3px 6px}
.go{color:var(--fg);background:var(--chip);border:1px solid var(--bd)}
[hidden]{display:none!important}
@media (prefers-reduced-motion:no-preference){.card{transition:opacity .12s}}
`;

type Child = Node | string | null | undefined | false;

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  ...children: Child[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  for (const child of children) if (child) node.append(child);
  return node;
};

const dots = (results: Outcome[]): HTMLElement => {
  const wrap = el("span", "dots");
  wrap.setAttribute("aria-hidden", "true");
  for (const result of results) wrap.append(el("span", `d ${result}`));
  return wrap;
};

interface Anchors {
  bar: Element | null;
  limit: Element | null;
  below: Element | null;
  over: Element | null;
}

interface CardHost {
  anchors(): Anchors;
  settings(): Settings;
  openPanel(): void;
  savePosition(position: { x: number; y: number }): void;
  profileUrl(username: string): string;
}

interface CardUi {
  loading(username: string): void;
  show(card: CardView): void;
  error(username: string, message: string, retry: () => void): void;
  ask(submit: (username: string) => void): void;
  /** Hide everything but the pill until the game is over. */
  setHeld(held: boolean): void;
  toggle(): void;
  place(): void;
  remove(): void;
}

const OVERLAY_SECONDS = 8;

const createCard = (host: CardHost): CardUi => {
  const root = el("chessdex-card" as "div");
  const shadow = root.attachShadow({ mode: "open" });
  const style = el("style");
  style.textContent = CSS;
  const wrap = el("div", "r");
  const pill = el("div", "pill");
  pill.tabIndex = 0;
  pill.setAttribute("role", "button");
  const card = el("div", "card");
  card.setAttribute("role", "complementary");
  card.setAttribute("aria-label", "ChessDex scouting card");
  wrap.append(pill, card);
  shadow.append(style, wrap);

  let collapsed = host.settings().collapsedByDefault;
  let held = false;
  let pinned = false;
  let overlay = false;
  let timer = 0;
  let frame = 0;
  let hasContent = false;
  let redraw: (() => void) | null = null;

  const mount = (): void => {
    if (!root.isConnected) document.documentElement.append(root);
    const choice = host.settings().theme;
    let light = choice === "light";
    if (choice === "auto") {
      const rgb = getComputedStyle(document.body).backgroundColor.match(/\d+/g);
      light =
        !!rgb &&
        (Number(rgb[0]) * 299 + Number(rgb[1]) * 587 + Number(rgb[2]) * 114) /
          1000 >
          150;
    }
    wrap.classList.toggle("light", light);
  };

  const place = (): void => {
    if (!root.isConnected) return;
    const { bar, limit, below, over } = host.anchors();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const barRect = bar?.getBoundingClientRect();
    let pillRight = vw - 12;
    let pillTop = 12;
    if (barRect && barRect.width > 0) {
      const limitRect = limit?.getBoundingClientRect();
      pillRight =
        limitRect && limitRect.left > barRect.left
          ? limitRect.left - 8
          : barRect.right - 8;
      pillTop = barRect.top + (barRect.height - pill.offsetHeight) / 2;
    }
    pill.style.left = `${Math.max(4, pillRight - pill.offsetWidth)}px`;
    pill.style.top = `${Math.max(4, pillTop)}px`;

    const visible = hasContent && !collapsed && !held;
    card.hidden = !visible;
    pill.setAttribute("aria-expanded", String(visible));
    if (!visible) return;

    const settings = host.settings();
    const mode = settings.cardPosition;
    card.style.width = "";
    card.classList.remove("wide", "nonote");
    overlay = false;
    let x: number;
    let y: number;
    if (mode === "custom" && settings.customPosition) {
      ({ x, y } = settings.customPosition);
    } else if (mode === "top-right") {
      x = vw - card.offsetWidth - 12;
      y = 12;
    } else if (mode === "bottom-right") {
      x = vw - card.offsetWidth - 12;
      y = vh - card.offsetHeight - 12;
    } else if (mode === "bottom-left") {
      x = 12;
      y = vh - card.offsetHeight - 12;
    } else {
      // First choice: a flat strip in the free space under the board, covering nothing.
      const anchor = below?.getBoundingClientRect();
      if (anchor && anchor.width >= 420) {
        card.classList.add("wide");
        card.style.width = `${Math.min(anchor.width, 720)}px`;
      }
      const fits = (): boolean =>
        !!anchor &&
        anchor.width >= 420 &&
        anchor.bottom + 6 + card.offsetHeight <= vh - 2;
      // A saved note makes the strip a row taller; if that is what stops it fitting, the note moves to a tooltip.
      if (!fits()) card.classList.add("nonote");
      if (anchor && fits()) {
        x = anchor.left;
        y = anchor.bottom + 6;
      } else {
        // Otherwise sit on the move list (never the board) for a few seconds, then fold into the pill.
        card.classList.remove("wide", "nonote");
        card.style.width = "";
        overlay = true;
        const side = over?.getBoundingClientRect();
        if (side && side.width > 0) {
          x = side.left + Math.max(0, (side.width - card.offsetWidth) / 2);
          y = Math.max(side.top + 8, pillTop + pill.offsetHeight + 6);
        } else {
          x = pillRight - card.offsetWidth;
          y = pillTop + pill.offsetHeight + 6;
        }
      }
    }
    card.style.left = `${Math.min(Math.max(4, x), Math.max(4, vw - card.offsetWidth - 4))}px`;
    card.style.top = `${Math.min(Math.max(4, y), Math.max(4, vh - card.offsetHeight - 4))}px`;
  };

  const schedule = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      place();
    });
  };

  const armOverlayTimer = (): void => {
    clearTimeout(timer);
    if (!overlay || pinned || collapsed) return;
    timer = window.setTimeout(() => {
      if (card.matches(":hover")) return armOverlayTimer();
      collapsed = true;
      place();
    }, OVERLAY_SECONDS * 1000);
  };

  const toggle = (): void => {
    if (held) return;
    collapsed = !collapsed;
    pinned = !collapsed;
    place();
  };

  const setPill = (
    label: string,
    results: Outcome[] = [],
    title = "Show or hide the ChessDex card",
  ): void => {
    pill.replaceChildren(
      el("b", "", "Dex"),
      label,
      ...(results.length ? [dots(results)] : []),
    );
    pill.title = title;
    pill.setAttribute("aria-label", `ChessDex: ${label}. ${title}`);
  };

  const header = (username: string, extra: Child[] = []): HTMLElement => {
    const link = el("a", "", username);
    link.href = host.profileUrl(username);
    link.target = "_blank";
    link.rel = "noopener";
    const close = el("button", "", "–");
    close.title = "Collapse";
    close.setAttribute("aria-label", "Collapse card");
    close.onclick = toggle;
    return el("div", "hd", link, ...extra, el("span", "sp"), close);
  };

  const render = (
    pillLabel: string,
    pillDots: Outcome[],
    ...children: Child[]
  ): void => {
    mount();
    hasContent = true;
    setPill(
      held ? "after the game" : pillLabel,
      held ? [] : pillDots,
      held
        ? "Hidden until the game ends (change this in ChessDex settings)"
        : undefined,
    );
    card.replaceChildren(
      ...children.filter((child): child is Node | string => !!child),
    );
    place();
    armOverlayTimer();
  };

  pill.onclick = toggle;
  pill.onkeydown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggle();
    }
  };

  // Drag the card by its header; the spot is remembered.
  card.addEventListener("pointerdown", (down) => {
    const target = down.target as Element;
    if (!target.closest(".hd") || target.closest("a,button")) return;
    const rect = card.getBoundingClientRect();
    const dx = down.clientX - rect.left;
    const dy = down.clientY - rect.top;
    let moved = false;
    const move = (event: PointerEvent) => {
      moved = true;
      card.style.left = `${event.clientX - dx}px`;
      card.style.top = `${event.clientY - dy}px`;
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      if (!moved) return;
      const end = card.getBoundingClientRect();
      pinned = true;
      host.savePosition({ x: Math.round(end.left), y: Math.round(end.top) });
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    down.preventDefault();
  });

  addEventListener("resize", schedule, { passive: true });
  addEventListener("scroll", schedule, { passive: true });

  const ui: CardUi = {
    loading(username) {
      redraw = () => ui.loading(username);
      render("…", [], header(username), el("div", "msg", "Scouting…"));
    },

    show(view) {
      redraw = () => ui.show(view);
      const chips = el("div", "chips");
      for (const chip of view.chips) {
        const node = chip.href ? el("a", "chip") : el("span", "chip");
        if (chip.href) {
          (node as HTMLAnchorElement).href = chip.href;
          (node as HTMLAnchorElement).target = "_blank";
          (node as HTMLAnchorElement).rel = "noopener";
        }
        if (chip.tone && chip.tone !== "neutral") node.classList.add(chip.tone);
        if (chip.title) node.title = chip.title;
        node.append(
          el("span", "k", chip.label),
          ...(chip.dots ? [dots(chip.dots)] : []),
          el("span", "v", chip.value),
        );
        chips.append(node);
      }
      const verdict = el("div", "verdict", view.verdict);
      verdict.title = view.verdict;
      const seen = view.seenBefore;
      const noteText = seen
        ? [seen.tags.map((tag) => `#${tag}`).join(" "), seen.note]
            .filter(Boolean)
            .join(" — ")
        : "";
      const seenMark = seen
        ? el("span", "seen", `Seen ${seen.times}× · ${seen.h2h}`)
        : null;
      if (seenMark && noteText) seenMark.title = noteText;
      const details = el("button", "", "Details");
      details.title = `Open the full scouting report in the side panel (${view.sampleNote})`;
      details.onclick = () => host.openPanel();
      render(
        view.pill,
        view.pillDots,
        header(view.username, [
          view.entryNo
            ? el("span", "no", `#${String(view.entryNo).padStart(3, "0")}`)
            : null,
          seenMark,
        ]),
        verdict,
        chips,
        noteText ? el("div", "note", noteText) : null,
        el(
          "div",
          "ft",
          el("span", "sn", view.sampleNote),
          el("span", "sp"),
          details,
        ),
      );
    },

    error(username, message, retry) {
      redraw = () => ui.error(username, message, retry);
      const again = el("button", "go", "Retry");
      again.onclick = retry;
      render("!", [], header(username), el("div", "msg", message), again);
    },

    ask(submit) {
      redraw = () => ui.ask(submit);
      const input = el("input");
      input.placeholder = "Opponent username";
      input.setAttribute("aria-label", "Opponent username");
      input.autocomplete = "off";
      input.spellcheck = false;
      const form = el("form", "", input, el("button", "go", "Scout"));
      form.onsubmit = (event) => {
        event.preventDefault();
        if (input.value.trim()) submit(input.value.trim());
      };
      // Keep the host page's keyboard shortcuts from firing while typing.
      input.onkeydown = (event) => event.stopPropagation();
      const close = el("button", "", "–");
      close.setAttribute("aria-label", "Collapse card");
      close.onclick = toggle;
      render(
        "?",
        [],
        el("div", "hd", el("span", "no", "ChessDex"), el("span", "sp"), close),
        el(
          "div",
          "msg",
          "Couldn’t detect the opponent on this page. Enter their username:",
        ),
        form,
      );
    },

    setHeld(next) {
      if (held === next) return;
      held = next;
      if (redraw) redraw();
    },

    toggle,
    place: schedule,

    remove() {
      clearTimeout(timer);
      hasContent = false;
      redraw = null;
      root.remove();
    },
  };
  return ui;
};

export { createCard };
export type { Anchors, CardHost, CardUi };
