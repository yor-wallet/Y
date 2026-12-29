/* Journal des visites (demande du propriétaire) : la page dit seulement « me voici » ; le serveur lit lui-même l'adresse IP et l'appareil.
   En ligne seulement (jamais dans les essais), une fois par page ouverte. Clé PUBLIQUE, la même que dans supabase-client.js. */
(() => {
  if (!/(^|\.)amvora\.(app|workers\.dev)$|\.amvora\.workers\.dev$/.test(location.hostname)) return;
  const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlYmptZ3VvYXV2dXRpcXZvc3dsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEwOTExMzAsImV4cCI6MjEwNjY2NzEzMH0.2EvBOXWsrpm-vZfnoBnzrEoYeJ6-L6NorkNBiYGsYiU', site = /^\/tartaros/.test(location.pathname) ? 'tartaros' : 'amvora';
  try { fetch('https://gebjmguoauvutiqvoswl.supabase.co/rest/v1/rpc/visit_log', { method: 'POST', keepalive: true, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_site: site, p_path: location.pathname + location.hash.split('?')[0] }) }).catch(() => {}); } catch (e) {}
})();
