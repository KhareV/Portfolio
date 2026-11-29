import { readContributionCalendar } from "../../lib/contributionCalendar";
import { GITHUB_USERNAME } from "../../sections/github/constants";
import snapshot from "../../components/archive/calendar.snapshot.json";

export const revalidate = 21600;

export async function GET() {
  try {
    const response = await fetch('https://github.com/users/' + GITHUB_USERNAME + '/contributions', {
      headers: { Accept: "text/html", "Accept-Language": "en-US" },
      next: { revalidate: 21600 }, signal: AbortSignal.timeout(6000),
    });
    if (response.ok) return Response.json(readContributionCalendar(await response.text()));
  } catch { /* GitHub occasionally rate-limits the public calendar. */ }
  return Response.json(snapshot);
}
