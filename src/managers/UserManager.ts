import type { APIGetUserBestRequestOptions, APIGetUserRecentRequestOptions, APIGetUserRequestOptions, FetchUserBannerOptions, GetUserBestRequestOptions, GetUserRecentRequestOptions, GetUserRequestOptions } from "../types/interfaces";
import type { APIUser, APIUserBestPerformanceScore, APIUserRecentPlayedScore } from "../types/osuApiTypes";
import { fetchText } from "../shared/http";
import { URLBuilder } from "../utils/URLBuilder";
import { BeatmapScore } from "../structures/BeatmapScore";
import { User } from "../structures/User";
import { BaseManager } from "./BaseManager";
import { omitUndefined } from "../utils/omitUndefined";

export class UserManager extends BaseManager {
    public async getUser(options: GetUserRequestOptions) {
        const queries = omitUndefined({
            u: options.user,
            m: options.gameMode,
            type: options.type,
            event_days: options.eventDays
        })

        const res = await this.client.request<APIGetUserRequestOptions>({
            path: 'get_user',
            queries
        }) as Array<APIUser>;

        return res.map(v => new User(this.client, v, options.gameMode));
    }

    public async fetchBanner({ id }: FetchUserBannerOptions) {
        const html = await fetchText(`users/${id}`);
        const banner_regex = new RegExp(`https:\\\\\\/\\\\\\/assets\\.ppy\\.sh\\\\\\/user-profile-covers\\\\\\\/${id}\\\\\\/(?<hash>[0-9a-z]*?)\\.(?<ext>.*?)&`, 'gm');
        const banner = banner_regex.exec(html);

        if (banner) {
            const url = URLBuilder.banner(id, banner?.groups?.hash!, banner?.groups?.ext!);
            return url;
        }
        const default_banner_regex = new RegExp('https:\\\\\\/\\\\\\/osu\\.ppy\\.sh\\\\\\/images\\\\\\/headers\\\\\\/profile-covers\\\\\\/c(?<id>\\d)\\.(?<ext>.*?)&', 'gm');
        const defaultBanner = default_banner_regex.exec(html);
        const url = URLBuilder.defaultBanner(defaultBanner?.groups?.id!, defaultBanner?.groups?.ext!);
        return url;
    }

    public async getUserBest(options: GetUserBestRequestOptions) {
        const queries = omitUndefined({
            u: options.user,
            m: options.mode,
            type: options.type,
            limit: options.limit
        })

        const res = await this.client.request<APIGetUserBestRequestOptions>({
            path: 'get_user_best',
            queries
        }) as Array<APIUserBestPerformanceScore>;

        return res.map(v => new BeatmapScore(this.client, v, omitUndefined({ mode: options.mode })));
    }

    public async getUserRecent(options: GetUserRecentRequestOptions) {
        const queries = omitUndefined({
            u: options.user,
            m: options.mode,
            type: options.type,
            limit: options.limit
        })

        const res = await this.client.request<APIGetUserRecentRequestOptions>({
            path: 'get_user_recent',
            queries
        }) as Array<APIUserRecentPlayedScore>;

        return res.map(v => new BeatmapScore(this.client, v, omitUndefined({ mode: options.mode })));
    }

}
