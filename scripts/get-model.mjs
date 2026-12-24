// Downloads the model that cuts a product out of its photo. Runs before every build.
// Silueta, from the U-2-Net family (Apache 2.0). The checksum makes sure it is the file we tested.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const url = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/silueta.onnx";
const sha256 = "75da6c8d2f8096ec743d071951be73b4a8bc7b3e51d9a6625d63644f90ffeedb";
const file = new URL("../models/silueta.onnx", import.meta.url);
const matches = (bytes) => createHash("sha256").update(bytes).digest("hex") === sha256;

const have = await readFile(file).catch(() => null);
if (!have || !matches(have)) {
  let bytes;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      bytes = Buffer.from(await response.arrayBuffer());
      break;
    } catch (error) {
      if (attempt === 4) throw new Error(`Could not download the photo studio model from ${url}`, { cause: error });
      await new Promise((done) => setTimeout(done, attempt * 2000));
    }
  }
  if (!matches(bytes)) throw new Error("The photo studio model does not match its checksum. Nothing was saved.");
  await mkdir(new URL(".", file), { recursive: true });
  await writeFile(file, bytes);
  console.log("Downloaded the photo studio model.");
}
