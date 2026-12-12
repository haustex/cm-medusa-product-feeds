// `npm pack --dry-run` must be clean: what the package needs is in it, nothing
// else is (tests, CI, secrets, notes). Run after `npm run build`.
//
//   node scripts/check-pack.mjs
import { execFileSync } from "node:child_process"

const [pack] = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { encoding: "utf8" }))
const paths = pack.files.map((file) => file.path)
const problems = []

const REQUIRED = [
  "package.json",
  "README.md",
  "LICENSE",
  "CHANGELOG.md",
  "SECURITY.md",
  ".medusa/server/src/api/feeds/[file]/route.js",
  ".medusa/server/src/core/index.js",
  ".medusa/server/src/core/map.js",
  ".medusa/server/src/formats/index.js",
  ".medusa/server/src/formats/google.js",
  ".medusa/server/src/formats/meta.js",
  ".medusa/server/src/formats/csv.js",
  ".medusa/server/src/feeds.js",
  ".medusa/server/src/lib/build.js",
  ".medusa/server/src/lib/catalog.js",
  ".medusa/server/src/lib/options.js",
]
for (const required of REQUIRED) {
  if (!paths.includes(required)) problems.push(`missing ${required}`)
}

const FORBIDDEN = [
  [/(^|\/)__tests__\//, "tests"],
  [/\.spec\.[jt]sx?$/, "tests"],
  [/^integration-tests\//, "the test app"],
  [/^\.github\//, "CI"],
  [/^scripts\//, "repo scripts"],
  [/^docs\//, "docs"],
  [/(^|\/)\.env(\.|$)/, "an env file"],
  [/(^|\/)CLAUDE\.md$/, "working notes"],
  [/(^|\/)node_modules\//, "node_modules"],
  [/^src\//, "plugin sources (the build is shipped)"],
  [/^\.medusa\/server\/src\/admin\//, "an admin bundle (the plugin has no Admin UI)"],
  [/tsconfig\.json$/, "a tsconfig"],
  [/\.(dump|sql|tgz)$/, "a data file"],
]
for (const path of paths) {
  for (const [pattern, what] of FORBIDDEN) {
    if (pattern.test(path)) problems.push(`${path}: ${what}`)
  }
}

console.log(`${pack.name}@${pack.version}: ${pack.files.length} files, ${(pack.size / 1024).toFixed(0)} kB packed, ${(pack.unpackedSize / 1024).toFixed(0)} kB unpacked`)
if (problems.length) {
  console.error(problems.map((p) => `  ${p}`).join("\n"))
  console.error(`npm pack: ${problems.length} problem(s)`)
  process.exit(1)
}
console.log("npm pack: clean")
