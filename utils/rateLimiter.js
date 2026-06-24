/**
 * Ограничения: 3 запроса в минуту и 20 в час на одного пользователя.
 * Для production лучше вынести в Redis, но для одного инстанса Map достаточно.
 */
const limits  = { perMinute: 3, perHour: 20 };
const buckets = new Map();

function allow(userId) {
  const now = Date.now();
  const b   = buckets.get(userId) ?? { min: { ts: now, n: 0 }, hr: { ts: now, n: 0 } };

  if (now - b.min.ts > 60_000)      b.min = { ts: now, n: 0 };
  if (now - b.hr.ts  > 3_600_000)   b.hr  = { ts: now, n: 0 };

  if (b.min.n >= limits.perMinute || b.hr.n >= limits.perHour) return false;

  b.min.n++;  b.hr.n++;
  buckets.set(userId, b);
  return true;
}

module.exports = { allow };
