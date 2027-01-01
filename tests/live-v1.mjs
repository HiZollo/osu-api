// Calls the real API (6 requests). Usage: npm run build && OSU_API_KEY=... node tests/live-v1.mjs
import { Client, GameMode } from '../dist/index.mjs';

const osu = new Client({ apiKey: process.env.OSU_API_KEY });

const [user] = await osu.users.getUser({ user: 'mrekk' });
console.log('join date, should match the profile page:', user.joinDate.toISOString());
console.log('banner:', await user.fetchBanner());

const [best] = await user.getBest({ limit: 1 });
console.log('best play:', best.date.toISOString(), best.pp, best.enabledMods.toArray());
console.log('replay bytes:', await best.getReplay().then(r => r.stream.length, e => e));

const mania = { beatmapsetId: '1', mode: GameMode.Mania };
console.log('converts off, should be 0:', (await osu.beatmaps.getBeatmaps(mania)).length);
console.log('converts on, should be more:', (await osu.beatmaps.getBeatmaps({ ...mania, showConverted: true })).length);
