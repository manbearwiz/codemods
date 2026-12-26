#!/usr/bin/env node

// Runs jscodeshift with this package's transform and the given arguments.
const { resolve } = require('node:path');

process.argv.splice(2, 0, '-t', resolve(__dirname, '../src/ts-satisfies.ts'));
require('jscodeshift/bin/jscodeshift.js');
