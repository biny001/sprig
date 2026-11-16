import type { Author } from "@/lib/blog/types";

// Inline markdown for the About paragraphs: **bold**, *italic*, `code`.
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((part, i) => {
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**"))
      return (
        <strong key={i} className="font-bold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`"))
      return (
        <code key={i} className="rounded-md bg-muted px-1 py-0.5 text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

export function AboutBody({ author }: { author: Author }) {
  const firstName = author.name.split(" ")[0];
  return (
    <section className="rounded-2xl border border-border bg-card px-4 py-4 text-card-foreground shadow-[0_2px_0_var(--border-shadow)] sm:px-5">
      <h2 className="text-[16px] font-extrabold tracking-tight text-foreground">Hi, I&rsquo;m {firstName}.</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-[1.65] text-foreground/85">
        {author.about.map((p, i) => (
          <p key={i}>{inline(p)}</p>
        ))}
      </div>
    </section>
  );
}
