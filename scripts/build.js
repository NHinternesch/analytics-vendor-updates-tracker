import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { loadSiteData, embedData } from './lib/site-data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Create dist directory
mkdirSync(join(__dirname, '../dist'), { recursive: true });

// Read the HTML template
const htmlTemplate = readFileSync(join(__dirname, '../public/index.html'), 'utf-8');

// Embed data into HTML
const htmlWithData = embedData(htmlTemplate, loadSiteData());

// Write to dist
writeFileSync(join(__dirname, '../dist/index.html'), htmlWithData);

// Copy other assets
const logo = readFileSync(join(__dirname, '../public/logo.png'));
writeFileSync(join(__dirname, '../dist/logo.png'), logo);

console.log('Build completed - dist/index.html ready for GitHub Pages');
