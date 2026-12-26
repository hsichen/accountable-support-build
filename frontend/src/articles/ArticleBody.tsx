import styles from "./ArticlePage.module.css";

const STEP = /^(\d+)\.\s+(.*)$/;

type Block = { kind: "text"; lines: string[] } | { kind: "steps"; start: number; lines: string[] };

/** Split plain text into paragraphs, and numbered lines into lists. */
export function readBlocks(body: string): Block[] {
  const blocks: Block[] = [];
  let current: Block | null = null;
  for (const line of body.split(/\r?\n/)) {
    const step = STEP.exec(line.trim());
    if (step) {
      if (current?.kind !== "steps") {
        current = { kind: "steps", start: Number(step[1]), lines: [] };
        blocks.push(current);
      }
      current.lines.push(step[2]!);
    } else if (!line.trim()) {
      current = null;
    } else {
      if (current?.kind !== "text") {
        current = { kind: "text", lines: [] };
        blocks.push(current);
      }
      current.lines.push(line.trim());
    }
  }
  return blocks;
}

export function ArticleBody({ body }: { body: string }) {
  return (
    <div className={styles.body}>
      {readBlocks(body).map((block, index) =>
        block.kind === "steps" ? (
          <ol key={index} start={block.start}>
            {block.lines.map((line, step) => (
              <li key={step}>{line}</li>
            ))}
          </ol>
        ) : (
          <p key={index}>{block.lines.join("\n")}</p>
        ),
      )}
    </div>
  );
}
