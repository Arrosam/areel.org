// Assets are named after their content: name.1a2b3c4d.ext. This finds them by following the links, from the pages on.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";

export const root = new URL("../", import.meta.url);
export const pages = ["index.html", "en/index.html", "zh/index.html"];
export const published = "https://www.areel.org/dsh-fishball/";
export const hashed = (name, content) => name.replace(/(\.[0-9a-f]{8})?(\.\w+)$/, (_, old, ext) =>
  `.${createHash("sha256").update(content).digest("hex").slice(0, 8)}${ext}`);
export const plain = name => name.replace(/\.[0-9a-f]{8}(\.\w+)$/, "$1");
export const isText = name => /\.(html|css|js)$/.test(name);
export const onDisk = path => existsSync(new URL(path, root)) ? readFileSync(new URL(path, root)) : null;

// Every file under assets/, except hidden ones such as .DS_Store. A type missing here would never be found in a link, and a
// file nothing links to is removed one day. So it is an error.
const types = ["css", "js", "svg", "png", "webp", "bin"];
export function files() {
  const found = readdirSync(new URL("assets/", root), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && !entry.name.startsWith("."))
    .map(entry => `${entry.parentPath}/${entry.name}`.replace(/\/+/g, "/").split("/dsh-fishball/").pop());
  const unknown = found.filter(file => !types.includes(posix.extname(file).slice(1)));
  if (unknown.length) throw Error(`unknown type, add it to assets.mjs first: ${unknown.join(", ")}`);
  return found;
}

// A quoted or url() path that ends in the name of a file.
const link = new RegExp(`(["'(])((?:${published.replaceAll(".", "\\.")})?[\\w./-]+\\.(?:${types.join("|")}))(?:\\?v=\\w+)?(?=["')])`, "g");
// Calls change(asset) for every link in `text` and puts in what it returns. Paths are given from the root of the site.
export function relink(text, file, change) {
  // Scripts name their images from the page that loads them, one folder below the root.
  const folder = file.endsWith(".js") ? "en" : posix.dirname(file);
  return text.replace(link, (whole, quote, path) => {
    const full = path.startsWith(published), target = full ? path.slice(published.length) : posix.normalize(posix.join(folder, path));
    // Everything else, such as the favicon, keeps its name for good.
    if (!target.startsWith("assets/")) return whole;
    const next = change(target);
    return quote + (full ? published : path.slice(0, path.lastIndexOf("/") + 1)) + (full ? next : posix.basename(next));
  });
}
// Every asset the pages lead to. `read` returns the content of a path, or null.
export function linked(read) {
  const found = new Set(), queue = [...pages];
  for (const file of queue) {
    const content = isText(file) && read(file);
    if (content) relink(content.toString(), file, asset => {
      if (!found.has(asset)) { found.add(asset); queue.push(asset); }
      return asset;
    });
  }
  return found;
}
// Where the asset with this plain name is now, or where it belongs if it is new.
export const current = name => [...linked(onDisk)].find(asset => plain(asset) === name) ?? name;
