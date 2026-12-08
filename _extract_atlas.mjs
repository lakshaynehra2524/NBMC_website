import { readFileSync, writeFileSync } from 'node:fs';

const src = 'C:/Users/Lenovo/OneDrive/Desktop/NBMC_TopAnalytica_Data_Pack/atlas-embed.html';
const dst = 'E:/NBMC/Coding_one/Nbmc website 01/assets/nbmc-atlas-data.json';
const s = readFileSync(src, 'utf8');
const m = s.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/);
if (!m) {
  console.error('NO');
  process.exit(1);
}
writeFileSync(dst, m[1], 'utf8');
console.log('ok', m[1].length);
