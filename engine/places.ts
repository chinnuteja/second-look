/** A small gazetteer. When a place is not here we say so and ask, never guess. */

export const COUNTRIES: Record<string, { name: string; also?: string[] }> = {
  US: { name: "the United States", also: ["United States", "USA", "U.S.", "US"] },
  CA: { name: "Canada" },
  GB: { name: "the United Kingdom", also: ["United Kingdom", "UK", "U.K.", "England", "Scotland"] },
  IE: { name: "Ireland" },
  DE: { name: "Germany" },
  FR: { name: "France" },
  NL: { name: "the Netherlands", also: ["Netherlands"] },
  ES: { name: "Spain" },
  PT: { name: "Portugal" },
  IT: { name: "Italy" },
  CH: { name: "Switzerland" },
  AT: { name: "Austria" },
  SE: { name: "Sweden" },
  DK: { name: "Denmark" },
  NO: { name: "Norway" },
  FI: { name: "Finland" },
  PL: { name: "Poland" },
  IL: { name: "Israel" },
  AE: { name: "the United Arab Emirates", also: ["United Arab Emirates", "UAE"] },
  IN: { name: "India" },
  SG: { name: "Singapore" },
  JP: { name: "Japan" },
  KR: { name: "South Korea" },
  AU: { name: "Australia" },
  NZ: { name: "New Zealand" },
  BR: { name: "Brazil" },
  MX: { name: "Mexico" },
  AR: { name: "Argentina" }, BE: { name: "Belgium" }, BG: { name: "Bulgaria" }, CL: { name: "Chile" }, CN: { name: "China" },
  CO: { name: "Colombia" }, CR: { name: "Costa Rica" }, HR: { name: "Croatia" }, CZ: { name: "Czechia", also: ["Czechia", "Czech Republic"] },
  EG: { name: "Egypt" }, EE: { name: "Estonia" }, GR: { name: "Greece" }, HK: { name: "Hong Kong" }, HU: { name: "Hungary" },
  ID: { name: "Indonesia" }, KE: { name: "Kenya" }, LT: { name: "Lithuania" }, LU: { name: "Luxembourg" }, MY: { name: "Malaysia" },
  NG: { name: "Nigeria" }, PK: { name: "Pakistan" }, PH: { name: "the Philippines", also: ["Philippines"] }, RO: { name: "Romania" },
  SA: { name: "Saudi Arabia" }, RS: { name: "Serbia" }, SK: { name: "Slovakia" }, ZA: { name: "South Africa" }, TW: { name: "Taiwan" },
  TH: { name: "Thailand" }, TR: { name: "Turkey", also: ["Turkey", "Türkiye"] }, UA: { name: "Ukraine" }, VN: { name: "Vietnam" },
};

