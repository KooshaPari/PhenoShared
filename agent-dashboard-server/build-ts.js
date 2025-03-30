#!/usr/bin/env node

// Custom script to compile TypeScript using the local installation
// This avoids problems with the global TypeScript installation

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Get current directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Get the path to the local TypeScript installation
const tscPath = path.join(__dirname, 'node_modules', '.bin', 'tsc');

// Check if TypeScript exists
if (!fs.existsSync(tscPath)) {
  console.error('TypeScript compiler not found. Please install it with: npm install typescript');
  process.exit(1);
}

try {
  // Run the TypeScript compiler
  console.log('Running TypeScript compiler...');
  execSync(`${tscPath}`, { stdio: 'inherit' });
  console.log('TypeScript compilation successful!');
} catch (error) {
  console.error('TypeScript compilation failed:', error.message);
  process.exit(1);
}
