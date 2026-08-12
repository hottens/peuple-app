// Metro config for the pnpm monorepo: resolve workspace packages and ship the
// Bare worklet as a binary asset (apps/mobile/assets/app.bundle). A ~2MB JS
// string module does not survive Hermes bytecode embedding.
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const projectRoot = __dirname
const workspaceRoot = path.resolve(projectRoot, '../..')

const config = getDefaultConfig(projectRoot)

config.watchFolders = [workspaceRoot]
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules')
]

const { sourceExts, assetExts } = config.resolver
// Raw bare-pack output — must be an asset, never a JS source module.
config.resolver.assetExts = Array.from(new Set([...assetExts.filter((ext) => ext !== 'mjs'), 'bundle']))
config.resolver.sourceExts = Array.from(new Set([...sourceExts, 'mjs']))

module.exports = config
