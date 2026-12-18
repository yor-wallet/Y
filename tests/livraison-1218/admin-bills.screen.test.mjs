import {JSDOM} from "jsdom"; import fs from "fs";
const mod=fs.readFileSync(new URL("../patches/app-js/01-admin-bills-textes.js", import.meta.url),"utf8")+fs.readFileSync(new URL("../patches/app-js/02-admin-bills-module.js", import.meta.url),"utf8")+";window.AdminBills=AdminBills;";
function setup(scn){
 const dom=new JSDOM(`<!doctype html><html><head></head><body><div id="toasts"></div><div id="app"></div></body></html>`,{runScripts:"outside-only",url:"https://y.amvora.workers.dev/"});
 const w=dom.window; const log={toasts:[],rpc:[],inv:[],receipt:null};
 w.__scn=scn; w.__log=log;
 w.eval(`
 var TR={en:{"bl.title":"Bills","bl.operator":"Operator","bl.phone":"Phone","bl.amount":"Amount","bl.create":"Pay","bl.delay":"d","bl.note":"n","bl.short":"Bills","bl.none":"none","bl.noneD":"nd","bl.paid":"Paid","bl.pending":"Pending","bl.cancelled":"Cancelled","bl.paidOk":"Paid ok","bl.e.unknown":"unknown","bl.e.uncertain":"uncertain","bl.e.invalid_operator":"op?","bl.e.invalid_phone":"phone?","bl.e.invalid_amount":"amt?","bl.e.insufficient_balance":"insufficient","px.offlineSend":"offline"},fr:{},ar:{}};
 var LANG="fr";
 function t(k){return (TR[LANG]&&TR[LANG][k])||TR.en[k]||k}
 function tf(e,n){let r=t(e);return n&&Object.keys(n).forEach(a=>{r=r.replace("{"+a+"}",n[a])}),r}
 function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";")}
 function icon(n){return '<svg data-i="'+n+'"></svg>'}
 function refTop(x){return '<h1>'+escapeHtml(x)+'</h1>'}
 var CurrencyEngine={format:(v,c)=>Number(v).toFixed(3)+" "+c};
 var Runtime={ctx:{role:"admin"},transactions:[]};
 var UIKit={loading(b,on){b&&(b.disabled=on)}};
 function toast(m,k){__log.toasts.push([k,m])}
 var _u=0;function uuid(){return "uuid-"+(++_u)}
 var AuthEngine={async hydrateRuntime(){if(__scn.txAfterPay)Runtime.transactions=[{id:"tx1",reference:"TX-REF-1"}]}};
 var ReceiptView={openRef(r){__log.receipt=r}};
 var R=(()=>{let cur="",reg={},ls=[];return{register(o){Object.assign(reg,o)},on(f){ls.push(f)},current:()=>cur,go(id,o){cur=id;const h=reg[id]?reg[id]():"";document.getElementById("app").innerHTML='<div id="'+id+'">'+h+'</div>';ls.forEach(f=>f({id}))}}})();
 var sb={functions:{async invoke(n,o){__log.inv.push(o.body);return __scn.invoke(o.body)}},rpc:async(n,p)=>{__log.rpc.push([n,p]);return __scn.rpc(n,p)}};
 `);
 w.eval(mod); w.eval('R.go("admin-bills")'); return {w,log,d:w.document};
}
const tick=()=>new Promise(r=>setTimeout(r,20));
const click=(d,sel)=>{const e=d.querySelector(sel); if(!e) throw new Error("missing "+sel); e.dispatchEvent(new d.defaultView.MouseEvent("click",{bubbles:true}))};
const type=(d,id,v)=>{const e=d.getElementById(id);e.value=v;e.dispatchEvent(new d.defaultView.Event("input",{bubbles:true}))};
const err=(status,body)=>({data:null,error:{message:"x",context:{status,json:async()=>body}}});
const future=s=>new Date(Date.now()+s*1000).toISOString();
const listOK=(n,p)=>n==="admin_bill_list"?{data:[{operator:"AWASR",account_ref:"ACC-77",amount:"12.500",status:"PAID"}],error:null}:null;
let pass=0,fail=0; const ok=(c,m)=>{c?pass++:(fail++,console.log("FAIL",m))};
async function lookFlow(scn,target="91234567",op="OMANTEL"){const s=setup(scn);await tick();click(s.d,`[data-bl-op="${op}"]`);type(s.d,"bl-target",target);click(s.d,'[data-bl-act="look"]');await tick();return s}

