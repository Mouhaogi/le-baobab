import { initialize, db } from './database.js';
import { app } from './app.js';

const port = Number(process.env.PORT || 3000);
try {
  await initialize();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log('Le Baobab is ready at http://localhost:' + port);
  });
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, () => server.close(() => db.close()));
  }
} catch (error) {
  console.error('Check MySQL and .env:', error.original?.code || error.message);
  await db.close();
  process.exitCode = 1;
}
