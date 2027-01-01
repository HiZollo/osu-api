const BASE_URL = 'https://osu.ppy.sh';

export class OsuAPIError extends Error {
    public override readonly name = 'OsuAPIError';
    public readonly status: number;
    public readonly path: string;
    /** The parsed JSON body, or the raw text if the response was not JSON. */
    public readonly body: unknown;
    constructor(status: number, path: string, body: unknown) {
        super(`osu! responded to ${path} with status ${status}`);
        this.status = status;
        this.path = path;
        this.body = body;
    }
}

export async function fetchText(path: string, queries: object = {}) {
    const url = new URL(`${BASE_URL}/${path}`);
    for (const [key, value] of Object.entries(queries)) {
        if (value !== undefined) url.searchParams.set(key, String(value));
    }

    const response = await fetch(url);
    const text = await response.text();
    if (!response.ok) throw new OsuAPIError(response.status, path, parseBody(text));

    return text;
}

// Cloudflare answers with HTML, so an error body is not always JSON.
export function parseBody(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}
