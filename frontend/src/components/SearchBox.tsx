import { Search } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import styles from "./SearchBox.module.css";

const PAUSE_MS = 200;

/** Searches after a short pause in typing, so the list doesn't reload on every key. */
export function SearchBox({
  label,
  placeholder,
  value,
  onSearch,
}: {
  label: string;
  placeholder: string;
  value: string;
  onSearch: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const searched = useRef(value);

  const search = useEffectEvent((next: string) => {
    if (next === searched.current) return;
    searched.current = next;
    onSearch(next);
  });

  useEffect(() => {
    const timer = setTimeout(() => search(text.trim()), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  // The search changed somewhere else, such as Clear filters or the browser's back button
  useEffect(() => {
    if (value === searched.current) return;
    searched.current = value;
    setText(value);
  }, [value]);

  return (
    <div className={styles.search}>
      <Search size={17} aria-hidden />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </div>
  );
}
