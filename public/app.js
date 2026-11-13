// Améliorations facultatives : tout le site marche sans ce fichier.

// Sur téléphone, les filtres commencent repliés.
if (matchMedia('(max-width: 800px)').matches) document.querySelector('.filtres')?.removeAttribute('open');

// Les filtres de recherche s'appliquent dès qu'on les change.
document.addEventListener('change', (e) => {
  const form = e.target.form;
  if (form?.id === 'recherche' && e.target.type !== 'search') form.requestSubmit();
});

// Avant l'envoi, la photo est réduite pour partir plus vite. Le serveur la réencode de toute façon (métadonnées, GPS).
const photo = document.querySelector('input[type="file"][name="photo"]');
photo?.addEventListener('change', async () => {
  const fichier = photo.files[0];
  if (!fichier) return;
  document.querySelector('[data-photo-aide]').textContent = fichier.name;
  try {
    const image = await createImageBitmap(fichier);
    const r = Math.min(1, 1600 / Math.max(image.width, image.height));
    const toile = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * r), height: Math.round(image.height * r) });
    const ctx = toile.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, toile.width, toile.height);
    ctx.drawImage(image, 0, 0, toile.width, toile.height);
    const jpeg = await new Promise((ok) => toile.toBlob(ok, 'image/jpeg', 0.85));
    const liste = new DataTransfer();
    liste.items.add(new File([jpeg], 'photo.jpg', { type: 'image/jpeg' }));
    photo.files = liste.files;
  } catch {
    // navigateur trop ancien : la photo d'origine part telle quelle, le serveur la vérifie
  }
});

// Partager une page d'établissement : menu de partage du téléphone, ou copie du lien.
for (const bouton of document.querySelectorAll('[data-partager]')) {
  if (!navigator.share) continue;
  bouton.hidden = false;
  bouton.addEventListener('click', () => navigator.share({ text: bouton.dataset.partager }).catch(() => {}));
}
for (const bouton of document.querySelectorAll('[data-copier]')) {
  if (!navigator.clipboard) continue;
  bouton.hidden = false;
  bouton.addEventListener('click', async () => {
    await navigator.clipboard.writeText(bouton.dataset.copier);
    bouton.textContent = 'Lien copié';
  });
}
for (const bouton of document.querySelectorAll('[data-imprimer]')) {
  bouton.hidden = false;
  bouton.addEventListener('click', () => print());
}
