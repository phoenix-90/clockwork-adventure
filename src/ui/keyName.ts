const NAMES: Record<string, string> = {
  Mouse0: 'Left mouse',
  Mouse1: 'Middle mouse',
  Mouse2: 'Right mouse',
  Mouse3: 'Mouse back',
  Mouse4: 'Mouse forward',
  ControlLeft: 'Ctrl',
  ControlRight: 'Right Ctrl',
  ShiftLeft: 'Shift',
  ShiftRight: 'Right Shift',
  AltLeft: 'Alt',
  AltRight: 'Right Alt',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
  Comma: ',',
  Period: '.',
  Slash: '/',
};

/** The name of a key as people know it, such as "R" for "KeyR" or "Page up" for "PageUp". */
export function keyName(code: string): string {
  if (NAMES[code]) return NAMES[code];
  if (/^(Key|Digit)/.test(code)) return code.replace(/^(Key|Digit)/, '');
  const [first, ...rest] = code.replace(/([a-z])([A-Z0-9])/g, '$1 $2').split(' ');
  return [first, ...rest.map((word) => word.toLowerCase())].join(' ');
}
