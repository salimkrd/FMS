import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const root = process.cwd();
const standaloneRoot = join(root, ".next", "standalone");
const standaloneServer = join(standaloneRoot, "server.js");

if (!existsSync(standaloneServer)) {
  throw new Error(
    'Next.js standalone server was not generated. Check the "output: standalone" setting and the build output.'
  );
}

function copyIfPresent(sourcePath, destinationPath) {
  const source = join(root, sourcePath);
  if (!existsSync(source)) return;

  const destination = join(root, destinationPath);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination, { recursive: true, force: true });
}

copyIfPresent("public", ".next/standalone/public");
copyIfPresent(".next/static", ".next/standalone/.next/static");

console.log("[standalone] Copied public assets and Next.js static assets.");
