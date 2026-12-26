/** Job post text for the example. The engine reads these the way it reads any real post. */

export type Family = "backend" | "frontend" | "fullstack" | "mobile" | "data" | "ml" | "platform" | "security" | "quality" | "embedded";

const WORK: Record<Family, string[]> = {
  backend: [
    "Build and look after the services behind our main product",
    "Design APIs that other teams can use without asking you how",
    "Find slow queries and make them fast",
    "Join a small on-call rotation, about one week in six",
    "Review other people’s code with care, and have yours reviewed the same way",
  ],
  frontend: [
    "Build the screens our customers use all day",
    "Work with one designer, closely, from first sketch to release",
    "Keep our pages fast on old laptops",
    "Own our shared component library",
    "Fix accessibility problems before anyone has to report them",
  ],
  fullstack: [
    "Take features from a rough idea to something people use",
    "Work across a React front end and a Node back end",
    "Talk to customers every other week",
    "Keep the codebase small enough to hold in your head",
    "Help decide what we build next",
  ],
  mobile: [
    "Build new features in our iOS and Android apps",
    "Keep the app working when the network does not",
    "Cut the time it takes to open the app",
    "Ship a release every two weeks",
  ],
  data: [
    "Build the pipelines that feed our reporting",
    "Make sure a number means the same thing everywhere it appears",
    "Move old batch jobs to something we can trust",
    "Help analysts answer their own questions",
  ],
  ml: [
    "Train, test and ship models that people rely on",
    "Build the tools we use to compare one model with another",
    "Work with product to decide where a model helps and where it does not",
    "Watch models in production and catch them when they drift",
  ],
  platform: [
    "Run the clusters our product lives on",
    "Make deploys boring",
    "Cut our cloud bill without cutting corners",
    "Write the tools other engineers use every day",
  ],
  security: [
    "Review new features before they ship",
    "Run our bug bounty and answer every report",
    "Build guard rails so the safe way is the easy way",
    "Lead the response when something goes wrong",
  ],
  quality: [
    "Own our end-to-end test suite and keep it quick",
    "Work with engineers to catch problems early",
    "Turn customer bug reports into tests",
    "Decide when a release is ready",
  ],
  embedded: [
    "Write firmware for devices that run for years without a restart",
    "Bring up new boards with our hardware team",
    "Make updates safe to install from far away",
    "Track down faults with a scope and a lot of patience",
  ],
};

const ASKS: Record<Family, string[]> = {
  backend: ["Strong Python, Go or Java", "Comfort with PostgreSQL, including reading a query plan", "Clear writing. We decide most things in documents"],
  frontend: ["Deep knowledge of TypeScript and React", "An eye for spacing, type and motion", "Practical experience with accessibility"],
  fullstack: ["TypeScript on both sides of the wire", "Good product sense, and the habit of asking why", "Comfort with work that is not fully defined yet"],
  mobile: ["Swift or Kotlin, and curiosity about the other one", "Apps in the store that you can show us", "Care for small details in how things feel"],
  data: ["SQL that other people can read", "Experience with dbt, Airflow or similar tools", "Patience with messy sources"],
  ml: ["Python, and one of PyTorch or JAX", "A solid grasp of statistics", "Experience taking a model past the notebook"],
  platform: ["Kubernetes and Terraform in production", "Good habits around incidents and what you learn from them", "Linux, below the surface"],
  security: ["Hands-on experience with web application security", "The ability to explain a risk without scaring people", "Some scripting in Python or Go"],
  quality: ["Experience with Playwright or Cypress", "A nose for the case nobody thought of", "Enough code to fix what you find"],
  embedded: ["C or Rust on small devices", "Reading schematics without help", "Experience with real-time systems"],
};

export type Sponsor = "yes" | "no" | "citizens" | "silent";
const SPONSOR: Record<Sponsor, string> = {
  yes: "We can sponsor visas for this role.",
  no: "We are not able to sponsor visas for this role.",
  citizens: "Because of our government contracts, this role requires U.S. citizenship.",
  silent: "",
};

const YEARS = [
  (n: number) => `${n}+ years of professional software experience`,
  (n: number) => `At least ${n} years building software for a living`,
  (n: number) => `${n} or more years of engineering experience`,
];
const START = ["", "We are a team of about forty.", "We have been profitable for three years.", "Our customers renew because the product works.", "We are small on purpose."];

export interface Outline {
  company: string;
  what: string;
  family: Family;
  years: number | null;
  sponsor: Sponsor;
  /** Lines that make this post itself and not another. */
  lead?: string;
  work?: string[];
  asks?: string[];
  extra?: string;
}

const pick = <T,>(list: T[], start: number, n: number): T[] =>
  Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(start + i) % list.length]!);

export function writePost(o: Outline, seed: number): string {
  const lead = o.lead ?? `${o.company} makes ${o.what}. ${START[seed % START.length]}`.trim();
  const work = o.work ?? pick(WORK[o.family], seed, 3);
  const asks = o.asks ?? pick(ASKS[o.family], seed, 3);
  const years = o.years ? [YEARS[seed % YEARS.length]!(o.years)] : [];
  const bullets = (items: string[]) => items.map((i) => `- ${i}`).join("\n");
  return [
    lead,
    `What you will do\n${bullets(work)}`,
    `What we are looking for\n${bullets([...years, ...asks])}`,
    o.extra ?? "",
    SPONSOR[o.sponsor],
  ]
    .filter(Boolean)
    .join("\n\n");
}
