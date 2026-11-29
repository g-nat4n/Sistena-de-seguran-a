const { execSync } = require('child_process')
const path = require('path')

/**
 * Assinatura ad-hoc (--sign -) evita o macOS marcar o app como "danificado"
 * quando não há certificado Apple Developer.
 */
exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return

  const appName = context.packager.appInfo.productFilename
  const appPath = path.join(context.appOutDir, `${appName}.app`)
  execSync(`codesign --force --deep --sign - "${appPath}"`, {
    stdio: 'inherit'
  })
}
