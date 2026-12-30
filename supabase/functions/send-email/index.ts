import { createClient } from "npm:@supabase/supabase-js@2";
import { fmtOmanPhone, operatorName, topupMessage } from "./topup.ts";

// ============================================================
// OM Wallet — send-email (14.3) — clés des fournisseurs : Supabase Vault (prioritaire) ou secrets de la fonction
// File d'attente : public.email_logs (créée par la base, jamais par le navigateur). Authentification : secret partagé gardé en base.
//
// FOURNISSEURS (le premier configuré qui accepte l'envoi gagne ; un refus de configuration passe au suivant) :
//   1. La boîte d'Amvora (SMTP, TLS 465) — un seul secret : « smtp_pass » dans le Vault (mot de passe d'application Google de EMAIL_FROM). SMTP_HOST / SMTP_USER / SMTP_PORT facultatifs.
//   2. Brevo        — « amvora_brevo_key » (compte donné par le propriétaire) ; l'ancien compte « DOoM » (brevo_api_key) est ÉTEINT par le réglage mail_off.
//   3. Resend       — secret RESEND_API_KEY ; RESEND_FROM = adresse d'un domaine vérifié chez Resend.
// 20.1.1.99 (propriétaire, 30/12/2026 : « Désactive Doom, renvoie tous les emails vers Amvora ») :
//   - Brevo a coupé les envois de DOoM le 13/12 mais répondait encore « accepté » : la file notait « envoyé » pour des messages perdus. Un compte dont l'envoi est
//     coupé (relay.enabled = false) ne reçoit plus rien ; sans boîte ouverte, un e-mail ATTEND (PENDING, aucune tentative perdue) ;
//   - la clé se pose dans l'application (« Mes règles »), par le propriétaire seul : elle est essayée pour de vrai avant d'être gardée, jamais renvoyée ni écrite ;
//   - les e-mails de compte (inscription, mot de passe) arrivent de la base (hook_send_email) et sortent par la même porte. Leur jeton n'est ni gardé ni renvoyé.
// EMAIL_FROM (facultatif) : adresse d'expédition. Aucun secret n'est jamais renvoyé ni écrit dans la base.
//
// RÈGLES (14.1.0, confirmation des transactions par l'administrateur) :
//   - FUNDS_RECEIVED : UN e-mail au destinataire, créé par admin_tx_confirm dans la même transaction que le crédit. Il n'est envoyé que si
//     la transaction est CONFIRMED, a une heure de confirmation, et que le grand livre montre le crédit du destinataire.
//   - CRYPTO_WITHDRAWAL_CONFIRMED : un e-mail après la confirmation réseau (hash réel enregistré).
//   - TX_SENDER / TX_RECEIVER (ancien processus) : remplacés, jamais envoyés (statut SKIPPED, raison écrite).
//   - ADMIN_TX_ACTION (14.3) : e-mail à chaque administrateur dès qu'un envoi est enregistré, avec trois boutons (Confirmer / Refuser / Pause).
//     Chaque bouton ouvre la page de confirmation /admin-action avec un jeton personnel, créé AU MOMENT de l'envoi (issue_admin_action_links :
//     seul le haché est stocké en base ; la file d'e-mails ne contient jamais de jeton utilisable ; un renvoi remplace le jeu précédent).
//   - TRANSFER_CONFIRMED (14.3) : e-mail détaillé à l'expéditeur quand l'administrateur confirme (le destinataire reçoit FUNDS_RECEIVED).
//   - SWAP_CONFIRMED (14.5) : l'unique e-mail d'un échange, après la confirmation de l'administrateur ET le crédit de l'actif acheté au grand livre.
//   - CREDIT_TOPUP_CONFIRMED (14.10) : l'unique e-mail d'un transfert de crédit (Omantel / Ooredoo / Vodafone), après la confirmation de l'administrateur ET le débit au grand livre ;
//     le message est celui du propriétaire (topup.ts) avec le vrai montant, le vrai numéro et le TID. ADMIN_TX_ACTION porte l'opérateur et le numéro.
//   - BILL_PAID (20.0.4) : le reçu DÉTAILLÉ d'une facture payée par l'administrateur (opérateur, numéro ou compte, montant, date, statut, délai de 8 h, solde restant, bouton « Voir mon reçu »),
//     envoyé seulement si la transaction est CONFIRMED et que le grand livre montre le débit. Volontairement HORS de CONFIRM_TYPES : le modèle court n'afficherait pas les détails.
//   - ADMIN_MESSAGE (20.1.1.81) : message ponctuel écrit par le propriétaire (pas un modèle), toujours dans la langue donnée au moment de l'envoi.
// ============================================================
const FROM_EMAIL = (Deno.env.get("EMAIL_FROM") || "yordigitalefinance@gmail.com").trim();
const FROM_NAME = "Amvora";
const REPLY_TO = FROM_EMAIL;
const APP_URL = (Deno.env.get("APP_URL") || "https://y.amvora.workers.dev").trim();
let BREVO_KEY = (Deno.env.get("BREVO_API_KEY") ?? "").trim();
let AMVORA_BREVO = "";                 // a Brevo account the owner gave for Amvora (never the switched-off one)
let OFF: string[] = ["brevo"];         // app_settings.mail_off; stays « off » when the setting cannot be read
const SMTP = {
  host: (Deno.env.get("SMTP_HOST") || "smtp.gmail.com").trim(), port: Number(Deno.env.get("SMTP_PORT") || 465),
  user: (Deno.env.get("SMTP_USER") || FROM_EMAIL).trim(), pass: Deno.env.get("SMTP_PASS") ?? "",
};
const brevoKey = () => AMVORA_BREVO || (OFF.includes("brevo") ? "" : BREVO_KEY);
let RESEND_KEY = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
let KEY_SOURCE = BREVO_KEY ? "env" : "none";
const RESEND_FROM = (Deno.env.get("RESEND_FROM") || FROM_EMAIL).trim();

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

/* 14.1.2 — provider keys kept in Supabase Vault (encrypted) take precedence over the Edge Function secrets; read by the service role only
   (public.get_email_provider_secret), re-read at most every 5 minutes, never returned or logged. */
let keysAt = 0;
async function loadKeys(): Promise<void> {
  if (Date.now() - keysAt < 300000) return;
  keysAt = Date.now();
  const read = async (name: string) => { try { const { data } = await sb.rpc("get_email_provider_secret", { p_name: name }); return data ? String(data).trim() : ""; } catch { return ""; } };
  const [b, sp, rs, ab, off] = await Promise.all([read("brevo_api_key"), read("smtp_pass"), read("resend_api_key"), read("amvora_brevo_key"),
    sb.from("app_settings").select("key, value").eq("key", "mail_off").maybeSingle()]);
  if (b){ BREVO_KEY = b; KEY_SOURCE = "vault"; }
  if (sp) SMTP.pass = sp;
  if (rs) RESEND_KEY = rs;
  if (ab) AMVORA_BREVO = ab;
  if (Array.isArray(off.data?.value)) OFF = off.data!.value.map(String);
}

type Lang = "fr" | "en" | "ar";
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

// Amvora palette (application : css/amvora-26.css)
/* 20.1.1.18 — Amvora 26, same identity as the application and the site (css/amvora-26.css): night blue + cobalt, the red is only a state (refusal, alert).
   Contrast (WCAG): muted text 5.05–5.6:1, white on the cobalt button 4.7–5.8:1, ink on white 18:1. */
const SKY = "#2F55EA", ON_SKY = "#FFFFFF", SKY_LIGHT = "#DCE4F7", INK = "#0B1226", BG = "#F2F5FB", MUTED = "#5B6788", LINE = "#E6EBF5", DARK = "#0B1226";
const TINT = "#EEF3FF", TINT_LINE = "#D6E0FF", SLATE = "#4A5576", DANGER = "#C7243B", WARN = "#B45309";
/* the cobalt button: a solid colour first (Outlook ignores gradients), the gradient on top */
const BTN = `background-color:${SKY};background-image:linear-gradient(135deg,#3F68F5,#2D4FE8)`;

