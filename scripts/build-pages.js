import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(projectRoot, 'client');
const output = path.join(projectRoot, 'dist');
const basePath = process.env.PAGES_BASE_PATH || '/';

if (!basePath.startsWith('/') || !basePath.endsWith('/')) {
  throw new Error('PAGES_BASE_PATH must start and end with /.');
}

await rm(output, { recursive: true, force: true });
await cp(source, output, { recursive: true });

async function updateFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await updateFiles(filePath);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;

    let html = await readFile(filePath, 'utf8');
    html = html.replace(/\b(href|src)="\/([^"]*)"/g, (_match, attribute, relativePath) => `${attribute}="${basePath}${relativePath}"`);
    html = html.replace('</head>', `<base href="${basePath}"></head>`);
    const notice = '<aside class="pages-demo-notice" role="note"><strong>Static demo.</strong> Sign-in is simulated and reservations are saved only in this browser. They are not sent to the SPACE server or visible to other visitors.</aside>';
    html = html.replace(/<body([^>]*)>/i, `<body$1>${notice}`);
    html = html.replace('</head>', '<style>.pages-demo-notice{position:relative;z-index:10;padding:.7rem 1rem;text-align:center;background:#fff2cc;color:#493600;font:500 .9rem/1.4 system-ui,sans-serif;border-bottom:1px solid #e3c96d}.pages-demo-notice strong{font-weight:800}</style></head>');
    await writeFile(filePath, html, 'utf8');
  }
}

await updateFiles(output);

const cssPath = path.join(output, 'css', 'app.css');
let css = await readFile(cssPath, 'utf8');
css = css.replace(/url\((['"])\/([^'"]*)\1\)/g, (_match, quote, relativePath) => `url(${quote}${basePath}${relativePath}${quote})`);
await writeFile(cssPath, css, 'utf8');
await writeFile(path.join(output, '.nojekyll'), '', 'utf8');
console.info(`GitHub Pages demo built at ${output} with base path ${basePath}`);
