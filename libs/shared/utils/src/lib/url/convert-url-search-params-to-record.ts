/**
 * Converts a URLSearchParams object into a plain JavaScript object (Record<string, string>).
 * This is useful for easily accessing query parameters as key-value pairs.
 *
 * @param searchParams - The URLSearchParams instance to convert.
 * @returns A Record<string, string> containing the key-value pairs from the URLSearchParams.
 */
export function convertUrlSearchParamsToRecord(
  searchParams: URLSearchParams
): Record<string, string> {
  const params: Record<string, string> = {};

  searchParams.forEach((value, key) => {
    params[key] = value;
  });

  return params;
}
