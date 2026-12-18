import { parseText } from "@/lib/content-defs";

/** Shows text written in admin: paragraphs, "## headings" and "- bullets". */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`space-y-5 ${className}`}>
      {parseText(text).map((b, i) =>
        b.type === "h" ? (
          <h2 key={i} className="pt-3 text-3xl">{b.text}</h2>
        ) : b.type === "ul" ? (
          <ul key={i} className="list-disc space-y-2 pl-6 marker:text-gold">{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul>
        ) : (
          <p key={i} className="whitespace-pre-line">{b.text}</p>
        ),
      )}
    </div>
  );
}
