/* DYT 19.2 — internal hold of the first crypto withdrawal of a new, unverified account, against the fake Supabase client:
   - the withdrawal is NOT made (the balance stays), the person gets a clear message with the date the check opens, and a link to the check;
   - the check form is closed until that date, then open; three photos are uploaded to the private bucket (own folder) and kyc_submit is called;
   - after sending, the person sees « documents received » and the time the answer is expected from — never any word about the administrator;
   - the administrator sees the files, opens the documents (signed links), and a decision on a held account is recorded as scheduled;
   - an administrator decision on a normal account is immediate; a refusal needs a reason. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const calls = (page, n) => page.evaluate(n => (window.__rpcLog || []).filter(c => c.name === n), n);
async function pin(page){ await page.waitForSelector('.ps #ps-dots', { timeout: 8000 }); await wait(300); for (const k of '482913') await page.keyboard.press(k); }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');

async function startWithdraw(page){
  await page.evaluate(() => R.go('withdraw')); await wait(800);
  await page.click('#withdraw [data-wd="crypto"]'); await page.waitForSelector('#withdraw-crypto.active #wc-next');
  await page.click('[data-wd-asset="USDT"]'); await wait(300);
  await page.click('[data-wd="net"]'); await page.waitForSelector('.omx-sheet [data-net="tron"]'); await page.click('.omx-sheet [data-net="tron"]'); await wait(500);
  await page.fill('#wc-addr', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'); await page.fill('#wc-amt', '50'); await page.dispatchEvent('#wc-amt', 'input'); await wait(900);
  await page.click('#wc-next'); await page.waitForSelector('#withdraw-confirm.active #wr-go');
  await page.check('#wr-ok'); await page.click('#wr-go'); await pin(page);
}

{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'en', settle: 900, hold: 'closed' });
  console.log('\n[new account — first crypto withdrawal, check not open yet]');
  await ok('the withdrawal is held: a clear message with the date, the balance is untouched', async () => {
    await startWithdraw(page);
    await page.waitForSelector('#withdraw-track.active .wd-hero', { timeout: 8000 }); await wait(500);
    const txt = await page.locator('#withdraw-track').innerText();
    assert.match(txt, /Confirm your identity first/); assert.match(txt, /nothing was withdrawn/); assert.match(txt, /opens on/);
    assert.equal(await page.locator('#withdraw-track [data-nav="verify"]').count(), 1);
    const w = await page.evaluate(() => window.__rpcLog.filter(c => c.name === 'crypto_withdraw_request').length);
    assert.equal(w, 1);
    assert.equal(await page.evaluate(() => window.__holdMails), 1, 'one e-mail');
  });
  await ok('the crypto form shows the date and the link to the check', async () => {
    await page.evaluate(() => R.go('withdraw-crypto', { force: true })); await wait(800);
    const txt = await page.locator('#withdraw-crypto').innerText();
    assert.match(txt, /Verification opens on/); assert.equal(await page.locator('#withdraw-crypto [data-nav="verify"]').count(), 1);
  });
  await ok('a second attempt does not send a second e-mail and does not move the date', async () => {
    const d1 = await page.evaluate(() => window.__kyc.hold().opens_at);
    await startWithdraw(page); await page.waitForSelector('#withdraw-track.active .wd-hero', { timeout: 8000 });
    assert.equal(await page.evaluate(() => window.__holdMails), 1); assert.equal(await page.evaluate(() => window.__kyc.hold().opens_at), d1);
  });
  await ok('the check is closed: waiting message, no form', async () => {
    await page.evaluate(() => R.go('verify', { force: true })); await page.waitForSelector('#verify.active .omx-block', { timeout: 8000 }); await wait(500);
    const txt = await page.locator('#verify').innerText();
    assert.match(txt, /opens soon/); assert.equal(await page.locator('#verify #kv-send').count(), 0);
  });
  await ok('no page errors', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'en', settle: 900, hold: 'open' });
  console.log('\n[new account — the check is open]');
  await startWithdraw(page); await page.waitForSelector('#withdraw-track.active .wd-hero', { timeout: 8000 });
  await ok('the form needs the three photos, uploads them to the private bucket (own folder), then sends the request', async () => {
    await page.evaluate(() => R.go('verify', { force: true })); await page.waitForSelector('#verify.active #kv-send', { timeout: 8000 }); await wait(400);
    await page.click('#kv-send'); await wait(300);
    assert.match(await page.locator('#kv-err').innerText(), /three photos/);
    for (const k of ['front', 'back', 'selfie']){ await page.evaluate(b => { window.LiveCapture.open = async () => new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'image/png' }); }, PNG.toString('base64')); await page.click('#kv-' + k); await wait(250); }
    assert.equal(await page.locator('#verify .kv-slot.has').count(), 3);
    await page.click('#kv-send'); await page.waitForSelector('#verify .omx-block', { timeout: 10000 }); await wait(500);
    const up = await page.evaluate(() => window.__kyc.uploads);
    assert.equal(up.length, 3); up.forEach(u => { assert.equal(u.bucket, 'kyc-docs'); assert.match(u.path, /^[^/]+\/(front|back|selfie)-\d+\.jpg$/); });
    const c = (await calls(page, 'kyc_submit'))[0].args;
    assert.ok(c.p_front && c.p_back && c.p_selfie && new Set([c.p_front, c.p_back, c.p_selfie]).size === 3);
  });
  await ok('after sending: « documents received », expected time, nothing about the administrator', async () => {
    const txt = await page.locator('#verify').innerText();
    assert.match(txt, /Documents received/); assert.match(txt, /Answer expected from/); assert.doesNotMatch(txt, /administrator|admin/i);
  });
  await ok('no page errors', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'en', settle: 600, admin: true, kycQueue: true });
  console.log('\n[administrator — identity checks]');
  await ok('the tab lists the files; the documents open with signed links', async () => {
    await page.evaluate(() => R.go('dy-control', { force: true })); await page.waitForSelector('#dy-control.active #adm-main'); await wait(500);
    await page.click('#dy-control .adm-tabs [data-adm="kyc"]'); await page.waitForSelector('#adm-main [data-kyc-item]'); await wait(300);
    assert.equal(await page.locator('#adm-main [data-kyc-item]').count(), 2);
    await page.click('#adm-main [data-kyc-item="kyc-1"] [data-ad="k-docs"]'); await page.waitForSelector('#adm-main [data-kyc-item="kyc-1"] .ak-docs img');
    assert.equal(await page.locator('#adm-main [data-kyc-item="kyc-1"] .ak-docs img').count(), 3);
  });
  await ok('a refusal needs a reason; a decision on a held account is recorded as scheduled (published later)', async () => {
    await page.click('#adm-main [data-kyc-item="kyc-1"] [data-ad="k-reject"]'); await page.waitForSelector('.po-sheet #ad-go');
    await page.click('#ad-go'); await wait(1000);
    assert.ok((await page.locator('#ad-err').innerText()).length > 0, 'reason required');
    await page.fill('#ad-in', 'Photo not readable'); await page.click('#ad-go');
    await page.waitForFunction(() => /Refusal/.test((document.querySelector('#adm-main [data-kyc-item="kyc-1"]') || {}).innerText || ''), null, { timeout: 8000 }); await wait(300);
    const txt = await page.locator('#adm-main [data-kyc-item="kyc-1"]').innerText();
    assert.match(txt, /Refusal/); assert.match(txt, /published/); assert.equal(await page.locator('#adm-main [data-kyc-item="kyc-1"] [data-ad="k-approve"]').count(), 0, 'no second decision');
    assert.equal(await page.evaluate(() => window.__kyc.queue()[0].status), 'PENDING', 'still pending for the person');
  });
  await ok('a normal account is decided at once', async () => {
    await page.click('#adm-main [data-kyc-item="kyc-2"] [data-ad="k-approve"]'); await page.waitForSelector('.po-sheet #ad-go'); await page.click('#ad-go'); await wait(1200);
    assert.equal(await page.evaluate(() => window.__kyc.queue()[1].status), 'APPROVED');
  });
  await ok('no page errors', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall ok'); process.exit(failed ? 1 : 0);
