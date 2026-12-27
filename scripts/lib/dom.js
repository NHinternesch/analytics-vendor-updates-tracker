import { parseDocument, DomUtils } from 'htmlparser2';

export const { textContent } = DomUtils;

export const parseHtml = (html) => parseDocument(html);
export const parseXml = (xml) => parseDocument(xml, { xmlMode: true });

/** All descendants with the given tag name, in document order. */
export const findAll = (root, tag) => DomUtils.getElementsByTagName(tag, root, true);

/** Text of the first descendant with the given tag name, or ''. */
export const textOf = (root, tag) => findAll(root, tag).slice(0, 1).map(textContent).join('');

/** Siblings after `element` with one of `tags`, up to the first of `stopTags`. */
export function following(element, tags, stopTags) {
  const found = [];
  let node = DomUtils.nextElementSibling(element);

  while (node && !stopTags.includes(node.name)) {
    if (tags.includes(node.name)) found.push(node);
    node = DomUtils.nextElementSibling(node);
  }

  return found;
}
