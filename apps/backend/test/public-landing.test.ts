// Who sees the public website at / and who is sent elsewhere (proxy.ts).
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { proxy } from '../../frontend/src/proxy';

process.env.IS_GENERAL = 'true';
process.env.FRONTEND_URL = 'https://social.example.com';

const go = async (path: string, cookie = '') => {
  const res = await proxy(
    new NextRequest(`https://social.example.com${path}`, {
      headers: cookie ? { cookie } : {},
    })
  );
  const location = res.headers.get('location');
  return location ? location.replace('https://social.example.com', '') : 'page';
};

(async () => {
  assert.equal(await go('/'), 'page');
  assert.equal(await go('/?lang=fr'), 'page');
  // a shared link keeps working with tracking parameters
  assert.equal(await go('/?utm_source=google&fbclid=x'), 'page');

  // a team invitation: /?org= -> /auth?org= -> / with the org cookie -> /auth
  assert.equal(await go('/?org=abc'), '/auth?org=abc');
  assert.equal(await go('/auth?org=abc'), '/');
  assert.equal(await go('/', 'org=abc'), '/auth');

  assert.equal(await go('/', 'auth=x'), '/launches');
  assert.equal(await go('/launches'), '/auth');

  console.log('public landing: ok');
})();
