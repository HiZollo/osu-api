import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { inspect } from 'node:util';
import { Client, GameMode, MatchTeamType, ModsAbbreviation, ModsBitField, OsuAPIError, ScoreRank } from '../dist/index.mjs';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** Answers every request with the same response, and records the requested URLs. */
function mockFetch(body, status = 200) {
    const urls = [];
    globalThis.fetch = async url => {
        urls.push(new URL(url));
        return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
    };
    return urls;
}

const query = url => Object.fromEntries(url.searchParams);
const osu = new Client({ apiKey: 'SECRET' });

const user = { user_id: '1', username: 'x', join_date: '2014-07-13 06:26:30', events: [{ beatmap_id: '5', date: '2013-07-07 22:34:04' }] };
const counts = { score: '1', maxcombo: '1', count50: '0', count100: '0', count300: '1', countmiss: '0', countkatu: '0', countgeki: '0', perfect: '0', user_id: '1' };
const best = { ...counts, beatmap_id: '5', score_id: '99', rank: 'SH', enabled_mods: '72', date: '2013-06-22 9:11:16', pp: null, replay_available: '1' };
const { score_id, pp, replay_available, ...recent } = best;
const beatmap = { beatmap_id: '5', beatmapset_id: '6', tags: 'a b', submit_date: null, last_update: '2013-07-06 08:51:22', approved_date: '2013-07-06 08:54:46', storyboard: '0', video: '1' };
const match = {
    match: { match_id: '1', name: 'm', start_time: '2013-10-06 03:34:54', end_time: null },
    games: [{
        game_id: '2', beatmap_id: '5', start_time: '2013-10-06 03:36:27', end_time: null, play_mode: '0', match_type: '0', scoring_type: '0', team_type: '2', mods: '0',
        scores: [{ ...counts, rank: '0', enabled_mods: null, slot: '0', team: '1', pass: '1' }]
    }]
};

test('dates are read as UTC in any time zone', async () => {
    const original = process.env.TZ;
    for (const zone of ['Asia/Taipei', 'UTC', 'America/New_York']) {
        process.env.TZ = zone;
        mockFetch([user]);
        const [u] = await osu.users.getUser({ user: 'x' });
        assert.equal(u.joinDate.toISOString(), '2014-07-13T06:26:30.000Z');
        assert.equal(u.events[0].date.toISOString(), '2013-07-07T22:34:04.000Z');

        mockFetch([best]);
        const [score] = await osu.users.getUserBest({ user: 'x' });
        assert.equal(score.date.toISOString(), '2013-06-22T09:11:16.000Z');

        mockFetch([beatmap]);
        const [map] = await osu.beatmaps.getBeatmaps();
        assert.equal(map.lastUpdate.toISOString(), '2013-07-06T08:51:22.000Z');
        assert.equal(map.approvedDate.toISOString(), '2013-07-06T08:54:46.000Z');
        assert.ok(isNaN(map.submitDate));

        mockFetch(match);
        const m = await osu.matches.getMatch({ matchId: '1' });
        assert.equal(m.startAt.toISOString(), '2013-10-06T03:34:54.000Z');
        assert.equal(m.games[0].startAt.toISOString(), '2013-10-06T03:36:27.000Z');
    }
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
});

test('structures can be logged and serialized without the API key', async () => {
    mockFetch([user]);
    const [u] = await osu.users.getUser({ user: 'x' });
    mockFetch([best]);
    const [score] = await u.getBest();
    mockFetch(match);
    const m = await osu.matches.getMatch({ matchId: '1' });

    for (const structure of [u, score, m]) {
        assert.ok(!inspect(structure, { depth: null, showHidden: true }).includes('SECRET'));
        assert.ok(!JSON.stringify(structure).includes('SECRET'));
    }
    assert.equal(JSON.parse(JSON.stringify(u)).events[0].beatmapId, '5');
    assert.equal(JSON.parse(JSON.stringify(score)).enabledMods, 72);
    assert.equal(JSON.parse(JSON.stringify(m)).games[0].id, '2');
});

test('None is only listed when there are no mods', () => {
    assert.deepEqual(new ModsBitField(72).toArray(), ['Hidden', 'DoubleTime']);
    assert.equal(new ModsBitField(72).serialize().None, false);
    assert.equal(new ModsBitField(72).serialize().Hidden, true);
    assert.deepEqual(new ModsBitField(0).toArray(), ['None']);
    assert.equal(new ModsBitField(0).serialize().None, true);
    assert.equal(ModsAbbreviation.Cinema, 'CN');
    assert.equal(ModsAbbreviation.KeyCoop, 'DS');
});

test('match games', async () => {
    mockFetch(match);
    const { games: [game] } = await osu.matches.getMatch({ matchId: '1' });
    assert.equal(game.scores[0].rank, null);
    assert.equal(game.teamType, MatchTeamType.TeamVs);
    assert.equal(game.endAt, null);

    mockFetch({ match: 0, games: [] });
    assert.equal(await osu.matches.getMatch({ matchId: '1' }), null);
});

