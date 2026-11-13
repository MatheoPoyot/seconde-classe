import qrcode from 'qrcode-generator';

// QR code en SVG, dessiné case par case, avec sa marge blanche de 4 cases pour qu'un téléphone le lise.
export function QR({ texte }: { texte: string }) {
  const code = qrcode(0, 'M');
  code.addData(texte);
  code.make();
  const n = code.getModuleCount();
  let d = '';
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (code.isDark(l, c)) d += `M${c} ${l}h1v1h-1z`;
  return (
    <svg className="qr mx-auto w-[min(60mm,70vw)] fill-black" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={`QR code menant à ${texte}`}>
      <rect className="fill-white" x={-4} y={-4} width={n + 8} height={n + 8} />
      <path d={d} />
    </svg>
  );
}