const T: Record<Lang, Row> = {
  fr: {
    dir: "ltr", locale: "fr-FR",
    welcomeSubject: "Bienvenue sur Amvora", welcomeSubjectReward: (a: string) => `Bienvenue sur Amvora — ${a} offerts`,
    welcomeTitle: (n: string) => `Bienvenue sur Amvora, ${n} !`,
    welcomeBody: "Votre compte est confirmé. Vous pouvez dès maintenant gérer vos actifs en toute sécurité avec Amvora.",
    rewardLine: (a: string) => `Cadeau de bienvenue : ${a} ont été ajoutés à votre portefeuille.`,
    open: "Ouvrir Amvora", supportLine: "Besoin d'aide ? Écrivez-nous :", company: "Amvora", privacy: "Confidentialité", terms: "Conditions",
    f: { amount: "Montant", ref: "Référence", date: "Date et heure", status: "Statut", network: "Réseau", address: "Adresse de destination", hash: "Hash de la transaction",
      name: "Nom", phone: "Téléphone", country: "Pays", email: "E-mail", yor: "Wallet ID", from: "De", to: "À", note: "Note" },
    funds: { subject: "Amvora — Fonds reçus", title: "Fonds reçus", line: (a: string) => `Vous avez reçu ${a} sur votre compte Amvora.`, ok: "Crédité avec succès." },
    act: { subject: (r: string) => `Amvora — Transfert à traiter (${r})`, title: "Un transfert attend votre décision", intro: (a: string) => `Un transfert de ${a} vient d'être enregistré. Choisissez une action :`,
      confirm: "Confirmer", reject: "Refuser", pause: "Mettre en pause", expires: "Ces boutons sont personnels et valables 72 heures. Chacun ouvre une page de confirmation." },
    tc: { subject: (r: string) => `Amvora — Transfert confirmé (${r})`, title: "Transfert confirmé", line: (a: string, to: string) => `Votre transfert de ${a} vers ${to} a été confirmé.`, ok: "Confirmé avec succès." },
    sw: { subject: (r: string) => `Amvora — Échange confirmé (${r})`, title: "Échange confirmé", line: (a: string, b: string) => `Votre échange de ${a} contre ${b} a été confirmé. Le montant est disponible sur votre compte.`, ok: "Confirmé et crédité.", row: "Échange", rate: "Prix fixé à la demande" },
    tu: { subject: (r: string) => `Amvora — Transfert de crédit confirmé (${r})`, title: "Transfert de crédit confirmé", ok: "Confirmé avec succès.", op: "Opérateur", num: "Numéro", tid: "TID",
      act: { subject: (r: string) => `Amvora — Transfert de crédit à traiter (${r})`, title: "Un transfert de crédit attend votre décision",
        intro: (a: string, op: string, n: string) => `Un transfert de crédit de ${a} vers ${op} ${n} vient d'être enregistré. Envoyez le crédit, puis confirmez ; en cas de problème, refusez : le montant est rendu.` } },
    bl: { subject: (r: string) => `Amvora — Facture payée (${r})`, title: "Facture payée", line: (op: string, a: string) => `Le paiement de votre facture ${op} de ${a.replace(" ", "\u00a0")} a été enregistré.`, ok: "Payée",
      op: "Opérateur", num: "Numéro", acc: "Compte", delay: "Délai", delayV: "Jusqu'à 8 heures après la validation par l'opérateur local", bal: "Solde restant",
      note: "Les délais de livraison peuvent varier, à cause des différents fuseaux horaires. Tout dépend aussi du moment où l'opérateur confirmera la commande. Le paiement est déjà effectué : il suffit d'attendre la confirmation de l'opérateur." },
    cw: { subject: (r: string) => `Amvora — Retrait confirmé sur la blockchain (${r})`, title: "Retrait confirmé sur la blockchain",
      line: (a: string) => `Votre retrait de ${a} a été confirmé par le réseau.`, ok: "Confirmé sur la blockchain." },
    tz: "heure d'Oman",
    val: {
      kycSubject: "Amvora — Votre identité est vérifiée", kycTitle: "Vérification d'identité acceptée",
      kycBody: "Notre équipe a examiné vos documents et votre photo, et les a acceptés. Votre compte est maintenant vérifié.",
      holdSubject: "Amvora — Vérification de sécurité requise", holdTitle: "Confirmez d'abord votre identité",
      holdBody: "Pour votre sécurité, un retrait de crypto vers une autre plateforme n'est possible qu'après la confirmation de votre identité. Votre solde est intact et votre retrait n'a pas été effectué. La vérification s'ouvrira dans votre application à la date ci-dessous ; vous recevrez ensuite la réponse de notre équipe par e-mail.",
      holdOpens: "Vérification disponible à partir du",
      rejSubject: "Amvora — Vérification d'identité non acceptée", rejTitle: "Votre vérification n'a pas été acceptée",
      rejBody: "Notre équipe n'a pas pu accepter vos documents. Vous pouvez envoyer une nouvelle vérification depuis l'application.", rejReason: "Motif",
      invSubject: (r: string) => `Amvora — Paiement confirmé (${r})`, invTitle: "Votre paiement est reçu et confirmé",
      invBody: "L'administrateur a vérifié la réception réelle du montant sur notre compte ; votre plan est actif.",
      wdSubject: (r: string) => `Amvora — Retrait effectué (${r})`, wdTitle: "Votre demande de retrait est exécutée",
      wdBody: "L'administrateur a confirmé le virement du montant vers votre compte bancaire. Son apparition sur votre relevé peut prendre un peu de temps selon la banque.",
      plan: "Plan", days: "Durée (jours)", bank: "Banque", bankRef: "Référence du virement bancaire",
      plans: { ESSENTIAL: "Essentiel", GROWTH: "Croissance", PREMIUM: "Premium" },
    },
    req: {   // 20.1.1.68 : demandes de retrait — « En cours » puis « Refusé » (le paiement a déjà son e-mail)
      wrSubject: (r: string) => `Amvora — Retrait en cours (${r})`, wrTitle: "Votre retrait est en cours", wrBody: "Votre demande de retrait vers votre compte bancaire a bien été enregistrée.",
      wrDelay: "Validation sous 24 à 48 heures.",
      cwSubject: (r: string) => `Amvora — Retrait crypto en cours (${r})`, cwTitle: "Votre retrait crypto est en cours", cwBody: "Votre demande de retrait crypto a bien été enregistrée.",
      refSubject: (r: string) => `Amvora — Retrait refusé (${r})`, refTitle: "Votre retrait est refusé", refBody: "Le montant est de nouveau disponible sur votre solde.",
      pending: "En cours", refused: "Refusé", reason: "Motif",
    },
    admin: { subject: (n: string) => `Nouveau membre : ${n}`, title: "Un nouveau membre vient de s'inscrire", intro: "Voici ses informations d'inscription." },
    sec: {
      SEC_PASSWORD_CHANGED: ["Votre mot de passe a été modifié", "Le mot de passe de votre compte Amvora vient d'être modifié."],
      SEC_EMAIL_CHANGED: ["L'adresse e-mail de votre compte a changé", "L'adresse e-mail de votre compte Amvora vient d'être modifiée"],
      SEC_PIN_CHANGED: ["Votre code PIN a été modifié", "Le code PIN de votre compte Amvora vient d'être modifié."],
      SEC_NEW_DEVICE: ["Nouvelle connexion à votre compte", "Une connexion à votre compte Amvora a été détectée depuis un nouvel appareil."],
      warn: "Si ce n'est pas vous, contactez immédiatement notre support :",
    },
  },
  en: {
    dir: "ltr", locale: "en-GB",
    welcomeSubject: "Welcome to Amvora", welcomeSubjectReward: (a: string) => `Welcome to Amvora — ${a} on us`,
    welcomeTitle: (n: string) => `Welcome to Amvora, ${n}!`,
    welcomeBody: "Your account is confirmed. You can now manage your assets securely with Amvora.",
    rewardLine: (a: string) => `Welcome gift: ${a} has been added to your wallet.`,
    open: "Open Amvora", supportLine: "Need help? Write to us:", company: "Amvora", privacy: "Privacy", terms: "Terms",
    f: { amount: "Amount", ref: "Reference", date: "Date and time", status: "Status", network: "Network", address: "Destination address", hash: "Transaction hash",
      name: "Name", phone: "Phone", country: "Country", email: "E-mail", yor: "Wallet ID", from: "From", to: "To", note: "Note" },
    funds: { subject: "Amvora — Funds received", title: "Funds received", line: (a: string) => `You have received ${a} on your Amvora account.`, ok: "Credited successfully." },
    act: { subject: (r: string) => `Amvora — Transfer to review (${r})`, title: "A transfer is waiting for your decision", intro: (a: string) => `A transfer of ${a} has just been recorded. Choose an action:`,
      confirm: "Confirm", reject: "Refuse", pause: "Pause", expires: "These buttons are personal and valid for 72 hours. Each one opens a confirmation page." },
    tc: { subject: (r: string) => `Amvora — Transfer confirmed (${r})`, title: "Transfer confirmed", line: (a: string, to: string) => `Your transfer of ${a} to ${to} has been confirmed.`, ok: "Confirmed successfully." },
    sw: { subject: (r: string) => `Amvora — Swap confirmed (${r})`, title: "Swap confirmed", line: (a: string, b: string) => `Your swap of ${a} for ${b} has been confirmed. The amount is available in your account.`, ok: "Confirmed and credited.", row: "Swap", rate: "Price fixed at request" },
    tu: { subject: (r: string) => `Amvora — Credit transfer confirmed (${r})`, title: "Credit transfer confirmed", ok: "Confirmed successfully.", op: "Operator", num: "Number", tid: "TID",
      act: { subject: (r: string) => `Amvora — Credit transfer to review (${r})`, title: "A credit transfer is waiting for your decision",
        intro: (a: string, op: string, n: string) => `A credit transfer of ${a} to ${op} ${n} has just been recorded. Send the credit, then confirm; if there is a problem, refuse: the amount is returned.` } },
    bl: { subject: (r: string) => `Amvora — Bill paid (${r})`, title: "Bill paid", line: (op: string, a: string) => `The payment of your ${op} bill of ${a.replace(" ", "\u00a0")} has been recorded.`, ok: "Paid",
      op: "Operator", num: "Number", acc: "Account", delay: "Delivery time", delayV: "Up to 8 hours after validation by the local operator", bal: "Balance after",
      note: "Delivery times may vary because of the different time zones, and they also depend on when the operator confirms the order. The payment has already been made: please wait for the operator's confirmation." },
    cw: { subject: (r: string) => `Amvora — Withdrawal confirmed on the blockchain (${r})`, title: "Withdrawal confirmed on the blockchain",
      line: (a: string) => `Your withdrawal of ${a} has been confirmed by the network.`, ok: "Confirmed on the blockchain." },
    tz: "Oman time",
    val: {
      kycSubject: "Amvora — Your identity is verified", kycTitle: "Identity verification accepted",
      kycBody: "Our team reviewed your documents and your photo and accepted them. Your account is now verified.",
      holdSubject: "Amvora — Security check required", holdTitle: "Please confirm your identity first",
      holdBody: "For your security, withdrawing crypto to another platform is only possible after your identity is confirmed. Your balance is untouched and your withdrawal was not made. The verification opens in your app at the time below; our team's answer then arrives by e-mail.",
      holdOpens: "Verification available from",
      rejSubject: "Amvora — Identity verification not accepted", rejTitle: "Your verification was not accepted",
      rejBody: "Our team could not accept your documents. You can send a new verification from the app.", rejReason: "Reason",
      invSubject: (r: string) => `Amvora — Payment confirmed (${r})`, invTitle: "Your payment is received and confirmed",
      invBody: "The administrator checked that the amount really reached our account; your plan is active.",
      wdSubject: (r: string) => `Amvora — Withdrawal paid (${r})`, wdTitle: "Your withdrawal request is paid",
      wdBody: "The administrator confirmed the transfer of the amount to your bank account. It may take some time to appear on your statement, depending on the bank.",
      plan: "Plan", days: "Duration (days)", bank: "Bank", bankRef: "Bank transfer reference",
      plans: { ESSENTIAL: "Essential", GROWTH: "Growth", PREMIUM: "Premium" },
    },
    req: {
      wrSubject: (r: string) => `Amvora — Withdrawal in progress (${r})`, wrTitle: "Your withdrawal is in progress", wrBody: "Your withdrawal request to your bank account has been recorded.",
      wrDelay: "Validation takes 24 to 48 hours.",
      cwSubject: (r: string) => `Amvora — Crypto withdrawal in progress (${r})`, cwTitle: "Your crypto withdrawal is in progress", cwBody: "Your crypto withdrawal request has been recorded.",
      refSubject: (r: string) => `Amvora — Withdrawal refused (${r})`, refTitle: "Your withdrawal was refused", refBody: "The amount is available on your balance again.",
      pending: "In progress", refused: "Refused", reason: "Reason",
    },
    admin: { subject: (n: string) => `New member: ${n}`, title: "A new member just signed up", intro: "Here are their sign-up details." },
    sec: {
      SEC_PASSWORD_CHANGED: ["Your password was changed", "The password of your Amvora account was just changed."],
      SEC_EMAIL_CHANGED: ["Your account e-mail address changed", "The e-mail address of your Amvora account was just changed"],
      SEC_PIN_CHANGED: ["Your PIN was changed", "The PIN of your Amvora account was just changed."],
      SEC_NEW_DEVICE: ["New sign-in to your account", "A sign-in to your Amvora account was detected from a new device."],
      warn: "If this wasn't you, contact our support immediately:",
    },
  },
  ar: {
    dir: "rtl", locale: "ar-OM-u-nu-latn",
    welcomeSubject: "مرحباً بك في Amvora", welcomeSubjectReward: (a: string) => `مرحباً بك في Amvora — ${a} هدية منّا`,
    welcomeTitle: (n: string) => `مرحباً بك في Amvora يا ${n}!`,
    welcomeBody: "تم تأكيد حسابك. يمكنك الآن إدارة أصولك بأمان مع Amvora.",
    rewardLine: (a: string) => `هدية الترحيب: تمت إضافة ${a} إلى محفظتك.`,
    open: "فتح Amvora", supportLine: "هل تحتاج إلى مساعدة؟ راسلنا:", company: "Amvora", privacy: "الخصوصية", terms: "الشروط",
    f: { amount: "المبلغ", ref: "المرجع", date: "التاريخ والوقت", status: "الحالة", network: "الشبكة", address: "عنوان الوجهة", hash: "معرّف المعاملة",
      name: "الاسم", phone: "الهاتف", country: "الدولة", email: "البريد الإلكتروني", yor: "Wallet ID", from: "من", to: "إلى", note: "ملاحظة" },
    funds: { subject: "Amvora — تم استلام الأموال", title: "تم استلام الأموال", line: (a: string) => `لقد استلمت ${a} في حسابك على Amvora.`, ok: "أُضيف المبلغ بنجاح." },
    act: { subject: (r: string) => `Amvora — تحويل بانتظار قرارك (${r})`, title: "تحويل ينتظر قرارك", intro: (a: string) => `تم تسجيل تحويل بقيمة \u2066${a}\u2069 للتو. اختر إجراءً:`,
      confirm: "تأكيد", reject: "رفض", pause: "إيقاف مؤقت", expires: "هذه الأزرار شخصية وصالحة لمدة 72 ساعة، وكل زر يفتح صفحة تأكيد." },
    tc: { subject: (r: string) => `Amvora — تم تأكيد التحويل (${r})`, title: "تم تأكيد التحويل", line: (a: string, to: string) => `تم تأكيد تحويلك بقيمة \u2066${a}\u2069 إلى \u2068${to}\u2069.`, ok: "تم التأكيد بنجاح." },
    sw: { subject: (r: string) => `Amvora — تم تأكيد التبديل (${r})`, title: "تم تأكيد التبديل", line: (a: string, b: string) => `تم تأكيد تبديل \u2066${a}\u2069 مقابل \u2066${b}\u2069. المبلغ متاح في حسابك.`, ok: "تم التأكيد والإضافة.", row: "تبديل", rate: "السعر المثبّت عند الطلب" },
    tu: { subject: (r: string) => `Amvora — تم تحويل الرصيد (${r})`, title: "تم تحويل الرصيد", ok: "تم بنجاح.", op: "المشغّل", num: "الرقم", tid: "TID",
      act: { subject: (r: string) => `Amvora — تحويل رصيد بانتظار قرارك (${r})`, title: "تحويل رصيد ينتظر قرارك",
        intro: (a: string, op: string, n: string) => `تم تسجيل تحويل رصيد بقيمة \u2066${a}\u2069 إلى ${op} \u2066${n}\u2069 للتو. أرسل الرصيد ثم أكّد؛ وإن وُجدت مشكلة فارفض: يُعاد المبلغ.` } },
    bl: { subject: (r: string) => `Amvora — تم دفع الفاتورة (${r})`, title: "تم دفع الفاتورة", line: (op: string, a: string) => `تم تسجيل دفع فاتورة ${op} بقيمة \u2066${a.replace(" ", "\u00a0")}\u2069.`, ok: "تم الدفع",
      op: "المشغّل", num: "الرقم", acc: "الحساب", delay: "مدة التنفيذ", delayV: "حتى 8 ساعات بعد اعتماد المشغّل المحلي", bal: "الرصيد المتبقي",
      note: "قد تختلف مدة التنفيذ بسبب اختلاف المناطق الزمنية، وتعتمد أيضًا على وقت تأكيد المشغّل للطلب. تم الدفع بالفعل، يُرجى انتظار تأكيد المشغّل." },
    cw: { subject: (r: string) => `Amvora — تم تأكيد السحب على البلوكشين (${r})`, title: "تم تأكيد السحب على البلوكشين",
      line: (a: string) => `أكّدت الشبكة سحبك بقيمة ${a}.`, ok: "مؤكد على البلوكشين." },
    tz: "بتوقيت عُمان",
    req: {
      wrSubject: (r: string) => `Amvora — سحبك قيد المعالجة (${r})`, wrTitle: "طلب السحب قيد المعالجة", wrBody: "تم تسجيل طلب السحب إلى حسابك المصرفي.",
      wrDelay: "يتم التحقق خلال 24 إلى 48 ساعة.",
      cwSubject: (r: string) => `Amvora — سحب العملات الرقمية قيد المعالجة (${r})`, cwTitle: "سحب العملات الرقمية قيد المعالجة", cwBody: "تم تسجيل طلب سحب العملات الرقمية.",
      refSubject: (r: string) => `Amvora — تم رفض السحب (${r})`, refTitle: "تم رفض طلب السحب", refBody: "المبلغ متاح مجدداً في رصيدك.",
      pending: "قيد المعالجة", refused: "مرفوض", reason: "السبب",
    },
    admin: { subject: (n: string) => `عضو جديد: ${n}`, title: "انضم عضو جديد للتو", intro: "هذه بيانات التسجيل الخاصة به." },
    sec: {
      SEC_PASSWORD_CHANGED: ["تم تغيير كلمة المرور", "تم تغيير كلمة مرور حسابك في Amvora للتو."],
      SEC_EMAIL_CHANGED: ["تم تغيير البريد الإلكتروني لحسابك", "تم تغيير البريد الإلكتروني لحسابك في Amvora للتو"],
      SEC_PIN_CHANGED: ["تم تغيير رمز PIN", "تم تغيير رمز PIN لحسابك في Amvora للتو."],
      SEC_NEW_DEVICE: ["تسجيل دخول جديد إلى حسابك", "تم رصد تسجيل دخول إلى حسابك في Amvora من جهاز جديد."],
      warn: "إذا لم تكن أنت، تواصل مع الدعم فوراً:",
    },
    val: {
      kycSubject: "Amvora — تم التحقق من هويتك", kycTitle: "تم قبول التحقق من الهوية",
      kycBody: "راجع فريقنا وثائقك وصورتك الشخصية وتم قبولها. حسابك موثّق الآن.",
      holdSubject: "Amvora — مطلوب تحقق أمني", holdTitle: "يرجى تأكيد هويتك أولاً",
      holdBody: "لأمانك، لا يمكن سحب العملات الرقمية إلى منصة أخرى إلا بعد تأكيد هويتك. رصيدك لم يتغيّر ولم يتم تنفيذ السحب. سيُفتح التحقق في تطبيقك في الموعد المذكور أدناه، ثم يصلك رد فريقنا عبر البريد الإلكتروني.",
      holdOpens: "التحقق متاح اعتباراً من",
      rejSubject: "Amvora — لم يتم قبول التحقق من الهوية", rejTitle: "لم يتم قبول التحقق الخاص بك",
      rejBody: "تعذّر على فريقنا قبول وثائقك. يمكنك إرسال تحقق جديد من التطبيق.", rejReason: "السبب",
      invSubject: (r: string) => `Amvora — تم تأكيد دفعتك (${r})`, invTitle: "تم استلام دفعتك وتأكيدها",
      invBody: "تحقق المسؤول فعلياً من وصول المبلغ إلى حسابنا، وأصبحت خطتك فعّالة.",
      wdSubject: (r: string) => `Amvora — تم تنفيذ سحبك (${r})`, wdTitle: "تم تنفيذ طلب السحب",
      wdBody: "أكّد المسؤول تحويل المبلغ إلى حسابك المصرفي. قد يستغرق ظهوره في كشف الحساب بعض الوقت حسب البنك.",
      plan: "الخطة", days: "المدة (أيام)", bank: "البنك", bankRef: "مرجع التحويل المصرفي",
      plans: { ESSENTIAL: "الأساسية", GROWTH: "النمو", PREMIUM: "بريميوم" },
    },
  },
};

