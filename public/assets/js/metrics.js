export const sum = (rows, key) => rows.reduce((a, r) => a + (Number(r[key]) || 0), 0);

export function summarizeDaily(rows) {
  const active = sum(rows, "activeUsers");
  const peak = rows.reduce((a, r) => (!a || r.activeUsers > a.activeUsers ? r : a), null);
  return {
    avgDau: rows.length ? active / rows.length : 0,
    peak,
    newUsers: sum(rows, "newUsers"),
    // giây chơi trung bình của mỗi người chơi hoạt động trong một ngày
    perUser: active ? sum(rows, "engagementSeconds") / active : 0,
    sessions: sum(rows, "sessions"),
    hasSessions: rows.some((r) => r.sessions > 0),
  };
}

const MIN_GAMES = 20; // màn có quá ít lượt chơi thì tỉ lệ thắng không đáng tin

export function summarizeLevels(levels) {
  const wins = sum(levels, "wins");
  const games = wins + sum(levels, "losses");
  const played = levels.filter((l) => l.games > 0);
  const solid = played.filter((l) => l.games >= MIN_GAMES);
  const pool = solid.length ? solid : played;
  const hardest = pool.reduce((a, l) => (!a || l.winRate < a.winRate ? l : a), null);
  const worstDrop = levels
    .filter((l) => l.dropOff != null && l.dropOff > 0)
    .reduce((a, l) => (!a || l.dropOff > a.dropOff ? l : a), null);
  return { count: levels.length, games, wins, winRate: games ? (wins / games) * 100 : null, hardest, worstDrop };
}

// Trung bình người chơi hoạt động theo thứ trong tuần (0 = Chủ nhật)
export function weekdayAverage(rows) {
  const total = Array(7).fill(0);
  const count = Array(7).fill(0);
  for (const r of rows) {
    const dow = new Date(r.date + "T00:00:00").getDay();
    total[dow] += r.activeUsers;
    count[dow] += 1;
  }
  // Thứ 2 → Chủ nhật
  return [1, 2, 3, 4, 5, 6, 0].map((d) => (count[d] ? total[d] / count[d] : 0));
}
