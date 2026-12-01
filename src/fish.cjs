/** A small, presentation-only Fish grammar for explicitly delimited scripts. */
function registerFish(Prism) {
  const variable = {
    pattern: /\$(?:[A-Za-z_][A-Za-z0-9_]*|[#?*!@$]|\{[^}\r\n]+\})/,
    greedy: true,
  }

  Prism.languages.fish = {
    comment: {
      pattern: /(^|[^"{\\$])#.*/,
      lookbehind: true,
    },
    string: [
      {
        pattern: /(^|[^\\])"(?:\\[\s\S]|[^"\\])*"/,
        lookbehind: true,
        greedy: true,
        inside: { variable },
      },
      {
        pattern: /(^|[^\\])'(?:\\[\\']|[^'\\])*'/,
        lookbehind: true,
        greedy: true,
      },
    ],
    variable,
    parameter: {
      pattern: /(^|\s)-{1,2}[A-Za-z][\w-]*(?=\s|=|$)/,
      lookbehind: true,
      alias: 'variable',
    },
    keyword: {
      pattern: /(^|[\s;|&])(?:and|begin|break|continue|else|end|for|function|if|in|not|or|return|switch|while)(?=$|[\s;|&])/,
      lookbehind: true,
    },
    builtin: {
      pattern: /(^|[\s;|&])(?:argparse|cd|command|contains|count|echo|eval|exec|exit|math|path|printf|pwd|read|set|set_color|source|status|string|test|type)(?=$|[\s;|&])/,
      lookbehind: true,
      alias: 'class-name',
    },
    operator: /&&|\|\||>>?|<<?|\|/,
    punctuation: /[(){}[\];\\]/,
    number: /(^|\s)-?(?:\d+(?:\.\d*)?|\.\d+)\b/,
  }
}

module.exports = { registerFish }