const FIAT_DEC: Record<string, number> = { OMR: 3, XOF: 0, USD: 2, AED: 2, SAR: 2 };
const NETWORK_NAMES: Record<string, string> = {
  bitcoin: "Bitcoin", ethereum: "Ethereum (ERC20)", bsc: "BNB Smart Chain (BEP20)", polygon: "Polygon", tron: "TRON (TRC20)", solana: "Solana", xrp: "XRP Ledger", litecoin: "Litecoin",
};
const dispId = (v: unknown) => String(v ?? "").replace(/^YOR-/i, "FRD-");     // same display as the app (js/core/helpers.js dispId)
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const countryName = (iso: string, lang: Lang) => { try { return new Intl.DisplayNames([lang], { type: "region" }).of(iso) ?? iso; } catch { return iso; } };
function num(n: unknown, asset: string, lang: Lang): string {
  const dec = FIAT_DEC[asset];
  return new Intl.NumberFormat(T[lang].locale, { minimumFractionDigits: dec ?? 0, maximumFractionDigits: dec ?? 8 }).format(Number(n));
}
const money = (n: unknown, asset: string, lang: Lang) => `${num(n, asset, lang)} ${asset}`;
/* « 1 BTC = 61,012.14 USDT » rather than « 1 USDT = 0.0000164 BTC »: the side worth more than 1 is named first, as in the app */
const rate = (fa: string, ta: string, p: number, lang: Lang) => !(p > 0) ? "—" : p >= 1 ? `1 ${fa} = ${num(p, ta, lang)} ${ta}` : `1 ${ta} = ${num(1 / p, fa, lang)} ${fa}`;
/* exact time of the event, in Oman time (Asia/Muscat, UTC+4), with seconds */
function when(iso: string, lang: Lang): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(T[lang].locale, { dateStyle: "long", timeStyle: "medium", timeZone: "Asia/Muscat", hourCycle: "h23" }).format(d) + ` (${T[lang].tz}${lang === "ar" ? "، " : ", "}UTC+4)`;
}