/** metro: [country, ...names]. The first name is the one we show. */
const CITIES: ReadonlyArray<readonly [country: string, ...names: string[]]> = [
  ["US", "New York", "NYC", "Brooklyn", "Manhattan", "Jersey City", "Hoboken"],
  ["US", "San Francisco", "SF", "Bay Area", "Oakland", "Palo Alto", "Mountain View", "Menlo Park", "Sunnyvale", "San Mateo", "Redwood City", "San Jose", "Santa Clara", "Cupertino", "South San Francisco", "Foster City"],
  ["US", "Los Angeles", "Santa Monica", "Culver City", "El Segundo", "Venice, CA"],
  ["US", "Seattle", "Bellevue", "Redmond", "Kirkland"],
  ["US", "Chicago", "Evanston"],
  ["US", "Boston", "Cambridge, MA", "Somerville"],
  ["US", "Austin"], ["US", "Dallas", "Plano"], ["US", "Houston"],
  ["US", "Denver", "Boulder"], ["US", "Atlanta"], ["US", "Miami"],
  ["US", "Washington, DC", "Washington DC", "Washington, D.C.", "Arlington", "McLean", "Reston"],
  ["US", "Philadelphia"], ["US", "Pittsburgh"], ["US", "Portland"], ["US", "San Diego"],
  ["US", "Salt Lake City", "Lehi"], ["US", "Minneapolis"], ["US", "Detroit", "Ann Arbor"],
  ["US", "Raleigh", "Durham"], ["US", "Nashville"], ["US", "Phoenix"], ["US", "Columbus"],
  ["CA", "Toronto", "Waterloo"], ["CA", "Vancouver"], ["CA", "Montreal", "Montréal"], ["CA", "Ottawa"], ["CA", "Calgary"],
  ["GB", "London"], ["GB", "Manchester"], ["GB", "Edinburgh"], ["GB", "Bristol"], ["GB", "Cambridge, UK"],
  ["IE", "Dublin"], ["DE", "Berlin"], ["DE", "Munich", "München"], ["DE", "Hamburg"], ["DE", "Frankfurt"], ["DE", "Cologne", "Köln"],
  ["FR", "Paris"], ["NL", "Amsterdam"], ["NL", "Rotterdam"], ["ES", "Madrid"], ["ES", "Barcelona"],
  ["PT", "Lisbon"], ["PT", "Porto"], ["IT", "Milan"], ["IT", "Rome"], ["CH", "Zurich", "Zürich"], ["CH", "Geneva"],
  ["AT", "Vienna"], ["SE", "Stockholm"], ["DK", "Copenhagen"], ["NO", "Oslo"], ["FI", "Helsinki"],
  ["PL", "Warsaw"], ["PL", "Krakow", "Kraków"], ["IL", "Tel Aviv"], ["AE", "Dubai"], ["AE", "Abu Dhabi"],
  ["IN", "Bengaluru", "Bangalore"], ["IN", "Hyderabad"], ["IN", "Mumbai"], ["IN", "Pune"], ["IN", "Chennai"], ["IN", "Kolkata"],
  ["IN", "Delhi", "New Delhi", "Gurugram", "Gurgaon", "Noida"],
  ["SG", "Singapore"], ["JP", "Tokyo"], ["KR", "Seoul"], ["AU", "Sydney"], ["AU", "Melbourne"], ["AU", "Brisbane"],
  ["NZ", "Auckland"], ["BR", "São Paulo", "Sao Paulo"], ["MX", "Mexico City"],
];

export interface Place {
  /** The metro's main name, or null when only a country was given. */
  city: string | null;
  country: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Short names such as "US" and "SF" must match case, or "us" becomes a country. */
const pattern = (name: string) =>
  new RegExp(`(?<![\\p{L}\\d])${escape(name)}(?![\\p{L}\\d])`, name.length <= 4 ? "u" : "iu");

/** Most posts name one place out of 150. Looking for the letters first saves building and running the other 149. */
function finder(name: string): (text: string, lower: string) => boolean {
  let find: RegExp | undefined;
  const plain = name.toLowerCase();
  return (text, lower) => lower.includes(plain) && (find ??= pattern(name)).test(text);
}

const CITY_FINDERS = CITIES.flatMap(([country, ...names]) =>
  names.map((name) => ({ city: names[0]!, country, find: finder(name) })),
);
const COUNTRY_FINDERS = Object.entries(COUNTRIES).flatMap(([country, { name, also }]) =>
  (also ?? [name]).map((n) => ({ country, find: finder(n) })),
);

/** "Buffalo, NY" and "Lubbock, Texas": cities we don't list, in states we know. */
const US_CITY =
  /(\p{Lu}[\p{L}.'’-]+(?: \p{Lu}[\p{L}.'’-]+){0,2}), ?(A[LKZR]|C[AOT]|D[EC]|FL|GA|HI|I[DLNA]|K[SY]|LA|M[EDAINSOT]|N[EVHJMYCD]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[TA]|W[AVIY]|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)(?![\p{L}])/gu;

/** Every place we recognise in a piece of text. */
export function findPlaces(text: string): Place[] {
  const cities = new Map<string, Place>();
  const lower = text.toLowerCase();
  for (const { city, country, find } of CITY_FINDERS) {
    if (find(text, lower)) cities.set(city, { city, country });
  }
  for (const [, name] of text.matchAll(US_CITY)) {
    if (!CITY_FINDERS.some(({ find }) => find(name!, name!.toLowerCase()))) cities.set(name!, { city: name!, country: "US" });
  }
  const found = [...cities.values()];
  for (const { country, find } of COUNTRY_FINDERS) {
    if (find(text, lower) && !found.some((p) => p.country === country)) {
      found.push({ city: null, country });
    }
  }
  return found;
}

export const countryName = (code: string): string => COUNTRIES[code]?.name ?? code;
