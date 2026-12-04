/** Plain search links per store and country. They carry no price. A store with no site for the country is left out. */
const AMAZON: Record<string, string> = {
  US: "www.amazon.com", GB: "www.amazon.co.uk", CA: "www.amazon.ca", AU: "www.amazon.com.au", DE: "www.amazon.de", FR: "www.amazon.fr",
  IT: "www.amazon.it", ES: "www.amazon.es", NL: "www.amazon.nl", SE: "www.amazon.se", JP: "www.amazon.co.jp", IN: "www.amazon.in",
  MX: "www.amazon.com.mx", BR: "www.amazon.com.br", SG: "www.amazon.sg",
};
const EBAY: Record<string, string> = {
  US: "www.ebay.com", GB: "www.ebay.co.uk", CA: "www.ebay.ca", AU: "www.ebay.com.au", DE: "www.ebay.de", FR: "www.ebay.fr",
  IT: "www.ebay.it", ES: "www.ebay.es", NL: "www.ebay.nl", IE: "www.ebay.ie",
};

export interface SearchLink {
  store: string;
  url: string;
}

export function searchLinks(query: string, country: string): SearchLink[] {
  const q = encodeURIComponent(query);
  const out: SearchLink[] = [];
  if (AMAZON[country]) out.push({ store: "Amazon", url: `https://${AMAZON[country]}/s?k=${q}` });
  if (EBAY[country]) out.push({ store: "eBay", url: `https://${EBAY[country]}/sch/i.html?_nkw=${q}` });
  // Etsy has one site and ships internationally.
  out.push({ store: "Etsy", url: `https://www.etsy.com/search?q=${q}&ship_to=${country}` });
  return out;
}
