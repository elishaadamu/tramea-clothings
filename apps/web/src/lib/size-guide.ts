export type SizeGuideType =
  | "APPAREL"
  | "LINGERIE"
  | "HAIR"
  | "RINGS"
  | "FOOTWEAR"
  | "ACCESSORIES"
  | "NONE";

export interface SizeGuideDefinition {
  type: Exclude<SizeGuideType, "NONE">;
  heading: string;
  note: string;
  optionLabel: string;
  headers: string[];
  rows: string[][];
}

export const SIZE_GUIDE_OPTIONS: Array<{ value: SizeGuideType; label: string }> = [
  { value: "APPAREL", label: "Apparel (XS–XXL Bust/Waist/Hip)" },
  { value: "LINGERIE", label: "Lingerie & Intimates (Bra/Briefs)" },
  { value: "HAIR", label: "Hair Extensions & Wigs (Lengths)" },
  { value: "RINGS", label: "Rings (US/EU/mm Diameter)" },
  { value: "FOOTWEAR", label: "Footwear (EU/US/UK/cm)" },
  { value: "ACCESSORIES", label: "Accessories (Measurements & Care)" },
  { value: "NONE", label: "Hide Size Guide" },
];

export const SIZE_GUIDE_DEFINITIONS: Record<
  Exclude<SizeGuideType, "NONE">,
  SizeGuideDefinition
> = {
  APPAREL: {
    type: "APPAREL",
    heading: "Apparel Size & Fit Guide",
    note: "Body measurements in centimetres. If you are between sizes, select the larger size for a relaxed drape.",
    optionLabel: "Size",
    headers: ["Size", "Bust (cm)", "Waist (cm)", "Hip (cm)"],
    rows: [
      ["XS", "80–84", "62–66", "88–92"],
      ["S", "85–89", "67–71", "93–97"],
      ["M", "90–95", "72–77", "98–103"],
      ["L", "96–102", "78–84", "104–110"],
      ["XL", "103–110", "85–92", "111–118"],
      ["XXL", "111–118", "93–101", "119–126"],
    ],
  },
  LINGERIE: {
    type: "LINGERIE",
    heading: "Lingerie & Intimates Fit Guide",
    note: "Measure snugly directly under your bust for band size, and at the fullest point for cup fit.",
    optionLabel: "Size",
    headers: ["Size", "Underbust (cm)", "Full Bust (cm)", "Brief Waist (cm)"],
    rows: [
      ["32B / S", "68–72", "82–85", "65–70"],
      ["34B / M", "73–77", "87–90", "71–76"],
      ["34C / M", "73–77", "90–93", "71–76"],
      ["36C / L", "78–82", "95–98", "77–83"],
      ["36D / L", "78–82", "98–102", "77–83"],
      ["38D / XL", "83–87", "103–107", "84–90"],
    ],
  },
  HAIR: {
    type: "HAIR",
    heading: "Hair Length & Fall Guide",
    note: "Hair lengths are measured stretched straight from crown/weft to tips. Curly and wavy textures appear 1–2\" shorter before stretching.",
    optionLabel: "Length",
    headers: ["Length", "Inches", "Fall Position (Average Height)"],
    rows: [
      ["Bob", "10\"–14\"", "Chin to collarbone"],
      ["Mid", "16\"–20\"", "Mid-back / bra strap"],
      ["Long", "22\"–26\"", "Lower back to waist"],
      ["Extra Long", "28\"–30\"", "Below waist to hip"],
    ],
  },
  RINGS: {
    type: "RINGS",
    heading: "Ring Size Chart",
    note: "Measure the inner diameter of a ring that fits comfortably, or wrap a paper strip around your finger base.",
    optionLabel: "Ring Size",
    headers: ["US", "EU", "Diameter (mm)", "Circumference (mm)"],
    rows: [
      ["5", "49", "15.7", "49.3"],
      ["6", "52", "16.5", "51.9"],
      ["7", "54", "17.3", "54.4"],
      ["8", "57", "18.1", "57.0"],
      ["9", "59", "19.0", "59.5"],
      ["10", "62", "19.8", "62.1"],
    ],
  },
  FOOTWEAR: {
    type: "FOOTWEAR",
    heading: "Footwear Size Conversion",
    note: "Measure from heel to longest toe while standing flat on paper.",
    optionLabel: "Size",
    headers: ["EU", "US", "UK", "Foot Length (cm)"],
    rows: [
      ["36", "5.5", "3.5", "22.8"],
      ["37", "6.5", "4.5", "23.5"],
      ["38", "7.5", "5.5", "24.1"],
      ["39", "8", "6", "24.8"],
      ["40", "9", "7", "25.4"],
      ["41", "9.5", "7.5", "26.0"],
    ],
  },
  ACCESSORIES: {
    type: "ACCESSORIES",
    heading: "Accessory Sizing & Dimensions",
    note: "Most TRAMÉA accessories are adjustable or crafted in a universal fit unless exact dimensions are listed in the product specifications.",
    optionLabel: "Option",
    headers: ["Fit Type", "Guidance"],
    rows: [
      ["One Size / Adjustable", "Designed to fit most comfortably without sizing adjustments"],
      ["Listed Dimensions", "Check the Specifications panel on this page for exact cm/mm measurements"],
      ["Care Note", "Store dry inside its pouch away from perfume and direct moisture"],
    ],
  },
};

