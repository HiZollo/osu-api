import type { Client } from "../Client";
import type { GameMode, MatchScoringType, MatchTeamType } from "../types/enums";
import type { APIMatchGameData } from "../types/osuApiTypes";
import type { Beatmap } from "./Beatmap";
import type { Match } from "./Match";
import { MatchScore } from "./MatchScore";
import { ModsBitField } from "./ModsBitField";
import { parseSqlDate } from "../utils/parseSqlDate";

export class MatchGame {
    public readonly client: Client;
    public readonly match: Match;
    public readonly id: string;
    public readonly startAt: Date;
    /** null while the game is still being played. */
    public readonly endAt: Date | null;
    public readonly beatmapId: string;
    public readonly mode: GameMode;
    public readonly matchType: number;
    public readonly scoringType: MatchScoringType;
    public readonly teamType: MatchTeamType;
    public readonly mods: ModsBitField;
    public readonly scores: Array<MatchScore>;
    constructor(match: Match, data: APIMatchGameData) {
        this.client = match.client;
        this.match = match;
        this.id = data.game_id;
        this.startAt = parseSqlDate(data.start_time);
        this.endAt = data.end_time ? parseSqlDate(data.end_time) : null;
        this.beatmapId = data.beatmap_id;
        this.mode = +data.play_mode;
        this.matchType = +data.match_type;
        this.scoringType = +data.scoring_type;
        this.teamType = +data.team_type;
        this.mods = new ModsBitField(data.mods);
        // Mods forced on the whole game are not repeated in each score.
        this.scores = data.scores.map(score => new MatchScore(this.client, {
            ...score,
            enabled_mods: new ModsBitField([data.mods, score.enabled_mods ?? 0n]).bitfield.toString()
        }, {
            mode: +data.play_mode,
            mapId: data.beatmap_id
        }));
    }

    public async getBeatmap(): Promise<Beatmap | undefined> {
        const candidates = await this.client.beatmaps.getBeatmaps({
            beatmapId: this.beatmapId
        });
        return candidates[0];
    }

    /** Leaves out the match, which already contains this game. */
    public toJSON() {
        const { match, ...rest } = this;
        return rest;
    }
}