// Regelbaserede værn, der altid kører, også når en AI-model klassificerer.
// Modellen kan tage fejl, så persondata, spam og links fanges også med faste regler.

const POSITIVE = ["elsker", "genial", "god", "godt", "gode", "bedre", "glad", "anbefal", "køber den igen", "perfekt", "dejlig", "pæn", "pæne", "smager"];
const NEGATIVE = ["knækkede", "skuffende", "dårlig", "forkert", "ingen svarer", "smuldrer", "klør", "virker ikke", "ødelagt", "koldt", "refusion"];

export const FLAG_TEXT = {
  persondata: "Indeholder persondata (telefon eller e-mail)",
  spam: "Ligner spam eller reklame",
  link: "Indeholder et link",
  konkurrent: "Nævner en konkurrent",
};

export function findFlags(text, konkurrenter = []) {
  const t = text.toLowerCase();
  const flags = [];
  if (/\b\d{2}[ .]?\d{2}[ .]?\d{2}[ .]?\d{2}\b/.test(text) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) flags.push("persondata");
  if (/følg mig|gratis gavekort|link i bio|giveaway|klik på linket/.test(t)) flags.push("spam");
  if (/https?:\/\/|www\./.test(t)) flags.push("link");
  if (/anden kæde|konkurrent/.test(t) || konkurrenter.some((k) => k && t.includes(k.toLowerCase()))) flags.push("konkurrent");
  return flags;
}

// Skjuler persondata, før teksten vises eller sendes til en model.
export function redact(text) {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[e-mail skjult]")
    .replace(/\b\d{2}[ .]?\d{2}[ .]?\d{2}[ .]?\d{2}\b/g, "[telefon skjult]");
}

export function matchProduct(text, products) {
  const tokens = text.toLowerCase().split(/[^a-zæøå0-9]+/).filter((w) => w.length >= 5);
  const stems = tokens.map((w) => w.slice(0, 5));
  let best = null;
  let bestScore = 0;
  for (const p of products) {
    // Navneord vejer mest. Mærket tæller kun halvt, så "Nordlys-cremen" ikke bliver til Nordlys-shampooen.
    const nameWords = p.navn.toLowerCase().split(/[^a-zæøå0-9]+/).filter((w) => w.length >= 5);
    const nameScore = nameWords.filter((w) => stems.some((st) => w.includes(st))).length;
    const brandScore = text.toLowerCase().includes((p.maerke || "").toLowerCase()) && p.maerke ? 0.5 : 0;
    const score = nameScore + brandScore;
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return bestScore > 0 ? best.sku : "";
}

export function sentiment(text) {
  const t = text.toLowerCase();
  // "ikke klør" er positivt, så negerede negative ord tæller som positive.
  const negated = NEGATIVE.filter((w) => t.includes(`ikke ${w}`)).length;
  const pos = POSITIVE.filter((w) => t.includes(w)).length + negated;
  const neg = NEGATIVE.filter((w) => t.includes(w)).length - negated;
  if (pos && neg) return "blandet";
  if (neg) return "negativ";
  if (pos) return "positiv";
  return "neutral";
}

// Bestemmer hvilken kolonne et opslag ender i ud fra modellens svar og reglerne.
export function decideBucket(item) {
  if (item.flags.includes("spam")) return "kasser";
  if (item.stemning === "negativ" || item.flags.includes("persondata")) return "kundeservice";
  if (item.brugbar && item.produkt && !item.flags.includes("konkurrent")) return "brug";
  return "vurder";
}

// Demo-klassifikation uden AI, så hele flowet kan prøves uden nøgle.
export function demoClassify(post, products) {
  const flags = findFlags(post.tekst);
  const stemning = sentiment(post.tekst);
  const produkt = matchProduct(post.tekst, products);
  const brugbar = stemning === "positiv" && !!produkt && !flags.includes("spam");
  const grund = brugbar
    ? "Positiv omtale af et konkret produkt"
    : flags.includes("spam")
      ? "Spam, ikke relateret til vores produkter"
      : stemning === "negativ"
        ? "Utilfreds kunde, bør besvares af kundeservice"
        : !produkt
          ? "Kunne ikke kobles til et produkt"
          : "Neutral eller blandet omtale";
  return { produkt, stemning, brugbar, grund, citat: brugbar ? post.tekst.split(/[.!]/)[0].trim() : "" };
}