function layout(lang: Lang, title: string, intro: string, rows: [string, string][], extraHtml = ""): string {
  const t = T[lang], al = t.dir === "rtl" ? "right" : "left", ar = t.dir === "rtl" ? "left" : "right";
  const wrap = (v: string) => (v.length > 28 && !/\s/.test(v) ? ";word-break:break-all;overflow-wrap:anywhere" : "");
  const body = rows.map(([k, v]) =>
    `<tr><td style="padding:11px 0;color:${MUTED};font-size:14px;text-align:${al};border-bottom:1px solid ${LINE}">${esc(k)}</td>` +
    `<td style="padding:11px 0;color:${INK};font-size:14px;font-weight:700;text-align:${ar};border-bottom:1px solid ${LINE}${wrap(v)}" dir="auto">${esc(v)}</td></tr>`).join("");
  /* 20.1.1.18 — the Amvora emblem (PNG: WebP is not read by every mail client), 57 x 44 pt, drawn for the night-blue band */
  const logo = APP_URL ? `<img src="${esc(APP_URL)}/assets/brand/amvora-mail-logo.png" width="57" height="44" alt="" style="display:inline-block;width:57px;height:44px;vertical-align:middle;border:0">` : "";
  const font = lang === "ar" ? "'IBM Plex Sans Arabic','Noto Sans Arabic',Tahoma,'Geeza Pro',Arial,sans-serif" : "Satoshi,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  return `<!doctype html><html lang="${lang}" dir="${t.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>` +
    `<body style="margin:0;background:${BG};font-family:${font}" dir="${t.dir}">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG}"><tr><td align="center" style="padding:28px 12px">` +
    `<table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:22px;overflow:hidden;border:1px solid ${SKY_LIGHT};box-shadow:0 10px 32px rgba(20,34,90,.10)" cellpadding="0" cellspacing="0">` +
    `<tr><td style="background:${DARK};padding:16px 24px;text-align:${al}">${logo}` +
    `<span style="color:#F4F6FB;font-size:15px;font-weight:800;letter-spacing:4px;margin:0 12px;vertical-align:middle;font-family:Satoshi,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif">AMVORA</span></td></tr>` +
    `<tr><td style="height:4px;line-height:4px;font-size:0;background-color:#3F68F5;background-image:linear-gradient(90deg,#3F68F5,#7A4DFF)">&nbsp;</td></tr>` +
    `<tr><td style="padding:30px 24px 26px;text-align:${al}"><h1 style="margin:0 0 14px;font-size:26px;line-height:1.25;font-weight:800;color:${INK}">${esc(title)}</h1>` +
    (intro ? `<p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:${SLATE}">${esc(intro)}</p>` : "") +
    (rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}</table>` : "") +
    extraHtml + `</td></tr></table>` +
    `<table role="presentation" width="100%" style="max-width:560px" cellpadding="0" cellspacing="0"><tr><td style="padding:16px 24px 0;font-size:12px;line-height:1.7;color:${MUTED};text-align:${al}">` +
    `${esc(t.supportLine)} <a href="mailto:${REPLY_TO}" style="color:${INK}">${REPLY_TO}</a><br>Amvora</td></tr></table>` +
    `</td></tr></table></body></html>`;
}
/* 18.2.0 — the confirmation e-mail of the model: « Opération confirmée », the short reference, « Voir mon reçu » (the amount lives in the receipt, not in the e-mail) */
const RC: Record<Lang, { subject: string; title: string; body: string; ref: string; btn: string; note: string }> = {
  fr: { subject: "Votre opération Amvora est confirmée", title: "Opération confirmée", body: "Retrouvez le détail de votre opération et son reçu dans votre espace Amvora.", ref: "Référence", btn: "Voir mon reçu", note: "La connexion à votre compte peut être nécessaire." },
  en: { subject: "Your Amvora transaction is confirmed", title: "Transaction confirmed", body: "Find the details of your transaction and its receipt in your Amvora space.", ref: "Reference", btn: "View my receipt", note: "You may need to sign in to your account." },
  ar: { subject: "تم تأكيد عمليتك على Amvora", title: "تم تأكيد العملية", body: "تجد تفاصيل عمليتك وإيصالها في حسابك على Amvora.", ref: "المرجع", btn: "عرض الإيصال", note: "قد يلزم تسجيل الدخول إلى حسابك." },
};
function confirmedMail(lang: Lang, ref: string, msg = ""): Built {
  const c = RC[lang], t = T[lang], al = t.dir === "rtl" ? "right" : "left", ar = t.dir === "rtl" ? "left" : "right";
  const url = `${APP_URL}/#/receipt/${encodeURIComponent(ref)}`;
  const box = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${TINT};border:1px solid ${TINT_LINE};border-radius:12px"><tr>` +
    `<td style="padding:15px 16px;font-size:14px;color:${MUTED};text-align:${al}">${esc(c.ref)}</td>` +
    `<td style="padding:15px 16px;font-size:14px;font-weight:800;color:${INK};text-align:${ar}" dir="ltr">${esc(ref)}</td></tr></table>`;
  const btn = `<p style="margin:22px 0 0;text-align:${al}"><a href="${esc(url)}" style="display:inline-block;${BTN};color:${ON_SKY};text-decoration:none;font-weight:800;padding:15px 46px;border-radius:12px;font-size:16px">${esc(c.btn)}</a></p>` +
    `<p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${MUTED}">${esc(c.note)}</p>`;
  /* 18.2.1 (owner): a credit transfer keeps the owner's message with the TID, in its own box above the reference */
  const note = msg ? `<p style="margin:0 0 18px;padding:14px 16px;border-radius:12px;background:${TINT};border:1px solid ${TINT_LINE};color:${INK};font-size:15px;line-height:1.7;font-weight:700;text-align:${al}" dir="${t.dir}">${esc(msg)}</p>` : "";
  return { subject: c.subject, html: layout(lang, c.title, c.body, [], note + box + btn), text: [c.title, "", c.body, "", ...(msg ? [msg.replace(/[\u2066\u2069]/g, ""), ""] : []), `${c.ref} : ${ref}`, "", `${c.btn} : ${url}`, c.note, "", "Amvora"].join("\n") };
}
const button = (label: string) => APP_URL ? `<p style="margin:24px 0 0;text-align:center"><a href="${esc(APP_URL)}" style="display:inline-block;${BTN};color:${ON_SKY};text-decoration:none;font-weight:800;padding:15px 40px;border-radius:12px;font-size:16px">${esc(label)}</a></p>` : "";
const rewardBox = (text: string) => `<div style="margin:0 0 18px;padding:14px 16px;border-radius:14px;background:${TINT};border:1px solid ${TINT_LINE};color:${INK};font-size:15px;font-weight:700;line-height:1.5">${esc(text)}</div>`;
const textOf = (title: string, lines: string[]) => [title, "", ...lines, "", "Amvora"].join("\n");

const AR_COUNTRIES = ["OM", "AE", "SA", "QA", "KW", "BH", "EG", "JO", "LB", "IQ", "SY", "YE", "MA", "DZ", "TN", "LY", "SD", "PS", "MR"];
const FR_COUNTRIES = ["FR", "BE", "CH", "LU", "MC", "ML", "CI", "SN", "BF", "NE", "GN", "BJ", "TG", "CM", "GA", "CG", "CD", "MG", "TD", "CF", "HT"];
/* the language the person chose in the app (Arabic, English, French); if none was ever saved, the language of their country */
async function langOf(userId: string | null): Promise<Lang> {
  if (!userId) return "en";
  const { data } = await sb.from("user_docs").select("data").eq("user_id", userId).eq("doc_name", "preferences").maybeSingle();
  const l = data?.data?.language;
  if (l === "fr" || l === "ar" || l === "en") return l;
  const { data: p } = await sb.from("profiles").select("country").eq("id", userId).maybeSingle();
  const c = String(p?.country ?? "").toUpperCase();
  return AR_COUNTRIES.includes(c) ? "ar" : FR_COUNTRIES.includes(c) ? "fr" : "en";
}

type Built = { subject: string; html: string; text?: string } | { skip: string; retry?: boolean };

