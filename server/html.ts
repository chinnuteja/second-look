const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”",
  ndash: "–", mdash: "—", bull: "•", hellip: "…", middot: "·", eacute: "é", uuml: "ü", ouml: "ö", auml: "ä", copy: "©", reg: "®", trade: "™",
};

export const decodeEntities = (text: string): string =>
  text.replace(/&(#x?[\da-f]{1,6}|[a-z]{2,8});/gi, (whole, code: string) => {
    if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? whole;
    const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
  });

/** Job board HTML to plain text a person can read. Nothing here is ever rendered as HTML. */
export const htmlToText = (html: string): string =>
  decodeEntities(
    html
      .replace(/<(script|style)\b[^<]*(?:<(?!\/\1>)[^<]*)*<\/\1>/gi, "")
      .replace(/<!--[^>]*-->/g, "")
      .replace(/<li\b[^>]*>\s*/gi, "\n- ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?(p|div|h[1-6]|ul|ol|section|table|tr)\b[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, ""),
  )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/- \n+/g, "- ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
