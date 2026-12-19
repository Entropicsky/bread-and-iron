import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 5191);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

/**
 * RFC 7233 single byte-range parser. Returns { start, end } (inclusive), null when the header is absent or
 * not a single bytes range (serve the full 200), or 'unsatisfiable' (416). Multi-range requests fall back to 200.
 */
function parseRange(header, size) {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m) return String(header).trim().startsWith('bytes=') && !String(header).includes(',') ? 'unsatisfiable' : null;
  const [, rawStart, rawEnd] = m;
  if (rawStart === '' && rawEnd === '') return 'unsatisfiable';
  let start;
  let end;
  if (rawStart === '') {
    // Suffix range: the final N bytes
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix) || suffix <= 0 || size === 0) return 'unsatisfiable';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd === '' ? size - 1 : Math.min(Number(rawEnd), size - 1);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return 'unsatisfiable';
    if (start >= size || start > end) return 'unsatisfiable';
  }
  return { start, end };
}

const server = http.createServer((req, res) => {
  const method = req.method || 'GET';
  const isHead = method === 'HEAD';
  if (method !== 'GET' && !isHead) {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }

  const rawUrl = (req.url || '/').split('?')[0];
  if (rawUrl === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(isHead ? undefined : JSON.stringify({ ok: true, game: 'bread-and-iron', distReady: fs.existsSync(path.join(DIST_DIR, 'index.html')) }));
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(rawUrl);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  let safePath = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '');
  if (safePath === '/' || safePath === path.sep) safePath = '/index.html';
  let filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const ext = path.extname(filePath);
    if (!ext) {
      filePath = path.join(DIST_DIR, 'index.html');
    } else {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
  }

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const cacheControl = (ext === '.html' || ext === '.js' || ext === '.css')
    ? 'no-cache'
    : 'public, max-age=3600';
  const size = stat.size;
  const baseHeaders = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    'Accept-Ranges': 'bytes',
    'Last-Modified': stat.mtime.toUTCString(),
  };

  const range = parseRange(req.headers.range, size);
  if (range === 'unsatisfiable') {
    res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${size}`, 'Content-Length': 0 });
    res.end();
    return;
  }

  const sendStream = (opts) => {
    const stream = fs.createReadStream(filePath, opts);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  };

  if (range) {
    const { start, end } = range;
    res.writeHead(206, {
      ...baseHeaders,
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': end - start + 1,
    });
    if (isHead) res.end();
    else sendStream({ start, end });
    return;
  }

  res.writeHead(200, { ...baseHeaders, 'Content-Length': size });
  if (isHead) res.end();
  else sendStream(undefined);
});

server.listen(PORT, HOST, () => {
  const addr = server.address();
  const port = addr && typeof addr === 'object' ? addr.port : PORT;
  console.log(`Bread & Iron serving ${DIST_DIR} at http://${HOST}:${port}`);
});
