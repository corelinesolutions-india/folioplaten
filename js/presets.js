// Folioplaten presets, data structures, and pure helpers
export const STORAGE_KEY = "folioplaten:v1";
export const VERSIONS_KEY = "folioplaten:versions:v1";
export const MAX_VERSIONS = 5;

export const PAPER_SIZES = {
  letter: { id: "letter", label: "US Letter", short: "US Letter · 8.5 × 11 in", widthPt: 612, heightPt: 792 },
  a4: { id: "a4", label: "A4", short: "A4 · 210 × 297 mm", widthPt: 595.28, heightPt: 841.89 },
};

export const LAYOUTS = {
  classic: { id: "classic", label: "Classic" },
  compact: { id: "compact", label: "Compact" },
  ats: { id: "ats", label: "ATS" },
};

export const WORDINGS = {
  resume: { id: "resume", label: "Resume", summaryHeading: "Summary", fileSuffix: "resume", docTitle: "Resume" },
  cv: { id: "cv", label: "CV", summaryHeading: "Personal statement", fileSuffix: "cv", docTitle: "CV" },
};

function makeUsResume({ layout = "classic", simple = false } = {}) {
  const sections = [];
  if (!simple) {
    sections.push({
      id: "summary",
      type: "summary",
      heading: "Summary",
      text: "Detail-oriented operations coordinator with four years of experience managing vendor schedules, office logistics, and front-desk support for busy teams.",
    });
  }
  sections.push(
    {
      id: "experience",
      type: "entries",
      heading: "Experience",
      entries: [
        {
          id: "exp-1",
          role: "Operations Coordinator",
          org: "Alder & Finch",
          location: "Portland, OR",
          dates: "2023 – Present",
          bullets: [
            "Coordinated weekly scheduling, supply orders, and facility requests for a 45-person office.",
            "Built shared spreadsheet trackers that cut invoice approval turnaround from six days to two.",
          ],
        },
        {
          id: "exp-2",
          role: "Office Assistant",
          org: "Harbour Lane Library",
          location: "Portland, OR",
          dates: "2021 – 2023",
          bullets: [
            "Assisted patrons with account enquiries, room bookings, and catalogue lookups across busy shifts.",
            "Audited monthly supply inventory and prepared quarterly usage summaries for branch leadership.",
          ],
        },
      ],
    },
    {
      id: "education",
      type: "entries",
      heading: "Education",
      entries: [
        {
          id: "edu-1",
          role: "BA, Communication",
          org: "Example State University",
          location: "Portland, OR",
          dates: "2021",
          bullets: [],
        },
      ],
    },
    {
      id: "skills",
      type: "skills",
      heading: "Skills",
      text: "Scheduling, Spreadsheets, Customer service, Inventory, Vendor coordination, Written communication",
    }
  );

  return {
    wording: "resume",
    layout,
    paper: "letter",
    contact: {
      name: "Maya Ellison",
      title: "Operations Coordinator",
      location: "Portland, OR",
      email: "maya.ellison@example.com",
      phone: "(503) 555-0142",
      links: "https://mayaellison.example.com",
    },
    sections,
  };
}

function makeUkCv({ layout = "classic" } = {}) {
  return {
    wording: "cv",
    layout,
    paper: "a4",
    contact: {
      name: "Hannah Patel",
      title: "Operations Coordinator",
      location: "Bristol, UK",
      email: "hannah.patel@example.com",
      phone: "+44 7700 900412",
      links: "https://hannahpatel.example.com",
    },
    sections: [
      {
        id: "summary",
        type: "summary",
        heading: "Personal statement",
        text: "Organised operations coordinator with four years of experience supporting office administration, supplier scheduling, and customer enquiries across public and private teams.",
      },
      {
        id: "experience",
        type: "entries",
        heading: "Experience",
        entries: [
          {
            id: "exp-1",
            role: "Operations Coordinator",
            org: "Alder & Finch Ltd",
            location: "Bristol",
            dates: "2023 – Present",
            bullets: [
              "Managed weekly staff rotas, supplier deliveries, and facilities maintenance for a 45-person office.",
              "Standardised spreadsheet trackers to reduce purchase-order turnaround from six working days to two.",
            ],
          },
          {
            id: "exp-2",
            role: "Office Assistant",
            org: "Harbour Lane Library",
            location: "Bristol",
            dates: "2021 – 2023",
            bullets: [
              "Handled daily visitor enquiries, room reservations, and catalogue support on a busy service desk.",
              "Maintained monthly stock records and prepared quarterly attendance summaries for branch managers.",
            ],
          },
        ],
      },
      {
        id: "education",
        type: "entries",
        heading: "Education",
        entries: [
          {
            id: "edu-1",
            role: "BA (Hons) Communication",
            org: "University of West Example",
            location: "Bristol",
            dates: "2018 – 2021",
            bullets: [],
          },
        ],
      },
      {
        id: "skills",
        type: "skills",
        heading: "Skills",
        text: "Scheduling, Spreadsheets, Customer service, Stock control, Supplier liaison, Written communication",
      },
      {
        id: "references",
        type: "summary",
        heading: "References",
        text: "References available on request.",
      },
    ],
  };
}

