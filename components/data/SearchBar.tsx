"use client";

/**
 * SearchBar: the explorer's search field, set in the page's sky.
 *
 * @module components/data/SearchBar
 */
import { useId, useRef } from "react";
import { X } from "lucide-react";
import { Field, fieldClass } from "@/components/ui/Field";
import { cn } from "@/lib/utils";

/**
 * Props for {@link SearchBar}.
 *
 * @example
 * const props: SearchBarProps = { value: "", onChange: setQuery, onBlur: track };
 */
export interface SearchBarProps {
  /** The search text. */
  value: string;
  /** Called with the new text on each edit, and with "" on clear. */
  onChange: (value: string) => void;
  /** Called when the field loses focus. */
  onBlur?: () => void;
  /** Placeholder text. Default "Search experience...". */
  placeholder?: string;
  /** Extra classes for the wrapper. */
  className?: string;
}

/**
 * A {@link Field} labelled "search" with a text input, up to 480px wide. With
 * text in it, a quiet "Clear search" button sits inside the right end; it
 * empties the field and puts focus back in it.
 *
 * @example
 * <SearchBar value={query} onChange={setQuery} onBlur={onSearchBlur} />
 */
export function SearchBar({
  value,
  onChange,
  onBlur,
  placeholder = "Search experience...",
  className,
}: SearchBarProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className={cn("relative w-[480px] max-w-full", className)}>
      <Field label="search" htmlFor={id}>
        <input
          ref={input}
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          // fieldClass's `outline-none` sets --tw-outline-style to none, which its
          // `focus:outline-2` then reads, so no outline shows. Set the style here.
          className={cn(fieldClass, "focus:outline-solid", value && "pr-11")}
        />
      </Field>
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-1 bottom-1 grid size-8 cursor-pointer place-items-center rounded-key text-ink-2 hover:bg-well hover:text-ink [&_svg]:size-4"
        >
          <X aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
