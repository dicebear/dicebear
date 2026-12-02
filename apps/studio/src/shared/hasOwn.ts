/** `Object.hasOwn`, which the ES2020 library of the sandbox bundle does not declare. */
export function hasOwn(object: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}
