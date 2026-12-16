import { Search, X } from "lucide-react";

export function SearchBar({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="flex w-full max-w-xl items-center gap-3 rounded-full border border-border/70 bg-elevated px-4 py-2.5 ring-primary transition focus-within:border-primary/40 focus-within:ring-2">
      <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        type="search"
        autoFocus={autoFocus}
        aria-label="Search for an album, artist or genre"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search for an album, artist or genre"
        className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
