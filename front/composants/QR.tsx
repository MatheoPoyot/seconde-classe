// QR code en SVG (cases calculées par le serveur), avec sa marge blanche de 4 cases pour qu'un téléphone le lise.
export function QR({ n, d, texte }: { n: number; d: string; texte: string }) {
  return (
    <svg className="qr mx-auto w-[min(60mm,70vw)] fill-black" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={`QR code menant à ${texte}`}>
      <rect className="fill-white" x={-4} y={-4} width={n + 8} height={n + 8} />
      <path d={d} />
    </svg>
  );
}
