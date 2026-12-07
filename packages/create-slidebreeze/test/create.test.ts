import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { type CreateIo, runCreate, titleFromName } from "../src/main.ts";

const BIN = fileURLToPath(new URL("../src/bin.ts", import.meta.url));
const FIXTURE = fileURLToPath(new URL("./fixtures/template", import.meta.url));

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A new empty folder outside the repository. */
function tempFolder(prefix: string): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), `create-slidebreeze-${prefix}-`)));
  folders.push(folder);
  return folder;
}

/** A copy of the fixture template with the files a used template has (installed, validated). */
function usedTemplate(): string {
  const template = tempFolder("template");
  cpSync(FIXTURE, template, { recursive: true });
  for (const junk of ["node_modules/slidebreeze", ".slidebreeze/types", "output"]) {
    mkdirSync(join(template, junk), { recursive: true });
    writeFileSync(join(template, junk, "file.txt"), "generated");
  }
  return template;
}

interface FakeIo extends CreateIo {
  readonly out: () => string;
  readonly err: () => string;
  readonly questions: string[];
}

function fakeIo(cwd: string, answer?: string): FakeIo {
  let out = "";
  let err = "";
  const questions: string[] = [];
  return {
    cwd,
    templateDir: usedTemplate(),
    dependency: "link:/somewhere/packages/slidebreeze",
    write: (text) => {
      out += text;
    },
    writeError: (text) => {
      err += text;
    },
    ask:
      answer === undefined
        ? undefined
        : async (question) => {
            questions.push(question);
            return answer;
          },
    out: () => out,
    err: () => err,
    questions,
  };
}

const read = (path: string) => readFileSync(path, "utf8");
const filesOf = (root: string): string[] =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .map((path) => path.replaceAll("\\", "/"))
    .sort();

