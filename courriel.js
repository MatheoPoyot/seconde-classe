// Envoi des e-mails. En production, au Postfix du serveur (SMTP_URL=smtp://127.0.0.1:25?ignoreTLS=true), qui les signe (DKIM) et les livre.
// Sans SMTP_URL (développement, tests) : gardés en mémoire dans `envoyes` et résumés dans la console.
import nodemailer from 'nodemailer';

export const SITE_URL = (process.env.SITE_URL ?? `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, '');
// Le domaine d'exemple des fichiers de deploy/, oublié, enverrait les liens d'activation et de mot de passe chez quelqu'un d'autre.
if (process.env.SMTP_URL && SITE_URL.includes('ton-domaine.fr')) throw new Error('SITE_URL : mettez l’adresse du site (deploy/README.md, étape 9).');
const EXPEDITEUR = process.env.EXPEDITEUR ?? 'Seconde Classe <ne-pas-repondre@localhost>';
const transport = nodemailer.createTransport(process.env.SMTP_URL || { jsonTransport: true });
export const envoyes = [];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const echap = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

// Un e-mail en texte et en HTML simple aux couleurs du site (styles dans chaque balise, comme l'exigent les messageries).
// Tout ce qui est passé ici est du texte : il est échappé, jamais interprété.
export function gabarit({ titre, lignes = [], liste = [], bouton, fin = [], desabonnement }) {
  const p = (t, style = '') => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5;${style}">${echap(t)}</p>`;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#fbf8f0;color:#16213d;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf8f0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #bfcde8;border-radius:16px"><tr><td style="padding:28px">
<p style="margin:0 0 18px;font-family:'Segoe Script','Brush Script MT',cursive;font-size:22px;color:#1f4b43">Seconde Classe</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${echap(titre)}</h1>
${lignes.map((t) => p(t)).join('\n')}
${liste.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px">${liste.map((e) => `<tr><td style="padding:10px 0;border-top:1px solid #bfcde8">
<a href="${echap(e.lien)}" style="font-size:16px;font-weight:bold;color:#1e3fae">${echap(e.texte)}</a>${e.detail ? `<br><span style="font-size:14px;color:#4e5870">${echap(e.detail)}</span>` : ''}</td></tr>`).join('')}</table>` : ''}
${bouton ? `<p style="margin:24px 0 8px"><a href="${echap(bouton.lien)}" style="display:inline-block;background:#1f4b43;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:12px 22px;border-radius:8px">${echap(bouton.texte)}</a></p>
<p style="margin:0 0 14px;font-size:13px;color:#4e5870">Si le bouton ne marche pas, copiez ce lien dans votre navigateur : ${echap(bouton.lien)}</p>` : ''}
${fin.map((t) => p(t, 'color:#4e5870;font-size:14px')).join('\n')}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#4e5870">Seconde Classe : les familles donnent ou revendent leurs fournitures scolaires.${desabonnement ? `<br><a href="${echap(desabonnement)}" style="color:#4e5870">Ne plus recevoir ces e-mails</a>` : ''}</p>
</td></tr></table></body></html>`;
  const texte = [
    titre, '', ...lignes.flatMap((t) => [t, '']),
    ...liste.flatMap((e) => [`- ${e.texte}${e.detail ? ` (${e.detail})` : ''}`, `  ${e.lien}`]), ...(liste.length ? [''] : []),
    ...(bouton ? [`${bouton.texte} : ${bouton.lien}`, ''] : []),
    ...fin.flatMap((t) => [t, '']),
    '--', 'Seconde Classe', ...(desabonnement ? [`Ne plus recevoir ces e-mails : ${desabonnement}`] : []),
  ].join('\n');
  return { html, texte };
}

// Envoie un e-mail. Un échec est journalisé, jamais remonté : une page ne plante pas parce qu'un e-mail ne part pas.
// `desabonnement` (adresse) : e-mail de notification, avec l'en-tête de désabonnement en un clic (RFC 8058).
export async function envoyerCourriel({ a, sujet, ...contenu }) {
  const { html, texte } = gabarit(contenu);
  try {
    await transport.sendMail({
      from: EXPEDITEUR, to: a, subject: sujet, text: texte, html,
      ...(contenu.desabonnement && {
        list: { unsubscribe: { url: contenu.desabonnement, comment: 'Ne plus recevoir ces e-mails' } },
        headers: { 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      }),
    });
    if (!process.env.SMTP_URL) {
      envoyes.push({ a, sujet, texte, html, desabonnement: contenu.desabonnement });
      if (envoyes.length > 500) envoyes.shift();
      // en développement, on voit l'e-mail et ses liens dans la console (pas pendant les tests)
      if (!process.env.NODE_TEST_CONTEXT) console.log(`[e-mail à ${a}] ${sujet}\n${texte.match(/https?:\/\/\S+/g)?.join('\n') ?? ''}`);
    }
    return true;
  } catch (e) {
    console.error(`E-mail non envoyé à ${a} (« ${sujet} ») :`, e.message);
    return false;
  }
}
