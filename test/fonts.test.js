import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import test from "node:test";

const css = await readFile("src/site.css", "utf8");
const parseRanges = (list) =>
  list
    .trim()
    .split(/,\s*/)
    .map((range) =>
      range
        .slice(2)
        .split("-")
        .map((hex) => parseInt(hex, 16)),
    );
const faces = [...css.matchAll(/@font-face \{([^}]+)\}/g)].map(([, body]) => ({
  src: body.match(/url\("([^"]+)"\)/)[1],
  weight: body
    .match(/font-weight: ([^;]+);/)[1]
    .split(" ")
    .map(Number),
  ranges: parseRanges(body.match(/unicode-range:([^;]+);/)[1]),
}));
const leftOut = parseRanges(css.match(/Left to system fonts though DM Sans has them:([^.]+)\./)[1]);
const inRanges = (ranges, codepoint) =>
  ranges.some(([first, last = first]) => codepoint >= first && codepoint <= last);
const rerun = "rerun scripts/subset-fonts.py";

test("the site's characters all come from the preloaded core font files", async () => {
  const files = [
    ...(await readdir("content", { recursive: true })).map((file) => `content/${file}`),
    ...(await readdir("src", { recursive: true })).map((file) => `src/${file}`),
  ];
  const extended = faces.filter(({ src }) => src.includes("-extended."));
  assert.equal(extended.length, 2);
  for (const file of files) {
    if (!(await stat(file)).isFile()) continue;
    for (const character of await readFile(file, "utf8")) {
      const codepoint = character.codePointAt(0);
      const face = extended.find(({ ranges }) => inRanges(ranges, codepoint));
      assert.equal(face, undefined, `${file} uses "${character}" from ${face?.src}; ${rerun}`);
      assert.ok(!inRanges(leftOut, codepoint), `${file} uses "${character}", left out; ${rerun}`);
    }
  }
});

test("every font weight in site.css is inside the subset font's weight range", () => {
  const [min, max = min] = faces.find(({ src }) => src.endsWith("/dm-sans-core.woff2")).weight;
  for (const [, weight] of css.matchAll(/font-weight: (\d+)/g)) {
    assert.ok(min <= weight && weight <= max, `font-weight ${weight}; ${rerun}`);
  }
});

test("every page preloads the core font, and every font file is built", async () => {
  for (const { src } of faces) await stat(`dist${src}`);
  for (const page of ["index.html", "en/index.html", "pt/library/index.html", "pt/404.html"]) {
    assert.match(
      await readFile(`dist/${page}`, "utf8"),
      /<link rel="preload" href="\/assets\/fonts\/dm-sans-core\.woff2" as="font" type="font\/woff2" crossorigin>/,
      page,
    );
  }
});
