const REMOVED = /<metadata[\s\S]*?<\/metadata>|<!--[\s\S]*?-->|<style[\s\S]*?<\/style>/gi;

/**
 * What `createNodeFromSvg` should not see: the metadata block and comments the
 * renderer writes, and the style block it emits for animations. The avatars
 * are rendered static, so no animation is lost.
 */
export function cleanSvg(svg: string): string {
  let result = svg;
  let before: string;

  // Repeated, because cutting a block out can join the text around it to
  // another one.
  do {
    before = result;
    result = before.replace(REMOVED, '');
  } while (result !== before);

  return result;
}
