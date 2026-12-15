const { parseChannel } = require("./push/parse-channel");

const TZ = "Europe/Rome";
const MAX_RANGE_DAYS = 31;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const romeFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZoneName: "longOffset",
});

/** epoch ms → ISO 8601 in ora italiana, es. 2026-12-14T21:14:03+01:00 */
const toRomeIso = (ms) => {
  const p = Object.fromEntries(romeFmt.formatToParts(ms).map((x) => [x.type, x.value]));
  const offset = p.timeZoneName.replace("GMT", "") || "+00:00";
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${offset}`;
};

/** "YYYY-MM-DD" → epoch ms della mezzanotte italiana di quel giorno, o NaN. */
const romeMidnight = (day) => {
  if (!DAY_RE.test(day || "")) return NaN;
  const utc = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(utc) || new Date(utc).toISOString().slice(0, 10) !== day) return NaN;
  // L'ora legale in Italia cambia alle 01:00 UTC, quindi l'offset a mezzanotte UTC è quello giusto.
  return Date.parse(`${day}T00:00:00${toRomeIso(utc).slice(19)}`);
};

/** "1.099,00€ invece di 1299,00" → 1099 */
const parsePrice = (price) => {
  const m = typeof price === "string" && price.match(/\d[\d.]*(?:,\d+)?/);
  if (!m) return null;
  const n = Number(m[0].replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** Una riga per ogni prodotto con subtag del post (i multi-post hanno `payload.payloads`). */
const postToRows = (post) => {
  const chat = post.channel?.chat || null;
  const msgId = post.channel?.telegramMessageId;
  const base = {
    sent_at: toRomeIso(post.date),
    channel: parseChannel(chat),
    chat,
    message_url: chat && msgId ? `https://t.me/${chat.replace(/^@+/, "")}/${msgId}` : null,
    // Tutti i doc di `posts` li scrive il postbot (username = operatore, non il bot).
    source: "postbot",
  };
  const payload = post.payload || {};
  const items = Array.isArray(payload.payloads) ? payload.payloads : [payload];
  return items
    .filter((p) => p?.subtag && p?.asin)
    .map((p) => ({
      subtag: p.subtag,
      asin: p.asin,
      ...base,
      title: p.title || null,
      price: parsePrice(p.price),
    }));
};

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });

/** Post con subtag inviati in [from, to) — date "YYYY-MM-DD" in ora italiana. */
const getSubtagPosts = async (firestore, { from, to } = {}) => {
  const start = romeMidnight(from);
  const end = romeMidnight(to);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    throw badRequest("from and to required, format YYYY-MM-DD");
  }
  if (end <= start) throw badRequest("to must be after from");
  // Conta i giorni di calendario (in UTC), così i cambi d'ora non spostano il limite.
  if (Date.parse(to) - Date.parse(from) > MAX_RANGE_DAYS * 86400e3) {
    throw badRequest(`range too large, max ${MAX_RANGE_DAYS} days`);
  }

  const snapshot = await firestore
    .collection("posts")
    .where("date", ">=", start)
    .where("date", "<", end)
    .orderBy("date")
    .select(
      "date",
      "channel.chat",
      "channel.telegramMessageId",
      "payload.subtag",
      "payload.asin",
      "payload.title",
      "payload.price",
      "payload.payloads",
    )
    .get();

  return { posts: snapshot.docs.flatMap((doc) => postToRows(doc.data())) };
};

module.exports = { getSubtagPosts, toRomeIso, romeMidnight, parsePrice, postToRows };
