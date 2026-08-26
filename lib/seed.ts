import type { ProjectMaster, ResponsibilityGroup, Resume, ResumeProject, StoreState } from "./types";
import { DEFAULT_SECTIONS } from "./types";
import {
  CLIENTS,
  EMPLOYEES,
  PROJECTS,
  SKILLS,
  SUMMARIES,
  TEMPLATES,
} from "./seed-masters";

export { CLIENTS, EMPLOYEES, PROJECTS, SKILLS, SUMMARIES, TEMPLATES };

const byId = <T extends { id: string }>(list: T[], id: string): T => {
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error(`Seed reference not found: ${id}`);
  return found;
};

const P = (id: string) => byId(PROJECTS, id);
const S = (id: string) => byId(SUMMARIES, id);

function group(id: string, category: string, skills: string[]) {
  return { id, category, skills };
}

/** Clone a master project into a resume project. Never shares references. */
function cloneProject(
  key: string,
  master: ProjectMaster,
  opts: { role?: string; keep?: number; technologies?: string[]; description?: string } = {},
): ResumeProject {
  const keep = opts.keep ?? master.responsibilities.length;
  return {
    id: `rp_${key}`,
    sourceId: master.id,
    title: master.title,
    role: opts.role ?? "",
    technologies: opts.technologies ? [...opts.technologies] : [...master.technologies],
    database: master.database,
    description: opts.description ?? master.description,
    responsibilities: master.responsibilities.slice(0, keep).map((text, i) => ({
      id: `rr_${key}_${i}`,
      text,
    })),
  };
}

function summaryBlocks(key: string, summaryId: string, keep?: number) {
  const master = S(summaryId);
  return master.bullets.slice(0, keep ?? master.bullets.length).map((text, i) => ({
    id: `rsb_${key}_${i}`,
    sourceId: summaryId,
    text,
  }));
}

const sections = () => DEFAULT_SECTIONS.map((s) => ({ ...s }));

