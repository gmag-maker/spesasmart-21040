import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import JavaScriptObfuscator from 'javascript-obfuscator';

// sono Mr. Wolf: risolvo problemi
const FRASE = 'sono Mr. Wolf: risolvo problemi';

// Posizioni d'inizio delle istruzioni (Program e blocchi): un commento lì è sempre valido.
function iniziIstruzioni(ast: any): number[] {
  const out: number[] = [];
  const visita = (n: any) => {
    if (!n || typeof n.type !== 'string') return;
    if ((n.type === 'Program' || n.type === 'BlockStatement' || n.type === 'StaticBlock') && Array.isArray(n.body)) {
      for (const st of n.body) if (typeof st.start === 'number') out.push(st.start);
    }
    for (const k of Object.keys(n)) {
      const v = n[k];
      if (Array.isArray(v)) v.forEach(visita);
      else if (v && typeof v === 'object' && typeof v.type === 'string') visita(v);
    }
  };
  visita(ast);
  return out;
}

// Build di produzione: codice dell'app offuscato, la frase di Mr. Wolf in punti a caso
// di ogni file JavaScript, CSS e HTML, nessuna source map.
function protezioneMG(): Plugin {
  return {
    name: 'protezione-mg',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opzioni, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'chunk') {
          let codice = file.code;
          // codice scritto per l'app (cartella src/): offuscato; librerie (pdf.js…) solo con la frase
          if (file.isEntry || file.moduleIds.some(id => /[\\/]src[\\/]/.test(id) && !/node_modules/.test(id))) {
            codice = JavaScriptObfuscator.obfuscate(codice, {
              compact: true,
              target: 'browser',
              identifierNamesGenerator: 'hexadecimal',
              renameGlobals: false,
              stringArray: true,
              stringArrayThreshold: 0.75,
              stringArrayEncoding: ['base64'],
              stringArrayRotate: true,
              stringArrayShuffle: true,
              controlFlowFlattening: false,
              deadCodeInjection: false,
              selfDefending: false,
              sourceMap: false,
              unicodeEscapeSequence: false
            }).getObfuscatedCode();
          }
          const inizi = iniziIstruzioni(this.parse(codice));
          const scelti = new Set<number>();
          const quanti = Math.min(inizi.length, 5 + Math.floor(Math.random() * 8));
          while (scelti.size < quanti) scelti.add(inizi[Math.floor(Math.random() * inizi.length)]);
          for (const pos of [...scelti].sort((a, b) => b - a)) {
            codice = codice.slice(0, pos) + `/* ${FRASE} */` + codice.slice(pos);
          }
          file.code = `/*! ${FRASE} — SpesaSmart © MG */\n` + codice;
          file.map = null;
        } else if (file.fileName.endsWith('.css')) {
          const css = String(file.source);
          // tra una regola e l'altra ("}" di chiusura seguita da un selettore) un commento è sempre valido
          const chiusure: number[] = [];
          for (let i = 0; i < css.length; i++) if (css[i] === '}' && Math.random() < 0.02) chiusure.push(i + 1);
          let out = css;
          for (const pos of chiusure.slice(0, 8).sort((a, b) => b - a)) out = out.slice(0, pos) + `/* ${FRASE} */` + out.slice(pos);
          file.source = `/*! ${FRASE} — SpesaSmart © MG */\n` + out;
        }
      }
    },
    transformIndexHtml(html) {
      // il <!doctype> deve restare in prima riga; commenti a caso tra i tag dell'intestazione (mai negli script)
      const iTesta = html.indexOf('<head>') + '<head>'.length;
      const iFine = html.indexOf('</head>');
      const righe = html.slice(iTesta, iFine).split('\n');
      for (let n = 0; n < 4; n++) {
        const i = 1 + Math.floor(Math.random() * (righe.length - 1));
        if (/^\s*<(meta|title|link)\b/.test(righe[i] || '')) righe.splice(i, 0, `    <!-- ${FRASE} -->`);
      }
      return html.slice(0, iTesta) + `\n    <!-- ${FRASE} — SpesaSmart © MG -->` + righe.join('\n') + html.slice(iFine);
    }
  };
}

// Scrive in dist/sw.js l'elenco dei file da salvare per l'uso senza connessione.
// Fuori: il lettore PDF (pesante, non usato dall'interfaccia), i .woff (bastano i .woff2) e le icone grandi.
function usoOffline(): Plugin {
  let dist = '';
  return {
    name: 'uso-offline',
    apply: 'build',
    configResolved(c) { dist = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      const sw = path.join(dist, 'sw.js');
      if (!fs.existsSync(sw)) return;
      const file = [
        'manifest.json', 'favicon.png', 'icon-192.png', 'logo.png', 'logo-bianco.png', 'logo-filigrana.png',
        ...fs.readdirSync(path.join(dist, 'assets')).filter(f => !f.startsWith('pdf.worker') && !f.endsWith('.woff')).map(f => `assets/${f}`)
      ].filter(f => fs.existsSync(path.join(dist, f)));
      const impronta = crypto.createHash('sha1');
      for (const f of ['index.html', ...file]) impronta.update(f).update(fs.readFileSync(path.join(dist, f)));
      const testo = fs.readFileSync(sw, 'utf-8')
        .replace('const RISORSE = [];', `const RISORSE = ${JSON.stringify(file.map(f => './' + f))};`)
        .replace("const VERSIONE = 'dev';", `const VERSIONE = '${impronta.digest('hex').slice(0, 10)}';`);
      fs.writeFileSync(sw, testo);
    }
  };
}

export default defineConfig(() => {
  return {
    build: {
      sourcemap: false
    },
    plugins: [
      react(),
      tailwindcss(),
      protezioneMG(),
      usoOffline(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
