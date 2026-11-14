import { useEffect, useState } from 'react';

// Faux au rendu serveur et à l'hydratation, vrai ensuite : pour ce qui n'existe qu'avec JavaScript.
// Ce qui s'affiche après l'hydratation (navigation sans rechargement) est tout de suite « monté ».
let hydrate = false;
export function useMonte() {
  const [monte, setMonte] = useState(hydrate);
  useEffect(() => {
    hydrate = true;
    setMonte(true);
  }, []);
  return monte;
}
