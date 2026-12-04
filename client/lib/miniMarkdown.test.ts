import { test } from "node:test";
import assert from "node:assert/strict";
import { miniMarkdown } from "./miniMarkdown.js";

test("quote in link URL cannot break out of href (attribute injection)", () => {
  const out = miniMarkdown('[x](https://a"onmouseover=alert(1)//)');
  assert.ok(!/onmouseover=alert\(1\)/.test(out.replace(/&quot;onmouseover=alert\(1\)/g, "")), out);
  assert.ok(!out.includes('"onmouseover'), out);
  assert.match(out, /href="https:\/\/a&quot;onmouseover/);
});

test("single quote is escaped too", () => {
  const out = miniMarkdown("[x](https://a'onfocus=alert(1))");
  assert.ok(!out.includes("'onfocus"), out);
});

test("javascript:, data: and vbscript: links are not turned into anchors", () => {
  for (const url of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<script>x</script>", "vbscript:x"]) {
    const out = miniMarkdown(`[click](${url})`);
    assert.ok(!out.includes("<a "), `${url} -> ${out}`);
  }
});

test("http, https, mailto and tel links render with noopener noreferrer", () => {
  for (const url of ["http://a.test/x", "https://a.test/x?y=1&z=2", "mailto:a@b.test", "tel:+6281234567"]) {
    const out = miniMarkdown(`[ok](${url})`);
    assert.match(out, /<a href="[^"]+" target="_blank" rel="noopener noreferrer">ok<\/a>/, out);
  }
});

test("raw HTML is escaped", () => {
  const out = miniMarkdown('<img src=x onerror=alert(1)> <script>alert(1)</script>');
  assert.ok(!out.includes("<img") && !out.includes("<script"), out);
});

test("emphasis markers inside a URL do not alter the href", () => {
  const out = miniMarkdown("[a](https://a.test/*b*/_c_)");
  assert.match(out, /href="https:\/\/a\.test\/\*b\*\/_c_"/, out);
  assert.ok(!out.includes("<em>"), out);
});

test("basic formatting still works", () => {
  assert.equal(miniMarkdown("**b** and *i*"), "<strong>b</strong> and <em>i</em>");
  assert.equal(miniMarkdown("# T"), "<h1>T</h1>");
});
