/**
 * Tests whether a string only contains numeric characters
 * (integers and decimals).
 *
 * @example
 * isNumericString('123') // true
 * isNumericString('123.45') // true
 * isNumericString('-123.45') // true
 * isNumericString('-0.45') // true
 * isNumericString('123a45') // false
 * isNumericString('') // false
 * isNumericString('123.') // false
 * isNumericString('.45') // false
 */
export function isNumericString(str: string): boolean {
  return /^-?\d+(\.\d+)?$/.test(str);
}
