import type { ClientOptions, OsuApiRequestOptions, RequestOptions } from './types/interfaces';
import { fetchText, OsuAPIError, parseBody } from './shared/http';
import { UserManager } from './managers/UserManager'
import { BeatmapManager } from './managers/BeatmapManager';
import { ScoreManager } from './managers/ScoreManager';
import { ReplayManager } from './managers/ReplayManager';
import { MatchManager } from './managers/MatchManager';

export class Client {
    // A real private field, so that logging any structure does not print the key.
    #apiKey: string;
    public users: UserManager;
    public beatmaps: BeatmapManager;
    public scores: ScoreManager;
    public replays: ReplayManager;
    public matches: MatchManager;
    constructor(options: ClientOptions) {
        this.#apiKey = options.apiKey;
        this.users = new UserManager(this);
        this.beatmaps = new BeatmapManager(this);
        this.scores = new ScoreManager(this);
        this.replays = new ReplayManager(this);
        this.matches = new MatchManager(this);
    }

    public async request<T extends OsuApiRequestOptions>(options: RequestOptions<T>) {
        if (!options?.path) throw new Error('MISSING_PATH');
        const path = `api/${options.path}`;
        const body: any = parseBody(await fetchText(path, { ...options.queries, k: this.#apiKey }));

        // Some failures, such as an unavailable replay, come back as { error } with status 200.
        if (typeof body !== 'object' || body === null || 'error' in body) throw new OsuAPIError(200, path, body);

        return body;
    }

    /** Leaves the client out when a structure is passed to JSON.stringify. */
    public toJSON() {
        return undefined;
    }
}