// Navigation sans rechargement : les liens et formulaires du site passent par fetch (en-tête X-Navigation), le serveur
// répond par les données de la page (voir rendre() dans server.js) et React l'affiche à la place de l'ancienne.
// Sans JavaScript, ou si la réponse n'est pas celle attendue, le navigateur fait comme d'habitude.
import type { Donnees } from './App';

export type Recue = Omit<Donnees, 'nonce'> & { titre?: string; version: string };
type Options = { historique: 'ajouter' | 'remplacer' | 'aucun'; memePage: boolean; defilement?: number; post?: { corps: BodyInit; form: HTMLFormElement } };

const MON_SCRIPT = document.querySelector('script[type="module"][src]')?.getAttribute('src');
// La page, sans l'ancre ni le message de confirmation (?info=…) : rester sur « la même page » garde le défilement.
const cle = (u: URL) => {
  const c = new URL(u);
  c.searchParams.delete('info');
  return c.pathname + c.search;
};

let afficher: (d: Recue) => void;
// adresse exacte des données affichées : un retour vers une simple ancre de cette page ne recharge rien
const ici = () => location.pathname + location.search;
let pageAffichee = ici();
let enCours: AbortController | null = null;
const envois = new WeakSet<HTMLFormElement>();
let annonce: HTMLElement;

function sauverDefilement() {
  history.replaceState({ ...history.state, defilement: scrollY }, '');
}

// Retrouver, dans la page affichée de nouveau, l'élément qui avait le focus.
function reperer(el: Element | null): () => HTMLElement | null {
  const css = (s: string) => CSS.escape(s);
  if (!(el instanceof HTMLElement) || el === document.body) return () => null;
  if (el.id) return () => document.getElementById(el.id);
  const nom = el.getAttribute('name');
  if (nom) {
    const valeur = el instanceof HTMLInputElement && /^(radio|checkbox)$/.test(el.type) ? `[value="${css(el.value)}"]` : '';
    return () => document.querySelector(`[name="${css(nom)}"]${valeur}`);
  }
  const action = el.closest('form')?.getAttribute('action');
  if (action && el.matches('button, [type="submit"]')) return () => document.querySelector(`form[action="${css(action)}"] :is(button, [type="submit"])`);
  const href = el.getAttribute('href');
  if (href) return () => document.querySelector(`a[href="${css(href)}"]`);
  return () => null;
}

function attente(oui: boolean, form?: HTMLFormElement) {
  document.documentElement.classList.toggle('navigation-en-cours', oui);
  document.getElementById('contenu')?.toggleAttribute('aria-busy', oui);
  form?.toggleAttribute('aria-busy', oui);
}

// `statut` : le serveur a répondu (limite de débit, envoi trop lourd), la connexion n'y est pour rien.
function signalerEchec(statut?: number) {
  annonce.textContent = '';
  const avis = document.createElement('p');
  avis.className = 'avis-navigation';
  avis.setAttribute('role', 'alert');
  avis.textContent = statut ? `L’envoi a été refusé (erreur ${statut}). Réessayez dans un instant.` : 'L’envoi n’a pas abouti. Vérifiez votre connexion et réessayez.';
  document.querySelector('.avis-navigation')?.remove();
  document.body.append(avis);
  setTimeout(() => avis.remove(), 8000);
}

