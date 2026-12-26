import { fullDate, timeAgo } from "../dates";

/** How long ago something happened. Pointing at it shows the full date and time. */
export function TimeAgo({ at }: { at: string }) {
  return (
    <time dateTime={at} title={fullDate(at)}>
      {timeAgo(at)}
    </time>
  );
}
