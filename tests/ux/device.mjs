/* Quel appareil se présente (20.1.1.101 : seuls les smartphones ouvrent un compte).
   Sans indication, un essai est un téléphone, même quand sa page est large : un téléphone qui demande « la version pour ordinateur » reçoit une page large
   et cache son nom, mais garde son écran et ses doigts. Un essai qui veut une autre machine le dit (MACHINE.pc, MACHINE.tablet…). */
export const UA = {
  pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7.9 Safari/605.1.15',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7.9 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
};
const PHONE = { width: 390, height: 844 }, fingers = to => to.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5, configurable: true }));
/* Safari n'a pas « userAgentData » : sans cela, le navigateur d'essai y dirait lui-même s'il est un mobile */
const safari = async to => { await fingers(to); await to.addInitScript(() => { delete Navigator.prototype.userAgentData; }); }, apple = (w, h, ua, page) => ({ ctx: { viewport: page || { width: w, height: h }, screen: { width: w, height: h }, userAgent: ua, hasTouch: true, isMobile: ua === UA.iphone }, init: safari });
/* réglages de contexte + ce qu'il faut poser avant la page */
export const MACHINE = {
  pc: { ctx: { viewport: { width: 1440, height: 900 }, screen: { width: 1920, height: 1080 }, userAgent: UA.pc, hasTouch: false, isMobile: false } },
  tablet: apple(820, 1180, UA.mac),                                       /* un iPad se présente comme un Mac */
  iphone: apple(393, 852, UA.iphone),
  wide: apple(393, 852, UA.mac, { width: 980, height: 2125 }),            /* le même iPhone, « version pour ordinateur » */
  hand: { init: fingers }
};
/* o : { viewport, … } du contexte ; m : une machine ci-dessus ; size : la taille de page voulue par l'essai, devant celle de la machine */
export async function context(browser, o, m = MACHINE.hand, size = null){
  const v = o.viewport || { width: 1280, height: 720 }, c = await browser.newContext({ ...o, viewport: v, ...(m === MACHINE.hand && Math.min(v.width, v.height) >= 600 ? { screen: PHONE } : {}), ...m.ctx, ...(size ? { viewport: size } : {}) });
  if (m.init) await m.init(c); return c;
}
