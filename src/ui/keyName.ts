const NAMES: Record<string, string> = {
  Mouse0: 'Left mouse',
  Mouse1: 'Middle mouse',
  Mouse2: 'Right mouse',
  ControlLeft: 'Ctrl',
  ControlRight: 'Right Ctrl',
  ShiftLeft: 'Shift',
  ShiftRight: 'Right Shift',
  WheelUp: 'Mouse wheel',
};

/** The name of a key as people know it, such as "R" for "KeyR". */
export function keyName(code: string): string {
  return NAMES[code] ?? code.replace(/^(Key|Digit|Arrow)/, '');
}
