// Makes lib/api/clinic from the Swagger of the backend.
//   npm run api              reads the running backend, saves its Swagger and makes the client
//   npm run api -- --saved   makes the client again from the saved Swagger
//   npm run api:check        fails when the client does not match the saved Swagger, for CI
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const SPEC = "lib/api/clinic.swagger.json"
const CLIENT = "lib/api/clinic"
const [mode] = process.argv.slice(2)

const stop = (message) => {
  throw new Error(message)
}
process.on("uncaughtException", (e) => {
  console.error(e.message)
  process.exitCode = 1
})

async function readBackend() {
  const server = process.env.NEXT_PUBLIC_API_URL ?? stop("Set NEXT_PUBLIC_API_URL in .env.local, see .env.example")
  const address = new URL("/swagger/clinic.json", server).href
  const answer = await fetch(address).catch(() => stop(`No answer from ${address}. Start the backend first, or use: npm run api -- --saved`))
  if (!answer.ok) stop(`${address} answered ${answer.status}. Is Swagger__Show on?`)
  // The address of the server is a setting of the web, not a part of the client.
  const spec = await answer.json()
  delete spec.servers
  return JSON.stringify(spec, null, 2) + "\n"
}

function generate(spec, to) {
  const input = join(to, "clinic.json")
  writeFileSync(input, spec)
  const { status } = spawnSync(
    process.execPath,
    [
      "node_modules/@openapitools/openapi-generator-cli/main.js", "generate",
      "-g", "typescript-fetch", "-i", input, "-o", join(to, "client"),
      "--remove-operation-id-prefix",
      "--global-property", "apis,models,supportingFiles,apiDocs=false,modelDocs=false,apiTests=false,modelTests=false",
      "--additional-properties", "useSingleRequestParameter=true,prefixParameterInterfaces=true,supportsES6=true",
    ],
    { stdio: ["ignore", "ignore", "inherit"] }
  )
  if (status !== 0) stop("The client was not made; the old one is unchanged. Is Java 11 or newer installed?")
  for (const extra of [".openapi-generator", ".openapi-generator-ignore", "docs"]) rmSync(join(to, "client", extra), { recursive: true, force: true })
  return join(to, "client")
}

const files = (folder) =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice(folder.length)).sort()
    : []
const same = (a, b) => files(a).join() === files(b).join() && files(a).every((f) => readFileSync(a + f, "utf8") === readFileSync(b + f, "utf8"))

const spec = mode ? readFileSync(SPEC, "utf8") : await readBackend()
// Next to the client, so that the last step is only a rename.
const temp = mkdtempSync("lib/api/.new-")
try {
  const made = generate(spec, temp)
  if (mode === "--check") {
    if (!same(made, CLIENT)) stop("lib/api/clinic is old. Run: npm run api -- --saved")
  } else {
    rmSync(CLIENT, { recursive: true, force: true })
    renameSync(made, CLIENT)
    writeFileSync(SPEC, spec)
    console.log(`Made ${files(CLIENT).length} files in ${CLIENT}`)
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}