async function buildRaw(log: Row, lang: Lang): Promise<Built> {
  const t = T[lang];
  const type: string = log.email_type;

  if (type === "ADMIN_MESSAGE") {    // 20.1.1.81 : message ponctuel écrit par le propriétaire (pas un modèle), toujours dans la langue donnée au moment de l'envoi
    const p: Row = log.payload ?? {};
    const subject = String(p.subject || "").slice(0, 200), title = String(p.title || p.subject || "").slice(0, 200), body = String(p.body || "").slice(0, 4000);
    if (!subject || !body) return { skip: "admin_message_empty" };
    return { subject, html: layout(lang, title, body, [], button(t.open)), text: textOf(title, [body]) };
  }
  if (type === "FUNDS_RECEIVED") {
    // Never before the credit: the transaction must be CONFIRMED, carry its confirmation time, and the ledger must show the recipient's credit.
    const { data: tx } = await sb.from("transactions").select("id, reference, amount, asset, status, confirmed_at, receiver_id, meta").eq("id", log.transaction_id).maybeSingle();
    if (!tx) return { skip: "transaction_not_found" };
    if (tx.status !== "CONFIRMED" || !tx.confirmed_at) return { skip: `not_credited_${tx.status}`, retry: tx.status === "PENDING" };
    if (tx.receiver_id !== log.user_id) return { skip: "not_the_recipient" };
    const { data: led } = await sb.from("ledger_entries").select("delta").eq("transaction_id", tx.id).eq("user_id", log.user_id);
    const credited = (led ?? []).reduce((s: number, r: Row) => s + Number(r.delta), 0);
    if (!(credited > 0)) return { skip: "ledger_missing", retry: true };
    const amt = money(credited, tx.asset, lang), at = when(tx.confirmed_at, lang);
    const rows: [string, string][] = [[t.f.ref, dispId(tx.reference)], [t.f.date, at], [t.f.status, t.funds.ok]];
    return {
      subject: t.funds.subject,
      html: layout(lang, t.funds.title, t.funds.line(amt), rows, button(t.open)),
      text: textOf(t.funds.title, [t.funds.line(amt), "", `${t.f.ref} : ${dispId(tx.reference)}`, `${t.f.date} : ${at}`, `${t.f.status} : ${t.funds.ok}`]),
    };
  }

  if (type === "ADMIN_TX_ACTION") {
    // three personal buttons; only while the transaction is still undecided (never offer a button for a closed transaction).
    // The links are minted now (the database keeps only their hash); a null answer means: not pending any more, or not an active administrator.
    const p: Row = log.payload ?? {};
    const { data: tk, error: linkErr } = await sb.rpc("issue_admin_action_links", { p_tx: log.transaction_id, p_admin: log.user_id });
    if (linkErr) return { skip: "links_failed", retry: true };
    if (!tk || !tk.confirm || !tk.reject || !tk.pause) return { skip: "already_decided_or_not_admin" };
    const amt = money(p.amount, String(p.asset), lang);
    const tp: Row | null = p.kind === "CREDIT_TOPUP" && p.topup && p.topup.phone ? p.topup : null;      // credit transfer: the administrator needs the operator and the number
    const rows: [string, string][] = tp
      ? [[t.f.ref, dispId(p.reference)], [t.tu.op, operatorName(tp.operator)], [t.tu.num, fmtOmanPhone(tp.phone)], [t.f.amount, amt], [t.f.from, String(p.sender ?? "")]]
      : [[t.f.ref, dispId(p.reference)], [t.f.amount, amt], [t.f.from, String(p.sender ?? "")], [t.f.to, String(p.receiver ?? "")]];
    if (!tp && p.network) rows.push([t.f.network, NETWORK_NAMES[String(p.network)] ?? String(p.network)]);
    if (!tp && p.swap && p.swap.to_asset) rows.push([t.sw.row, `${amt} → ${money(p.swap.to_amount, String(p.swap.to_asset), lang)}`], [t.sw.rate, rate(String(p.asset), String(p.swap.to_asset), Number(p.swap.price), lang)]);
    else if (!tp && p.note) rows.push([t.f.note, String(p.note)]);
    rows.push([t.f.date, when(String(p.created_at ?? log.created_at), lang)]);
    const url = (tok: string) => `${APP_URL}/admin-action#t=${tok}`;
    const btn = (label: string, color: string, tok: string) => `<a href="${esc(url(String(tok)))}" style="display:inline-block;margin:6px;background:${color};color:#fff;text-decoration:none;font-weight:800;padding:13px 22px;border-radius:12px;font-size:15px">${esc(label)}</a>`;
    const extra = `<div style="margin:24px 0 0;text-align:center">${btn(t.act.confirm, SKY, tk.confirm)}${btn(t.act.reject, DANGER, tk.reject)}${btn(t.act.pause, WARN, tk.pause)}</div>` +
      `<p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${MUTED}">${esc(t.act.expires)}</p>`;
    const a = tp ? t.tu.act : t.act, intro = tp ? t.tu.act.intro(amt, operatorName(tp.operator), fmtOmanPhone(tp.phone)) : t.act.intro(amt);
    return { subject: a.subject(dispId(p.reference)), html: layout(lang, a.title, intro, rows, extra),
      text: textOf(a.title, [intro, "", ...rows.map(([k, v]) => `${k} : ${v}`), "", `${t.act.confirm} : ${url(String(tk.confirm))}`, `${t.act.reject} : ${url(String(tk.reject))}`, `${t.act.pause} : ${url(String(tk.pause))}`, "", t.act.expires]) };
  }

  if (type === "TRANSFER_CONFIRMED") {
    // to the sender, once, and only when the transaction really is CONFIRMED (same guard as FUNDS_RECEIVED)
    const { data: tx } = await sb.from("transactions").select("id, reference, amount, asset, network, status, confirmed_at, sender_id, receiver_id").eq("id", log.transaction_id).maybeSingle();
    if (!tx) return { skip: "transaction_not_found" };
    if (tx.status !== "CONFIRMED" || !tx.confirmed_at) return { skip: `not_confirmed_${tx.status}`, retry: tx.status === "PENDING" };
    if (tx.sender_id !== log.user_id) return { skip: "not_the_sender" };
    const { data: rcv } = await sb.from("profiles").select("first_name, last_name, yor_id").eq("id", tx.receiver_id).maybeSingle();
    const to = (`${rcv?.first_name ?? ""} ${rcv?.last_name ?? ""}`.trim()) || dispId(rcv?.yor_id);
    const amt = money(tx.amount, tx.asset, lang), at = when(tx.confirmed_at, lang);
    const rows: [string, string][] = [[t.f.ref, dispId(tx.reference)], [t.f.amount, amt], [t.f.to, to]];
    if (tx.network) rows.push([t.f.network, NETWORK_NAMES[tx.network] ?? tx.network]);
    rows.push([t.f.date, at], [t.f.status, t.tc.ok]);
    return { subject: t.tc.subject(dispId(tx.reference)), html: layout(lang, t.tc.title, t.tc.line(amt, to), rows, button(t.open)),
      text: textOf(t.tc.title, [t.tc.line(amt, to), "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }

  if (type === "SWAP_CONFIRMED") {
    // the single e-mail of a swap: only once the administrator has confirmed it AND the ledger shows the credit of the asset bought
    const { data: tx } = await sb.from("transactions").select("id, reference, kind, amount, asset, status, confirmed_at, sender_id, meta").eq("id", log.transaction_id).maybeSingle();
    if (!tx) return { skip: "transaction_not_found" };
    if (tx.kind !== "CRYPTO_SWAP") return { skip: "not_a_swap" };
    if (tx.status !== "CONFIRMED" || !tx.confirmed_at) return { skip: `not_confirmed_${tx.status}`, retry: tx.status === "PENDING" };
    if (tx.sender_id !== log.user_id) return { skip: "not_the_owner" };
    const sw: Row = (tx.meta ?? {}).swap ?? {};
    const { data: led } = await sb.from("ledger_entries").select("delta, asset").eq("transaction_id", tx.id).eq("user_id", log.user_id);
    const credited = (led ?? []).filter((r: Row) => r.asset === sw.to_asset).reduce((a: number, r: Row) => a + Number(r.delta), 0);
    if (!(credited > 0)) return { skip: "ledger_missing", retry: true };
    const from = money(tx.amount, tx.asset, lang), to = money(credited, String(sw.to_asset), lang), at = when(tx.confirmed_at, lang);
    const rows: [string, string][] = [[t.f.ref, dispId(tx.reference)], [t.sw.row, `${from} → ${to}`], [t.sw.rate, rate(String(tx.asset), String(sw.to_asset), Number(sw.price), lang)]];
    if (sw.to_network) rows.push([t.f.network, NETWORK_NAMES[String(sw.to_network)] ?? String(sw.to_network)]);
    rows.push([t.f.date, at], [t.f.status, t.sw.ok]);
    return { subject: t.sw.subject(dispId(tx.reference)), html: layout(lang, t.sw.title, t.sw.line(from, to), rows, button(t.open)),
      text: textOf(t.sw.title, [t.sw.line(from, to), "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }

  if (type === "CREDIT_TOPUP_CONFIRMED") {
    // the single e-mail of a credit transfer: only once the administrator has confirmed it AND the ledger shows the debit (same guards as the other confirmation e-mails)
    const { data: tx } = await sb.from("transactions").select("id, reference, kind, amount, asset, status, confirmed_at, sender_id, meta").eq("id", log.transaction_id).maybeSingle();
    if (!tx) return { skip: "transaction_not_found" };
    if (tx.kind !== "CREDIT_TOPUP") return { skip: "not_a_credit_transfer" };
    if (tx.status !== "CONFIRMED" || !tx.confirmed_at) return { skip: `not_confirmed_${tx.status}`, retry: tx.status === "PENDING" };
    if (tx.sender_id !== log.user_id) return { skip: "not_the_owner" };
    const tp: Row = (tx.meta ?? {}).topup ?? {};
    if (!tp.phone || !tp.tid) return { skip: "details_missing" };
    /* 20.1.1.68 : le transfert de crédit direct (confirm = DIRECT, réservé à l'administrateur) est payé chez l'opérateur et ne bouge aucun solde : pas d'écriture à attendre */
    if ((tx.meta ?? {}).confirm !== "DIRECT") {
      const { data: led } = await sb.from("ledger_entries").select("delta").eq("transaction_id", tx.id).eq("user_id", log.user_id);
      if (!((led ?? []).reduce((s: number, r: Row) => s + Number(r.delta), 0) < 0)) return { skip: "ledger_missing", retry: true };
    }
    const amt = money(tx.amount, "OMR", lang), at = when(tx.confirmed_at, lang);
    const msg = topupMessage(lang, tx.amount, tp.phone, tp.tid, lang === "ar");
    const rows: [string, string][] = [[t.f.ref, dispId(tx.reference)], [t.tu.op, operatorName(tp.operator)], [t.tu.num, fmtOmanPhone(tp.phone)], [t.f.amount, amt], [t.tu.tid, String(tp.tid)], [t.f.date, at], [t.f.status, t.tu.ok]];
    return { subject: t.tu.subject(dispId(tx.reference)), html: layout(lang, t.tu.title, msg, rows, button(t.open)),
      text: textOf(t.tu.title, [topupMessage(lang, tx.amount, tp.phone, tp.tid), "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }

  if (type === "BILL_PAID") {
    // 20.0.4 — the detailed receipt of a bill the administrator paid: only once the transaction is CONFIRMED AND the ledger shows the debit (same guards as the other confirmation e-mails).
    // Deliberately NOT in CONFIRM_TYPES: the short « view my receipt » model would hide the details the owner asked for.
    const { data: tx } = await sb.from("transactions").select("id, reference, kind, amount, asset, status, confirmed_at, sender_id, meta").eq("id", log.transaction_id).maybeSingle();
    if (!tx) return { skip: "transaction_not_found" };
    const m: Row = tx.meta ?? {};
    if (tx.kind !== "FIAT_EXTERNAL" || !(m.flow === "ADMIN_BILL" || m.billReference)) return { skip: "not_a_bill" };
    if (tx.status !== "CONFIRMED" || !tx.confirmed_at) return { skip: `not_confirmed_${tx.status}`, retry: tx.status === "PENDING" };
    if (tx.sender_id !== log.user_id) return { skip: "not_the_owner" };
    const { data: led } = await sb.from("ledger_entries").select("delta, balance_after").eq("transaction_id", tx.id).eq("user_id", log.user_id);
    const debit = (led ?? []).find((r: Row) => Number(r.delta) < 0);
    if (!debit) return { skip: "ledger_missing", retry: true };
    const op = operatorName(m.operator), amt = money(tx.amount, "OMR", lang), at = when(tx.confirmed_at, lang), ref = dispId(tx.reference);
    const rows: [string, string][] = [[t.f.ref, ref], [t.bl.op, op]];
    if (m.phone) rows.push([t.bl.num, fmtOmanPhone(m.phone)]);
    if (m.accountRef) rows.push([t.bl.acc, String(m.accountRef)]);
    rows.push([t.f.amount, amt], [t.f.date, at], [t.f.status, t.bl.ok], [t.bl.delay, t.bl.delayV]);
    if (debit.balance_after != null) rows.push([t.bl.bal, money(debit.balance_after, "OMR", lang)]);
    const c = RC[lang], al = t.dir === "rtl" ? "right" : "left", url = `${APP_URL}/#/receipt/${encodeURIComponent(ref)}`;
    // 20.1.0 — the owner's note on delivery times, in the language of the e-mail (Arabic for the administrator): the payment is made, the operator's confirmation is awaited
    const noteBox = `<div style="margin:18px 0 0;padding:14px 16px;border-radius:14px;background:${TINT};border:1px solid ${TINT_LINE};color:${INK};font-size:14px;line-height:1.75">${esc(t.bl.note)}</div>`;
    const btn = noteBox + `<p style="margin:22px 0 0;text-align:${al}"><a href="${esc(url)}" style="display:inline-block;${BTN};color:${ON_SKY};text-decoration:none;font-weight:800;padding:15px 46px;border-radius:12px;font-size:16px">${esc(c.btn)}</a></p>` +
      `<p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${MUTED}">${esc(c.note)}</p>`;
    const line = t.bl.line(op, amt);
    return { subject: t.bl.subject(ref), html: layout(lang, t.bl.title, line, rows, btn),
      text: textOf(t.bl.title, [line.replace(/[\u2066\u2069]/g, "").replace(/\u00a0/g, " "), "", ...rows.map(([k, v]) => `${k} : ${v}`), "", t.bl.note, "", `${c.btn} : ${url}`, c.note]) };
  }

  if (type === "CRYPTO_WITHDRAWAL_CONFIRMED") {
    const p: Row = log.payload ?? {};
    const { data: w } = await sb.from("crypto_withdrawals").select("status, tx_hash, amount, asset, network, address, reference, completed_at").eq("reference", p.reference).maybeSingle();
    if (!w) return { skip: "withdrawal_not_found" };
    if (w.status !== "COMPLETED" || !w.tx_hash) return { skip: `not_confirmed_${w.status}` };       // waits for the network confirmation
    const amt = money(w.amount, w.asset, lang), at = when(w.completed_at, lang);
    const rows: [string, string][] = [[t.f.ref, String(w.reference)], [t.f.network, NETWORK_NAMES[w.network] ?? w.network], [t.f.address, String(w.address)],
      [t.f.hash, String(w.tx_hash)], [t.f.date, at], [t.f.status, t.cw.ok]];
    return { subject: t.cw.subject(String(w.reference)), html: layout(lang, t.cw.title, t.cw.line(amt), rows, button(t.open)),
      text: textOf(t.cw.title, [t.cw.line(amt), "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }

  if (type === "TX_SENDER" || type === "TX_RECEIVER") return { skip: "superseded_by_admin_confirmation" };   // 14.1.0: one e-mail per transaction

  if (type === "WELCOME") {
    const { data: p } = await sb.from("profiles").select("first_name, welcome_email_sent_at").eq("id", log.user_id).maybeSingle();
    if (!p) return { skip: "profile_not_found" };
    if (p.welcome_email_sent_at) return { skip: "welcome_already_sent" };
    const name = (p.first_name || "").trim();
    const { data: bonus } = await sb.from("transactions").select("amount, asset").eq("receiver_id", log.user_id).eq("kind", "SIGNUP_BONUS").maybeSingle();
    const amt = bonus ? money(bonus.amount, bonus.asset, lang) : "";
    return { subject: amt ? t.welcomeSubjectReward(amt) : t.welcomeSubject,
      html: layout(lang, t.welcomeTitle(name).replace(" ,", ","), t.welcomeBody, [], (amt ? rewardBox(t.rewardLine(amt)) : "") + button(t.open)) };
  }
  // validation e-mails: in the person's language (Arabic, English or French), like every other e-mail
  if (type === "KYC_APPROVED") return { subject: t.val.kycSubject, html: layout(lang, t.val.kycTitle, t.val.kycBody, [], button(t.open)), text: textOf(t.val.kycTitle, [t.val.kycBody]) };
  if (type === "KYC_HOLD") {      // 19.2.0: first crypto withdrawal of a new account → confirm your identity first (internal hold)
    const p: Row = log.payload ?? {};
    const rows: [string, string][] = p.opens_at ? [[t.val.holdOpens, when(String(p.opens_at), lang)]] : [];
    return { subject: t.val.holdSubject, html: layout(lang, t.val.holdTitle, t.val.holdBody, rows, button(t.open)), text: textOf(t.val.holdTitle, [t.val.holdBody, "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }
  if (type === "KYC_REJECTED") {  // 19.2.0: verdict « not accepted » (published after the delay)
    const p: Row = log.payload ?? {};
    const rows: [string, string][] = p.reason ? [[t.val.rejReason, String(p.reason)]] : [];
    return { subject: t.val.rejSubject, html: layout(lang, t.val.rejTitle, t.val.rejBody, rows, button(t.open)), text: textOf(t.val.rejTitle, [t.val.rejBody, "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }
  if (type === "INVEST_CONFIRMED") {
    const p: Row = log.payload ?? {};
    const rows: [string, string][] = [[t.f.ref, dispId(p.reference)], [t.val.plan, t.val.plans[String(p.plan)] ?? String(p.plan ?? "")], [t.f.amount, money(p.amount, "OMR", lang)], [t.val.days, String(p.days ?? "")]];
    return { subject: t.val.invSubject(dispId(p.reference)), html: layout(lang, t.val.invTitle, t.val.invBody, rows, button(t.open)), text: textOf(t.val.invTitle, [t.val.invBody, "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }
  if (type === "WITHDRAWAL_REQUESTED" || type === "WITHDRAWAL_REFUSED") {
    /* 20.1.1.68 : retrait vers la banque. Seulement à la personne qui l'a demandé, et seulement tant que la demande dit bien cela */
    const p: Row = log.payload ?? {};
    const { data: w } = await sb.from("withdrawal_requests").select("user_id, reference, amount, bank_code, bank_name, status, admin_note, created_at").eq("reference", p.reference).maybeSingle();
    if (!w) return { skip: "withdrawal_not_found" };
    if (w.user_id !== log.user_id) return { skip: "not_the_owner" };
    const refused = type === "WITHDRAWAL_REFUSED";
    if (refused ? w.status !== "REJECTED" : !(["PENDING", "APPROVED"].includes(w.status))) return { skip: `withdrawal_${w.status}` };
    const { data: b } = await sb.from("oman_banks").select("name_en, name_fr, name_ar").eq("code", w.bank_code).maybeSingle();
    const bank = String((b && (b[`name_${lang}`] || b.name_en)) || w.bank_name || "");
    // le délai de 24 à 48 h est annoncé aux comptes ordinaires (consigne du propriétaire), pas à l'administrateur
    const { data: who } = await sb.from("profiles").select("role").eq("id", log.user_id).maybeSingle();
    const ref = dispId(w.reference), q = t.req;
    const rows: [string, string][] = [[t.f.ref, ref], [t.f.amount, money(w.amount, "OMR", lang)]];
    if (bank) rows.push([t.val.bank, bank]);
    if (refused && w.admin_note) rows.push([q.reason, String(w.admin_note)]);
    rows.push([t.f.date, when(refused ? log.created_at : w.created_at, lang)], [t.f.status, refused ? q.refused : q.pending]);
    const title = refused ? q.refTitle : q.wrTitle, intro = refused ? q.refBody : q.wrBody + (who?.role === "admin" ? "" : " " + q.wrDelay);
    return { subject: (refused ? q.refSubject : q.wrSubject)(ref), html: layout(lang, title, intro, rows, button(t.open)), text: textOf(title, [intro, "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }

  if (type === "CRYPTO_WITHDRAWAL_REQUESTED" || type === "CRYPTO_WITHDRAWAL_REFUSED") {
    /* 20.1.1.68 : retrait crypto (Binance ou autre adresse) — « En cours » jusqu'à la confirmation du réseau, qui a son propre e-mail */
    const p: Row = log.payload ?? {};
    const { data: w } = await sb.from("crypto_withdrawals").select("user_id, reference, amount, asset, network, address, status, admin_note, created_at").eq("reference", p.reference).maybeSingle();
    if (!w) return { skip: "withdrawal_not_found" };
    if (w.user_id !== log.user_id) return { skip: "not_the_owner" };
    const refused = type === "CRYPTO_WITHDRAWAL_REFUSED";
    if (refused ? w.status !== "REJECTED" : !(["PENDING", "PROCESSING"].includes(w.status))) return { skip: `withdrawal_${w.status}` };
    const ref = dispId(w.reference), q = t.req;
    const rows: [string, string][] = [[t.f.ref, ref], [t.f.amount, money(w.amount, w.asset, lang)], [t.f.network, NETWORK_NAMES[String(w.network)] ?? String(w.network)], [t.f.address, String(w.address)]];
    if (refused && w.admin_note) rows.push([q.reason, String(w.admin_note)]);
    rows.push([t.f.date, when(refused ? log.created_at : w.created_at, lang)], [t.f.status, refused ? q.refused : q.pending]);
    const title = refused ? q.refTitle : q.cwTitle, intro = refused ? q.refBody : q.cwBody;
    return { subject: (refused ? q.refSubject : q.cwSubject)(ref), html: layout(lang, title, intro, rows, button(t.open)), text: textOf(title, [intro, "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }

  if (type === "WITHDRAWAL_PAID") {
    const p: Row = log.payload ?? {};
    let bank = lang === "ar" ? String(p.bank_ar ?? "") : "";
    if (lang !== "ar" || !bank) {                 // the bank's name in the person's language (oman_banks has en / fr / ar)
      const { data: w } = await sb.from("withdrawal_requests").select("bank_code, bank_name").eq("reference", p.reference).maybeSingle();
      if (w?.bank_code) { const { data: b } = await sb.from("oman_banks").select("name_en, name_fr, name_ar").eq("code", w.bank_code).maybeSingle(); bank = String((b && (b[`name_${lang}`] || b.name_en)) || w.bank_name || bank); }
    }
    const rows: [string, string][] = [[t.f.ref, dispId(p.reference)], [t.f.amount, money(p.amount, "OMR", lang)]];
    if (bank) rows.push([t.val.bank, bank]);
    if (p.bank_ref) rows.push([t.val.bankRef, String(p.bank_ref)]);
    return { subject: t.val.wdSubject(dispId(p.reference)), html: layout(lang, t.val.wdTitle, t.val.wdBody, rows, button(t.open)), text: textOf(t.val.wdTitle, [t.val.wdBody, "", ...rows.map(([k, v]) => `${k} : ${v}`)]) };
  }
  if (type === "ADMIN_NEW_USER") {
    const p: Row = log.payload ?? {};
    const name = String(p.name ?? "").trim() || dispId(p.yor_id);
    const rows: [string, string][] = [[t.f.name, name], [t.f.phone, String(p.phone ?? "")]];
    if (p.country) rows.push([t.f.country, `${countryName(String(p.country), lang)} (${p.country})`]);
    if (p.email) rows.push([t.f.email, String(p.email)]);
    if (p.yor_id) rows.push([t.f.yor, dispId(p.yor_id)]);
    rows.push([t.f.date, when(p.at ?? log.created_at, lang)]);
    return { subject: t.admin.subject(name), html: layout(lang, t.admin.title, t.admin.intro, rows, button(t.open)) };
  }
  if (type.startsWith("SEC_")) {
    const pair = t.sec[type];
    if (!pair) return { skip: "unknown_security_type" };
    const extra = `<p style="margin:20px 0 0;font-size:14px;color:${DANGER}">${esc(t.sec.warn)} <a href="mailto:${REPLY_TO}" style="color:${DANGER}">${REPLY_TO}</a></p>`;
    let intro = pair[1];
    if (type === "SEC_EMAIL_CHANGED" && log.payload?.new_email) intro += ` (${log.payload.new_email}).`;
    return { subject: pair[0], html: layout(lang, pair[0], intro, [], extra) };
  }
  return { skip: "unknown_email_type" };
}

/* 18.2.0 — every « operation confirmed » e-mail takes the model's form; the guards above (CONFIRMED, ledger credit / debit) still decide whether it is sent */
const CONFIRM_TYPES = ["FUNDS_RECEIVED", "TRANSFER_CONFIRMED", "SWAP_CONFIRMED", "CREDIT_TOPUP_CONFIRMED", "CRYPTO_WITHDRAWAL_CONFIRMED", "WITHDRAWAL_PAID"];
async function build(log: Row, lang: Lang): Promise<Built> {
  const r = await buildRaw(log, lang);
  if ("skip" in r || !CONFIRM_TYPES.includes(log.email_type)) return r;
  let ref = String((log.payload ?? {}).reference ?? "");
  let msg = "";
  if (log.transaction_id) {
    const { data: tx } = await sb.from("transactions").select("reference, amount, meta").eq("id", log.transaction_id).maybeSingle();
    if (tx?.reference) ref = String(tx.reference);
    const tp: Row = (tx?.meta ?? {}).topup ?? {};
    if (log.email_type === "CREDIT_TOPUP_CONFIRMED" && tp.phone && tp.tid) msg = topupMessage(lang, tx!.amount, tp.phone, tp.tid, lang === "ar");
  }
  return ref ? confirmedMail(lang, dispId(ref), msg) : r;
}

/* ---------------- providers ---------------- */
type Mail = { to: string; subject: string; html: string; text?: string; tag: string };
type Sent = { ok: true; provider: string; id: string | null } | { ok: false; provider: string; config: boolean; error: string };

/* 20.1.1.103 — the address this Brevo account may send from: ours when it is verified there, else its own verified sender (re-read every 30 min, kept per account). An address that is
   not verified cannot send, and « accepted » proves nothing at Brevo: the account is asked BEFORE the first message, not after a refusal. */
const froms = new Map<string, { at: number; from: string | null }>();
async function brevoSender(): Promise<string> {
  const key = brevoKey(), c = froms.get(key);
  if (c && Date.now() - c.at < (c.from ? 1800000 : 60000)) return c.from || FROM_EMAIL;
  const from = await brevoVerifiedSender();
  froms.set(key, { at: Date.now(), from }); return from || FROM_EMAIL;
}
/* Brevo answers « accepted » even when it has cut the account's sending: the account itself says it (relay.enabled). Re-read every 10 min, 2 min while closed. */
const relays = new Map<string, { at: number; open: boolean; http: number }>();
async function brevoAccount(key: string, fresh = false): Promise<{ open: boolean; http: number }> {
  const c = relays.get(key);
  if (c && !fresh && Date.now() - c.at < (c.open ? 600000 : 120000)) return c;
  const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": key, accept: "application/json" } });
  const a: Row = await r.json().catch(() => ({}));
  const v = { at: Date.now(), open: r.ok && a?.relay?.enabled !== false, http: r.status };
  relays.set(key, v); return v;
}
async function brevoVerifiedSender(): Promise<string | null> {
  try {
    const s = await fetch("https://api.brevo.com/v3/senders", { headers: { "api-key": brevoKey(), accept: "application/json" } });
    if (!s.ok) return null;
    const list = (((await s.json()) as Row).senders ?? []) as Row[];
    const mine = list.find((x) => x.active && String(x.email).toLowerCase() === FROM_EMAIL.toLowerCase());
    const any = list.find((x) => x.active);
    return String((mine ?? any)?.email ?? "") || null;
  } catch { return null; }
}
async function viaBrevo(m: Mail): Promise<Sent> {
  const acc = await brevoAccount(brevoKey());
  if (acc.http < 500 && !acc.open) return { ok: false, provider: "brevo", config: true, error: acc.http === 200 ? "brevo: sending is disabled on this account" : `brevo ${acc.http}` };
  const post = (from: string) => fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": brevoKey(), "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: FROM_NAME, email: from }, replyTo: { name: FROM_NAME, email: REPLY_TO }, to: [{ email: m.to }],
      subject: m.subject, htmlContent: m.html, textContent: m.text, tags: [m.tag] }),
  });
  const res = await post(await brevoSender()), text = await res.text();
  if (res.status === 400 && /sender/i.test(text)) froms.delete(brevoKey());     // the address was withdrawn from the account: asked again for the next message
  if (res.ok) { let b: Row = {}; try { b = JSON.parse(text); } catch { /* */ } return { ok: true, provider: "brevo", id: b.messageId ?? null }; }
  return { ok: false, provider: "brevo", config: res.status === 401 || res.status === 403 || (res.status === 400 && /sender/i.test(text)), error: `brevo ${res.status}: ${text}`.slice(0, 300) };
}

async function viaResend(m: Mail): Promise<Sent> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { authorization: `Bearer ${RESEND_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: `${FROM_NAME} <${RESEND_FROM}>`, to: [m.to], reply_to: REPLY_TO, subject: m.subject, html: m.html, text: m.text, tags: [{ name: "type", value: m.tag }] }),
  });
  const text = await res.text();
  if (res.ok) { let b: Row = {}; try { b = JSON.parse(text); } catch { /* */ } return { ok: true, provider: "resend", id: b.id ?? null }; }
  return { ok: false, provider: "resend", config: res.status === 401 || res.status === 403 || res.status === 422, error: `resend ${res.status}: ${text}`.slice(0, 300) };
}

function b64(s: string): string {
  const bytes = new TextEncoder().encode(s); let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const b64lines = (s: string) => b64(s).replace(/.{1,76}/g, "$&\r\n");
const encWord = (s: string) => `=?UTF-8?B?${b64(s)}?=`;

/* minimal SMTP client over implicit TLS (port 465): EHLO, AUTH PLAIN, MAIL, RCPT, DATA. Ports 25 / 587 are closed on Supabase Edge Functions. */
async function viaSmtp(m: Mail, pass = SMTP.pass): Promise<Sent> {
  const enc = new TextEncoder(), dec = new TextDecoder();
  let conn: Deno.TlsConn | null = null; let buf = "";
  const timer = setTimeout(() => { try { conn?.close(); } catch { /* */ } }, 25000);
  const reply = async (): Promise<{ code: number; text: string }> => {
    const chunk = new Uint8Array(4096);
    while (true) {
      const lines = buf.split("\r\n");
      for (let i = 0; i < lines.length - 1; i++) if (/^\d{3} /.test(lines[i])) { buf = lines.slice(i + 1).join("\r\n"); return { code: Number(lines[i].slice(0, 3)), text: lines.slice(0, i + 1).join(" | ") }; }
      const n = await conn!.read(chunk); if (n === null) throw new Error("connection closed");
      buf += dec.decode(chunk.subarray(0, n));
    }
  };
  const cmd = async (line: string, ok: number[]) => { await conn!.write(enc.encode(line + "\r\n")); const r = await reply(); if (!ok.includes(r.code)) throw Object.assign(new Error(`smtp ${r.code}: ${r.text}`), { code: r.code }); return r; };
  try {
    conn = await Deno.connectTls({ hostname: SMTP.host, port: SMTP.port });
    const hi = await reply(); if (hi.code !== 220) throw new Error(`smtp greeting ${hi.code}`);
    await cmd("EHLO " + new URL(APP_URL).hostname, [250]);
    await cmd("AUTH PLAIN " + b64("\u0000" + SMTP.user + "\u0000" + pass), [235]);
    const from = FROM_EMAIL || SMTP.user;
    await cmd(`MAIL FROM:<${from}>`, [250]);
    await cmd(`RCPT TO:<${m.to}>`, [250, 251]);
    await cmd("DATA", [354]);
    const boundary = "amv_" + crypto.randomUUID().replace(/-/g, "");
    const msg = [      /* no Message-ID: the mailbox writes its own, on its own domain */
      `From: ${encWord(FROM_NAME)} <${from}>`, `To: <${m.to}>`, `Reply-To: <${REPLY_TO}>`, `Subject: ${encWord(m.subject)}`,
      `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`, "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${boundary}"`, "",
      `--${boundary}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64lines(m.text || m.subject),
      `--${boundary}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64lines(m.html),
      `--${boundary}--`, "",
    ].join("\r\n");
    await conn.write(enc.encode(msg + "\r\n.\r\n"));
    const done = await reply(); if (done.code !== 250) throw Object.assign(new Error(`smtp ${done.code}: ${done.text}`), { code: done.code });
    try { await cmd("QUIT", [221]); } catch { /* the message is accepted already */ }
    return { ok: true, provider: "smtp", id: done.text.replace(/^250[ -]/, "").slice(0, 120) };
  } catch (e) {
    const code = Number((e as Row)?.code || 0);
    return { ok: false, provider: "smtp", config: code === 535 || code === 534 || code === 530 || code === 553 || code === 550 && /sender|from/i.test(String(e)), error: String((e as Error)?.message || e).slice(0, 300) };
  } finally { clearTimeout(timer); try { conn?.close(); } catch { /* */ } }
}

const PROVIDERS: { name: string; on: () => boolean; send: (m: Mail) => Promise<Sent> }[] = [
  { name: "smtp", on: () => !!(SMTP.host && SMTP.user && SMTP.pass), send: (m) => viaSmtp(m) },
  { name: "brevo", on: () => !!brevoKey(), send: viaBrevo },
  { name: "resend", on: () => !!RESEND_KEY, send: viaResend },
];
async function deliver(m: Mail): Promise<{ sent?: Sent; errors: string[]; allConfig: boolean }> {
  const errors: string[] = []; let allConfig = true;
  for (const p of PROVIDERS.filter((x) => x.on())) {
    let r: Sent;
    try { r = await p.send(m); } catch (e) { r = { ok: false, provider: p.name, config: false, error: String(e).slice(0, 300) }; }
    if (r.ok) return { sent: r, errors, allConfig: false };
    errors.push(r.error); if (!r.config) allConfig = false;
  }
  if (!errors.length) errors.push("no mailbox is open for Amvora yet (Mes règles → E-mails d'Amvora)");
  return { errors, allConfig };
}

/* ---------------- account e-mails: sign-up, password, address (20.1.1.99) ----------------
   Supabase Auth hands them to the database hook (public.hook_send_email), which calls this function: one door, one look, the person's language.
   The link holds a one-time token: it is written in the message only — never stored, never logged, never answered. */
const AM: Record<Lang, { note: string; code: string } & Record<string, [string, string, string] | string>> = {
  fr: {
    note: "Ce lien est personnel et expire bientôt. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.", code: "Ce code expire bientôt. Ne le donnez à personne.",
    signup: ["Confirmez votre adresse e-mail", "Bienvenue sur Amvora. Confirmez votre adresse pour ouvrir votre compte.", "Confirmer mon adresse"],
    recovery: ["Choisissez un nouveau mot de passe", "Vous avez demandé à changer le mot de passe de votre compte Amvora.", "Choisir mon mot de passe"],
    magiclink: ["Votre lien de connexion", "Ce lien ouvre votre compte Amvora.", "Ouvrir mon compte"],
    invite: ["Votre invitation à Amvora", "Voici votre invitation à créer un compte Amvora.", "Créer mon compte"],
    email_change: ["Confirmez votre nouvelle adresse e-mail", "Confirmez le changement d'adresse de votre compte Amvora.", "Confirmer"],
    reauthentication: ["Votre code de vérification", "Saisissez ce code dans Amvora.", ""],
  },
  en: {
    note: "This link is personal and expires soon. If you did not ask for it, ignore this message.", code: "This code expires soon. Do not give it to anyone.",
    signup: ["Confirm your e-mail address", "Welcome to Amvora. Confirm your address to open your account.", "Confirm my address"],
    recovery: ["Choose a new password", "You asked to change the password of your Amvora account.", "Choose my password"],
    magiclink: ["Your sign-in link", "This link opens your Amvora account.", "Open my account"],
    invite: ["Your invitation to Amvora", "Here is your invitation to create an Amvora account.", "Create my account"],
    email_change: ["Confirm your new e-mail address", "Confirm the change of address of your Amvora account.", "Confirm"],
    reauthentication: ["Your verification code", "Enter this code in Amvora.", ""],
  },
  ar: {
    note: "هذا الرابط شخصي وتنتهي صلاحيته قريباً. إذا لم تطلب ذلك، فتجاهل هذه الرسالة.", code: "تنتهي صلاحية هذا الرمز قريباً. لا تعطه لأحد.",
    signup: ["أكّد بريدك الإلكتروني", "مرحباً بك في Amvora. أكّد عنوانك لفتح حسابك.", "تأكيد بريدي الإلكتروني"],
    recovery: ["اختر كلمة مرور جديدة", "طلبت تغيير كلمة مرور حسابك في Amvora.", "اختيار كلمة المرور"],
    magiclink: ["رابط الدخول إلى حسابك", "هذا الرابط يفتح حسابك في Amvora.", "فتح حسابي"],
    invite: ["دعوتك إلى Amvora", "هذه دعوتك لإنشاء حساب في Amvora.", "إنشاء حسابي"],
    email_change: ["أكّد بريدك الإلكتروني الجديد", "أكّد تغيير البريد الإلكتروني لحسابك في Amvora.", "تأكيد"],
    reauthentication: ["رمز التحقق الخاص بك", "أدخل هذا الرمز في Amvora.", ""],
  },
};
function accountMail(lang: Lang, type: string, to: string, d: Row, hash: string): Mail | null {
  const w = AM[lang][type] as [string, string, string] | undefined; if (!w || !to) return null;
  const al = T[lang].dir === "rtl" ? "right" : "left", small = (x: string) => `<p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${MUTED};text-align:${al}">${esc(x)}</p>`;
  if (type === "reauthentication") {
    const code = String(d.token || ""); if (!code) return null;
    const box = `<p style="margin:0;padding:18px 16px;border-radius:14px;background:${TINT};border:1px solid ${TINT_LINE};color:${INK};font-size:30px;font-weight:800;letter-spacing:8px;text-align:center" dir="ltr">${esc(code)}</p>`;
    return { to, subject: `${w[0]} · Amvora`, html: layout(lang, w[0], w[1], [], box + small(AM[lang].code)), text: textOf(w[0], [w[1], "", code, "", AM[lang].code]), tag: "AUTH_CODE" };
  }
  if (!hash) return null;
  const url = `${Deno.env.get("SUPABASE_URL")}/auth/v1/verify?token=${encodeURIComponent(hash)}&type=${encodeURIComponent(type)}&redirect_to=${encodeURIComponent(d.redirect_to || APP_URL + "/")}`;
  const btn = `<p style="margin:24px 0 0;text-align:${al}"><a href="${esc(url)}" style="display:inline-block;${BTN};color:${ON_SKY};text-decoration:none;font-weight:800;padding:15px 40px;border-radius:12px;font-size:16px">${esc(w[2])}</a></p>`;
  return { to, subject: `${w[0]} · Amvora`, html: layout(lang, w[0], w[1], [[T[lang].f.email, to]], btn + small(AM[lang].note)), text: textOf(w[0], [w[1], "", `${w[2]} : ${url}`, "", AM[lang].note]), tag: "AUTH_" + type.toUpperCase() };
}
async function accountMails(ev: Row): Promise<void> {
  const u: Row = ev?.user ?? {}, d: Row = ev?.email_data ?? {}, type = String(d.email_action_type || "");
  const l = String(u.user_metadata?.language || "").slice(0, 2), lang: Lang = l === "fr" || l === "ar" || l === "en" ? l : await langOf(u.id ?? null);
  /* change of address: Supabase names the two tokens the other way round (token_hash_new goes to the CURRENT address) */
  const mails = type === "email_change"
    ? [d.token_hash_new ? accountMail(lang, type, u.email, d, d.token_hash_new) : null, accountMail(lang, type, u.new_email || u.email, d, d.token_hash)]
    : [accountMail(lang, type, u.email, d, d.token_hash)];
  for (const m of mails) {
    if (!m) { console.warn("[account mail] nothing to send for", type || "?"); continue; }
    for (let i = 0; i < 3; i++) {
      const r = await deliver(m); if (r.sent) break;
      if (r.allConfig || i === 2) { console.warn("[account mail]", m.tag, "not sent:", r.errors.join(" || ").slice(0, 200)); break; }      /* no address and no token in the logs */
      await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
    }
  }
}

/* ---------------- the owner opens Amvora's mailbox (« Mes règles » → « E-mails d'Amvora ») ----------------
   One field: the Google app password of EMAIL_FROM (16 letters), or the key of a Brevo account whose sending is open. It is tried for real — a test
   message to the owner — before it is kept (Vault). Then everything that was waiting leaves, and the unfinished sign-ups get their link again. */
const PROOF: Record<Lang, [string, string]> = {
  fr: ["Les e-mails d'Amvora sont actifs", "Ce message d'essai est parti de la boîte d'Amvora. Les e-mails de vos membres partent maintenant de la même adresse."],
  en: ["Amvora's e-mails are on", "This test message left from Amvora's mailbox. Your members' e-mails now leave from the same address."],
  ar: ["بريد Amvora يعمل الآن", "أُرسلت هذه الرسالة التجريبية من بريد Amvora. رسائل أعضائك تُرسل الآن من العنوان نفسه."],
};
async function openMailbox(uid: string, to: string, raw: string): Promise<[Row, number]> {
  const key = raw.trim(), brevo = /^xkeysib-[A-Za-z0-9_-]{40,200}$/.test(key), pass = key.replace(/[\s\u00a0\u200e\u200f-]+/g, "").toLowerCase();
  if (!brevo && !/^[a-z]{16}$/.test(pass)) return [{ ok: false, error: "key_format" }, 400];
  const lang = await langOf(uid), m: Mail = { to, subject: PROOF[lang][0], html: layout(lang, PROOF[lang][0], PROOF[lang][1], [], button(T[lang].open)), text: textOf(PROOF[lang][0], [PROOF[lang][1]]), tag: "MAILBOX_TEST" };
  let r: Sent;
  if (brevo) {
    let acc: { open: boolean; http: number };
    try { acc = await brevoAccount(key, true); } catch { return [{ ok: false, error: "network" }, 503]; }
    if (acc.http === 401 || acc.http === 403) return [{ ok: false, error: "key_refused" }, 422];
    if (acc.http !== 200) return [{ ok: false, error: "network" }, 503];
    if (!acc.open) return [{ ok: false, error: "provider_blocked" }, 422];
    const before = AMVORA_BREVO; AMVORA_BREVO = key;
    try { r = await viaBrevo(m); } catch { r = { ok: false, provider: "brevo", config: false, error: "network" }; }
    if (!r.ok) AMVORA_BREVO = before;
  } else r = await viaSmtp(m, pass);
  if (!r.ok) { console.warn("[mailbox]", r.provider, "refused:", r.error.slice(0, 120)); return r.config ? [{ ok: false, error: "key_refused" }, 422] : [{ ok: false, error: "network" }, 503]; }
  const { error } = await sb.rpc("_mail_route_store", { p_name: brevo ? "amvora_brevo_key" : "smtp_pass", p_secret: brevo ? key : pass, p_owner: uid, p_from: brevo ? await brevoSender() : FROM_EMAIL });
  if (error) { console.warn("[mailbox] not stored:", error.message); return [{ ok: false, error: "not_stored" }, 500]; }
  if (!brevo) SMTP.pass = pass;
  return [{ ok: true, provider: r.provider }, 200];
}
async function catchUp(): Promise<void> {
  await sb.from("email_logs").update({ next_attempt_at: new Date().toISOString() }).in("status", ["PENDING", "FAILED"]).lt("attempts", 5);
  for (let i = 0; i < 10; i++) if ((await sweep(null)).length < 20) break;
  const { data } = await sb.rpc("_mail_unconfirmed");
  for (const x of (data ?? []) as Row[]) {
    const { error } = await sb.auth.resend({ type: "signup", email: x.email, options: { emailRedirectTo: APP_URL + "/" } });
    if (error) console.warn("[mailbox] confirmation not asked again:", error.message);
  }
}

const retryDelayMin = (attempts: number) => Math.min(2 ** attempts, 60);

async function process(log: Row, dryRun = false): Promise<Row> {
  const lang: Lang = await langOf(log.user_id);
  const built = await build(log, lang);
  if ("skip" in built) {
    if (dryRun) return { id: log.id, skip: built.skip };
    if (built.retry) {
      await sb.from("email_logs").update({ status: "FAILED", locked_at: null, attempts: log.attempts + 1, error_message: built.skip,
        next_attempt_at: new Date(Date.now() + retryDelayMin(log.attempts + 1) * 60000).toISOString() }).eq("id", log.id);
      return { id: log.id, status: "FAILED", error: built.skip };
    }
    await sb.from("email_logs").update({ status: "SKIPPED", locked_at: null, error_message: built.skip, recipient_language: lang }).eq("id", log.id);
    return { id: log.id, status: "SKIPPED", reason: built.skip };
  }
  if (dryRun) return { id: log.id, lang, to: log.recipient_email, from: FROM_EMAIL, subject: built.subject, html: built.html, text: built.text };

  const out = await deliver({ to: log.recipient_email, subject: built.subject, html: built.html, text: built.text, tag: log.email_type });
  if (out.sent && out.sent.ok) {
    await sb.from("email_logs").update({ status: "SENT", locked_at: null, sent_at: new Date().toISOString(), recipient_language: lang,
      brevo_message_id: `${out.sent.provider}:${out.sent.id ?? ""}`.slice(0, 200), error_message: null, attempts: log.attempts + 1 }).eq("id", log.id);
    if (log.email_type === "WELCOME") await sb.from("profiles").update({ welcome_email_sent_at: new Date().toISOString() }).eq("id", log.user_id).is("welcome_email_sent_at", null);
    return { id: log.id, status: "SENT", provider: out.sent.provider };
  }
  const msg = out.errors.join(" || ").slice(0, 500);
  if (out.allConfig) {
    // configuration problem (key, sender): keep it waiting without burning its attempts
    await sb.from("email_logs").update({ status: "PENDING", locked_at: null, recipient_language: lang, error_message: msg,
      next_attempt_at: new Date(Date.now() + 10 * 60000).toISOString() }).eq("id", log.id);
    return { id: log.id, status: "PENDING", error: msg };
  }
  const attempts = log.attempts + 1;
  await sb.from("email_logs").update({ status: "FAILED", locked_at: null, attempts, recipient_language: lang, error_message: msg,
    next_attempt_at: new Date(Date.now() + retryDelayMin(attempts) * 60000).toISOString() }).eq("id", log.id);
  return { id: log.id, status: "FAILED", error: msg };
}

/* configuration check for the administrator: which providers are set and whether Brevo accepts the key and the sender. No secret is returned. */
async function check(): Promise<Row> {
  const out: Row = { from: FROM_EMAIL, off: OFF, providers: {} };
  out.providers.brevo = { configured: !!brevoKey(), own_account: !!AMVORA_BREVO, old_account: BREVO_KEY ? (OFF.includes("brevo") ? "off" : "on") : "none", source: KEY_SOURCE };
  if (brevoKey()) {
    try {
      const a = await brevoAccount(brevoKey(), true);
      out.providers.brevo.key_valid = a.http === 200; out.providers.brevo.http = a.http; out.providers.brevo.sending = a.open;
      if (a.http === 200) {
        const s = await fetch("https://api.brevo.com/v3/senders", { headers: { "api-key": brevoKey(), accept: "application/json" } });
        const j: Row = s.ok ? await s.json() : {};
        const list = (j.senders ?? []) as Row[];
        out.providers.brevo.sender_verified = list.some((x) => String(x.email).toLowerCase() === FROM_EMAIL.toLowerCase() && x.active);
        out.providers.brevo.fallback_sender_available = list.some((x) => x.active);
        out.providers.brevo.senders = list.filter((x) => x.active).length;
      }
    } catch (e) { out.providers.brevo.error = String(e).slice(0, 200); }
  }
  out.providers.smtp = { configured: !!(SMTP.host && SMTP.user && SMTP.pass), host: SMTP.host, port: SMTP.port };
  out.providers.resend = { configured: !!RESEND_KEY, from: RESEND_KEY ? RESEND_FROM : null };
  return out;
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/* the queue: claimed rows are locked in the database, a row left behind by a cut call is taken again after 10 minutes */
async function sweep(id: string | null): Promise<Row[]> {
  const { data: logs, error } = await sb.rpc("claim_email_logs", { p_id: id, p_limit: 20 });
  if (error) throw new Error(error.message);
  const results: Row[] = [];
  for (const log of (logs ?? []) as Row[]) {
    try { results.push(await process(log)); }
    catch (e) {
      await sb.from("email_logs").update({ status: "FAILED", locked_at: null, attempts: log.attempts + 1, error_message: String(e).slice(0, 500),
        next_attempt_at: new Date(Date.now() + retryDelayMin(log.attempts + 1) * 60000).toISOString() }).eq("id", log.id);
      results.push({ id: log.id, status: "FAILED", error: String(e) });
    }
  }
  return results;
}
/* the database waits 5 s at most: the sending goes on after the answer (Supabase keeps the function alive for it) */
// deno-lint-ignore no-explicit-any
const later = async (work: Promise<unknown>) => { const w = work.catch((e) => console.warn("[later]", String(e).slice(0, 200))), rt = (globalThis as any).EdgeRuntime; if (rt?.waitUntil) rt.waitUntil(w); else await w; };

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS" };

Deno.serve(async (req: Request) => {
  const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body: Row = {};
  try { body = await req.json(); } catch { /* empty body = sweep */ }

  if (body.route) {      /* from the application: the owner only, whatever the browser says */
    const { data: who } = await sb.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim() || "-");
    const u = who?.user; if (!u?.id || !u.email) return json({ ok: false, error: "unauthenticated" }, 401);
    const { data: own } = await sb.rpc("_is_owner", { p_user: u.id });
    if (own !== true) return json({ ok: false, error: "forbidden" }, 403);
    await loadKeys();
    const [out, status] = await openMailbox(u.id, u.email, String(body.route.key ?? "").slice(0, 300));
    if (out.ok) await later(catchUp());
    return json(out, status);
  }

  const given = req.headers.get("x-webhook-secret") ?? "";
  const { data: secret } = await sb.rpc("get_webhook_secret");
  if (!given || !secret || !safeEqual(given, String(secret))) return json({ error: "unauthorized" }, 401);
  await loadKeys();

  if (body.auth) { await later(accountMails(body.auth)); return json({ ok: true }); }
  if (body.check) return json(await check());
  if (body.dry_run && body.log_id) {
    const { data: log } = await sb.from("email_logs").select("*").eq("id", body.log_id).maybeSingle();
    if (!log) return json({ error: "not_found" }, 404);
    return json(await process(log, true));
  }
  await later(sweep(body.log_id ?? null));
  return json({ ok: true });
});
