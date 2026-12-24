'use strict';
/* The app's files are plain scripts that share one scope. This runs some of them
   the same way, in a scope of their own, and returns a function that reads from it. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '../..');

module.exports = function loadApp(files, globals = {}) {
  const context = vm.createContext({ console, ...globals });
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  return (code) => vm.runInContext(code, context);
};
