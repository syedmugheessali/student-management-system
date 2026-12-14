const { createApp } = require('./app');
const { createStore } = require('./store');
const pkg = require('../package.json');

const PORT = Number(process.env.PORT) || 3000;

async function main() {
  const store = createStore(process.env);
  await store.init();

  const app = createApp({ store });
  const server = app.listen(PORT, () => {
    const version = process.env.APP_VERSION || pkg.version;
    console.log(JSON.stringify({ time: new Date().toISOString(), level: 'info', msg: 'server started', version, port: PORT, storage: store.name }));
  });

  const shutdown = (signal) => {
    console.log(JSON.stringify({ time: new Date().toISOString(), level: 'info', msg: 'shutting down', signal }));
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error(JSON.stringify({ time: new Date().toISOString(), level: 'error', msg: 'failed to start', error: err.message }));
  process.exit(1);
});