const RESUMES: Resume[] = [
  {
    /* Reproduces the approved company file
       "Madhavan Senior Java Developer (19Aug2026).docx" so the on-screen
       document and the generated .docx can be compared against the source. */
    id: "rs_1000",
    employeeId: "em_madhavan",
    clientId: "cl_abc",
    employeeName: "Madhavan. S",
    employeeCode: "EMP-1001",
    qualification: "M.C.A (Master of Computer Application)",
    designation: "Senior Java Developer",
    experienceYears: 8,
    experienceMonths: 0,
    experienceLabel: "8+ Years",
    status: "Submitted",
    submissionDate: "2026-08-19",
    templateId: "tp_corp_v3",
    templateVersion: 3,
    summaryBlocks: summaryBlocks("1000", "sm_java"),
    skillGroups: [
      group("rg_1000_1", "Programming Languages", [
        "Core Java",
        "Java 8+",
        "JDBC",
        "Servlets",
        "JSP",
      ]),
      group("rg_1000_2", "Frameworks & Architecture", [
        "Spring Boot",
        "Spring Framework",
        "Microservices",
        "MVC",
        "RESTful Web Services",
      ]),
      group("rg_1000_3", "Scripting Languages", ["JavaScript (ES6+)", "jQuery"]),
      group("rg_1000_4", "Markup & Data Formats", ["HTML5", "XML", "JSON"]),
      group("rg_1000_5", "Databases", ["MySQL", "MongoDB"]),
      group("rg_1000_6", "Version Control", ["Git", "GitLab", "SVN"]),
      group("rg_1000_7", "Development IDEs", ["IntelliJ IDEA", "Eclipse"]),
      group("rg_1000_8", "Web/Application Servers", ["Apache Tomcat"]),
      group("rg_1000_9", "API & Integration", [
        "REST APIs",
        "Third-Party API Integration",
        "JSON",
      ]),
      group("rg_1000_10", "Payment Integration", ["Razorpay", "Stripe"]),
      group("rg_1000_11", "Cloud & Services", [
        "Firebase Authentication",
        "Firebase Realtime Database",
        "Firebase Storage",
        "Firebase Cloud Messaging",
      ]),
      group("rg_1000_12", "Project Management", ["Jira"]),
      group("rg_1000_13", "AI-Assisted Development", ["Claude Code", "Cursor", "Codex"]),
      group("rg_1000_14", "Development Practices", [
        "SDLC",
        "Agile / Scrum",
        "Waterfall",
        "Design Patterns",
        "MVC",
        "Clean Code",
        "Code Review",
        "Performance Optimization",
        "Team Collaboration and Mentoring",
      ]),
    ],
    experience: [
      {
        id: "rx_1000_1",
        company: "Shenll Technologies",
        role: "Senior Java Developer",
        period: "2018 — Present",
        location: "Chennai, IN",
      },
    ],
    projects: [
      cloneProject("1000a", P("pj_megathil")),
      cloneProject("1000b", P("pj_bajaj")),
      cloneProject("1000c", P("pj_f2b")),
    ],
    education: "M.C.A (Master of Computer Application)",
    certifications: [],
    sections: sections(),
    createdAt: "2026-08-19T10:47:00.000Z",
    updatedAt: "2026-08-19T10:47:00.000Z",
  },
  {
    id: "rs_1001",
    employeeId: "em_shan",
    clientId: "cl_abc",
    employeeName: "Shanmugam Sundaram P",
    employeeCode: "EMP-1024",
    qualification: "MCA",
    designation: "Full Stack Developer (ReactJS and NodeJS)",
    experienceYears: 12,
    experienceMonths: 0,
    experienceLabel: "12+ Years",
    status: "Submitted",
    submissionDate: "2026-08-11",
    templateId: "tp_corp_v2",
    templateVersion: 2,
    summaryBlocks: summaryBlocks("1001", "sm_fullstack"),
    skillGroups: [
      group("rg_1001_1", "Web Frameworks", ["ReactJS", "Express.js", "Next.js"]),
      group("rg_1001_2", "Frontend Development", [
        "ReactJS",
        "JavaScript (ES6+)",
        "HTML5",
        "CSS3",
        "Redux Toolkit",
        "Material UI",
      ]),
      group("rg_1001_3", "Backend Development", ["Node.js", "Express.js", "REST APIs", "WebSocket"]),
      group("rg_1001_4", "Databases", ["MongoDB", "MySQL", "MSSQL Server 2012+", "PostgreSQL"]),
      group("rg_1001_5", "Queueing System", ["AWS SQS"]),
      group("rg_1001_6", "Task Queues & Background Jobs", ["Bull", "Agenda.js"]),
      group("rg_1001_7", "Cloud Platforms", [
        "AWS (EC2, S3, Lambda)",
        "Azure",
        "Google Cloud Platform",
      ]),
      group("rg_1001_8", "Containerization & Orchestration", ["Docker", "Kubernetes"]),
      group("rg_1001_9", "CI/CD & DevOps", ["GitHub Actions", "GitLab CI/CD", "Jenkins"]),
    ],
    experience: [
      { id: "rx_1001_1", company: "Shenll Technologies", role: "Technical Lead", period: "Jul 2019 — Present", location: "Chennai, IN" },
      { id: "rx_1001_2", company: "Nexwave Systems", role: "Senior Software Engineer", period: "Mar 2015 — Jun 2019", location: "Chennai, IN" },
      { id: "rx_1001_3", company: "Bluecrest Softwares", role: "Software Engineer", period: "Aug 2013 — Feb 2015", location: "Madurai, IN" },
    ],
    projects: [
      cloneProject("1001a", P("pj_chargeback"), { role: "Senior React Developer" }),
      cloneProject("1001b", P("pj_bodywell"), { role: "Full Stack Developer", keep: 4 }),
      cloneProject("1001c", P("pj_viafone"), { role: "Module Lead", keep: 4 }),
    ],
    education: "Master of Computer Applications (MCA), Anna University — 2013",
    certifications: ["AWS Certified Developer – Associate", "Certified Scrum Master (CSM)"],
    sections: sections(),
    createdAt: "2026-08-04T06:12:00.000Z",
    updatedAt: "2026-08-11T11:40:00.000Z",
  },
  {
    id: "rs_1002",
    employeeId: "em_arun",
    clientId: "cl_abc",
    employeeName: "Arun Kumar",
    employeeCode: "EMP-1031",
    qualification: "B.E. Computer Science",
    designation: "Senior React Developer",
    experienceYears: 6,
    experienceMonths: 6,
    experienceLabel: "6+ Years",
    status: "Submitted",
    submissionDate: "2026-08-18",
    templateId: "tp_corp_v2",
    templateVersion: 2,
    summaryBlocks: summaryBlocks("1002", "sm_react"),
    skillGroups: [
      group("rg_1002_1", "Web Frameworks", ["ReactJS", "Next.js"]),
      group("rg_1002_2", "Frontend Development", ["TypeScript", "Redux Toolkit", "Tailwind CSS", "CSS3"]),
      group("rg_1002_3", "Databases", ["MongoDB"]),
      group("rg_1002_4", "Testing", ["Jest", "Playwright"]),
      group("rg_1002_5", "Tools & Practices", ["Git", "Agile / Scrum", "Figma"]),
    ],
    experience: [
      { id: "rx_1002_1", company: "Shenll Technologies", role: "Senior Frontend Engineer", period: "Jan 2022 — Present", location: "Coimbatore, IN" },
      { id: "rx_1002_2", company: "Pixelmint Labs", role: "Frontend Engineer", period: "Jul 2019 — Dec 2021", location: "Coimbatore, IN" },
    ],
    projects: [
      cloneProject("1002a", P("pj_retail"), { role: "Senior React Developer" }),
      cloneProject("1002b", P("pj_bodywell"), { role: "Frontend Developer", keep: 3 }),
    ],
    education: "B.E. Computer Science, PSG College of Technology — 2019",
    certifications: ["Meta Front-End Developer Professional Certificate"],
    sections: sections(),
    createdAt: "2026-08-12T09:30:00.000Z",
    updatedAt: "2026-08-18T07:15:00.000Z",
  },
  {
    id: "rs_1003",
    employeeId: "em_arun",
    clientId: "cl_qan",
    employeeName: "Arun Kumar",
    employeeCode: "EMP-1031",
    qualification: "B.E. Computer Science",
    designation: "Frontend Developer",
    experienceYears: 5,
    experienceMonths: 0,
    experienceLabel: "5 Years",
    status: "Draft",
    submissionDate: null,
    templateId: "tp_corp_v2",
    templateVersion: 2,
    summaryBlocks: summaryBlocks("1003", "sm_react", 3),
    skillGroups: [
      group("rg_1003_1", "Web Frameworks", ["ReactJS"]),
      group("rg_1003_2", "Frontend Development", ["TypeScript", "Tailwind CSS"]),
    ],
    experience: [
      { id: "rx_1003_1", company: "Shenll Technologies", role: "Senior Frontend Engineer", period: "Jan 2022 — Present", location: "Coimbatore, IN" },
    ],
    projects: [cloneProject("1003a", P("pj_retail"), { role: "Frontend Developer", keep: 3 })],
    education: "B.E. Computer Science, PSG College of Technology — 2019",
    certifications: [],
    sections: sections(),
    createdAt: "2026-08-19T13:05:00.000Z",
    updatedAt: "2026-08-20T10:22:00.000Z",
  },
  {
    id: "rs_1004",
    employeeId: "em_priya",
    clientId: "cl_xyz",
    employeeName: "Priya Singh",
    employeeCode: "EMP-1044",
    qualification: "M.Tech Software Engineering",
    designation: "Senior Java Developer",
    experienceYears: 8,
    experienceMonths: 0,
    experienceLabel: "8+ Years",
    status: "Ready",
    submissionDate: null,
    templateId: "tp_corp_v2",
    templateVersion: 2,
    summaryBlocks: summaryBlocks("1004", "sm_backend"),
    skillGroups: [
      group("rg_1004_1", "Backend Development", ["Java", "Spring Boot", "REST APIs"]),
      group("rg_1004_2", "Queueing System", ["Apache Kafka", "RabbitMQ"]),
      group("rg_1004_3", "Databases", ["PostgreSQL", "Redis"]),
      group("rg_1004_4", "Containerization & Orchestration", ["Docker", "Kubernetes"]),
    ],
    experience: [
      { id: "rx_1004_1", company: "Shenll Technologies", role: "Senior Backend Engineer", period: "Apr 2020 — Present", location: "Bengaluru, IN" },
      { id: "rx_1004_2", company: "Corevault Systems", role: "Software Engineer", period: "Jun 2017 — Mar 2020", location: "Bengaluru, IN" },
    ],
    projects: [
      cloneProject("1004a", P("pj_insure"), { role: "Senior Java Developer" }),
      cloneProject("1004b", P("pj_viafone"), { role: "Backend Developer", keep: 3 }),
    ],
    education: "M.Tech Software Engineering, VIT Vellore — 2017",
    certifications: ["Oracle Certified Professional, Java SE 11"],
    sections: sections(),
    createdAt: "2026-08-14T05:44:00.000Z",
    updatedAt: "2026-08-20T06:30:00.000Z",
  },
  {
    id: "rs_1005",
    employeeId: "em_rahul",
    clientId: "cl_fin",
    employeeName: "Rahul Sharma",
    employeeCode: "EMP-1052",
    qualification: "B.Tech Information Technology",
    designation: "DevOps Engineer",
    experienceYears: 9,
    experienceMonths: 0,
    experienceLabel: "9+ Years",
    status: "Submitted",
    submissionDate: "2026-07-25",
    templateId: "tp_corp_v1",
    templateVersion: 1,
    summaryBlocks: summaryBlocks("1005", "sm_devops"),
    skillGroups: [
      group("rg_1005_1", "Containerization & Orchestration", ["Docker", "Kubernetes", "Helm"]),
      group("rg_1005_2", "CI/CD & DevOps", ["GitHub Actions", "Terraform", "Jenkins"]),
      group("rg_1005_3", "Cloud Platforms", ["AWS (EC2, S3, Lambda)", "Azure"]),
    ],
    experience: [
      { id: "rx_1005_1", company: "Shenll Technologies", role: "Platform Engineer", period: "Feb 2021 — Present", location: "Pune, IN" },
      { id: "rx_1005_2", company: "Trinet Cloud", role: "DevOps Engineer", period: "Sep 2016 — Jan 2021", location: "Pune, IN" },
    ],
    projects: [
      cloneProject("1005a", P("pj_retail"), { role: "DevOps Engineer", keep: 3 }),
      cloneProject("1005b", P("pj_fraud"), { role: "Platform Engineer", keep: 3 }),
    ],
    education: "B.Tech Information Technology, COEP Pune — 2016",
    certifications: ["Certified Kubernetes Administrator (CKA)", "HashiCorp Terraform Associate"],
    sections: sections(),
    createdAt: "2026-07-18T08:00:00.000Z",
    updatedAt: "2026-07-25T09:12:00.000Z",
  },
  {
    id: "rs_1006",
    employeeId: "em_meera",
    clientId: "cl_agi",
    employeeName: "Meera Krishnan",
    employeeCode: "EMP-1067",
    qualification: "B.Sc Computer Science",
    designation: "QA Automation Engineer",
    experienceYears: 5,
    experienceMonths: 6,
    experienceLabel: "5.5 Years",
    status: "Submitted",
    submissionDate: "2026-06-11",
    templateId: "tp_corp_v1",
    templateVersion: 1,
    summaryBlocks: summaryBlocks("1006", "sm_qa"),
    skillGroups: [
      group("rg_1006_1", "Testing", ["Playwright", "Cypress", "Selenium", "Jest"]),
      group("rg_1006_2", "Tools & Practices", ["Git", "Jira", "Agile / Scrum"]),
    ],
    experience: [
      { id: "rx_1006_1", company: "Shenll Technologies", role: "QA Automation Engineer", period: "May 2021 — Present", location: "Chennai, IN" },
      { id: "rx_1006_2", company: "Kernel QA Services", role: "QA Analyst", period: "Jul 2020 — Apr 2021", location: "Chennai, IN" },
    ],
    projects: [cloneProject("1006a", P("pj_bodywell"), { role: "QA Automation Engineer", keep: 4 })],
    education: "B.Sc Computer Science, Loyola College — 2020",
    certifications: ["ISTQB Certified Tester – Foundation Level"],
    sections: sections(),
    createdAt: "2026-06-02T07:20:00.000Z",
    updatedAt: "2026-06-11T12:00:00.000Z",
  },
  {
    id: "rs_1007",
    employeeId: "em_david",
    clientId: "cl_nor",
    employeeName: "David Fernandes",
    employeeCode: "EMP-1078",
    qualification: "B.E. Electronics",
    designation: "Technical Lead — Enterprise Applications",
    experienceYears: 14,
    experienceMonths: 0,
    experienceLabel: "14+ Years",
    status: "Submitted",
    submissionDate: "2026-08-05",
    templateId: "tp_corp_v2",
    templateVersion: 2,
    summaryBlocks: summaryBlocks("1007", "sm_lead"),
    skillGroups: [
      group("rg_1007_1", "Web Frameworks", ["ReactJS", "Angular"]),
      group("rg_1007_2", "Backend Development", ["Node.js", ".NET Core", "REST APIs"]),
      group("rg_1007_3", "Cloud Platforms", ["AWS (EC2, S3, Lambda)"]),
      group("rg_1007_4", "Tools & Practices", ["Agile / Scrum", "Jira", "Git"]),
    ],
    experience: [
      { id: "rx_1007_1", company: "Shenll Technologies", role: "Technical Lead", period: "Nov 2018 — Present", location: "Hyderabad, IN" },
      { id: "rx_1007_2", company: "Vertex Enterprise", role: "Senior Engineer", period: "Jan 2014 — Oct 2018", location: "Hyderabad, IN" },
      { id: "rx_1007_3", company: "Sunbeam Infotech", role: "Software Engineer", period: "Aug 2011 — Dec 2013", location: "Hyderabad, IN" },
    ],
    projects: [
      cloneProject("1007a", P("pj_viafone"), { role: "Technical Lead" }),
      cloneProject("1007b", P("pj_insure"), { role: "Solution Lead", keep: 3 }),
    ],
    education: "B.E. Electronics & Communication, Osmania University — 2011",
    certifications: ["AWS Certified Solutions Architect – Professional", "SAFe Agilist"],
    sections: sections(),
    createdAt: "2026-07-29T10:10:00.000Z",
    updatedAt: "2026-08-05T14:45:00.000Z",
  },
  {
    id: "rs_1008",
    employeeId: "em_nisha",
    clientId: "cl_fin",
    employeeName: "Nisha Patel",
    employeeCode: "EMP-1090",
    qualification: "M.Sc Statistics",
    designation: "Data Engineer",
    experienceYears: 4,
    experienceMonths: 9,
    experienceLabel: "4+ Years",
    status: "Draft",
    submissionDate: null,
    templateId: "tp_corp_v2",
    templateVersion: 2,
    summaryBlocks: summaryBlocks("1008", "sm_data"),
    skillGroups: [
      group("rg_1008_1", "Backend Development", ["Python"]),
      group("rg_1008_2", "Queueing System", ["Apache Kafka"]),
      group("rg_1008_3", "Task Queues & Background Jobs", ["Celery"]),
      group("rg_1008_4", "Cloud Platforms", ["Google Cloud Platform"]),
    ],
    experience: [
      { id: "rx_1008_1", company: "Shenll Technologies", role: "Data Engineer", period: "Mar 2022 — Present", location: "Ahmedabad, IN" },
    ],
    projects: [cloneProject("1008a", P("pj_fraud"), { role: "Data Engineer" })],
    education: "M.Sc Statistics, Gujarat University — 2021",
    certifications: ["Google Professional Data Engineer"],
    sections: sections(),
    createdAt: "2026-08-20T04:15:00.000Z",
    updatedAt: "2026-08-21T05:02:00.000Z",
  },
  {
    id: "rs_1009",
    employeeId: "em_vikram",
    clientId: "cl_agi",
    employeeName: "Vikram Iyer",
    employeeCode: "EMP-1103",
    qualification: "B.Tech Computer Science",
    designation: "React Native Developer",
    experienceYears: 7,
    experienceMonths: 0,
    experienceLabel: "7 Years",
    status: "Ready",
    submissionDate: null,
    templateId: "tp_modern_v1",
    templateVersion: 1,
    summaryBlocks: summaryBlocks("1009", "sm_react", 4),
    skillGroups: [
      group("rg_1009_1", "Frontend Development", ["React Native", "TypeScript"]),
      group("rg_1009_2", "Backend Development", ["Node.js", "WebSocket"]),
      group("rg_1009_3", "Databases", ["MongoDB"]),
    ],
    experience: [
      { id: "rx_1009_1", company: "Shenll Technologies", role: "Mobile Developer", period: "Jun 2020 — Present", location: "Kochi, IN" },
      { id: "rx_1009_2", company: "Appstride", role: "Junior Developer", period: "Jul 2018 — May 2020", location: "Kochi, IN" },
    ],
    projects: [cloneProject("1009a", P("pj_telemed"), { role: "React Native Developer" })],
    education: "B.Tech Computer Science, NIT Calicut — 2018",
    certifications: ["Google Associate Android Developer"],
    sections: sections(),
    createdAt: "2026-08-16T11:00:00.000Z",
    updatedAt: "2026-08-19T08:30:00.000Z",
  },
  {
    id: "rs_1010",
    employeeId: "em_shan",
    clientId: "cl_qan",
    employeeName: "Shanmugam Sundaram P",
    employeeCode: "EMP-1024",
    qualification: "MCA",
    designation: "Solution Architect",
    experienceYears: 12,
    experienceMonths: 4,
    experienceLabel: "12+ Years",
    status: "Archived",
    submissionDate: "2026-05-14",
    templateId: "tp_corp_v1",
    templateVersion: 1,
    summaryBlocks: summaryBlocks("1010", "sm_lead", 3),
    skillGroups: [
      group("rg_1010_1", "Web Frameworks", ["ReactJS", "Next.js"]),
      group("rg_1010_2", "Cloud Platforms", ["AWS (EC2, S3, Lambda)", "Azure"]),
    ],
    experience: [
      { id: "rx_1010_1", company: "Shenll Technologies", role: "Technical Lead", period: "Jul 2019 — Present", location: "Chennai, IN" },
    ],
    projects: [cloneProject("1010a", P("pj_retail"), { role: "Solution Architect", keep: 3 })],
    education: "Master of Computer Applications (MCA), Anna University — 2013",
    certifications: ["AWS Certified Developer – Associate"],
    sections: sections(),
    createdAt: "2026-05-06T06:00:00.000Z",
    updatedAt: "2026-05-14T15:20:00.000Z",
  },
];

