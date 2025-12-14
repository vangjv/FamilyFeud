/**
 * Decodes HTML entities in text using DOMParser
 * Handles entities like &#x22; ("), &amp; (&), &lt; (<), &gt; (>), etc.
 *
 * @param text Text containing HTML entities
 * @returns Decoded text with entities converted to their character representations
 */
export function decodeHTMLEntities(text: string): string {
  if (!text) {
    return text;
  }

  // Create a temporary element to use browser's built-in entity decoding
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  return textarea.value;
}
