import http from 'http';
import { readFileSync } from 'fs';
import { join, dirname, sep } from 'path';
import { fileURLToPath } from 'url';
import { loadSiteData } from './lib/site-data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PUBLIC_DIR = join(__dirname, '../public');
const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');

  // API endpoint for updates
  if (pathname === '/api/updates') {
    try {
      const data = JSON.stringify(loadSiteData());
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(data);
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Failed to load updates' }));
    }
    return;
  }

  // Serve static files
  try {
    const filePath = join(PUBLIC_DIR, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!filePath.startsWith(PUBLIC_DIR + sep)) throw new Error('Outside public directory');

    const content = readFileSync(filePath);
    const contentType = filePath.endsWith('.json') ? 'application/json' :
                       filePath.endsWith('.js') ? 'application/javascript' :
                       filePath.endsWith('.css') ? 'text/css' :
                       filePath.endsWith('.png') ? 'image/png' :
                       'text/html';
    
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch (error) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
  }
});

// Loopback only: this is a development server.
server.listen(PORT, 'localhost', () => {
  console.log(`Server running at http://localhost:${PORT}/`);
});
