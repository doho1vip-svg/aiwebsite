const sectionHeading = /^(?:#{1,4}\s+(.+)|\*\*([^*]+)\*\*|((?:Who it suits|Where to use it|Key specifications|Buying questions|Best for|Use cases|What's included|Specifications|Care instructions|Limitations)):?)$/i;
const bullet = /^\s*(?:[-*•]|\d+[.)])\s+(.+)$/;

export function ProductDescription({ text }: { text: string }) {
  const blocks: { kind: "heading" | "paragraph" | "list"; lines: string[] }[] = [];
  let start = true;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      start = true;
      continue;
    }
    const heading = sectionHeading.exec(line);
    const item = bullet.exec(line);
    const kind = heading ? "heading" : item ? "list" : "paragraph";
    const value = heading ? (heading[1] ?? heading[2] ?? heading[3]).replace(/:$/, "") : item ? item[1] : line;
    const block = blocks.at(-1);
    if (!start && block?.kind === kind && kind !== "heading") block.lines.push(value);
    else blocks.push({ kind, lines: [value] });
    start = false;
  }
  return (
    <div className="pdp-description">
      {blocks.map(({ kind, lines }, index) => {
        if (kind === "heading") return <h2 key={index}>{lines[0]}</h2>;
        if (kind === "list") return <ul key={index}>{lines.map((line, row) => <li key={row}>{line}</li>)}</ul>;
        return <p key={index}>{lines.join(" ")}</p>;
      })}
    </div>
  );
}
