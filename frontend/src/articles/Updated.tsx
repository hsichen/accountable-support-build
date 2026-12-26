import { fullDate, timeAgo } from "../dates";

/** "Updated just now" or "Updated 22 Nov", with the full date on hover. */
export function Updated({ at }: { at: string }) {
  return (
    <span>
      Updated{" "}
      <time dateTime={at} title={fullDate(at)}>
        {timeAgo(at).replace("Just", "just")}
      </time>
    </span>
  );
}