export function inferSizeGuideType(
  categorySlug: string | null | undefined,
  title: string | null | undefined,
  sizeValues?: string[]
): SizeGuideType {
  const cat = (categorySlug ?? "").toLowerCase();
  const t = (title ?? "").toLowerCase();
  const sizesJoined = (sizeValues ?? []).join(" ").toLowerCase();

  if (
    cat === "hair-extensions" ||
    /\b(wig|lace front|hair bundle|human hair|closure|frontal|extension|ponytail|braid(?:ing)? hair)\b/.test(t)
  ) {
    return "HAIR";
  }

  if (/\b(ring|signet|band)\b/.test(t) && !/\b(earring|keyring|spring)\b/.test(t)) {
    return "RINGS";
  }

  if (/\b(heel|sandal|boot|shoe|pump|loafer|mule|sneaker|slipper)\b/.test(t)) {
    return "FOOTWEAR";
  }

  if (
    cat === "lingerie-underwear" ||
    /\b(lingerie|bra|bralette|panty|panties|brief|chemise|slip|bodysuit|underwear|corset|shapewear|nightdress|sleepwear|pajama)\b/.test(t)
  ) {
    return "LINGERIE";
  }

  if (
    cat === "jewelry" ||
    cat === "accessories" ||
    /\b(earring|necklace|bracelet|bangle|cuff|scarf|hair\s*claw|hair\s*clip|hair\s*stick|hairpin|hair\s*pin|chopstick|bonnet|headband|jewelry|jewellery|bag|handbag|clutch|purse|wallet|belt|sunglass|watch|brooch|choker|anklet|pendant|locket)\b/.test(t)
  ) {
    const hasOnlyGenericSize =
      !sizeValues ||
      sizeValues.length === 0 ||
      sizeValues.every((s) => /^(one size|standard|default|free|os|adjustable)$/i.test(s.trim()));
    return hasOnlyGenericSize ? "NONE" : "ACCESSORIES";
  }

  if (/\b(cm|mm|inch|inches|")\b/.test(sizesJoined) && !/\b(xs|s|m|l|xl)\b/.test(sizesJoined)) {
    return "ACCESSORIES";
  }

  return "APPAREL";
}

/**
 * Resolves the right size guide for a product, automatically correcting older imported products
 * whose `sizeGuideType` remained at the schema default `"APPAREL"` despite belonging to another category.
 */
export function resolveSizeGuide(params: {
  storedType?: string | null;
  categorySlug: string;
  title: string;
  specifications?: Record<string, string>;
  sizeOptions?: string[];
}): {
  type: SizeGuideType;
  optionLabel: string;
  guide: SizeGuideDefinition | null;
  productSpecificRows: string[][] | null;
} {
  const rawStored = (params.storedType ?? "").toUpperCase().trim() as SizeGuideType;
  const inferred = inferSizeGuideType(params.categorySlug, params.title, params.sizeOptions);

  let effectiveType: SizeGuideType;
  if (rawStored === "NONE") {
    effectiveType = "NONE";
  } else if (
    rawStored &&
    rawStored !== "APPAREL" &&
    rawStored in SIZE_GUIDE_DEFINITIONS
  ) {
    effectiveType = rawStored;
  } else {
    // When storedType is missing or stuck at default "APPAREL", trust smarter inference
    effectiveType = inferred;
  }

  if (effectiveType === "NONE") {
    return {
      type: "NONE",
      optionLabel: params.sizeOptions?.some((s) => /\d+"/.test(s)) ? "Option" : "Size",
      guide: null,
      productSpecificRows: null,
    };
  }

  const base = SIZE_GUIDE_DEFINITIONS[effectiveType];

  // Extract any real dimension/size notes from this product's specifications when available
  const specEntries = Object.entries(params.specifications ?? {}).filter(([k, v]) => {
    const key = k.toLowerCase();
    return (
      v.trim().length > 0 &&
      /(size|length|width|height|diameter|circumference|weight|dimension|fit|capacity|chest|bust|waist|hip)/.test(key)
    );
  });

  const productSpecificRows =
    specEntries.length > 0 ? specEntries.slice(0, 8).map(([k, v]) => [k, v]) : null;

  return {
    type: effectiveType,
    optionLabel: base.optionLabel,
    guide: base,
    productSpecificRows,
  };
}
