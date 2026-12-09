const palette = require('../palette.json')

const REQUIRED_ROLES = [
  'shell-command', 'shell-subcommand', 'shell-option', 'shell-path', 'shell-variable', 'shell-operator', 'shell-number',
  'comment', 'keyword', 'string', 'number', 'function', 'variable', 'operator', 'punctuation',
]

function paletteStyle(values = palette) {
  const declarations = REQUIRED_ROLES.map(role => {
    if (typeof values[role] !== 'string' || values[role].trim() === '') throw new Error(`palette: missing color for ${role}`)
    return `--dsh-sh-palette-${role}:${values[role]}`
  })
  return `.dsh-sh-card,.dsh-sh-approval{${declarations.join(';')}}`
}

module.exports = { palette, paletteStyle, REQUIRED_ROLES }
