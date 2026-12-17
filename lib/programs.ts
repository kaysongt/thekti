import curriculum from "../curriculum.json";
import sourceCatalogs from "../content/program-catalogs.json";

/**
 * One source for how KTI presents its programs: the homepage links, the
 * catalog cards, and each program page read from here so hours, availability,
 * and calls to action never drift apart.
 *
 * Hours are the verified catalog figures. Do not add dates, testimonials,
 * accreditation claims, or statistics that are not in the KTI catalogs.
 */

export const ACADEMY_PRICE = 150;

export const COMBINED_CATALOG_PDF = "/catalog/kti-combined-catalog.pdf?v=20261216";

/** Opening pages in the current KTI Programs Catalog, including its cover. */
export function catalogSection(program: ProgramSummary["key"]) {
  const page = { believers: 5, ministers: 13, specialized: 21, basic: 24, advanced: 28 };
  return COMBINED_CATALOG_PDF + "#page=" + page[program];
}

export type ProgramAvailability = "open" | "intake" | "presale" | "coming-soon" | "outline";

export type ProgramSummary = {
  key: "believers" | "advanced" | "basic" | "specialized" | "ministers";
  /** Plural label used by the homepage program links. */
  linkLabel: string;
  title: string;
  href: string;
  image: string;
  imageAlt: string;
  availability: ProgramAvailability;
  hoursLabel: string;
  priceLabel: string;
  /** Who it serves. */
  audience: string;
  /** What students will learn. */
  learn: string;
  /** What they can do next. */
  next: string;
  /** One line that helps a visitor decide whether this program fits them. */
  fit: string;
};

export const AVAILABILITY_LABELS: Record<ProgramAvailability, string> = {
  open: "Open now",
  intake: "Enrolls by intake",
  presale: "Enroll now · classes coming soon",
  "coming-soon": "Coming soon",
  outline: "Course outline available",
};

export const PROGRAMS: readonly ProgramSummary[] = [
  {
    key: "believers",
    linkLabel: "Believers Training",
    title: "Believers Training",
    href: "/programs/believers-training",
    image: "/assets/programs/believers-2026.webp",
    imageAlt: "Two students reading the Bible together at a table",
    availability: "open",
    hoursLabel: "21 program hours",
    priceLabel: "Free",
    audience: "New and growing believers, and churches training their members.",
    learn: "Seven modules and 70 lessons on the New Covenant, identity in Christ, Scripture, the Holy Spirit, prayer, calling and stewardship.",
    next: "Work through seven modules online. Each ends with a 15-question assessment that unlocks the next.",
    fit: "Build a foundation in Scripture, prayer, and life in your local church.",
  },
  {
    key: "ministers",
    linkLabel: "Ministers Training",
    title: "Ministers Training",
    href: "/programs/ministers-training",
    image: "/assets/programs/advanced.webp",
    imageAlt: "A teacher holding an open Bible speaks to a small group",
    availability: "outline",
    hoursLabel: "7 modules · 70 lessons",
    priceLabel: "Free",
    audience: "People preparing for ministry and ministers developing their practice.",
    learn: "Study the call to ministry, character, biblical interpretation, preaching, ministry in the Spirit, pastoral care and leadership.",
    next: "Explore the seven modules in the catalog.",
    fit: "Prepare to preach, teach and care for a congregation.",
  },
  {
    key: "specialized",
    linkLabel: "Academy Programs",
    title: "Academy Programs",
    href: "/programs/specialized-academies",
    image: "/assets/programs/academies-2026.webp",
    imageAlt: "An open Bible and notebook on a desk",
    availability: "presale",
    hoursLabel: "20–36 program hours",
    priceLabel: `US$${ACADEMY_PRICE} per program`,
    audience: "Believers who want focused training in one area of Christian life.",
    learn: "Academies in subjects ranging from prayer and faith to marriage, leadership, and church administration.",
    next: "Choose an academy to see its outline and enrollment details.",
    fit: "Explore one subject in depth, such as prayer, marriage, or church leadership.",
  },
  {
    key: "basic",
    linkLabel: "Basic Certificates",
    title: "Basic Certificates",
    href: "/programs/basic-certificates",
    image: "/assets/programs/certificates-2026.webp",
    imageAlt: "A small group discussing Scripture together",
    availability: "presale",
    hoursLabel: "40–50 program hours",
    priceLabel: "US$250 per certificate",
    audience: "Teenagers, ministry leaders, small group leaders, marketplace believers, and Christian creatives.",
    learn: "Six short Biblical Studies tracks, each shaped for the people it serves.",
    next: "Choose the one track written for you. US$250 covers that track.",
    fit: "Choose a track for youth, leadership, the workplace, or creative ministry.",
  },
  {
    key: "advanced",
    linkLabel: "Advanced Certificates",
    title: "Advanced Certificate in Biblical Studies",
    href: "/programs/advanced-certificate",
    image: "/assets/programs/advanced-2026.webp",
    imageAlt: "An instructor teaching from an open Bible to a class",
    availability: "intake",
    hoursLabel: `${curriculum.program.total_hours} program hours`,
    priceLabel: "US$250 per certificate · US$1,000 full program",
    audience: "Pastors, ministry leaders, Bible teachers, church workers, small group leaders, missionaries, and new believers.",
    learn: "Five certificates: Systematic Theology, Biblical Foundations, Old Testament Survey, New Testament Survey, and Spiritual Formation.",
    next: "Study one certificate at a time, pass each topic quiz and course assessment at 80%, and complete all five for the Advanced Certificate.",
    fit: "Study biblical theology in depth and prepare to teach or lead in ministry.",
  },
];