describe("create-slidebreeze <name>", () => {
  it("copies the template into the folder, without generated files", async () => {
    const cwd = tempFolder("cwd");
    const io = fakeIo(cwd);
    expect(await runCreate(["my-deck"], io)).toBe(0);
    expect(io.err()).toBe("");
    expect(filesOf(join(cwd, "my-deck"))).toEqual([
      ".gitignore",
      "AGENTS.md",
      "package.json",
      "presentation.json",
      "slides",
      "slides/01-intro",
      "slides/01-intro/slide.tsx",
      "slides/01-intro/text.yaml",
    ]);
  });

  it("puts the name in the id, a title made from it and the lang in the files", async () => {
    const cwd = tempFolder("cwd");
    const io = fakeIo(cwd);
    expect(await runCreate(["q3_sales-review", "--lang", "es-ES"], io)).toBe(0);
    const root = join(cwd, "q3_sales-review");
    const manifest = JSON.parse(read(join(root, "presentation.json")));
    expect(manifest).toMatchObject({
      id: "q3_sales-review",
      title: "Q3 Sales Review",
      lang: "es-ES",
    });
    expect(manifest.slides).toEqual([{ id: "intro", dir: "slides/01-intro" }]);
    expect(read(join(root, "slides/01-intro/text.yaml"))).toMatch(/^title: Q3 Sales Review$/m);
    const pkg = JSON.parse(read(join(root, "package.json")));
    expect(pkg.name).toBe("q3_sales-review");
    expect(pkg.dependencies.slidebreeze).toBe("link:/somewhere/packages/slidebreeze");
  });

  it("keeps the template's lang (en) without --lang", async () => {
    const cwd = tempFolder("cwd");
    await runCreate(["talk"], fakeIo(cwd));
    expect(JSON.parse(read(join(cwd, "talk/presentation.json"))).lang).toBe("en");
  });

  it("prints the next steps and installs nothing", async () => {
    const cwd = tempFolder("cwd");
    const io = fakeIo(cwd);
    await runCreate(["my-deck"], io);
    expect(io.out()).toContain("cd my-deck");
    expect(io.out()).toContain("pnpm install");
    expect(io.out()).toContain("pnpm dev");
    expect(existsSync(join(cwd, "my-deck/node_modules"))).toBe(false);
  });

  it("accepts an existing empty folder", async () => {
    const cwd = tempFolder("cwd");
    mkdirSync(join(cwd, "empty"));
    expect(await runCreate(["empty"], fakeIo(cwd))).toBe(0);
    expect(existsSync(join(cwd, "empty/presentation.json"))).toBe(true);
  });

  it("refuses a folder that is not empty and writes nothing", async () => {
    const cwd = tempFolder("cwd");
    mkdirSync(join(cwd, "taken"));
    writeFileSync(join(cwd, "taken/notes.txt"), "mine");
    const io = fakeIo(cwd);
    expect(await runCreate(["taken"], io)).toBe(1);
    expect(io.err()).toMatch(/^Error: The folder `taken` already exists and is not empty\./);
    expect(readdirSync(join(cwd, "taken"))).toEqual(["notes.txt"]);
  });

  it.each([["my talk"], ["_talk"], ["talk!"], ["../talk"], ["mi-presentación"]])(
    "refuses the name %j and writes nothing",
    async (name) => {
      const cwd = tempFolder("cwd");
      const io = fakeIo(cwd);
      expect(await runCreate([name], io)).toBe(1);
      expect(io.err()).toContain("letters, digits, `-` and `_`");
      expect(readdirSync(cwd)).toEqual([]);
    },
  );

  it("refuses a lang that is not a language tag", async () => {
    const cwd = tempFolder("cwd");
    const io = fakeIo(cwd);
    expect(await runCreate(["talk", "--lang", "spanish!"], io)).toBe(1);
    expect(io.err()).toContain('a language tag like "en" or "es-ES"');
    expect(readdirSync(cwd)).toEqual([]);
  });

  it("refuses two names and unknown options", async () => {
    const cwd = tempFolder("cwd");
    const two = fakeIo(cwd);
    expect(await runCreate(["one", "two"], two)).toBe(1);
    expect(two.err()).toContain("one name");
    const unknown = fakeIo(cwd);
    expect(await runCreate(["talk", "--colour", "red"], unknown)).toBe(1);
    expect(unknown.err()).toContain("--colour");
    expect(readdirSync(cwd)).toEqual([]);
  });

  it("asks for the name once when there is a terminal", async () => {
    const cwd = tempFolder("cwd");
    const io = fakeIo(cwd, "  asked-talk ");
    expect(await runCreate([], io)).toBe(0);
    expect(io.questions).toHaveLength(1);
    expect(existsSync(join(cwd, "asked-talk/presentation.json"))).toBe(true);
  });

  it("refuses an empty answer", async () => {
    const cwd = tempFolder("cwd");
    const io = fakeIo(cwd, "");
    expect(await runCreate([], io)).toBe(1);
    expect(io.err()).toContain("pnpm create slidebreeze my-talk");
    expect(readdirSync(cwd)).toEqual([]);
  });

  it("asks for the name in the error when there is no terminal (an AI agent)", async () => {
    const cwd = tempFolder("cwd");
    const io = fakeIo(cwd);
    expect(await runCreate([], io)).toBe(1);
    expect(io.err()).toContain("pnpm create slidebreeze my-talk");
  });

  it("prints help", async () => {
    const io = fakeIo(tempFolder("cwd"));
    expect(await runCreate(["--help"], io)).toBe(0);
    expect(io.out()).toContain("--lang <tag>");
  });
});

describe("titleFromName", () => {
  it.each([
    ["my-talk", "My Talk"],
    ["q3_sales-review", "Q3 Sales Review"],
    ["talk", "Talk"],
    ["2026-plan", "2026 Plan"],
  ])("%s → %s", (name, title) => {
    expect(titleFromName(name)).toBe(title);
  });
});

describe("the create-slidebreeze command", () => {
  it("without a terminal and without a name, fails and asks for the name", () => {
    const cwd = tempFolder("cwd");
    const result = spawnSync(process.execPath, [BIN], { cwd, encoding: "utf8", stdio: "pipe" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("pnpm create slidebreeze my-talk");
    expect(readdirSync(cwd)).toEqual([]);
  });
});
