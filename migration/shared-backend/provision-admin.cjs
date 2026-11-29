'use strict';

// Run manually with credentials supplied through a private environment, never
// through a public URL or a command-line argument. Existing accounts are not
// promoted or overwritten; provisioning requires a new administrator account.
const { createMysqlStore } = require('./mysql.cjs');
const { ApiError, dbTime, hashPassword } = require('./security.cjs');
const v = require('./validation.cjs');

async function provisionAdmin({ store, name, email: rawEmail, password, adminEmails = [], now = () => new Date() }) {
  const fullName = v.text(name, 'Full name', 2, 120);
  const email = v.email(rawEmail);
  const safePassword = v.password(password);
  const permitted = new Set(adminEmails.map(value => value.trim().toLowerCase()).filter(Boolean));
  if (!permitted.has(email)) throw new ApiError(403, 'Administrator email is not allowlisted');
  const existing = await store.query('SELECT id FROM shama_users WHERE email = ? LIMIT 1', [email]);
  if (existing.length) throw new ApiError(409, 'Account already exists; it will not be altered');
  const passwordHash = await hashPassword(safePassword);
  try {
    const result = await store.run(
      'INSERT INTO shama_users (full_name,email,password_hash,is_admin,created_at) VALUES (?,?,?,?,?)',
      [fullName, email, passwordHash, 1, dbTime(now())],
    );
    return { id: Number(result.insertId) };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY' || /UNIQUE constraint failed/i.test(error.message || '')) {
      throw new ApiError(409, 'Account already exists; it will not be altered');
    }
    throw error;
  }
}

async function main() {
  if (process.env.SHAMA_PROVISION_ADMIN !== 'true') throw new Error('Explicit administrator provisioning flag is required');
  const store = createMysqlStore();
  try {
    await provisionAdmin({
      store, name: process.env.SHAMA_ADMIN_BOOTSTRAP_NAME,
      email: process.env.SHAMA_ADMIN_BOOTSTRAP_EMAIL,
      password: process.env.SHAMA_ADMIN_BOOTSTRAP_PASSWORD,
      adminEmails: String(process.env.SHAMA_ADMIN_EMAILS_RAW || '').split(','),
    });
    console.log('Administrator account provisioned. Remove the temporary bootstrap password from the environment.');
  } finally { await store.close(); }
}

if (require.main === module) main().catch(error => {
  console.error('Administrator provisioning failed:', error instanceof ApiError ? error.detail : 'configuration or database error');
  process.exitCode = 1;
});

module.exports = { provisionAdmin };
