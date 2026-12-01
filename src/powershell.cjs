/** Add PowerShell's named parameters and scoped/braced variables to Prism's cmdlet grammar. */
function customizePowerShell(Prism) {
  const powershell = Prism.languages.powershell
  const variable = /\$(?:\{[^}\r\n]+\}|(?:(?:global|local|private|script|using|workflow):)?[A-Za-z_][A-Za-z0-9_]*|[?^$])/i
  powershell.variable = variable
  powershell.string[0].inside.variable = variable
  // Prism's generic minus alternative otherwise consumes the hyphen in -Path before parameters run.
  powershell.operator.pattern = /(^|\W)(?:!|-(?:b?(?:and|x?or)|as|(?:Not)?(?:Contains|In|Like|Match)|eq|ge|gt|is(?:Not)?|Join|le|lt|ne|not|Replace|sh[lr])\b|-(?![A-Za-z])[-=]?|\+[+=]?|[*\/%]=?)/i
  Prism.languages.insertBefore('powershell', 'punctuation', {
    parameter: {
      pattern: /(^|\s)-{1,2}[A-Za-z][\w-]*(?=\s|:|=|$)/,
      lookbehind: true,
      alias: 'variable',
    },
  })
}

module.exports = { customizePowerShell }
