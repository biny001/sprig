"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const SLIDES = [
  { title: "Save it for later.", body: "Bookmark the posts worth a second read. They wait for you, with your place kept." },
  { title: "New posts, in your inbox.", body: "Subscribe and each new article arrives by email, about once a week." },
  { title: "Join the conversation.", body: "Like, comment and reply on every post. The author reads every one of them." },
];

const INTERVAL_MS = 6000;

export function AuthCarousel() {
  // Starts on the middle slide.
  const [index, setIndex] = useState(1);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), INTERVAL_MS);
    return () => window.clearTimeout(t);
  }, [index]);

  const slide = SLIDES[index];

  return (
    <>
      <div key={index} className="mt-8 min-h-[124px] animate-in duration-500 fade-in" aria-live="polite">
        <p className="text-[34px] leading-[1.1] font-extrabold tracking-[-0.035em] text-foreground dark:text-white">{slide.title}</p>
        <p className="mx-auto mt-3 max-w-[340px] text-[15px] leading-relaxed text-muted-foreground dark:text-white/60">{slide.body}</p>
      </div>
      <div className="mt-6 flex gap-1.5">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Show slide ${i + 1}`}
            aria-current={i === index}
            onClick={() => setIndex(i)}
            className={cn(
              "h-2 cursor-pointer rounded-full transition-all duration-300",
              i === index
                ? "w-6 bg-primary dark:bg-white"
                : "w-2 bg-foreground/15 hover:bg-foreground/35 dark:bg-white/25 dark:hover:bg-white/45",
            )}
          />
        ))}
      </div>
    </>
  );
}