export function getProgram(key: ProgramSummary["key"]): ProgramSummary {
  return PROGRAMS.find((program) => program.key === key)!;
}

export type BasicCertificate = {
  slug: string;
  audience: string;
  ages?: string;
  description: string;
  hours: number;
  modules: { title: string; hours: number }[];
};

/** The six Basic Certificate catalogs. Teenagers: 40 program hours; the other five: 50. */
export const BASIC_CERTIFICATES: readonly BasicCertificate[] = [
  {
    slug: "teenagers",
    audience: "Teenagers",
    ages: "Ages 13–18",
    description: "Explore what you believe in 20 sessions through conversations about school, friendships and life online. Put your faith into practice with a team project and a 30-day growth plan.",
    hours: 40,
    modules: [
      { title: "What We Believe", hours: 8 },
      { title: "How to Read the Bible", hours: 6 },
      { title: "The Old Testament Story", hours: 6 },
      { title: "Jesus & the New Testament", hours: 8 },
      { title: "Living Our Faith", hours: 12 },
    ],
  },
  {
    slug: "ministry-leaders",
    audience: "Pastors, Teachers & Ministry Leaders",
    description: "Practice moving from a Bible passage to a lesson or sermon, and explore the responsibilities of leading a ministry.",
    hours: 50,
    modules: [
      { title: "Essential Theology for Ministry Leaders", hours: 8 },
      { title: "Biblical Interpretation & Teaching Preparation", hours: 10 },
      { title: "Teaching from the Old Testament", hours: 6 },
      { title: "Teaching from the New Testament", hours: 8 },
      { title: "Ministry Essentials", hours: 10 },
      { title: "Spiritual Formation & Responsible Leadership", hours: 8 },
    ],
  },
  {
    slug: "fivefold",
    audience: "Apostles, Prophets & Evangelists",
    description: "Study how Scripture describes these three ministries and how discernment and accountability guide their practice.",
    hours: 50,
    modules: [
      { title: "Essential Theology for Fivefold Ministry", hours: 8 },
      { title: "Biblical Interpretation & Discernment", hours: 10 },
      { title: "Fivefold Foundations in the Old Testament", hours: 6 },
      { title: "The Offices & Their Gifts in the New Testament", hours: 8 },
      { title: "Apostolic, Prophetic & Evangelistic Essentials", hours: 10 },
      { title: "Spiritual Formation & Responsible Leadership", hours: 8 },
    ],
  },
  {
    slug: "small-group-leaders",
    audience: "Small Group & Church Volunteer Leaders",
    description: "Learn to prepare a Bible study, guide a group discussion and lead volunteers through service.",
    hours: 50,
    modules: [
      { title: "Essential Theology", hours: 8 },
      { title: "Interpretation & Study Preparation", hours: 10 },
      { title: "Teaching the Old Testament", hours: 6 },
      { title: "Teaching the New Testament", hours: 8 },
      { title: "Small Group & Ministry Essentials", hours: 10 },
      { title: "Spiritual Formation & Servant Leadership", hours: 8 },
    ],
  },
  {
    slug: "marketplace",
    audience: "Believers in the Marketplace",
    description: "Explore how biblical wisdom shapes decisions at work, relationships with colleagues and leadership.",
    hours: 50,
    modules: [
      { title: "Essential Theology for Every Believer", hours: 8 },
      { title: "Biblical Interpretation & Personal Study", hours: 10 },
      { title: "Wisdom for Work from the Old Testament", hours: 6 },
      { title: "Faith & Life from the New Testament", hours: 8 },
      { title: "Faith at Work Essentials", hours: 10 },
      { title: "Spiritual Formation & Marketplace Leadership", hours: 8 },
    ],
  },
  {
    slug: "creatives",
    audience: "Christian Creatives",
    description: "Study beauty and storytelling in Scripture and consider how your creative work can express faith and serve others.",
    hours: 50,
    modules: [
      { title: "Essential Theology for Every Believer", hours: 8 },
      { title: "Biblical Interpretation & Personal Study", hours: 10 },
      { title: "Beauty & Story in the Old Testament", hours: 6 },
      { title: "Story & Witness in the New Testament", hours: 8 },
      { title: "Creative Ministry Essentials", hours: 10 },
      { title: "Spiritual Formation & Creative Leadership", hours: 8 },
    ],
  },
];

