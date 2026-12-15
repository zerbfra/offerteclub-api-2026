const fastify = require("fastify");
const config = require("./config");

async function build(opts = {}) {
  const app = fastify({ logger: true, ...opts });

  app.decorate("config", config);

  // REGISTER MIDDLEWARES
  await app.register(require("@fastify/cors"), { origin: true });

  // REGISTER ERROR HANDLER
  app.setErrorHandler((err, request, reply) => {
    app.log.error({ err, url: request.url }, err.message);
    const status = err.statusCode || 500;
    reply.status(status).send({
      status,
      message: err.message || "Internal Server Error",
      data: [],
    });
  });

  // REGISTER PLUGINS
  await app.register(require("./plugins/redis"));
  await app.register(require("./plugins/amazon"));
  await app.register(require("./plugins/postgres"));
  await app.register(require("./plugins/mysql"));
  await app.register(require("./plugins/openai"));
  await app.register(require("./plugins/meilisearch"));
  await app.register(require("./plugins/chat"));
  await app.register(require("./plugins/firebase"));
  await app.register(require("./plugins/socketio"));
  await app.register(require("./plugins/push"));

  // REGISTER ROUTES
  await app.register(require("./routes/amazon"), { prefix: "/api" });
  await app.register(require("./routes/datafeeds"), { prefix: "/api" });
  await app.register(require("./routes/telegram"), { prefix: "/api" });
  await app.register(require("./routes/chat"), { prefix: "/api" });
  await app.register(require("./routes/offers"), { prefix: "/api" });
  await app.register(require("./routes/moderate"), { prefix: "/api" });
  await app.register(require("./routes/push"), { prefix: "/api" });
  await app.register(require("./routes/cms"), { prefix: "/api" });
  await app.register(require("./routes/posts"), { prefix: "/api" });

  return app;
}

module.exports = build;
