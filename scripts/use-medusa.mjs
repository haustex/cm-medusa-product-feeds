// Installs another Medusa release over the lockfile's, without saving it, for
// the CI matrix (and to reproduce a matrix leg locally):
//
//   node scripts/use-medusa.mjs 2.22.2
//   npm ci          # back to the lockfile's versions (2.19.0)
import { spawnSync } from "node:child_process"

const version = process.argv[2]
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) {
  console.error("Usage: node scripts/use-medusa.mjs <x.y.z>")
  process.exit(1)
}

const PACKAGES = ["cli", "eslint-plugin", "framework", "medusa", "test-utils"]
const specs = PACKAGES.map((name) => `@medusajs/${name}@${version}`)
console.log(`> npm install --no-save ${specs.join(" ")}`)
const result = spawnSync("npm", ["install", "--no-save", "--no-audit", "--no-fund", ...specs], { stdio: "inherit" })
process.exit(result.status ?? 1)
