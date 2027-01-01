import DOMPurify from "dompurify";
import { marked } from "marked";
import type { ModDetails } from "./api";

/** Nexus Mods descriptions: BBCode mixed with <br />. Whatever it makes is sanitized after. */
function bbcode(text: string): string {
  return text
    .replace(/\[img[^\]]*\]\s*(.*?)\s*\[\/img\]/gis, '<img src="$1">')
    .replace(/\[url\]\s*(.*?)\s*\[\/url\]/gis, '<a href="$1">$1</a>')
    .replace(/\[url=["']?(.*?)["']?\](.*?)\[\/url\]/gis, '<a href="$1">$2</a>')
    .replace(/\[youtube\]\s*([\w-]+)\s*\[\/youtube\]/gi, '<a href="https://www.youtube.com/watch?v=$1">Video on YouTube</a>')
    .replace(/\[(\/?)(b|i|u|s)\]/gi, "<$1$2>")
    .replace(/\[(\/?)heading\]/gi, "<$1h3>")
    .replace(/\[(\/?)(?:quote|spoiler)[^\]]*\]/gi, "<$1blockquote>")
    .replace(/\[(\/?)code\]/gi, "<$1pre>")
    .replace(/\[list[^\]]*\](?:\s|<br\s*\/?>)*/gi, "<ul>")
    .replace(/(?:\s|<br\s*\/?>)*\[\/list\]/gi, "</ul>")
    .replace(/(?:\s|<br\s*\/?>)*\[\*\]/gi, "<li>")
    .replace(/\[\/\*\]/g, "</li>")
    .replace(/\[line\]/gi, "<hr>")
    .replace(/\[\/?(?:size|color|font|center|left|right|justify|indent)(?:=[^\]]*)?\]/gi, "");
}

const purify = DOMPurify(window);
purify.addHook("afterSanitizeAttributes", (el) => {
  // only whole web addresses: a relative one would point into the app
  if (el.tagName === "A" && !/^https?:\/\//i.test(el.getAttribute("href") ?? "")) el.removeAttribute("href");
  if (el.tagName === "IMG") {
    const src = (el.getAttribute("src") ?? "").replace(/^http:/i, "https:");
    if (!/^https:\/\//i.test(src)) return el.remove();
    el.setAttribute("src", src);
    el.setAttribute("loading", "lazy");
  }
});

/** The author's description as HTML that's safe to show: text, links, lists, tables and pictures only. */
export function richText(d: Pick<ModDetails, "description" | "format">): string {
  const html = d.format === "markdown" ? marked.parse(d.description, { async: false }) : d.format === "bbcode" ? bbcode(d.description) : d.description;
  return purify.sanitize(html, {
    ALLOWED_TAGS: "a b blockquote br code del div em h1 h2 h3 h4 h5 h6 hr i img li ol p pre s span strong sub sup table tbody td th thead tr u ul".split(" "),
    ALLOWED_ATTR: ["href", "src", "alt", "title", "width", "height", "colspan", "rowspan", "start"],
  });
}
