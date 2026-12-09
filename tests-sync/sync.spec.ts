import { readFileSync } from 'node:fs';
import { expect, test, type Browser } from '@playwright/test';

const USER = '11111111-1111-1111-1111-111111111111';
const csp = /add_header Content-Security-Policy "([^"]+)"/.exec(readFileSync('nginx.conf', 'utf-8'))![1];
const rows = new Map<string, { id: string; updated: number; data: unknown }>();

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const session = () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = { id: USER, aud: 'authenticated', role: 'authenticated', email: 'me@example.com', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER, exp })}.sig`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user };
};
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

async function device(browser: Browser, errors: string[]) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // Serve the app with the same security policy the host will send.
  await context.route('http://127.0.0.1:4791/', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': csp } });
  });
  await context.route('https://standin.supabase.co/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.startsWith('/auth/v1/token')) return route.fulfill({ json: session(), headers: cors });
    if (url.pathname.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204, headers: cors });
    if (url.pathname === '/rest/v1/ideas' && request.method() === 'GET') return route.fulfill({ json: [...rows.values()].map((r) => ({ data: r.data })), headers: cors });
    if (url.pathname === '/rest/v1/ideas' && request.method() === 'POST') {
      for (const row of request.postDataJSON()) if (!rows.has(row.id) || row.updated >= rows.get(row.id)!.updated) rows.set(row.id, row);
      return route.fulfill({ status: 201, headers: cors });
    }
    return route.fulfill({ status: 404, headers: cors });
  });
  await page.goto('/');
  await expect(page.getByText('Sign in to see your board')).toBeVisible();
  await page.screenshot({ path: 'test-results-shots/login.png' });
  await page.getByLabel('Email').fill('me@example.com');
  await page.getByLabel('Password').fill('secret');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Synced' })).toBeVisible();
  return page;
}

test('two devices share one board, and sign-out clears the device', async ({ browser }) => {
  const errors: string[] = [];
  const computer = await device(browser, errors);
  await computer.getByRole('button', { name: 'New idea' }).first().click();
  await computer.getByRole('textbox', { name: 'Idea title' }).fill('Written on the computer');
  await computer.keyboard.press('Escape');
  await expect.poll(() => [...rows.values()].map((r) => (r.data as { title: string }).title)).toContain('Written on the computer');

  const phone = await device(browser, errors);
  const onPhone = phone.getByRole('button', { name: /Written on the computer/ });
  await expect(onPhone).toBeVisible();
  await onPhone.click();
  await phone.getByRole('button', { name: 'Delete idea' }).click();
  await expect.poll(() => [...rows.values()].every((r) => (r.data as { deleted?: boolean }).deleted)).toBe(true);

  await computer.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(computer.getByRole('button', { name: /Written on the computer/ })).toHaveCount(0);

  await computer.getByRole('button', { name: 'Sign out' }).click();
  await expect(computer.getByText('Sign in to see your board')).toBeVisible();
  await computer.reload();
  await expect(computer.getByText('Sign in to see your board')).toBeVisible();
  expect(errors).toEqual([]);
});
