import { readFileSync, writeFileSync } from 'node:fs';

const p = 'E:/NBMC/Coding_one/Nbmc website 01/home.css';
let s = readFileSync(p, 'utf8');
// Replace the india map block we just added? Easier: find "03. INDIA MAP EXPERIENCE" and replace through end of that block (before Analytics preview comment we added in previous edit? Wait - looking back: in our previous edit we replaced globe section with "03. INDIA MAP EXPERIENCE..." followed by analytics preview styles in the same replacement? Let us check current home.css.)
console.log('len', s.length);
