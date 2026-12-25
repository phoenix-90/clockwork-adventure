/** Which of so many cards a number key chooses, counted from 0. Null if none. */
export function cardOf(key: string, count: number): number | null {
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(key);
  if (!digit) return null;
  const index = Number(digit[1]) - 1;
  return index < count ? index : null;
}
