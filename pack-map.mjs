// Pack a user-supplied tiles directory for private, offline use.
import fs from "node:fs";
import path from "node:path";
const [, , game, root, output] = process.argv;
if (!["vale", "leonida"].includes(game) || !root || !output)
  throw Error(
    "Usage: node pack-map.mjs vale|leonida TILE_FOLDER OUTPUT.nqlmap",
  );
const dw = game === "vale";
const pattern = dw
  ? /^([0-5])\/(\d+)\/(\d+)\.webp$/
  : /^([0-6])\/\1,(\d+),(\d+)\.jpg$/;
const index = [],
  files = [];
for (const name of fs.readdirSync(root, { recursive: true })) {
  const match = pattern.exec(name.split(path.sep).join("/"));
  if (!match) continue;
  const [, z, a, b] = match.map(Number);
  const file = path.join(root, name),
    stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.size > 2000000 || !stat.size) throw Error(name);
  index.push([z, dw ? a : b, dw ? b : a, stat.size]);
  files.push(file);
}
if (!files.length) throw Error("No matching tiles");
const header = Buffer.from(JSON.stringify({ format: "nqlmap1", game, index }));
const prefix = Buffer.alloc(4);
prefix.writeUInt32LE(header.length);
const fd = fs.openSync(output, "wx", 0o600);
try {
  for (const data of [prefix, header]) fs.writeFileSync(fd, data);
  for (const file of files) fs.writeFileSync(fd, fs.readFileSync(file));
} finally {
  fs.closeSync(fd);
}
console.log(game, files.length, "tiles");
