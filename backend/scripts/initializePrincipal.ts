import { db } from '../src/config/database.js';
import readline from 'readline';

/**
 * Command-Line Utility for Secure Principal / Admin Account Setup and Credential Update
 * Usage:
 *   npx tsx scripts/initializePrincipal.ts
 *   npx tsx scripts/initializePrincipal.ts --update --email=admin@recrewa.ac.in --password=<NEW_PASSWORD>
 */
async function main() {
  const args = process.argv.slice(2);
  const isUpdate = args.includes('--update');

  const emailArg = args.find(a => a.startsWith('--email='))?.split('=')[1];
  const passArg = args.find(a => a.startsWith('--password='))?.split('=')[1];
  const nameArg = args.find(a => a.startsWith('--name='))?.split('=')[1];

  let name = nameArg || process.env.PRINCIPAL_NAME || 'Prof. (Dr.) Rajendra Prasad Tiwari';
  let email = emailArg || process.env.PRINCIPAL_EMAIL || 'admin@recrewa.ac.in';
  let password = passArg || process.env.PRINCIPAL_INITIAL_PASSWORD || '';

  if (!password) {
    console.error('Error: Provide --password=<value> or set PRINCIPAL_INITIAL_PASSWORD in environment.');
    process.exit(1);
  }

  await db.init();
  const existing = db.getPrincipal();

  if (existing && !isUpdate) {
    console.log('\n======================================================');
    console.log('✅ REC Rewa Principal account is already configured.');
    console.log(`   Admin Email: ${existing.email}`);
    console.log(`   Principal:   ${existing.name}`);
    console.log('======================================================\n');
    console.log('To update existing credentials, run with --update:');
    console.log('  npx tsx backend/scripts/initializePrincipal.ts --update --email=admin@recrewa.ac.in --password=YourNewPassword\n');
    await db.close();
    process.exit(0);
  }

  if (isUpdate && existing) {
    console.log(`Updating Principal account ID ${existing.id}...`);
    db.updateUser(existing.id, {
      name: name || existing.name,
      email,
    });
    db.changeUserPassword(existing.id, password);
    db.logAudit({
      user_id: existing.id,
      user_name: name || existing.name,
      user_role: 'PRINCIPAL',
      action: 'CREDENTIAL_UPDATE_CLI',
      details: `Updated Principal credentials via CLI tool to ${email}`,
      ip_address: '127.0.0.1 (CLI)',
    });
    await db.close();
    console.log('\n======================================================');
    console.log('✅ Principal credentials updated successfully!');
    console.log(`   Email:    ${email}`);
    console.log(`   Name:     ${name}`);
    console.log('======================================================\n');
    process.exit(0);
  }

  // Create initial Principal
  const principal = db.createPrincipal({
    name,
    email,
    password,
  });

  db.logAudit({
    user_id: principal.id,
    user_name: principal.name,
    user_role: 'PRINCIPAL',
    action: 'CLI_INITIAL_SETUP',
    details: `Created Principal account via CLI utility for ${principal.email}`,
    ip_address: '127.0.0.1 (CLI)',
  });

  await db.close();
  console.log('\n======================================================');
  console.log('✅ Principal Account initialized successfully!');
  console.log(`   Email:    ${principal.email}`);
  console.log(`   Name:     ${principal.name}`);
  console.log('======================================================\n');
  process.exit(0);
}

main().catch(err => {
  console.error('Initialization error:', err.message);
  process.exit(1);
});
