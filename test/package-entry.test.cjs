const assert = require("node:assert/strict");
const test = require("node:test");

test("the package entry exposes a current mtn app descriptor", () => {
  const app = require("..");
  const bundle = app.toBundle();
  assert.equal(bundle.id, "gg.mtn.mosh");
  assert.equal(bundle.appPack.id, "gg.mtn.mosh");
  assert.ok(bundle.mtn);
});
