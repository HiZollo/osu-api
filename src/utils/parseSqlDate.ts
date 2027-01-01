/** Parses a MySQL date from the API, which is always in UTC. Gives an Invalid Date if it is missing. */
export function parseSqlDate(date: string) {
    // The hour is not always zero-padded, so appending "Z" and using the Date parser is not enough.
    const match = /^(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)$/.exec(date);
    if (!match) return new Date(NaN);

    const [year, month, day, hour, minute, second] = match.slice(1).map(Number) as [number, number, number, number, number, number];
    return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
}
