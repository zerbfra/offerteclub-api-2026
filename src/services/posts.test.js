// node --test src/services/posts.test.js
const test = require("node:test");
const assert = require("node:assert");
const { toRomeIso, romeMidnight, parsePrice, postToRows, getSubtagPosts } = require("./posts");

test("date in ora italiana (CET e CEST)", () => {
  assert.equal(romeMidnight("2026-12-14"), Date.parse("2026-12-13T23:00:00Z"));
  assert.equal(romeMidnight("2026-07-01"), Date.parse("2026-06-30T22:00:00Z"));
  assert.ok(Number.isNaN(romeMidnight("2026-02-30")));
  assert.equal(toRomeIso(Date.parse("2026-12-14T20:14:03Z")), "2026-12-14T21:14:03+01:00");
});

test("prezzo", () => {
  assert.equal(parsePrice("1.099,00€ invece di 1299,00"), 1099);
  assert.equal(parsePrice("39,90€"), 39.9);
  assert.equal(parsePrice(undefined), null);
});

test("multi-post → una riga per prodotto, senza subtag scartato", () => {
  const rows = postToRows({
    date: Date.parse("2026-12-14T20:14:03Z"),
    channel: { chat: "@offertepuntotech", telegramMessageId: 12345 },
    payload: { payloads: [{ subtag: "a", asin: "B1", price: "5,99€" }, { asin: "B2" }] },
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].channel, "tech");
  assert.equal(rows[0].message_url, "https://t.me/offertepuntotech/12345");
});

test("validazione intervallo", async () => {
  await assert.rejects(getSubtagPosts(null, { from: "2026-12-15", to: "2026-12-14" }), /after/);
  await assert.rejects(getSubtagPosts(null, { from: "2026-01-01", to: "2026-02-02" }), /max 31/);
  await assert.rejects(getSubtagPosts(null, { from: "x" }), /YYYY-MM-DD/);
});
