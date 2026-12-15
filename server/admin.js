// This is a local CLI command, never an HTTP endpoint.
import { db, User } from './database.js';
const email = process.argv[2]?.trim().toLowerCase();
try {
  if (!email) throw new Error('Usage: npm run admin -- your-email@example.com');
  const user = await User.findOne({ where: { email } });
  if (!user) throw new Error('No account found. Register your own account first.');
  await user.update({ role: 'admin' });
  console.log('Administrator access granted. Refresh the page.');
} catch (error) {
  console.error(error.original?.code || error.message);
  process.exitCode = 1;
} finally {
  await db.close();
}