test('match scores include the mods of the game', async () => {
    const [game] = match.games;
    const [score] = game.scores;
    const scoreV2 = { ...score, count300: '1', countgeki: '1' };
    mockFetch({
        ...match,
        games: [
            { ...game, mods: '64', scores: [score, { ...score, enabled_mods: '8' }] },
            { ...game, mods: '536870912', play_mode: '3', scores: [scoreV2] }
        ]
    });
    const { games: [doubleTime, mania] } = await osu.matches.getMatch({ matchId: '1' });
    assert.deepEqual(doubleTime.scores.map(s => s.enabledMods.toArray()), [['DoubleTime'], ['Hidden', 'DoubleTime']]);
    assert.equal(mania.scores[0].accuracy, 605 / 610);

    const urls = mockFetch({ content: 'aGk=', encoding: 'base64' });
    await doubleTime.scores[0].getReplay();
    assert.equal(urls[0].searchParams.get('mods'), '64');
});

test('scores keep a missing pp as null', async () => {
    mockFetch([best, { ...best, pp: '1.5' }]);
    const scores = await osu.users.getUserBest({ user: 'x' });
    assert.deepEqual(scores.map(s => s.pp), [null, 1.5]);
    assert.equal(scores[0].rank, ScoreRank.SH);
});

test('getBest and getRecent use the mode the user was fetched with', async () => {
    const urls = mockFetch([user]);
    const [u] = await osu.users.getUser({ user: 'x', gameMode: GameMode.Mania });
    mockFetch([]);
    const later = mockFetch([]);
    await u.getBest();
    await u.getRecent();
    await u.getBest({ mode: GameMode.Taiko });
    assert.deepEqual(query(urls[0]), { u: 'x', m: '3', k: 'SECRET' });
    assert.deepEqual(later.map(url => url.searchParams.get('m')), ['3', '3', '1']);
});

test('getReplay asks for the exact score', async () => {
    mockFetch([best]);
    const [withId] = await osu.users.getUserBest({ user: 'x' });
    mockFetch([recent]);
    const [withoutId] = await osu.users.getUserRecent({ user: 'x' });

    const urls = mockFetch({ content: 'aGk=', encoding: 'base64' });
    assert.equal((await withId.getReplay()).stream.toString(), 'hi');
    await withoutId.getReplay();
    assert.deepEqual(query(urls[0]), { s: '99', m: '0', k: 'SECRET' });
    assert.deepEqual(query(urls[1]), { b: '5', u: '1', m: '0', type: 'id', mods: '72', k: 'SECRET' });
});

test('getBeatmaps sends converts as 1 and reads storyboard and video', async () => {
    const urls = mockFetch([beatmap]);
    const [map] = await osu.beatmaps.getBeatmaps({ mode: GameMode.Mania, showConverted: true, since: new Date('2020-01-02T03:04:05Z') });
    await osu.beatmaps.getBeatmaps({ showConverted: false });
    assert.deepEqual(query(urls[0]), { since: '2020-01-02 03:04:05', m: '3', a: '1', mods: '0', k: 'SECRET' });
    assert.equal(urls[1].searchParams.has('a'), false);
    assert.equal(map.storyboard, false);
    assert.equal(map.video, true);
});

test('failures throw an OsuAPIError without the API key', async () => {
    const cases = [
        [{ error: 'Please provide a valid API key.' }, 401],
        ['<!DOCTYPE html>', 403],
        [{ error: 'Replay not available.' }, 200],
        ['<!DOCTYPE html>', 200]
    ];
    for (const [body, status] of cases) {
        mockFetch(body, status);
        await assert.rejects(osu.replays.getReplay({ scoreId: '1' }), error => {
            assert.ok(error instanceof OsuAPIError);
            assert.equal(error.status, status);
            assert.equal(error.path, 'api/get_replay');
            assert.deepEqual(error.body, body);
            assert.ok(!inspect(error).includes('SECRET'));
            return true;
        });
    }
});

test('fetchBanner finds custom and default banners', async () => {
    const urls = mockFetch(String.raw`&quot;https:\/\/assets.ppy.sh\/user-profile-covers\/2\/abc123.jpeg&quot;`);
    assert.equal(await osu.users.fetchBanner({ id: '2' }), 'https://assets.ppy.sh/user-profile-covers/2/abc123.jpeg');
    assert.equal(urls[0].href, 'https://osu.ppy.sh/users/2');

    mockFetch(String.raw`&quot;https:\/\/osu.ppy.sh\/images\/headers\/profile-covers\/c3.jpg&quot;`);
    assert.equal(await osu.users.fetchBanner({ id: '2' }), 'https://osu.ppy.sh/images/headers/profile-covers/c3.jpg');
});