async function naviguer(url: URL, options: Options): Promise<void> {
  const { historique, post } = options;
  enCours?.abort();
  const arret = (enCours = new AbortController());
  const focus = reperer(document.activeElement);
  const barre = setTimeout(() => attente(true, post?.form), 150);
  let reponse: Recue | { redirection: string } | null = null;
  let statut: number | undefined;
  try {
    const r = await fetch(url, { method: post ? 'POST' : 'GET', body: post?.corps, headers: { 'X-Navigation': '1' }, signal: arret.signal });
    statut = r.status;
    if (r.headers.get('x-navigation') === '1') reponse = await r.json();
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
  } finally {
    clearTimeout(barre);
    if (enCours === arret) { enCours = null; attente(false, post?.form); }
    if (post) envois.delete(post.form);
  }
  if (arret.signal.aborted) return;
  // Réponse inattendue (fichier, erreur de Nginx) ou réseau coupé : un lien se charge normalement ;
  // un formulaire n'est pas renvoyé tout seul, pour ne rien publier deux fois.
  if (!reponse) return post ? signalerEchec(statut) : location.assign(url);
  if ('redirection' in reponse) {
    const cible = new URL(reponse.redirection, location.href);
    const meme = cle(cible) === cle(new URL(location.href));
    // après Retour ou Avancer, la redirection prend la place de l'entrée : ajoutée, Retour y ramènerait sans fin
    const traversee = historique === 'aucun' && !post;
    return naviguer(cible, { historique: meme || traversee ? 'remplacer' : 'ajouter', memePage: meme });
  }
  // une nouvelle version du site : on recharge pour prendre le nouveau front
  if (reponse.version !== MON_SCRIPT) return post ? location.reload() : location.assign(url);

  if (historique === 'ajouter') {
    sauverDefilement();
    // interne : la page d'avant est sur le site, un bouton « Retour » peut y revenir par l'historique
    history.pushState({ defilement: 0, interne: true }, '', url);
  } else if (historique === 'remplacer') {
    history.replaceState({ defilement: scrollY, interne: history.state?.interne }, '', url);
  }
  pageAffichee = ici();
  const h1 = () => document.querySelector('#contenu h1')?.textContent;
  const titreAvant = h1();
  afficher(reponse);

  const ancre = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
  if (options.defilement != null) scrollTo(0, options.defilement);
  else if (ancre) ancre.scrollIntoView();
  else if (!options.memePage) scrollTo(0, 0);

  if (options.memePage) {
    // même page : le focus reste sur le même champ, et le message de confirmation est lu
    const cible = focus();
    cible?.focus({ preventScroll: true });
    // champ disparu ou masqué (fenêtre refermée) : le focus va au contenu
    if (!cible || document.activeElement !== cible) document.getElementById('contenu')?.focus({ preventScroll: true });
    // sans message, le titre s'il a changé : le nombre d'annonces après une recherche ou un filtre
    annonce.textContent = document.querySelector('#contenu :is([role="status"], [role="alert"])')?.textContent
      ?? (h1() !== titreAvant ? h1() : '') ?? '';
  } else {
    // nouvelle page : le focus va sur son titre, que le lecteur d'écran annonce
    const contenu = document.getElementById('contenu');
    const titre = document.querySelector<HTMLElement>('#contenu h1') ?? contenu;
    titre?.setAttribute('tabindex', '-1');
    titre?.focus({ preventScroll: true });
    // titre masqué (conversation ouverte sur téléphone) : le focus ne reste pas perdu sur la page
    if (document.activeElement !== titre) contenu?.focus({ preventScroll: true });
  }
}

function surClic(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a[href]');
  if (!(a instanceof HTMLAnchorElement) || a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
  const url = new URL(a.href);
  // une ancre sur la page affichée : le navigateur s'en charge
  if (url.hash && url.pathname + url.search === ici()) return;
  e.preventDefault();
  const meme = cle(url) === cle(new URL(location.href));
  naviguer(url, { historique: meme ? 'remplacer' : 'ajouter', memePage: meme });
}

function surEnvoi(e: SubmitEvent) {
  if (e.defaultPrevented) return;
  const form = e.target as HTMLFormElement;
  const bouton = e.submitter;
  // par les attributs : form.action serait le champ nommé « action » (modération), pas l'adresse
  const attribut = (nom: string) => bouton?.getAttribute('form' + nom) ?? form.getAttribute(nom);
  const action = new URL(attribut('action') ?? '', location.href);
  const methode = (attribut('method') ?? 'get').toLowerCase();
  if (attribut('target') || action.origin !== location.origin || (methode !== 'get' && methode !== 'post')) return;
  e.preventDefault();
  const champs = new FormData(form, bouton);
  if (methode === 'get') {
    action.search = new URLSearchParams(champs as unknown as Record<string, string>).toString();
    // un formulaire de la page (filtres, recherche) garde le défilement ; vers une autre page, on repart en haut
    return void naviguer(action, { historique: 'ajouter', memePage: action.pathname === location.pathname });
  }
  if (envois.has(form)) return; // déjà en cours d'envoi : pas de double publication
  envois.add(form);
  const corps = attribut('enctype') === 'multipart/form-data' ? champs : new URLSearchParams(champs as unknown as Record<string, string>);
  // une page rendue directement (erreur de saisie) reste à la même adresse, comme le formulaire
  naviguer(action, { historique: 'aucun', memePage: true, post: { corps, form } });
}

export function brancherNavigation(rendu: (d: Recue) => void) {
  afficher = rendu;
  history.scrollRestoration = 'manual';
  if (history.state?.defilement) scrollTo(0, history.state.defilement);
  annonce = Object.assign(document.createElement('p'), { className: 'sr-only' });
  annonce.setAttribute('aria-live', 'polite');
  document.body.append(annonce);
  document.addEventListener('click', surClic);
  document.addEventListener('submit', surEnvoi);
  addEventListener('pagehide', sauverDefilement);
  // noté dès que le défilement s'arrête : au moment de Retour, l'entrée quittée n'est déjà plus accessible, et Avancer repartirait d'en haut
  let arret = 0;
  addEventListener('scroll', () => { clearTimeout(arret); arret = setTimeout(sauverDefilement, 200); }, { passive: true });
  addEventListener('popstate', () => {
    // une ancre de la même page : rien à recharger, seulement la position notée à retrouver
    if (ici() === pageAffichee) {
      const ancre = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (history.state?.defilement == null && ancre) ancre.scrollIntoView();
      else scrollTo(0, history.state?.defilement ?? 0);
      return;
    }
    naviguer(new URL(location.href), { historique: 'aucun', memePage: false, defilement: history.state?.defilement ?? 0 });
  });
}
