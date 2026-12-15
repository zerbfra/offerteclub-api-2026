const { getSubtagPosts } = require("../services/posts");

module.exports = async function (fastify) {
  // GET /api/posts/subtags?from=YYYY-MM-DD&to=YYYY-MM-DD — uso interno.
  // Tutti i post Firestore con subtag inviati in [from, to) (giorni in ora
  // italiana, max 31 giorni, niente paginazione). Una riga per ogni prodotto
  // inviato: i multi-post producono più righe, lo stesso subtag su più canali
  // pure. Auth: Bearer <POSTS_READ_TOKEN> (se la env manca risponde sempre 401).
  // Response: { posts: [{ subtag, asin, sent_at, channel, chat, message_url,
  //   title, price, source }] }
  fastify.get("/posts/subtags", async (request, reply) => {
    const token = (request.headers["authorization"] || "").replace(/^Bearer\s+/i, "");
    const { readToken } = fastify.config.posts;
    if (!readToken || token !== readToken) {
      return reply.code(401).send({ status: 401, message: "unauthorized", data: [] });
    }
    return getSubtagPosts(fastify.firestore, request.query);
  });
};
