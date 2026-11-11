import { withUI } from "@extension/ui";

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default withUI({
  content: ["*.html", "src/**/*.tsx"],
  theme: {
    extend: {
      colors: {
        page: token("page"),
        surface: token("surface"),
        raised: token("raised"),
        line: token("line"),
        fg: token("fg"),
        muted: token("muted"),
        accent: token("accent"),
        "accent-fg": token("accent-fg"),
        good: token("good"),
        bad: token("bad"),
        warn: token("warn"),
        draw: token("draw"),
        dex: token("dex"),
      },
      fontSize: {
        // 12px is the smallest text anywhere in ChessDex.
        xs: ["0.75rem", "1.1rem"],
      },
    },
  },
});
