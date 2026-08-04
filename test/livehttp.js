// 逐个资源检查线上部署的真实响应（不依赖 shell 引号）
const TOKEN_URL = process.argv[2];
const ORIGIN = new URL(TOKEN_URL).origin;
const PATHS = ['/', '/css/style.css', '/js/util.js', '/js/game.js', '/nope-does-not-exist.js'];

function sniff(body) {
  if (body.includes('ISAAC LIKE')) return '游戏 index.html';
  if (body.includes('UNAUTHORIZED')) return '腾讯 401 拦截页';
  if (body.includes('window.U') || body.includes('window.Art') || body.includes('class Game')) return '真实 JS';
  if (body.startsWith(':root') || body.includes('#stage')) return '真实 CSS';
  return body.slice(0, 60).replace(/\n/g, ' ');
}

async function probe(label, url, cookie) {
  const h = cookie ? { cookie } : {};
  const r = await fetch(url, { headers: h, redirect: 'manual' });
  const setCookie = r.headers.get('set-cookie');
  let body = '';
  if (r.status === 200) body = await r.text();
  console.log(
    label.padEnd(34),
    String(r.status).padEnd(4),
    String(body.length || '-').padEnd(7),
    (r.headers.get('content-type') || '-').split(';')[0].padEnd(24),
    r.status === 200 ? sniff(body) : (r.headers.get('location') || '')
  );
  return { status: r.status, body, setCookie, location: r.headers.get('location') };
}

(async () => {
  console.log('=== 1. 裸访问预设域名（无 token / 无 cookie）===');
  console.log('路径'.padEnd(32), '状态', '字节', '   类型'.padEnd(24), '内容判定');
  for (const p of PATHS) await probe(p, ORIGIN + p, null);

  console.log('\n=== 2. 带 eo_token 访问根路径 ===');
  const first = await probe('/?eo_token=...', TOKEN_URL, null);
  let cookie = null;
  if (first.setCookie) {
    cookie = first.setCookie.split(/,(?=[^;]+=)/).map(c => c.split(';')[0].trim()).join('; ');
    console.log('拿到 cookie   :', cookie.slice(0, 120));
  } else {
    console.log('没有 Set-Cookie');
  }
  if (first.location) {
    const f2 = await probe('→ 跟随重定向', new URL(first.location, ORIGIN).href, cookie);
    if (f2.setCookie && !cookie) cookie = f2.setCookie.split(';')[0];
  }

  if (cookie) {
    console.log('\n=== 3. 带 cookie 逐个取静态资源 ===');
    console.log('路径'.padEnd(32), '状态', '字节', '   类型'.padEnd(24), '内容判定');
    for (const p of PATHS) await probe(p, ORIGIN + p, cookie);
  }
})();
