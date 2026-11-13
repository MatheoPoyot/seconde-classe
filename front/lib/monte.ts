import { useEffect, useState } from 'react';

// Faux au rendu serveur et à l'hydratation, vrai ensuite : pour ce qui n'existe qu'avec JavaScript.
export function useMonte() {
  const [monte, setMonte] = useState(false);
  useEffect(() => setMonte(true), []);
  return monte;
}
