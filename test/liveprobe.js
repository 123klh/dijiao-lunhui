// 探测线上到底怎么提供文件：路径前缀 / 访问控制 / 部署详情
const https = require('https');
const fs = require('fs');
const path = require('path');

const HOST = 'dijiao-lunhui-a25ii9bf.edgeone.dev';
const TOKEN = 'dd7481f50878c9eec399d4cdef93b85b';
const TIME = '1785760161';
const COOKIE = `eo_token=${TOKEN}; eo_time=${TIME}`;

function get(p, cookie) {
  return new Promise(res => {
    const req = https.request({
      host: HOST, path: p, method: 'GET',
      headers: cookie ? { Cookie: cookie } : {},
    }, r => {
      let buf = [];
      r.on('data', c => buf.push(c));
      r.on('end', () => {
        const body = Buffer.concat(buf);
        res({ status: r.statusCode, type: r.headers['content-type'] || '', len: body.length, body: body.toString('utf8'), loc: r.headers.location });
      });
    });
    req.on('error', e => res({ status: 0, type: 'ERR ' + e.message, len: 0, body: '' }));
    req.end();
  });
}

function judge(r) {
  if (r.status === 401) return '401 访问受限页';
  if (/ISAAC LIKE/.test(r.body)) return '游戏 index.html';
  if (/window\.U\s*=|window\.Art\s*=|window\.Enemies\s*=/.test(r.body)) return '★ 真实 JS 模块';
  if (/#stage|--ink|canvas/.test(r.body) && r.type.includes('css')) return '★ 真实 CSS';
  if (/^\s*</.test(r.body)) return 'HTML(其他)';
  return '其他 ' + r.body.slice(0, 40).replace(/\n/g, ' ');
}

(async () => {
  const paths = [
    '/js/util.js', '/dist/js/util.js', '/./js/util.js', '/js/util.js?v=1',
    '/css/style.css', '/dist/css/style.css', '/dist/index.html',
    '/index.html', '/js/', '/js',
  ];
  console.log('=== 带 cookie 探测路径变体 ===');
  console.log('路径'.padEnd(28), '状态', '字节'.padEnd(7), '类型'.padEnd(24), '判定');
  for (const p of paths) {
    const r = await get(p, COOKIE);
    console.log(p.padEnd(28), String(r.status).padEnd(4), String(r.len).padEnd(7), r.type.slice(0, 23).padEnd(24), judge(r));
  }

  console.log('\n=== 本地 dist 各文件真实大小（对照）===');
  const local = ['index.html', 'css/style.css', 'js/util.js', 'js/game.js'];
  for (const f of local) {
    const fp = path.resolve(__dirname, '..', 'dist', f);
    console.log(f.padEnd(20), fs.statSync(fp).size, 'B');
  }
})();
