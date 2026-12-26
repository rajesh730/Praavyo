// Reading a drawn screen the way a person does: its words, buttons and links.
import { renderToStaticMarkup } from "react-dom/server";

export const en = (text) => text;
/** A text without its Nepali would show English to a school that chose Nepali. */
export const ne = (text, nepali) => {
  if (!nepali) throw new Error(`No Nepali for "${text}"`);
  return nepali;
};

const plain = (html) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
/** A place where a long word may break is not a space. */
export const words = (html) => plain(html).replace(/<script\b.*?<\/script>/gs, " ").replace(/<wbr\/?>/g, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
export const draw = (element) => plain(renderToStaticMarkup(element));

const pressable = (html) => [...html.matchAll(/<(button|a)\b([^>]*)>(.*?)<\/\1>/gs)].map(([, tag, attributes, inner]) => ({
  tag, text: words(inner), href: /\shref="([^"]*)"/.exec(attributes)?.[1], disabled: /\sdisabled/.test(attributes), pressed: /aria-pressed="true"/.test(attributes),
}));
/** Buttons and links, in the order they stand. */
export const actions = (html) => pressable(html).map(({ text }) => text);
export const buttonOf = (html, name) => pressable(html).find(({ tag, text }) => tag === "button" && text === name);
export const linkTo = (html, name) => pressable(html).find(({ tag, text }) => tag === "a" && text === name)?.href;
