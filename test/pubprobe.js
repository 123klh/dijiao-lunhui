// 找一个不需要 eo_token 就能公开访问的主机名
// 假设：带随机后缀的是 per-deployment 预览域名，生产域名可能是别的名字
const https = require('https');
const dns = require('dns').promises;

const HOSTS = [
  'dijiao-lunhui-a25ii9bf.edgeone.dev',   // CLI 给的（已知 401）
  'dijiao-lunhui.edgeone.dev',
  'dijiao-lunhui-a25ii9bf.edgeone.app',
  'dijiao-lunhui.edgeone.app',
  'dijiao-lunhui-pub-k7tbimvz.edgeone.dev',
  'dijiao-lunhui-pub.edgeone.dev',
];

function get(host) {
  return new Promise(res => {
    const req = https.request(
      { host, path: '/', method: 'GET', timeout: 12000, headers: { 'User-Agent': 'probe' } },
      r => {
        let n = 0, head = '';
        r.on('data', c => { n += c.length; if (head.length < 400) head += c.toString('utf8'); });
        r.on('end', () => res({
          status: r.statusCode,
          len: n,
          msg: r.headers['x-eop-msg'] || '',
          game: /ISAAC LIKE|<canvas/i.test(head),
        }));
      }
    );
    req.on('timeout', () => { req.destroy(); res({ status: 0, msg: 'TIMEOUT' }); });
    req.on('error', e => res({ status: 0, msg: e.code || e.message }));
    req.end();
  });
}

(async () => {
  console.log('主机名'.padEnd(42), 'DNS'.padEnd(6), '状态', '字节'.padEnd(8), '游戏'.padEnd(6), 'x-eop-msg');
  for (const h of HOSTS) {
    let resolved = 'no';
    try { await dns.resolve4(h); resolved = 'yes'; }
    catch { try { await dns.resolveCname(h); resolved = 'cname'; } catch {} }

    if (resolved === 'no') {
      console.log(h.padEnd(42), 'NXDOMAIN'.padEnd(6), '-'.padEnd(4), '-'.padEnd(8), '-'.padEnd(6), '');
      continue;
    }
    const r = await get(h);
    console.log(
      h.padEnd(42), resolved.padEnd(6),
      String(r.status).padEnd(4), String(r.len ?? '-').padEnd(8),
      String(!!r.game).padEnd(6), r.msg
    );
  }
})();
