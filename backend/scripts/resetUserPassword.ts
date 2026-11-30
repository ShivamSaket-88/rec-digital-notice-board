import { db } from '../src/config/database.js';

/**
 * Command-Line Utility for Resetting User Passwords
 * Usage:
 *   npx tsx scripts/resetUserPassword.ts <email> <newPassword>
 */
async function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.log('Usage: npx tsx scripts/resetUserPassword.ts <email> <newPassword>');
    process.exit(1);
  }

  const email = args[0].trim().toLowerCase();
  const newPassword = args[1];

  await db.init();
  const user = db.getUserByEmail(email);
  if (!user) {
    console.error(`User with email "${email}" not found.`);
    await db.close();
    process.exit(1);
  }

  db.resetUserPassword(user.id, newPassword, false);
  db.logAudit({
    user_id: user.id,
    user_name: user.name,
    user_role: user.role,
    action: 'CLI_PASSWORD_RESET',
    details: `Password reset via CLI utility for ${user.email}`,
    ip_address: '127.0.0.1 (CLI)',
  });

  await db.close();
  console.log(`✅ Successfully reset password for ${user.name} (${user.email})`);
}

main().catch(err => {
  console.error('Password reset error:', err.message);
  process.exit(1);
});
