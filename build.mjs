import { build } from 'esbuild'; import fs from 'fs';
const f = p => fs.readFileSync('node_modules/@fontsource/' + p).toString('base64');
const face = (n, w, s, p) => `@font-face{font-family:"${n}";font-weight:${w};font-style:${s};font-display:block;src:url(data:font/woff2;base64,${f(p)}) format("woff2")}`;
const css = [face('Kanit', 800, 'italic', 'kanit/files/kanit-latin-800-italic.woff2'), ...[500, 600, 700].map(w => face('Chakra Petch', w, 'normal', `chakra-petch/files/chakra-petch-latin-${w}-normal.woff2`))].join('') + fs.readFileSync('src/style.css', 'utf8');
const lic = `/*! AXEM — NEON RUSH. Moteur de rendu : three.js r${/REVISION = '(\d+)'/.exec(fs.readFileSync('node_modules/three/src/constants.js', 'utf8'))[1]} (licence MIT, (c) 2010-2026 auteurs de three.js). Polices : Kanit et Chakra Petch (SIL Open Font License 1.1, Cadson Demak). Modeles, textures, sons et musique : generes par le code du jeu. */`;
for (const dev of [true, false]) {
  const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: !dev, format: 'iife', target: ['es2020', 'safari15'], define: { __DEV__: String(dev) }, write: false, legalComments: 'none' });
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const h = fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => lic + js); fs.writeFileSync(dev ? 'dev.html' : 'index.html', h); console.log(dev, (h.length / 1024 | 0) + ' Ko');
}
