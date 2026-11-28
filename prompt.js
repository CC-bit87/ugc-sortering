export function buildPrompt(post, products) {
  const katalog = products.map((p) => `${p.sku}: ${p.navn} (${p.maerke})`).join("\n");
  const system = `Du hjælper et marketingteam med at sortere brugergenereret indhold (UGC) om deres produkter.
Produktkatalog:
${katalog}

For hvert opslag skal du afgøre:
- produkt: sku fra kataloget, som opslaget handler om, eller "" hvis det ikke passer
- stemning: "positiv", "neutral", "blandet" eller "negativ"
- brugbar: true hvis opslaget kan bruges i marketing (positivt, handler om et produkt, ikke spam). Ellers false
- grund: én kort sætning på dansk
- citat: det bedste korte uddrag til en annonce eller webshop (højst 120 tegn), eller "" hvis ikke brugbar
Svar KUN med JSON: {"produkt": "", "stemning": "", "brugbar": false, "grund": "", "citat": ""}`;
  const user = `Kilde: ${post.kilde}\nTekst: ${post.tekst}`;
  return { system, user };
}