function makeStudentResume() {
  return {
    wording: "resume",
    layout: "classic",
    paper: "letter",
    contact: {
      name: "Daniel Okafor",
      title: "Undergraduate Student · Computer Science",
      location: "Austin, TX",
      email: "daniel.okafor@example.com",
      phone: "(512) 555-0198",
      links: "https://github.com/dokafor-example",
    },
    sections: [
      {
        id: "education",
        type: "entries",
        heading: "Education",
        entries: [
          {
            id: "edu-1",
            role: "BS, Computer Science (Expected May 2027)",
            org: "Example Technical University",
            location: "Austin, TX",
            dates: "2023 – Present",
            bullets: [
              "Relevant coursework: Data Structures, Databases, Web Systems, Human-Computer Interaction.",
            ],
          },
        ],
      },
      {
        id: "projects",
        type: "entries",
        heading: "Projects",
        entries: [
          {
            id: "proj-1",
            role: "Campus Transit Tracker",
            org: "Course Capstone Project",
            location: "Austin, TX",
            dates: "Spring 2026",
            bullets: [
              "Built a mobile web timetable showing live shuttle arrival estimates for four campus routes.",
              "Wrote automated schedule parser tests covering holiday and exam-week timetable changes.",
            ],
          },
        ],
      },
      {
        id: "experience",
        type: "entries",
        heading: "Experience",
        entries: [
          {
            id: "exp-1",
            role: "Peer Lab Assistant (Part-Time)",
            org: "Example Technical University",
            location: "Austin, TX",
            dates: "2024 – Present",
            bullets: [
              "Supported 30+ first-year students during weekly Python and SQL lab sessions.",
              "Documented common setup errors into a shared troubleshooting guide used across six sections.",
            ],
          },
        ],
      },
      {
        id: "skills",
        type: "skills",
        heading: "Skills",
        text: "JavaScript, Python, SQL, HTML & CSS, Git, Technical writing",
      },
    ],
  };
}