// 1 FOUND -> pay -> receipt
{const s=await lookFlow({txAfterPay:true,invoke:b=>({data:{ok:true,status:"FOUND",quote_id:"q1",operator:"OMANTEL",target:"96891234567",target_kind:"PHONE",amount:"40.950",currency:"OMR",customer:"A. Said",due_date:"2026-12-30",expires_at:future(300)},error:null}),rpc:(n,p)=>listOK(n,p)||({data:{status:"PAID",transaction_id:"tx1"},error:null})});
 const h=s.d.body.innerHTML; ok(s.log.inv[0].target==="96891234567"&&s.log.inv[0].kind==="PHONE","normalize phone"); ok(h.includes("40.950 OMR")&&h.includes("A. Said")&&h.includes("Payer 40.950 OMR"),"found card"); ok(/4:5\d|5:00/.test(s.d.getElementById("blq-left").textContent),"countdown "+s.d.getElementById("blq-left").textContent);
 ok(s.d.getElementById("blq-css"),"css injected");
 click(s.d,'[data-bl-act="pay"]'); await tick(); const pr=s.log.rpc.find(r=>r[0]==="admin_bill_pay_quote"); ok(pr&&pr[1].p_quote==="q1"&&pr[1].p_idempotency_key&&Object.keys(pr[1]).length===2,"pay args"); ok(s.log.receipt==="TX-REF-1","receipt opened");}
// 2 account ref
{const s=await lookFlow({invoke:b=>({data:{ok:true,status:"NO_DUE"},error:null}),rpc:listOK},"acc 77-12","AWASR"); ok(s.log.inv[0].kind==="ACCOUNT"&&s.log.inv[0].target==="ACC77-12","acc normalize"); ok(s.d.body.innerHTML.includes("Aucune facture"),"no due"); ok(s.d.body.innerHTML.includes("ACC-77"),"list account_ref");}
// 3 errors
for(const [st,body,expect] of [[404,{error:"account_not_found"},"introuvable"],[429,{error:"too_many_lookups"},"Trop de consultations"],[502,{error:"bill_unavailable"},"Montant indisponible"]]){const s=await lookFlow({invoke:()=>err(st,body),rpc:listOK}); ok(s.d.body.innerHTML.includes(expect),"err "+st);}
// 4 service unavailable -> manual
{const s=await lookFlow({invoke:()=>err(503,{error:"service_unavailable"}),rpc:(n,p)=>listOK(n,p)||({data:{status:"PAID"},error:null})}); const d=s.d; ok(d.getElementById("bl-phone")&&d.getElementById("bl-phone").value==="91234567","manual prefill"); ok(d.body.innerHTML.includes("pas encore disponible"),"down note");
 type(d,"bl-amt","5.5"); click(d,"#bl-add"); await tick(); const c=s.log.rpc.find(r=>r[0]==="admin_bill_create"); ok(c&&c[1].p_phone==="96891234567"&&c[1].p_amount===5.5,"manual create");}
// 5 expired quote + pay error
{const s=await lookFlow({invoke:()=>({data:{ok:true,status:"FOUND",quote_id:"q2",operator:"OMANTEL",target:"96891234567",target_kind:"PHONE",amount:"3.000",expires_at:future(300)},error:null}),rpc:(n,p)=>listOK(n,p)||({data:null,error:{message:"quote_expired"}})});
 click(s.d,'[data-bl-act="pay"]'); await tick(); ok(s.d.body.innerHTML.includes("Consulter à nouveau"),"expired after pay");}
{const s=await lookFlow({invoke:()=>({data:{ok:true,status:"FOUND",quote_id:"q3",operator:"OMANTEL",target:"96891234567",target_kind:"PHONE",amount:"3.000",expires_at:future(300)},error:null}),rpc:(n,p)=>listOK(n,p)||({data:null,error:{message:"insufficient_balance"}})});
 click(s.d,'[data-bl-act="pay"]'); await tick(); ok(s.log.toasts.some(x=>x[1]==="insufficient"),"insufficient toast"); ok(s.d.getElementById("bl-pay"),"still payable");
 click(s.d,'[data-bl-act="pay"]'); await tick(); const ks=s.log.rpc.filter(r=>r[0]==="admin_bill_pay_quote").map(r=>r[1].p_idempotency_key); ok(ks.length===2&&ks[0]===ks[1],"same idem key on retry");}
// 6 countdown expiry
{const s=await lookFlow({invoke:()=>({data:{ok:true,status:"FOUND",quote_id:"q4",operator:"OMANTEL",target:"96891234567",target_kind:"PHONE",amount:"3.000",expires_at:future(1.5)},error:null}),rpc:listOK});
 await new Promise(r=>setTimeout(r,2600)); ok(s.d.body.innerHTML.includes("Expiré")&&!s.d.getElementById("bl-pay"),"auto expire");}
// 7 invalid target, no op
{const s=setup({invoke:()=>{throw 1},rpc:listOK});await tick();type(s.d,"bl-target","9");click(s.d,'[data-bl-act="look"]');await tick();ok(s.log.inv.length===0&&s.d.getElementById("bl-e-op").textContent,"validation");}
// 8 Arabic render
{const s=setup({invoke:()=>{},rpc:listOK}); s.w.eval('LANG="ar";R.go("admin-bills",{force:true})'); ok(s.d.body.innerHTML.includes("الاستعلام عن المبلغ"),"arabic");}
console.log("pass",pass,"fail",fail); process.exit(0);
