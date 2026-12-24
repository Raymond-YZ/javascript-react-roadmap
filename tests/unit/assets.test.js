'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('the styles and every script carry the same version, so a browser never mixes old and new files', () => {
  const addresses = [...html.matchAll(/(?:src|href)="([^"]*\.(?:js|css)[^"]*)"/g)].map((m) => m[1]);
  const files = ['app.js', 'styles.css', ...fs.readdirSync(path.join(root, 'js')).map((f) => 'js/' + f)];
  assert.deepEqual(addresses.map((a) => a.split('?')[0]).sort(), files.sort());
  assert.equal(new Set(addresses.map((a) => a.split('?')[1])).size, 1);
  assert.match(addresses[0], /\?v=\d+$/);
});
