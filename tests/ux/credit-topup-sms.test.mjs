// SMS des transferts et du crédit (fonctions Edge credit-topup et sms-dlr) : lance le banc d'essai Node (faux Supabase + faux Infobip, aucun réseau).
// Vérifie : les deux SMS du transfert de crédit, le transfert par numéro (destinataire + copie à l'expéditeur), les factures,
// l'adresse des accusés de livraison (sms-dlr), l'identifiant du message écrit AVANT l'envoi, « livré » jamais écrasé par « accepté ».
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const sh = fileURLToPath(new URL('../livraison-1218/credit-topup/run.sh', import.meta.url));
const r = spawnSync('sh', [sh], { encoding: 'utf8', timeout: 90000 });
process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
if (r.status !== 0) { console.error('credit-topup-sms : ECHEC (code ' + r.status + ')'); process.exit(1); }
console.log('ALL PASSED');
