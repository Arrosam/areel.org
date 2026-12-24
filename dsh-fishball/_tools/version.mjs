// Browsers and the servers in front of GitHub Pages keep a file for ten minutes, and those servers ignore everything after
// a "?". Under an old name, a new page could therefore get an old script. So the name of every asset contains a hash of its
// content, and a changed asset is a new file.
//   node version.mjs                     after any change under assets/: renames what changed and updates the links to it
//   node version.mjs --check             only reports
//   node version.mjs --keep origin/main  before publishing: pages of the version now online are still in caches, so what
//                                        they link to stays for one more version; anything older is removed
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { files, hashed, isText, linked, onDisk, pages, plain, relink, root } from "./assets.mjs";

const checking = process.argv.includes("--check"), keep = process.argv[process.argv.indexOf("--keep") + 1];
const at = path => new URL(path, root);
files();  // stops here if there is a file it could not keep track of
const names = new Map(), changes = [];  // { from, to, content }; written only once everything has worked out
// The new name of an asset. What it links to comes first, since that is part of its content.
function name(asset) {
  if (names.has(asset)) return names.get(asset);
  const file = onDisk(asset) ? asset : plain(asset), before = onDisk(file);
  if (!before) throw Error(`${asset} does not exist`);
  const content = isText(file) ? Buffer.from(relink(before.toString(), file, name)) : before;
  const next = hashed(file, content);
  names.set(asset, next);
  if (next !== file || !content.equals(before)) changes.push({ from: file, to: next, content });
  return next;
}
for (const page of pages) {
  const before = onDisk(page), content = Buffer.from(relink(before.toString(), page, name));
  if (!content.equals(before)) changes.push({ from: page, to: page, content });
}
if (!checking) for (const { from, to, content } of changes) {
  writeFileSync(at(to), content);
  if (from !== to) rmSync(at(from), { force: true });
}
console.log(changes.map(({ from, to }) => from === to ? from : `${from} → ${to}`).join("\n") || "up to date");
if (checking && changes.length) process.exitCode = 1;

if (!checking && process.argv.includes("--keep")) {
  const online = path => {
    try { return execFileSync("git", ["show", `${keep}:./${path}`], { cwd: root, stdio: ["ignore", "pipe", "ignore"] }); } catch { return null; }
  };
  if (!online(pages[0])) throw Error(`no pages in ${keep}`);
  const mine = linked(onDisk), theirs = linked(online);
  for (const asset of theirs) if (!mine.has(asset) && online(asset)) { writeFileSync(at(asset), online(asset)); console.log("kept", asset); }
  for (const asset of files()) if (!mine.has(asset) && !theirs.has(asset)) { rmSync(at(asset)); console.log("removed", asset); }
}
