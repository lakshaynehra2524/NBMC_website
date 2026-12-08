import { readFileSync, writeFileSync } from 'node:fs';
const p = 'E:/NBMC/Coding_one/Nbmc website 01/home.css';
let s = readFileSync(p, 'utf8');
const marker = '@media (prefers-reduced-motion: reduce) {';
const idx = s.lastIndexOf(marker);
if (idx < 0) { console.log('no'); process.exit(0); }
// replace from idx to end
const replacement = `@media (prefers-reduced-motion: reduce) {
  .page-home .india-ping { animation: none !important; opacity: 0.35; }
  .page-home .hero-inner { transform: none !important; opacity: 1 !important; }
}
`;
s = s.slice(0, idx) + replacement;
writeFileSync(p, s, 'utf8');
console.log('done');
