import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
process.chdir(import.meta.dirname);
const files = [
  "README.md",
  "llms.txt",
  "LICENSE",
  "core.js",
  "storage.mjs",
  "server.mjs",
  "test.mjs",
  "package.json",
  "Dockerfile",
  "compose.yaml",
  ".dockerignore",
  "release.mjs",
  "web/index.html",
  "web/style.css",
  "web/app.js",
  "web/navigation.js",
  "pack-map.mjs",
  "web/map.svg",
  "web/coast.svg",
  "web/keep.svg",
  "web/demo.json",
  "web/vale.json",
  "web/leonida.json",
  "web/logo.svg",
  "web/share.png",
  "web/site.webmanifest",
  "web/icon-180.png",
  "web/icon-192.png",
  "web/icon-512.png",
  "web/locales.json",
  "local.mjs",
  "build.mjs",
  "package-lock.json",
  "AGENTS.md",
  "CONTRIBUTING.md",
  "CODE_OF_CONDUCT.md",
  "SECURITY.md",
  "CHANGELOG.md",
  ".editorconfig",
  ".gitattributes",
  ".prettierignore",
  ".gitignore",
  ".github/workflows/ci.yml",
  ".github/ISSUE_TEMPLATE/bug.md",
  ".github/ISSUE_TEMPLATE/feature.md",
  ".github/PULL_REQUEST_TEMPLATE.md",
];
for (const file of [...files, "web"])
  if (fs.lstatSync(file).isSymbolicLink()) throw Error(file);
execFileSync(process.execPath, ["--test", "test.mjs"], { stdio: "inherit" });
const temp = "noquestleft-" + randomUUID() + ".zip";
execFileSync("zip", ["-Xq", temp, ...files]);
fs.renameSync(temp, "noquestleft.zip");