export function getPresetState(presetName) {
  switch (presetName) {
    case "cv-maker":
    case "cv-builder":
      return makeUkCv({ layout: "classic" });
    case "cv-template":
      return makeUkCv({ layout: "compact" });
    case "ats-resume":
      return makeUsResume({ layout: "ats" });
    case "resume-template":
      return makeUsResume({ layout: "compact" });
    case "simple-resume":
      return makeUsResume({ layout: "classic", simple: true });
    case "student-resume":
      return makeStudentResume();
    case "resume-builder":
    case "resume-pdf":
    case "home":
    default:
      return makeUsResume({ layout: "classic" });
  }
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function makeFileName(contactName, wording) {
  const suffix = wording === "cv" ? "cv" : "resume";
  const base = (contactName || "untitled")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "untitled"}-${suffix}.pdf`;
}

// Setup-only share hash (#s=...) — NEVER contains personal resume content
export function encodeShareSetup(state) {
  const payload = {
    w: state.wording === "cv" ? "cv" : "resume",
    l: LAYOUTS[state.layout] ? state.layout : "classic",
    p: PAPER_SIZES[state.paper] ? state.paper : "letter",
    o: (state.sections || []).map((s) => s.id),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeShareSetup(rawHash) {
  if (!rawHash || !rawHash.startsWith("#s=")) return { found: false };
  const token = rawHash.slice(3).trim();
  if (!token || !/^[A-Za-z0-9_-]{4,512}$/.test(token)) {
    return { found: true, valid: false };
  }
  try {
    const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!parsed || typeof parsed !== "object") return { found: true, valid: false };
    if (!WORDINGS[parsed.w] || !LAYOUTS[parsed.l] || !PAPER_SIZES[parsed.p]) {
      return { found: true, valid: false };
    }
    const order = Array.isArray(parsed.o)
      ? parsed.o.filter((id) => typeof id === "string" && id.length <= 40)
      : [];
    return {
      found: true,
      valid: true,
      setup: { wording: parsed.w, layout: parsed.l, paper: parsed.p, order },
    };
  } catch {
    return { found: true, valid: false };
  }
}

export function applySetupToState(state, setup) {
  const next = cloneState(state);
  next.wording = setup.wording;
  next.layout = setup.layout;
  next.paper = setup.paper;
  // Update summary section heading to match wording without touching user text
  for (const sec of next.sections) {
    if (sec.type === "summary" && sec.id === "summary") {
      if (sec.heading === "Summary" || sec.heading === "Personal statement") {
        sec.heading = WORDINGS[next.wording].summaryHeading;
      }
    }
  }
  if (Array.isArray(setup.order) && setup.order.length > 0) {
    const byId = new Map(next.sections.map((s) => [s.id, s]));
    const reordered = [];
    for (const id of setup.order) {
      if (byId.has(id)) {
        reordered.push(byId.get(id));
        byId.delete(id);
      }
    }
    for (const rem of byId.values()) reordered.push(rem);
    next.sections = reordered;
  }
  return next;
}

export function createOptionalSection(kind) {
  const uid = `${kind}-${Date.now().toString(36).slice(-4)}`;
  switch (kind) {
    case "projects":
      return {
        id: uid,
        type: "entries",
        heading: "Projects",
        entries: [
          {
            id: `${uid}-1`,
            role: "Project Title",
            org: "Personal or Team Project",
            location: "",
            dates: "2026",
            bullets: ["Describe what you built and the measurable result."],
          },
        ],
      };
    case "certifications":
      return {
        id: uid,
        type: "entries",
        heading: "Certifications",
        entries: [
          {
            id: `${uid}-1`,
            role: "Certificate Name",
            org: "Issuing Organization",
            location: "",
            dates: "2026",
            bullets: [],
          },
        ],
      };
    case "references":
      return {
        id: uid,
        type: "summary",
        heading: "References",
        text: "References available on request.",
      };
    case "summary":
      return {
        id: "summary",
        type: "summary",
        heading: "Summary",
        text: "Concise two-line overview of your experience and main strengths.",
      };
    default:
      return {
        id: uid,
        type: "entries",
        heading: "Additional Experience",
        entries: [
          {
            id: `${uid}-1`,
            role: "Role Title",
            org: "Organization",
            location: "",
            dates: "2025",
            bullets: ["Key contribution or responsibility."],
          },
        ],
      };
  }
}

// Compute layout typography & spacing metrics shared by both PDF engine and preview page-break estimator
export function getLayoutMetrics(layout) {
  if (layout === "compact") {
    return {
      marginX: 44,
      marginTop: 42,
      marginBottom: 42,
      nameSize: 19,
      titleSize: 10.5,
      contactSize: 9.2,
      headingSize: 11,
      bodySize: 9.5,
      metaSize: 9.2,
      lineHeight: 13.2,
      sectionGap: 11,
      entryGap: 7,
      bulletGap: 2.5,
      nameColor: "ink",
      headingRule: true,
    };
  }
  if (layout === "ats") {
    return {
      marginX: 50,
      marginTop: 48,
      marginBottom: 48,
      nameSize: 20,
      titleSize: 11,
      contactSize: 9.8,
      headingSize: 11.5,
      bodySize: 10,
      metaSize: 9.5,
      lineHeight: 14.2,
      sectionGap: 14,
      entryGap: 9,
      bulletGap: 3,
      nameColor: "ink",
      headingRule: false,
    };
  }
  // classic
  return {
    marginX: 48,
    marginTop: 48,
    marginBottom: 48,
    nameSize: 21,
    titleSize: 11,
    contactSize: 9.8,
    headingSize: 11.5,
    bodySize: 10,
    metaSize: 9.5,
    lineHeight: 14.5,
    sectionGap: 15,
    entryGap: 9,
    bulletGap: 3.5,
    nameColor: "ribbon",
    headingRule: true,
  };
}
