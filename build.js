#!/usr/bin/env node

const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

// Create dist directory if it doesn't exist
if (!fs.existsSync('./dist')) {
    fs.mkdirSync('./dist');
}

esbuild.build({
    entryPoints: ['src/main.ts'],
    bundle: true,
    outfile: 'dist/main.js',
    loader: {
        '.ts': 'ts'
    },
    tsconfig: './tsconfig.json',
    platform: 'browser',
    target: 'es2020',
    sourcemap: true
}).catch(() => process.exit(1));
