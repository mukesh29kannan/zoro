const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const sharedCoreRoot = path.resolve(projectRoot, '../packages/form-core');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

// Watch the shared core domain package shared with the web application.
config.watchFolders = [...(config.watchFolders ?? []), sharedCoreRoot];

// Ensure Metro resolves explicit .ts relative imports used by packages/form-core (Node 22 + Next.js).
const prevResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if ((moduleName.startsWith('./') || moduleName.startsWith('../')) && moduleName.endsWith('.ts')) {
    const stripped = moduleName.slice(0, -3);
    if (prevResolveRequest) return prevResolveRequest(context, stripped, platform);
    return context.resolveRequest(context, stripped, platform);
  }
  if (prevResolveRequest) return prevResolveRequest(context, moduleName, platform);
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
