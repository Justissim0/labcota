import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(DIST_DIR, 'labcota-standalone.html');

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const mainCss = fs.readFileSync(path.join(ROOT, 'styles/main.css'), 'utf8');
const catalogJs = fs.readFileSync(path.join(ROOT, 'data/catalog.js'), 'utf8');
const engineJs = fs.readFileSync(path.join(ROOT, 'js/quoteEngine.js'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');

function escapeClosingScript(code) {
  return code.replace(/<\/(script)/gi, '<\\/$1');
}

function escapeClosingStyle(css) {
  return css.replace(/<\/(style)/gi, '<\\/$1');
}

let bundled = indexHtml;

// Inline stylesheet using function replacer so `$` sequences are never interpreted
const cssLinkRe = /<link\s+rel=["']stylesheet["']\s+href=["']\.\/styles\/main\.css["']\s*\/?>/i;
assert.ok(cssLinkRe.test(bundled), 'Could not locate <link rel="stylesheet" href="./styles/main.css">');
bundled = bundled.replace(cssLinkRe, () => `<style>\n${escapeClosingStyle(mainCss)}\n</style>`);

// Inline scripts in exact order using function replacers
const scripts = [
  { re: /<script\s+src=["']\.\/data\/catalog\.js["']\s*><\/script>/i, name: 'data/catalog.js', code: catalogJs },
  { re: /<script\s+src=["']\.\/js\/quoteEngine\.js["']\s*><\/script>/i, name: 'js/quoteEngine.js', code: engineJs },
  { re: /<script\s+src=["']\.\/js\/app\.js["']\s*><\/script>/i, name: 'js/app.js', code: appJs },
];

for (const s of scripts) {
  assert.ok(s.re.test(bundled), `Could not locate <script src="./${s.name}"></script>`);
  bundled = bundled.replace(s.re, () => `<script>\n${escapeClosingScript(s.code)}\n</script>`);
}

fs.mkdirSync(DIST_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, bundled, 'utf8');

// Verify bundled output
const written = fs.readFileSync(OUT_FILE, 'utf8');
assert.ok(!/<link\b[^>]*rel=["']stylesheet["'][^>]*href=/i.test(written), 'Output still contains external stylesheet <link>');
assert.ok(!/<script\b[^>]*src=/i.test(written), 'Output still contains external <script src=...>');
assert.ok(!/@import\b/i.test(written), 'Output contains @import');
assert.ok(!/https?:\/\/[^\s"'<>]*(?:cdn|googleapis|gstatic|unpkg|jsdelivr|cloudflare|tailwind|fontawesome)/i.test(written), 'Output contains external CDN URL');
// Check for any unescaped `</script>` inside the inlined script bodies:
const scriptTagCount = (written.match(/<script\b/gi) || []).length;
const scriptCloseCount = (written.match(/<\/script>/gi) || []).length;
assert.equal(scriptTagCount, 3, `Expected 3 inline <script> tags, got ${scriptTagCount}`);
assert.equal(scriptCloseCount, 3, `Expected 3 closing </script> tags, got ${scriptCloseCount}`);
// Ensure no `$` corruption by verifying literal substrings appear unchanged
assert.ok(written.includes(catalogJs.slice(0, 120)), 'Catalog JS head mismatch after bundling');
assert.ok(written.includes(engineJs.slice(0, 120)), 'Engine JS head mismatch after bundling');
assert.ok(written.includes(appJs.slice(0, 120)), 'App JS head mismatch after bundling');

const bytes = Buffer.byteLength(written, 'utf8');
const gzipBytes = zlib.gzipSync(Buffer.from(written, 'utf8')).length;
console.log(`BUNDLED: ${OUT_FILE}`);
console.log(`SIZE: ${bytes} bytes (${(bytes / 1024).toFixed(1)} KB) | gzip: ${gzipBytes} bytes (${(gzipBytes / 1024).toFixed(1)} KB)`);
console.log(`INLINE TAGS: 1 <style>, ${scriptTagCount} <script> (exact order: catalog.js -> quoteEngine.js -> app.js)`);
console.log('CHECKS: 0 external stylesheet links, 0 external script src, 0 @import, 0 CDN URLs, no $ corruption');
