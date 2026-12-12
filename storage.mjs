import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export function checkpoint(file, value) {
  const folder = path.dirname(file);
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const temp = file + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(temp, JSON.stringify(value), { mode: 0o600, flag: "wx" });
    if (fs.existsSync(file)) {
      const backups = path.join(folder, "backups", path.basename(file));
      fs.mkdirSync(backups, { recursive: true, mode: 0o700 });
      fs.copyFileSync(
        file,
        path.join(backups, Date.now() + "-" + randomUUID() + ".json"),
      );
      for (const old of fs
        .readdirSync(backups)
        .filter((f) => f.endsWith(".json"))
        .sort()
        .slice(0, -12))
        fs.unlinkSync(path.join(backups, old));
    }
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}
