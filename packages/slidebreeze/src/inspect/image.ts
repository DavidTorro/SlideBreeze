import {
  constants,
  copyFileSync,
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, relative, resolve, sep } from "node:path";
import sharp from "sharp";
import { isMap, parseDocument } from "yaml";
import { loadPresentation } from "../build/project.ts";
import { IMAGE_PATH, parseTextYaml } from "../build/yaml-module.ts";
import { CliError } from "../cli/errors.ts";

export interface ImageTarget {
  readonly image: string;
  readonly yaml?: string;
  readonly key: string;
}

/** Read with the shared YAML validator, then retain nodes/comments for surgical edits. */
export function imageDocument(file: string) {
  const source = readFileSync(file, "utf8");
  parseTextYaml(source, file);
  return parseDocument(source);
}

export function imageKey(value: unknown = "image"): string {
  const key = String(value);
  if (!key.trim()) throw new CliError("--key must not be empty.");
  return key;
}

export function slideYaml(root: string, id: string): string {
  const slide = loadPresentation(root).slides.find((slide) => slide.id === id);
  if (!slide) throw new CliError(`There is no slide \`${id}\` in presentation.json.`);
  return resolve(root, slide.dir, "text.yaml");
}

/** Explicit image input is checked before it is ever copied or served. */
export async function imageSize(image: string): Promise<{ width: number; height: number }> {
  if (!IMAGE_PATH.test(image) || !existsSync(image) || !statSync(image).isFile()) {
    throw new CliError(`Image not found or unsupported: \`${image}\`.`);
  }
  const { width, height } = await sharp(image).metadata();
  if (!width || !height) throw new CliError(`Cannot read image dimensions: \`${image}\`.`);
  return { width, height };
}

/** A slide image must stay in its slide folder, including after resolving symlinks. */
function localImage(yaml: string, file: string): string {
  const folder = realpathSync(dirname(yaml));
  const image = resolve(folder, file);
  const rel = relative(folder, existsSync(image) ? realpathSync(image) : image);
  if (!rel || rel.split(sep)[0] === ".." || resolve(folder, rel) !== image) {
    throw new CliError("The image file must be inside the slide folder.");
  }
  return image;
}

export function slideImage(root: string, id: string, key: string): ImageTarget {
  const yaml = slideYaml(root, id);
  const doc = imageDocument(yaml);
  const entry = doc.get(key, true);
  const file = isMap(entry) ? entry.get("file") : undefined;
  if (typeof file !== "string") {
    throw new CliError(`Key \`${key}\` must contain { file: <image-path> } in text.yaml.`);
  }
  return { image: localImage(yaml, file), yaml, key };
}

/** Copies without clobbering and registers the file using the same Document edit path as inspect. */
export async function addImage(
  root: string,
  id: string,
  input: string,
  key: string,
): Promise<string> {
  const yaml = slideYaml(root, id);
  const doc = imageDocument(yaml);
  if (doc.has(key)) {
    throw new CliError(`Key \`${key}\` already exists in text.yaml; choose another --key.`);
  }
  await imageSize(input);
  const name = basename(input);
  const destination = resolve(dirname(yaml), name);
  if (existsSync(destination)) {
    throw new CliError(`Image \`${name}\` already exists in the slide folder.`);
  }
  doc.set(key, { file: name });
  const output = doc.toString();
  copyFileSync(input, destination, constants.COPYFILE_EXCL);
  writeFileSync(yaml, output);
  return name;
}
