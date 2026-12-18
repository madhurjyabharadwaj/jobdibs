/** The scheduled times either side of now, from a list like ["07:00", "19:00"] in local time. */
export function slots(times, now = new Date()) {
  const all = [-1, 0, 1].flatMap((day) => times.map((t) => {
    const [h, m] = t.split(':').map(Number);
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, h, m).getTime();
  })).sort((a, b) => a - b);
  return { last: all.filter((t) => t <= now.getTime()).at(-1), next: all.find((t) => t > now.getTime()) };
}
