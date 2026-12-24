import React from "react";

export function EditorialMarquee({
  items,
  tone = "obsidian",
  durationSeconds = 34,
  reverse = false,
}: {
  items: readonly string[];
  tone?: "obsidian" | "cinnabar" | "limestone";
  durationSeconds?: number;
  reverse?: boolean;
}) {
  const palette =
    tone === "obsidian"
      ? {
          wrap: "border-y border-[#2e2925] bg-[#161311] text-[#f7f4ef]",
          diamond: "bg-[#a83823]",
          sub: "text-[#ded0bc]",
        }
      : tone === "cinnabar"
      ? {
          wrap: "border-y border-[#8c2d1b] bg-[#a83823] text-[#fbf9f6]",
          diamond: "bg-[#161311]",
          sub: "text-[#fbf9f6]",
        }
      : {
          wrap: "border-y border-[#d6cec2] bg-[#ede8df] text-[#161311]",
          diamond: "bg-[#8e6e3f]",
          sub: "text-[#161311]",
        };

  const track = (keyPrefix: string) => (
    <div className="flex shrink-0 items-center" aria-hidden={keyPrefix === "b"}>
      {items.map((label, idx) => (
        <span
          key={`${keyPrefix}-${idx}`}
          className={`inline-flex items-center gap-8 px-6 text-[11px] font-semibold uppercase tracking-[0.26em] sm:text-[12px] ${palette.sub}`}
        >
          <span className="whitespace-nowrap">{label}</span>
          <span
            className={`inline-block h-2 w-2 shrink-0 rotate-45 ${palette.diamond}`}
            aria-hidden="true"
          />
        </span>
      ))}
    </div>
  );

  return (
    <div
      className={`tramea-marquee overflow-hidden py-4 select-none ${palette.wrap}`}
      role="region"
      aria-label="House highlights"
    >
      <div
        className={`tramea-marquee-track ${reverse ? "tramea-marquee-reverse" : ""}`}
        style={{ "--marquee-duration": `${durationSeconds}s` } as React.CSSProperties}
      >
        {track("a")}
        {track("b")}
      </div>
    </div>
  );
}