export const ACADEMIES: readonly string[] = [
  "Grace Academy",
  "Faith Academy",
  "Prayer Academy",
  "Purpose Academy",
  "Power & Authority Academy",
  "Health & Healing Academy",
  "Dating & Relationship Academy",
  "Leadership Academy",
  "School of the Spirit Academy",
  "End-Time Events Academy",
  "Marriage Academy",
  "Parenting Academy",
  "Mission & Evangelism Academy",
  "Prosperity & Stewardship Academy",
  "Signs & Wonders Academy",
  "Church Administration Academy",
  "Helps Ministry Academy",
  "Media Ministry Academy",
  "Pentecostal & Charismatic Revival Academy",
  "Church History Academy",
  "Christian Apologetics Academy",
  "Worship Ministry Academy",
  "Teen & Children Ministry Academy",
  "Youth Ministry Academy",
];

/** The combined academy catalog lists 20 hours unless a longer course is specified. */
const extendedAcademyHours: Record<string, number> = {
  "Church Planting Academy": 24,
  "Faith Academy": 24,
  "Grace Academy": 24,
  "Identity & Redemption Academy": 24,
  "Marriage Academy": 24,
  "Prosperity & Stewardship Academy": 28,
  "Signs & Wonders Academy": 36,
  "The Five-Fold Ministry Offices Academy": 28,
  "Wisdom for Living Academy": 24,
};

export function academyHours(title: string) {
  return extendedAcademyHours[title] ?? 20;
}

export const BELIEVERS_CLASSES = [
  { title: "The New Covenant", videoId: "0IWX-fwHmu0" },
  { title: "Identity in Christ", videoId: "rebnFvX6r_8" },
  { title: "The Word: The Agent of Change", videoId: "4CzCbnx0eEU" },
  { title: "The Ministry of the Holy Spirit", videoId: "2EEpawrfzMM" },
  { title: "Spiritual Authority and Prayer", videoId: "-zxEVgYMbeU" },
  { title: "Purpose and Calling", videoId: "zRPiNwnmVbs" },
  { title: "Stewardship and Missional Lifestyle", videoId: "RLbRya09Mn8" },
] as const;

export const BASIC_OFFERS = BASIC_CERTIFICATES.map((track) => ({
  product: "basic-" + track.slug, title: "Certificate in Biblical Studies for " + track.audience, amount: 250,
}));
export const BASIC_PASS = { product: "basic-certificates", title: "Basic Certificates · all six tracks", amount: 250 } as const;
export const ACADEMY_OFFERS = ACADEMIES.map((title) => ({
  product: "academy-" + title.replace(/ Academy$/, "").toLowerCase().replace(/ & /g, "-and-").replace(/[^a-z0-9]+/g, "-"),
  title, amount: ACADEMY_PRICE,
}));

export function programOffer(product: unknown) {
  return product === BASIC_PASS.product ? BASIC_PASS : BASIC_OFFERS.find((offer) => offer.product === product) ?? ACADEMY_OFFERS.find((offer) => offer.product === product);
}

export function basicCatalog(slug: string) {
  return sourceCatalogs.basic[slug as keyof typeof sourceCatalogs.basic];
}
export function academyCatalog(title: string) {
  return sourceCatalogs.academy[title as keyof typeof sourceCatalogs.academy];
}

export function ownsBasicPass(records: { product: string; status: string; accessSuspendedAt?: string | null }[]) {
  return records.some((r) => r.product === BASIC_PASS.product && r.status === "active" && !r.accessSuspendedAt);
}
