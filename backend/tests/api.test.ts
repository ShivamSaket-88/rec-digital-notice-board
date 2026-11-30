import axios from 'axios';

const baseURL = process.env.API_URL || 'http://localhost:3000/api';

async function runTests() {
  console.log('[TEST] Starting Backend API & Profile Management Test Suite...');
  
  // 1. Health check
  const health = await axios.get(baseURL + '/health');
  console.log('✔ Health check passed:', health.data.status);

  // 2. Branches
  const branches = await axios.get(baseURL + '/branches');
  console.log('✔ Branches retrieved (count):', branches.data.count);

  // 3. Principal Login (set TEST_PRINCIPAL_EMAIL and TEST_PRINCIPAL_PASSWORD in env)
  const testEmail = process.env.TEST_PRINCIPAL_EMAIL || process.env.PRINCIPAL_EMAIL;
  const testPassword = process.env.TEST_PRINCIPAL_PASSWORD || process.env.PRINCIPAL_INITIAL_PASSWORD;
  if (!testEmail || !testPassword) {
    console.log('Skipping authenticated API checks (set TEST_PRINCIPAL_EMAIL & TEST_PRINCIPAL_PASSWORD to run).');
    return;
  }

  const login = await axios.post(baseURL + '/auth/login', {
    email: testEmail,
    password: testPassword,
  });
  console.log('✔ Principal login authenticated:', login.data.success);
  const token = login.data.token;
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  // 4. Authenticated profile check
  const profile = await axios.get(baseURL + '/profile', authHeaders);
  console.log('✔ Profile verified:', profile.data.user.name, `(${profile.data.user.role})`);

  // 5. HOD listing
  const hods = await axios.get(baseURL + '/principal/hods', authHeaders);
  console.log('✔ HOD accounts listed across branches:', hods.data.data.length);

  console.log('[TEST] All backend test cases executed successfully!');
}

runTests().catch(err => {
  console.error('[TEST FAILED]:', err.response?.data || err.message);
  process.exit(1);
});
