// GitHub's public profile calendar pairs each dated cell with an exact-count tooltip.
export function readContributionCalendar(html) {
  const counts = new Map();
  for (const [, id, count] of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /gi)) {
    counts.set(id, count.toLowerCase() === "no" ? 0 : Number(count.replaceAll(",", "")));
  }
  const days = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const attr = name => tag.match(new RegExp('\\b' + name + '="([^"]+)"'))?.[1];
    const date = attr("data-date"), level = attr("data-level"), count = counts.get(attr("id"));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-4]$/.test(level) || !Number.isInteger(count)) {
      throw new Error("Incomplete contribution calendar");
    }
    days.push([date, count, Number(level)]);
  }
  days.sort((a, b) => a[0].localeCompare(b[0]));
  if (days.length < 350 || days.length > 372 || days.some(([date], i) =>
    i && Date.parse(date) - Date.parse(days[i - 1][0]) !== 86400000)) throw new Error("Invalid calendar range");
  return { asOf: new Date().toISOString().slice(0, 10), days };
}
