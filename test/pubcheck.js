// 对比 global 与 overseas 两个项目的预置域名：不带任何 token 能否公开访问
const https = require('https');

const HOSTS = [
  ['global  ', 'dijiao-lunhui-a25ii9bf.edgeone.dev'],
  ['overseas', 'dijiao-lunhui-pub-k7tbimvz.edgeone.dev'],
];

function get(host, path) {
  return new Promise(res => {
    const req = https.request({ host, path, method: 'GET' }, r => {
      const buf = [];
      r.on('data', c => buf.push(c));
      r.on('end', () => {
        const body = Buffer.concat(buf).toString('utf8');
        res({
          status: r.statusCode,
          len: Buffer.byteLength(body),
          msg: r.headers['x-eop-msg'] || '',
          game: /ISAAC LIKE/.test(body),
          js: /window\.Enemies\s*=/.test(body),
        });
      });
    });
    req.on('error', e => res({ status: 0, msg: 'ERR ' + e.message, len: 0 }));
    req.setTimeout(20000, () => { req.destroy(); res({ status: 0, msg: 'TIMEOUT', len: 0 }); });
    req.end();
  });
}

(async () => {
  console.log('区域       状态  字节     游戏HTML 内联JS  x-eop-msg');
  for (const [label, host] of HOSTS) {
    const r = await get(host, '/');
    console.log(
      label, ' ',
      String(r.status).padEnd(5),
      String(r.len).padEnd(8),
      String(!!r.game).padEnd(8),
      String(!!r.js).padEnd(7),
      r.msg
    );
  }
})();
