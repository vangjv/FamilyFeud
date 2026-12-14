/**
 * Repairs hexadecimal character references that lost their `#`
 * (for example `&x22;` instead of `&#x22;`), which the browser would otherwise
 * leave as literal text.
 */
export function repairMalformedEntities(text: string): string {
  return text.replace(/&x([0-9a-fA-F]{2,6});/g, '&#x$1;');
}

/**
 * Decodes HTML entities in text using the browser's parser.
 * Handles entities like &#x22; ("), &amp; (&), &lt; (<), &gt; (>), and the malformed
 * `&x22;` form found in some question packs.
 *
 * @param text Text containing HTML entities
 * @returns Decoded text with entities converted to their character representations
 */
export function decodeHTMLEntities(text: string): string {
  if (!text || !text.includes('&')) {
    return text;
  }

  // A textarea's value is the decoded text and never executes markup.
  const textarea = document.createElement('textarea');
  textarea.innerHTML = repairMalformedEntities(text);
  return textarea.value;
}
