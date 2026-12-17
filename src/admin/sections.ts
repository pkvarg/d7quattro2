export interface TextField {
  /** Message key. A dot reaches into a nested group. */
  key: string;
  /** Label shown to the editor. */
  label: string;
}

export interface TextSection {
  id: string;
  title: string;
  fields: TextField[];
}

/** Texts the admin can edit, in the order they appear on the website. */
export const TEXT_SECTIONS: TextSection[] = [
  {
    id: "navigacia",
    title: "Navigácia",
    fields: [
      { key: "navProject", label: "Odkaz na projekt" },
      { key: "navPrices", label: "Odkaz na ceny" },
      { key: "navAboutUs", label: "Odkaz „O nás“ (aj nadpis sekcie)" },
      { key: "navContact", label: "Odkaz na kontakt" },
    ],
  },
  {
    id: "uvod",
    title: "Úvod stránky",
    fields: [
      { key: "heroTitle", label: "Riadok nad nadpisom" },
      { key: "heroSubtitle1", label: "Nadpis, prvá časť" },
      { key: "heroSubtitle2", label: "Nadpis, druhá časť" },
      { key: "heroDescription1", label: "Text, prvá veta" },
      { key: "heroDescription2", label: "Text, druhá veta" },
      { key: "contactButton", label: "Tlačidlo na kontakt" },
    ],
  },
  {
    id: "projekt",
    title: "Projekt",
    fields: [
      { key: "projectTitle", label: "Nadpis" },
      { key: "projectDescription", label: "Text" },
      { key: "exterior", label: "Záložka exteriér" },
      { key: "interior", label: "Záložka interiér" },
      { key: "visuals", label: "Záložka vizualizácie" },
      { key: "videoPlay", label: "Popis tlačidla videa" },
    ],
  },
  {
    id: "lokalita",
    title: "Lokalita",
    fields: [
      { key: "locationTitle", label: "Nadpis" },
      { key: "locationDescription", label: "Text" },
      { key: "factMinutes", label: "Skratka minút" },
      { key: "factBratislava", label: "Popis pri Bratislave" },
      { key: "factVienna", label: "Popis pri Viedni" },
      { key: "factHouses", label: "Popis pri počte domov" },
      { key: "googleMapsLink", label: "Tlačidlo na mapu" },
    ],
  },
  {
    id: "prednosti",
    title: "Prednosti",
    fields: [
      { key: "feature1Title", label: "1. karta, nadpis" },
      { key: "feature1Text", label: "1. karta, text" },
      { key: "feature2Title", label: "2. karta, nadpis" },
      { key: "feature2Text", label: "2. karta, text" },
      { key: "feature3Title", label: "3. karta, nadpis" },
      { key: "feature3Text", label: "3. karta, text" },
      { key: "feature4Title", label: "4. karta, nadpis" },
      { key: "feature4Text", label: "4. karta, text" },
    ],
  },
  {
    id: "dokumentacia",
    title: "Dokumentácia",
    fields: [
      { key: "documentsTitle", label: "Nadpis" },
      { key: "documentsDescription", label: "Text" },
      { key: "documentTypes.grundriss", label: "Skupina pôdorysov" },
      { key: "documentTypes.lageplan", label: "Skupina situačných plánov" },
      { key: "documentTypes.wohnung", label: "Skupina plánov bytov" },
      { key: "plansOpen", label: "Popis odkazu na PDF" },
    ],
  },
  {
    id: "ceny",
    title: "Ceny",
    fields: [
      { key: "pricesTitle", label: "Nadpis" },
      { key: "pricesDescription", label: "Text" },
      { key: "unitName", label: "Názov jednotky (Dom)" },
      { key: "rentPrice", label: "Stĺpec základného nájmu" },
      { key: "perMonth", label: "Dodatok „mesačne“" },
      { key: "energyCost", label: "Stĺpec energií" },
      { key: "area", label: "Plocha, názov" },
      { key: "areaSize", label: "Plocha, hodnota" },
      { key: "deposit", label: "Kaucia, názov" },
      { key: "depositAmount", label: "Kaucia, hodnota" },
      { key: "shortTermRental", label: "Krátkodobý nájom, názov" },
      { key: "shortTermPrice", label: "Krátkodobý nájom, hodnota" },
      { key: "internet", label: "Internet, názov" },
      { key: "internetDescription", label: "Internet, hodnota" },
      { key: "furnishing", label: "Zariadenie, názov" },
      { key: "furnishingDescription", label: "Zariadenie, hodnota" },
      { key: "features", label: "Vybavenie, názov" },
      { key: "photovoltaic", label: "Vybavenie, 1. položka" },
      { key: "electricCharging", label: "Vybavenie, 2. položka" },
      { key: "electricMeter", label: "Vybavenie, 3. položka" },
      { key: "contactForDetails", label: "Poznámka pod cenami" },
    ],
  },
  {
    id: "o-nas",
    title: "O nás",
    fields: [
      { key: "philosophy", label: "Úvodný text" },
      { key: "companyDescription", label: "Text o firme" },
      { key: "companyProcedures", label: "Text o postupoch" },
      { key: "companyPhilosophyTitle", label: "Filozofia, nadpis" },
      { key: "companyPhilosophyText", label: "Filozofia, text" },
      { key: "homeQuote", label: "Citát" },
      { key: "founderName", label: "Meno pod citátom" },
      { key: "founderTitle", label: "Funkcia pod citátom" },
    ],
  },
  {
    id: "vyzva",
    title: "Výzva na prehliadku",
    fields: [
      { key: "ctaTitle", label: "Nadpis" },
      { key: "ctaDescription", label: "Text" },
    ],
  },
  {
    id: "kontakt",
    title: "Kontakt",
    fields: [
      { key: "discussDreamHome", label: "Nadpis" },
      { key: "readyToTransform", label: "Text" },
      { key: "address", label: "Adresa, názov" },
      { key: "austria", label: "Krajina v adrese" },
      { key: "email", label: "E-mail, názov" },
      { key: "contactPhone", label: "Telefón, názov" },
      { key: "contactName", label: "Pole pre meno" },
      { key: "contactEmail", label: "Pole pre e-mail" },
      { key: "contactMessage", label: "Pole pre správu" },
      { key: "contactAgree", label: "Veta o spracovaní údajov" },
      { key: "contactGdpr", label: "Odkaz na zásady v tej vete" },
      { key: "contactSend", label: "Tlačidlo odoslať" },
      { key: "contactSuccess", label: "Správa po odoslaní" },
      { key: "contactError", label: "Správa pri chybe" },
    ],
  },
  {
    id: "paticka",
    title: "Pätička a cookies",
    fields: [
      { key: "footerTagline", label: "Text v pätičke" },
      { key: "footerCopyright", label: "Autorské práva" },
      { key: "footerPrivacyPolicy", label: "Odkaz na zásady" },
      { key: "footerTermsOfService", label: "Odkaz na impressum" },
      { key: "footerCookiePolicy", label: "Odkaz na cookies" },
      { key: "cookies", label: "Text lišty cookies" },
      { key: "cookiesAgree", label: "Tlačidlo súhlasu" },
      { key: "cookiesDisagree", label: "Tlačidlo nesúhlasu" },
    ],
  },
  {
    id: "zdielanie",
    title: "Zdieľanie odkazu",
    fields: [
      { key: "ogTitle", label: "Nadpis pri zdieľaní" },
      { key: "ogDescription", label: "Text pri zdieľaní" },
    ],
  },
];

type Values = Record<string, unknown>;

/** Reads a text by its key. */
export function readText(values: Values, key: string): string {
  const value = key
    .split(".")
    .reduce<unknown>(
      (current, part) =>
        typeof current === "object" && current !== null
          ? (current as Values)[part]
          : undefined,
      values,
    );
  return typeof value === "string" ? value : "";
}

/** Returns a copy of the values with one text replaced. */
export function writeText(values: Values, key: string, text: string): Values {
  const [head, ...rest] = key.split(".");
  if (rest.length === 0) return { ...values, [head]: text };
  const child = values[head];
  return {
    ...values,
    [head]: writeText(
      typeof child === "object" && child !== null ? (child as Values) : {},
      rest.join("."),
      text,
    ),
  };
}
