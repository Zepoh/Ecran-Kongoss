import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootPath = fileURLToPath(new URL("..", import.meta.url));
const packageInfo = JSON.parse(fs.readFileSync(path.join(rootPath, "package.json"), "utf8"));

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0 && !/^TODO|PENDING|REPLACE_ME$/i.test(value.trim());
}

function addError(errors, message) {
  errors.push(message);
}

export function validateManifest(manifest, expectedVersion = packageInfo.version) {
  const errors = [];
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) return ["Le manifeste d’évidence doit être un objet JSON."];
  if (manifest.releaseVersion !== expectedVersion) addError(errors, `Version attendue ${expectedVersion}, reçue ${manifest.releaseVersion || "absente"}.`);

  const physical = manifest.physicalTest;
  if (physical?.status !== "passed") addError(errors, "Le partage physique PC A ↔ PC B n’est pas marqué passed.");
  if (physical?.sharedVideo !== true || physical?.firstImage !== true || physical?.stopped !== true) addError(errors, "Le test physique doit prouver vidéo, première image et arrêt.");
  if (!hasText(physical?.evidence)) addError(errors, "La preuve du test physique est absente.");

  const installation = manifest.installation;
  if (installation?.status !== "passed") addError(errors, "L’installation n’est pas marquée passed.");
  if (installation?.installed !== true || installation?.firewallChecked !== true || installation?.uninstalled !== true) addError(errors, "L’installation doit couvrir installation, pare-feu et désinstallation.");
  if (!hasText(installation?.evidence)) addError(errors, "La preuve d’installation est absente.");

  const video = manifest.video;
  if (video?.status !== "attached" || !hasText(video?.evidence)) addError(errors, "La vidéo réelle de démonstration est absente.");

  if (!Array.isArray(manifest.feedbacks) || manifest.feedbacks.length < 5) {
    addError(errors, `Cinq retours externes sont requis ; ${Array.isArray(manifest.feedbacks) ? manifest.feedbacks.length : 0} fourni(s).`);
  } else {
    const ids = new Set();
    for (const [index, feedback] of manifest.feedbacks.entries()) {
      if (!hasText(feedback?.id) || ids.has(feedback.id)) addError(errors, `Retour ${index + 1}: identifiant absent ou dupliqué.`);
      ids.add(feedback?.id);
      if (!hasText(feedback?.receivedAt) || feedback?.version !== expectedVersion || !hasText(feedback?.scenario) || !["passed", "partial", "failed"].includes(feedback?.result)) {
        addError(errors, `Retour ${index + 1}: version, date, scénario ou résultat incomplet.`);
      }
      if (feedback?.anonymized !== true) addError(errors, `Retour ${index + 1}: l’anonymisation doit être confirmée.`);
    }
  }
  return errors;
}

const manifestPath = process.argv[2] || path.join(rootPath, "validation", "external-validation.json");
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!fs.existsSync(manifestPath)) {
    console.error(`External validation gate failed: manifeste absent: ${manifestPath}`);
    process.exitCode = 1;
  } else {
    let manifest;
    try { manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")); }
    catch (error) {
      console.error(`External validation gate failed: JSON invalide (${error.message}).`);
      process.exitCode = 1;
    }
    if (manifest) {
      const errors = validateManifest(manifest);
      if (errors.length) {
        console.error("External validation gate failed:");
        for (const error of errors) console.error(`- ${error}`);
        process.exitCode = 1;
      } else {
        console.log(`External validation gate OK: ${manifest.releaseVersion}, partage physique, installation, vidéo et ${manifest.feedbacks.length} retours vérifiés.`);
      }
    }
  }
}
