// The download buttons on the welcome screen of both pages. To release a platform, put the https address of its installer
// below and run: node downloads.mjs
// An empty address shows the platform as coming soon, without a link.
import { readFileSync, writeFileSync } from "node:fs";

const addresses = {
  windows: "https://github.com/Areel-Fishball/fishball-desktop/releases/download/v1.5.0/Fishball-Desktop-1.5.0-test-setup.exe",
  macos: "https://github.com/Areel-Fishball/fishball-desktop/releases/download/v1.5.0/Fishball-Desktop-1.5.0-mac-arm64.dmg",
  linux: "https://github.com/Areel-Fishball/fishball-desktop/releases/download/v1.5.0/Fishball-Desktop-1.5.0-amd64.deb"
};
// Once released, these say "Test version" instead of "Download".
const testing = ["windows"];

const platforms = {
  windows: ["Windows", "M4 4h16v16H4zM12 4v16M4 12h16"],
  macos: ["macOS", "M9 9h6v6H9zM9 9V6.5A2.5 2.5 0 1 0 6.5 9H9m6 0h2.5A2.5 2.5 0 1 0 15 6.5V9m0 6v2.5a2.5 2.5 0 1 0 2.5-2.5H15m-6 0H6.5A2.5 2.5 0 1 0 9 17.5V15"],
  linux: ["Linux", "M3 4h18v16H3zM7 9l3 3-3 3m6 0h4"]
};
const words = { en: { soon: "Coming soon", ready: "Download", test: "Test version" }, zh: { soon: "即将推出", ready: "下载", test: "测试版" } };
const [start, end] = ["<!-- downloads -->", "<!-- /downloads -->"];

for (const [lang, { soon, ready, test }] of Object.entries(words)) {
  const path = new URL(`../${lang}/index.html`, import.meta.url), html = readFileSync(path, "utf8");
  if (!html.includes(start) || !html.includes(end)) throw Error(`${lang}: no place for the buttons`);
  const buttons = Object.entries(platforms).map(([key, [name, icon]]) => {
    const address = addresses[key], tag = address ? "a" : "span";
    if (address && !/^https:\/\/[^\s"<>&]+$/.test(address)) throw Error(`${key}: not a plain https address`);
    return `          <${tag} class="platform"${address ? ` href="${address}"` : ""}><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg><b>${name}</b> <small>${!address ? soon : testing.includes(key) ? test : ready}</small></${tag}>`;
  });
  writeFileSync(path, [html.slice(0, html.indexOf(start) + start.length), ...buttons, "          " + html.slice(html.indexOf(end))].join("\n"));
}
console.log(Object.entries(addresses).map(([key, address]) => `${key}: ${address || "coming soon"}`).join("\n"));
