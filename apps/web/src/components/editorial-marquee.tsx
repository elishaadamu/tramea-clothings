import React from "react";

/**
 * Refined, whisper-thin editorial ribbon for contemporary womenswear.
 * Solid soft surfaces, light typography, slow glide, pause-on-hover, zero polygons.
 */
export function EditorialMarquee({
  items,
  tone = "ivory",
  durationSeconds = 58,
  reverse = false,
}: {
  items: readonly string[];
  tone?: "ivory" | "stone" | "obsidian";
  durationSeconds?: number;
  reverse?: boolean;
}) {
  const styles =
    tone === "obsidian"
      ? {
          wrap: "border-y border-[#2b2622] bg-[#191614] text-[#ebe5dc]",
          sep: "text-[#9f8255]",
        }
      : tone === "stone"
      ? {
          wrap: "border-y border-[#e2dbd0] bg-[#f1ede6] text-[#3a332e]",
          sep: "text-[#8e6e3f]",
        }
      : {
          wrap: "border-y border-[#e6dfd5] bg-[#fbf9f6] text-[#3f3833]",
          sep: "text-[#a83823]",
        };

  const track = (keyPrefix: string) => (
    <div className="flex shrink-0 items-center" aria-hidden={keyPrefix === "b"}>
      {items.map((label, idx) => (
        <span
          key={`${keyPrefix}-${idx}`}
          className="inline-flex items-center gap-7 px-5 text-[11px] font-normal uppercase tracking-[0.26em]"
        >
          <span className="whitespace-nowrap">{label}</span>
          <span className={`font-serif text-sm leading-none ${styles.sep}`} aria-hidden="true">
            ·
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className={`tramea-marquee overflow-hidden py-3.5 select-none ${styles.wrap}`}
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
