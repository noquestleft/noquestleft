import fs from "node:fs";
process.chdir(import.meta.dirname);
const output = "dist";
if (fs.existsSync(output)) {
  if (
    fs.lstatSync(output).isSymbolicLink() ||
    !fs.existsSync("dist/.nql-build")
  )
    throw Error("Refusing to replace an unknown output directory");
  fs.rmSync(output, { recursive: true });
}
fs.mkdirSync(output);
fs.writeFileSync("dist/.nql-build", "");
for (const name of [
  "index.html",
  "logo.svg",
  "share.png",
  "site.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "style.css",
  "app.js",
  "guide.js",
  "account.js",
  "navigation.js",
  "map.svg",
  "coast.svg",
  "keep.svg",
  "demo.json",
  "vale.json",
  "leonida.json",
  "locales.json",
  "core.js",
  "llms.txt",
  "LICENSE",
]) {
  const source = ["core.js", "llms.txt", "LICENSE"].includes(name)
    ? name
    : "web/" + name;
  if (!fs.lstatSync(source).isFile() || fs.lstatSync("web").isSymbolicLink())
    throw Error(source);
  fs.copyFileSync(source, "dist/" + name);
}
fs.writeFileSync("dist/games.json", "[]");
