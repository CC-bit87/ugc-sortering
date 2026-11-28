import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCSV } from "../csv.js";
import { decideBucket, demoClassify, findFlags, redact } from "../rules.js";

const products = parseCSV(readFileSync(new URL("../eksempel-produkter.csv", import.meta.url), "utf8"));
const posts = parseCSV(readFileSync(new URL("../eksempel-ugc.csv", import.meta.url), "utf8"));

function sort(post) {
  const flags = findFlags(post.tekst);
  const item = { ...post, flags, ...demoClassify({ ...post, tekst: redact(post.tekst) }, products) };
  return { ...item, bucket: decideBucket(item) };
}
const byId = Object.fromEntries(posts.map((p) => [p.id, sort(p)]));

test("eksempeldata indlæses", () => {
  assert.equal(products.length, 6);
  assert.equal(posts.length, 10);
});

test("telefonnumre og e-mails bliver skjult og markeret", () => {
  assert.equal(redact("Ring på 22 33 44 55"), "Ring på [telefon skjult]");
  assert.equal(redact("mail: a.b@example.com"), "mail: [e-mail skjult]");
  assert.ok(byId["4"].flags.includes("persondata"));
  assert.ok(byId["9"].flags.includes("persondata"));
});

test("spam bliver kasseret", () => {
  assert.equal(byId["6"].bucket, "kasser");
});

test("positive opslag om et produkt kan bruges i marketing", () => {
  assert.equal(byId["1"].bucket, "brug");
  assert.equal(byId["1"].produkt, "10003");
  assert.equal(byId["2"].produkt, "10001");
  assert.equal(byId["5"].bucket, "brug");
});

test("utilfredse kunder sendes til kundeservice", () => {
  assert.equal(byId["4"].bucket, "kundeservice");
  assert.equal(byId["9"].bucket, "kundeservice");
});

test("konkurrent-navne fra brugeren bliver fanget", () => {
  assert.ok(findFlags("Billigere end hos Kæde A", ["Kæde A"]).includes("konkurrent"));
  assert.equal(byId["8"].bucket, "vurder");
});

test("blandet og negeret stemning", () => {
  assert.equal(byId["3"].stemning, "blandet");
  assert.equal(byId["2"].stemning, "positiv");
  assert.equal(byId["2"].bucket, "brug");
});

test("produkt findes ud fra navnet, også i bøjet form", () => {
  assert.equal(byId["8"].produkt, "10005");
  assert.equal(byId["3"].produkt, "10004");
  assert.equal(byId["4"].produkt, "10002");
  assert.equal(byId["10"].produkt, "10003");
});
