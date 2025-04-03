import { LiteMCP } from 'litemcp';
import { z } from 'zod';
import * as fs from 'fs/promises';
import * as path from 'path';

// Create server instance
const server = new LiteMCP('filesystem-service', '1.0.0');

// Utility to validate and resolve paths safely
function resolvePath(basePath: string, requestedPath: string): string {
  const resolvedPath = path.resolve(basePath, requestedPath);
  // Ensure the resolved path is within the base path to prevent directory traversal
  if (!resolvedPath.startsWith(basePath)) {
    throw new Error('Path traversal attempt detected');
