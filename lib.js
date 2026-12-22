/* lib — small helpers, and the live number of votes: the app's own DB, read with its publishable key (public by design:
   the page of the app carries the same one, and it can only read the counts). The deck never votes. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};

const SB_URL = 'https://eckjmxjkwgxhyzbpyluu.supabase.co';
const SB_KEY = 'sb_publishable_NmiiP7k82u2kK6MH7JK47g_D-qx0uJP';

// every room's votes on a date (JST) in a slot
// when people voted there after that moment, newest first: a vote cast again counts from its last time (only the times are read)
async function voteTimes(room, date, slot, after) {
  const r = await fetch(`${SB_URL}/rest/v1/votes?${new URLSearchParams({ select: 'updated_at', room_id: 'eq.' + room, vote_date: 'eq.' + date, slot_id: 'eq.' + slot, updated_at: 'gt.' + after, order: 'updated_at.desc' })}`, { headers: { apikey: SB_KEY } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`); return (await r.json()).map(v => v.updated_at);
}
async function roomSummaries(date, slot) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/get_room_summaries`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_vote_date: date, p_slot_id: slot }) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// a signal on each vote in the room; it carries no votes, so whoever hears it asks for the summary again
const sbLive = supabase.createClient(SB_URL, SB_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  realtime: { disconnectOnEmptyChannelsAfterMs: 1000 },
});
function watchVotes(room, onVoted) {   // returns the way to stop
  const ch = sbLive.channel(`room:${room}`, { config: { private: true } }).on('broadcast', { event: 'voted' }, onVoted).subscribe();
  return () => sbLive.removeChannel(ch);
}

/* time as the DB counts it: the date in Japan, and the slot (1: 9:10–12:20, 2: 12:20–16:20, 3: 16:20–19:40), null outside */
const jstNow = () => new Date(Date.now() + 9 * 3600e3);
const todayJST = () => jstNow().toISOString().slice(0, 10);
const slotNow = () => { const d = jstNow(), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return [[1, 550, 740], [2, 740, 980], [3, 980, 1180]].find(([, a, b]) => m >= a && m < b)?.[0] ?? null; };
