// 把 index.html + css + 全部 js 打包成单文件 dist/index.html
// 目的：部署到静态托管时不依赖任何子资源路径，避免路由/重写导致 JS 取不到
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// 从 index.html 里按出现顺序抽出依赖，index.html 本身就是依赖清单
const cssRefs = [...html.matchAll(/<link[^>]+href="([^"]+\.css)"[^>]*>/g)].map(m => m[1]);
const jsRefs = [...html.matchAll(/<script src="([^"]+\.js)"><\/script>/g)].map(m => m[1]);

if (!cssRefs.length || jsRefs.length < 16) {
  console.error(`BUILD FAIL 依赖抽取异常: css=${cssRefs.length} js=${jsRefs.length}`);
  process.exit(1);
}

const safe = s => s.replace(/<\/script/gi, '<\\/script');

let out = html;

// 内联 CSS
for (const ref of cssRefs) {
  const code = fs.readFileSync(path.join(ROOT, ref), 'utf8');
  out = out.replace(
    new RegExp(`<link[^>]+href="${ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`),
    `<style>\n${code}\n</style>`
  );
}

// 内联 JS：按原顺序拼接成一个 script，保持全局命名空间的加载次序
const bundle = jsRefs.map(ref => {
  const code = fs.readFileSync(path.join(ROOT, ref), 'utf8');
  return `/* ===== ${ref} ===== */\n${safe(code)}`;
}).join('\n');

const firstTag = `<script src="${jsRefs[0]}"></script>`;
out = out.replace(firstTag, `<script>\n${bundle}\n</script>`);
for (const ref of jsRefs.slice(1)) {
  out = out.replace(`<script src="${ref}"></script>\n`, '');
  out = out.replace(`<script src="${ref}"></script>`, '');
}

if (/<script src=|<link[^>]+\.css/.test(out)) {
  console.error('BUILD FAIL 仍有外部引用残留');
  process.exit(1);
}

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(path.join(DIST, 'index.html'), out);

// 诊断用：静态子资源能不能被托管正常提供
fs.writeFileSync(path.join(DIST, 'ping.txt'), 'static-asset-ok\n');

console.log(`内联 CSS      : ${cssRefs.length} 个`);
console.log(`内联 JS       : ${jsRefs.length} 个`);
console.log(`dist/index.html: ${(fs.statSync(path.join(DIST, 'index.html')).size / 1024).toFixed(1)} KB`);
console.log('BUILD OK');
