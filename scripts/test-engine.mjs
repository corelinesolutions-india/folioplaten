import assert from "node:assert/strict";
import {
  getPresetState,
  makeFileName,
  encodeShareSetup,
  decodeShareSetup,
  applySetupToState,
  createOptionalSection,
} from "../js/presets.js";

// 1. All 10 presets load cleanly
for (const name of ["home", "resume-builder", "cv-maker", "cv-builder", "ats-resume", "resume-template", "cv-template", "simple-resume", "student-resume", "resume-pdf"]) {
  const s = getPresetState(name);
  assert.ok(s.contact.name.length > 0, `preset ${name} has contact name`);
  assert.ok(Array.isArray(s.sections) && s.sections.length >= 3, `preset ${name} has sections`);
}
assert.equal(getPresetState("cv-maker").paper, "a4");
assert.equal(getPresetState("cv-maker").wording, "cv");
assert.equal(getPresetState("ats-resume").layout, "ats");
assert.equal(getPresetState("resume-template").layout, "compact");
assert.equal(getPresetState("student-resume").sections[0].id, "education");
assert.equal(getPresetState("simple-resume").sections.some((s) => s.id === "summary"), false);

// 2. Filename sanitizer (accents + ASCII safe)
assert.equal(makeFileName("Maya Ellison", "resume"), "maya-ellison-resume.pdf");
assert.equal(makeFileName("José Núñez-Müller", "cv"), "jose-nunez-muller-cv.pdf");
assert.equal(makeFileName("  ", "resume"), "untitled-resume.pdf");

// 3. Share link encodes setup ONLY (no PII)
const st = getPresetState("home");
st.contact.name = "Secret Person";
st.contact.email = "secret@example.com";
const token = encodeShareSetup(st);
assert.equal(Buffer.from(token.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8").includes("Secret"), false);
const decoded = decodeShareSetup("#s=" + token);
assert.equal(decoded.found, true);
assert.equal(decoded.valid, true);
assert.equal(decoded.setup.wording, "resume");
assert.equal(decoded.setup.layout, "classic");
assert.equal(decoded.setup.paper, "letter");

// 4. Damaged hash rejected cleanly
assert.equal(decodeShareSetup("#s=!!!not-base64!!!").valid, false);
assert.equal(decodeShareSetup("#s=e30").valid, false);
assert.equal(decodeShareSetup("").found, false);

// 5. applySetupToState preserves typed content
const custom = getPresetState("home");
custom.sections[0].text = "My custom summary text.";
const applied = applySetupToState(custom, { wording: "cv", layout: "ats", paper: "a4", order: ["skills", "experience", "summary", "education"] });
assert.equal(applied.wording, "cv");
assert.equal(applied.sections[0].id, "skills");
const sumSec = applied.sections.find((s) => s.id === "summary");
assert.equal(sumSec.heading, "Personal statement");
assert.equal(sumSec.text, "My custom summary text.");

// 6. Optional section factory
const proj = createOptionalSection("projects");
assert.equal(proj.heading, "Projects");

console.log("ALL 6 unit test suites PASSED.");
