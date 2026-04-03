const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const enPath = path.join(root, "messages/en.json");
const hePath = path.join(root, "messages/he.json");
const bundles = require("./onboarding-message-bundles.cjs");

const en = JSON.parse(fs.readFileSync(enPath, "utf8"));
const he = JSON.parse(fs.readFileSync(hePath, "utf8"));

en.onboarding = bundles.en;
he.onboarding = bundles.he;

fs.writeFileSync(enPath, JSON.stringify(en, null, 2) + "\n");
fs.writeFileSync(hePath, JSON.stringify(he, null, 2) + "\n");

console.log("Merged onboarding into messages/en.json and messages/he.json");
