/* Article body parser, kept in step with the website copy
   (ProJenius-Official-Website-Frontend src/Components/NewsInsights/newsBody.js).

   Blocks are separated by a blank line:
     ## Heading          ### Subheading
     - item / * item / • item      1. item
     > quotation
     Label: value lines  (two or more, an emoji in front is fine) → fact panel;
                         "• item" lines under a fact become its tags
     anything else       → paragraph
   Inside any text: **bold** and ==highlight==. */
export const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/* Formatting marks removed, for headings, ids and plain-text uses. */
export const plainText = (text = "") => String(text).replace(/\*\*(.+?)\*\*/g, "$1").replace(/==(.+?)==/g, "$1");

const BULLET = /^[-*•]\s+/;
const ICON = /^([^\p{L}\p{N}\s*=#>"'(]+)\s*/u;
const FACT = /^([\p{L}][\p{L}\p{N} &/()'.-]{0,30}?)\s*:\s*(.*)$/u;

/* "📍 Venue: GTN College" → { icon: "📍", label: "Venue", value: "GTN College" } */
function readFact(line) {
  const iconMatch = line.match(ICON);
  const rest = iconMatch ? line.slice(iconMatch[0].length) : line;
  const fact = plainText(rest).match(FACT);
  // "https://…" is a link, not a label.
  if (!fact || fact[2].startsWith("//")) return null;
  const [value, ...subs] = rest.slice(rest.indexOf(":") + 1).split("•").map((part) => part.trim());
  return { icon: iconMatch ? iconMatch[1] : "", label: fact[1].trim(), value, subs: subs.filter(Boolean) };
}

function readFacts(lines) {
  const facts = [];
  for (const line of lines) {
    if (BULLET.test(line) && facts.length) {
      facts[facts.length - 1].subs.push(line.replace(BULLET, ""));
      continue;
    }
    const fact = readFact(line);
    if (!fact) return null;
    facts.push(fact);
  }
  return facts.length >= 2 ? facts : null;
}

export function parseBody(text = "") {
  return String(text)
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (/^##\s+/.test(block) && lines.length === 1) {
        const textValue = plainText(block.replace(/^##\s+/, ""));
        return { kind: "h2", text: textValue, id: slugify(textValue) };
      }
      if (/^###\s+/.test(block) && lines.length === 1) return { kind: "h3", text: plainText(block.replace(/^###\s+/, "")) };
      if (/^##\s+/.test(lines[0])) {
        const textValue = plainText(lines[0].replace(/^##\s+/, ""));
        return [{ kind: "h2", text: textValue, id: slugify(textValue) }, ...parseBody(lines.slice(1).join("\n"))];
      }
      if (lines.every((l) => BULLET.test(l))) return { kind: "ul", items: lines.map((l) => l.replace(BULLET, "")) };
      if (lines.every((l) => /^\d+[.)]\s+/.test(l))) return { kind: "ol", items: lines.map((l) => l.replace(/^\d+[.)]\s+/, "")) };
      if (lines.every((l) => /^>\s?/.test(l))) return { kind: "quote", text: lines.map((l) => l.replace(/^>\s?/, "")).join(" ") };
      const facts = lines.length >= 2 ? readFacts(lines) : null;
      if (facts) return { kind: "facts", items: facts };
      return { kind: "p", text: lines.join("\n") };
    })
    .flat();
}

/* Splits text into plain, bold and highlighted runs:
   "a **b** ==c==" → [{text:"a "},{text:"b",bold:true},{text:" "},{text:"c",mark:true}] */
export function inlineRuns(text = "") {
  const runs = [];
  const pattern = /\*\*(.+?)\*\*|==(.+?)==/g;
  let last = 0;
  for (const match of String(text).matchAll(pattern)) {
    if (match.index > last) runs.push({ text: text.slice(last, match.index) });
    runs.push(match[1] !== undefined ? { text: match[1], bold: true } : { text: match[2], mark: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) runs.push({ text: text.slice(last) });
  return runs;
}