/* PRD 14: the skill master must never hold two records with the same name.
   Fail loudly at load rather than shipping a split master list. */
(function assertUniqueSkillNames() {
  const seen = new Map<string, string>();
  for (const skill of SKILLS) {
    const key = skill.name.trim().toLowerCase().replace(/\s+/g, " ");
    const clash = seen.get(key);
    if (clash) {
      throw new Error(
        `Duplicate master skill "${skill.name}" (${clash} and ${skill.id}). ` +
          "Skill names are unique; change the category on the existing record instead.",
      );
    }
    seen.set(key, skill.id);
  }
})();

const RESPONSIBILITY_GROUPS: ResponsibilityGroup[] = [
  {
    id: "rg_frontend",
    title: "Frontend Developer",
    responsibilities: [
      "Developed responsive UI components using ReactJS and NextJS.",
      "Integrated RESTful APIs and managed state using Redux/Context API.",
      "Collaborated with designers to implement pixel-perfect UI from Figma.",
      "Optimized page performance using lazy loading and code splitting.",
      "Wrote unit and integration tests using Jest and React Testing Library.",
      "Participated in code reviews and maintained coding standards.",
    ],
  },
  {
    id: "rg_backend",
    title: "Backend Developer",
    responsibilities: [
      "Designed and developed RESTful APIs using Spring Boot / Node.js.",
      "Implemented authentication and authorization using JWT and OAuth2.",
      "Designed and optimized database schemas for MySQL and MongoDB.",
      "Integrated third-party payment gateways (Razorpay, Stripe).",
      "Deployed microservices using Docker and Kubernetes on AWS/GCP.",
      "Wrote unit and integration tests using JUnit and Mockito.",
    ],
  },
  {
    id: "rg_fullstack",
    title: "Full Stack Developer",
    responsibilities: [
      "Built end-to-end web applications using ReactJS (frontend) and Node.js/Spring Boot (backend).",
      "Developed and consumed RESTful and GraphQL APIs.",
      "Managed CI/CD pipelines using GitHub Actions and Jenkins.",
      "Implemented role-based access control and secure authentication flows.",
      "Participated in Agile ceremonies including sprint planning and retrospectives.",
    ],
  },
];

/** Fresh in-memory state. Called once per page load, so a browser
    refresh discards every change and returns to this baseline. */
export function createInitialState(): StoreState {
  return {
    employees: EMPLOYEES.map((e) => ({ ...e })),
    clients: CLIENTS.map((c) => ({ ...c })),
    skills: SKILLS.map((s) => ({ ...s })),
    projects: PROJECTS.map((p) => ({ ...p })),
    summaries: SUMMARIES.map((s) => ({ ...s })),
    responsibilityGroups: RESPONSIBILITY_GROUPS.map((g) => ({ ...g, responsibilities: [...g.responsibilities] })),
    templates: TEMPLATES.map((t) => ({ ...t })),
    resumes: RESUMES.map((r) => ({ ...r })),
    toasts: [],
  };
}
