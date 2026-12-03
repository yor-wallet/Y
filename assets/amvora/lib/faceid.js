/* AmvFace — Face ID / Touch ID natif via WebAuthn (passkey de plateforme).
   Sur iPhone : la vraie feuille système Face ID s'affiche, comme dans une app bancaire.
   Si le navigateur ne l'autorise pas (cadre intégré, appareil sans biométrie),
   on bascule sur l'animation Face ID intégrée. Rien n'est stocké hors mémoire. */
(function(){
  const has=!!(window.PublicKeyCredential&&navigator.credentials&&window.isSecureContext);
  const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
  const S={avail:null,cred:null};
  async function available(){
    if(S.avail!==null)return S.avail;
    try{S.avail=has&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()}catch(e){S.avail=false}
    return S.avail}
  async function enroll(u){
    const c=await navigator.credentials.create({publicKey:{
      challenge:rnd(32),rp:{name:u.rp||'Amvora'},
      user:{id:rnd(16),name:u.name||'amvora',displayName:u.display||'Amvora'},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',requireResidentKey:true,userVerification:'required'},
      timeout:60000,attestation:'none'}});
    S.cred=c.rawId;return true}
  async function verify(){
    const o={challenge:rnd(32),userVerification:'required',timeout:60000};
    if(S.cred)o.allowCredentials=[{type:'public-key',id:S.cred,transports:['internal','hybrid']}];
    const a=await navigator.credentials.get({publicKey:o});
    if(a&&!S.cred)S.cred=a.rawId;return !!a}
  /* auth() -> {mode:'real'|'sim', ok, cancel} */
  async function auth(u={}){
    if(!await available())return{mode:'sim',ok:true};
    const t0=performance.now();
    try{
      if(!S.cred&&u.enrollFirst){await enroll(u);return{mode:'real',ok:true,enrolled:true}}
      await verify();return{mode:'real',ok:true}
    }catch(e){
      const fast=performance.now()-t0<350;
      if(e.name==='NotAllowedError'&&!fast)return{mode:'real',ok:false,cancel:true};
      if(e.name==='NotAllowedError'&&fast&&!S.cred&&!u.noEnroll){
        try{await enroll(u);return{mode:'real',ok:true,enrolled:true}}catch(e2){
          if(e2.name==='NotAllowedError'&&performance.now()-t0>700)return{mode:'real',ok:false,cancel:true}}}
      return{mode:'sim',ok:true,why:e.name}
    }}
  window.AmvFace={available,enroll,verify,auth,get enrolled(){return !!S.cred},reset(){S.cred=null}};
})();
