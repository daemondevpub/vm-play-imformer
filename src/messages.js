import { formatIstTime } from './time.js';

/**
 * Meta rejects template parameters containing newlines, tabs, runs of four or
 * more spaces, or the characters # $ %. Keep values short so the rendered body
 * stays inside the 1024 character template limit.
 */
const MAX_PARAM_LENGTH = 60;

export function sanitizeParam(value) {
  if (value === null || value === undefined) return '-';

  let text = String(value)
    .replace(/[#$%]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length > MAX_PARAM_LENGTH) {
    text = `${text.slice(0, MAX_PARAM_LENGTH - 3).trimEnd()}...`;
  }

  // Meta also rejects empty parameter values.
  return text || '-';
}

/**
 * Builds the template name and ordered parameters for one event.
 *
 * Parameter order matches both approved templates, and must stay ascending in
 * the template body because Meta validates that variables are sequential:
 *
 *   1 developer, 2 count before, 3 count after, 4 app name, 5 package name,
 *   6 package name again, 7 IST time.
 *
 * Six repeats the package because the template completes a store URL with it:
 *   https://play.google.com/store/apps/details?id={{6}}
 * Only the package travels as a parameter; the fixed prefix lives in the
 * template. A whole URL would exceed MAX_PARAM_LENGTH and be truncated, which
 * would quietly produce a broken link.
 */
export function buildMessage({ event, now, templateAdded, templateRemoved }) {
  const templateName = event.type === 'added' ? templateAdded : templateRemoved;

  return {
    templateName,
    params: [
      sanitizeParam(event.developer),
      sanitizeParam(event.countBefore),
      sanitizeParam(event.countAfter),
      sanitizeParam(event.appName || event.packageName),
      sanitizeParam(event.packageName),
      sanitizeParam(event.packageName),
      sanitizeParam(formatIstTime(now)),
    ],
  };
}
