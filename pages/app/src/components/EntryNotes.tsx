import { inputClass, Tag } from "./ui";
import { updateEntry } from "../../../../services/dex";
import { useEffect, useState } from "react";
import type { DexEntry } from "../../../../services/types";
import type { FormEvent } from "react";

const SUGGESTED = [
  "rematch",
  "tough",
  "flags",
  "rude",
  "friendly",
  "plays the London",
];

/** Tags and a free-text note for one Dex entry. Saved in the browser only. */
export const EntryNotes = ({ entry }: { entry: DexEntry }) => {
  const [note, setNote] = useState(entry.note);
  const [tags, setTags] = useState(entry.tags);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setNote(entry.note);
    setTags(entry.tags);
    setSaved(false);
  }, [entry.key, entry.note, entry.tags]);

  const save = async (patch: { note?: string; tags?: string[] }) => {
    await updateEntry(entry.key, patch);
    setSaved(true);
  };

  const addTag = (raw: string) => {
    const tag = raw.trim().replace(/^#/, "").slice(0, 30);
    if (!tag || tags.includes(tag)) return;
    const next = [...tags, tag];
    setTags(next);
    void save({ tags: next });
  };

  const removeTag = (tag: string) => {
    const next = tags.filter((existing) => existing !== tag);
    setTags(next);
    void save({ tags: next });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    addTag(draft);
    setDraft("");
  };

  const suggestions = SUGGESTED.filter((tag) => !tags.includes(tag)).slice(
    0,
    4,
  );
  const noteId = `note-${entry.key}`;
  const tagId = `tag-${entry.key}`;

  return (
    <div className="space-y-2">
      <div>
        <label
          htmlFor={tagId}
          className="mb-1 block text-xs font-medium text-muted"
        >
          Tags
        </label>
        {tags.length > 0 ? (
          <ul className="mb-1.5 flex flex-wrap gap-1">
            {tags.map((tag) => (
              <li key={tag}>
                <Tag>
                  #{tag}
                  <button
                    type="button"
                    className="ml-1 text-muted hover:text-fg"
                    aria-label={`Remove tag ${tag}`}
                    onClick={() => removeTag(tag)}
                  >
                    ×
                  </button>
                </Tag>
              </li>
            ))}
          </ul>
        ) : null}
        <form onSubmit={submit} className="flex gap-1.5">
          <input
            id={tagId}
            className={inputClass}
            value={draft}
            maxLength={30}
            placeholder="Add a tag and press Enter"
            onChange={(event) => setDraft(event.target.value)}
          />
        </form>
        {suggestions.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {suggestions.map((tag) => (
              <button
                key={tag}
                type="button"
                className="rounded border border-line px-1.5 py-0.5 text-xs text-muted hover:bg-raised hover:text-fg"
                onClick={() => addTag(tag)}
              >
                + {tag}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div>
        <label
          htmlFor={noteId}
          className="mb-1 block text-xs font-medium text-muted"
        >
          Note
        </label>
        <textarea
          id={noteId}
          className={`${inputClass} min-h-[64px] resize-y`}
          value={note}
          maxLength={2000}
          placeholder="Anything worth remembering next time you meet"
          onChange={(event) => {
            setNote(event.target.value);
            setSaved(false);
          }}
          onBlur={() => {
            if (note !== entry.note) void save({ note });
          }}
        />
        <p className="text-xs text-muted" aria-live="polite">
          {saved
            ? "Saved."
            : "Saved when you click away. Stays in this browser."}
        </p>
      </div>
    </div>
  );
};
