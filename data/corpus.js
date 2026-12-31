'use strict';

const BRAND = {
  name: 'Code-A-Nova',
  botName: 'IntelleBot',
  tagline: 'Context-Aware RAG Assistant',
  website: 'https://code-a-nova.in/',
  contactUrl: 'https://code-a-nova.in/contact',
  jobsUrl: 'https://code-a-nova.in/jobs',
  studentPortalUrl: 'https://code-a-nova.in/student-login',
  internshipFormUrl: 'https://code-a-nova.online/internship',
  unstopFullStackUrl: 'https://unstop.com/internships/full-stack-development-internship-code-a-nova-1892133',
  unstopDevUrl: 'https://unstop.com/internships/developer-internship-code-a-nova-1729191',
  unstopDesignUrl: 'https://unstop.com/internships/graphic-design-internship-code-a-nova-1742730',
  termsUrl: 'https://code-a-nova.in/terms',
  social: {
    instagram: '@codeanova.in',
    linkedin: 'Code-A-Nova',
    whatsapp: 'Official Updates & Drives Channel'
  }
};

const INTERNSHIP_TRACKS = [
  {
    role: 'Full Stack Developer Intern (MERN)',
    mode: 'Remote · Work From Home',
    duration: '3 Months',
    schedule: 'Full-Time · 6 days/week · Flexible hours',
    stipend: 'Performance-based (₹1,000/mo listed)',
    skills: ['MongoDB', 'Express.js', 'React.js', 'Node.js', 'REST APIs', 'Nodemailer', 'Redis'],
    projects: 'ERP Management Systems, CRM Platforms & enterprise web apps',
    link: BRAND.unstopFullStackUrl
  },
  {
    role: 'Developer Intern',
    mode: 'Remote · Work From Home',
    duration: '3 Months',
    schedule: 'Part-Time · 5 days/week · Flexible hours',
    stipend: 'Unpaid (learning & hands-on experience)',
    skills: ['Core Programming', 'Web Fundamentals', 'Collaboration', 'R&D'],
    projects: 'Real-world team development & research tasks',
    link: BRAND.unstopDevUrl
  },
  {
    role: 'Graphic Design Intern',
    mode: 'Remote · Work From Home',
    duration: '3 Months',
    schedule: 'Full-Time · Flexible hours',
    stipend: 'Unpaid (portfolio & brand campaigns)',
    skills: ['Brochures & Flyers', 'Social Creatives', 'Event Banners', 'Brand Design'],
    projects: 'Promotional materials, event invitations & recruitment visuals',
    link: BRAND.unstopDesignUrl
  }
];

const SERVICE_CATALOG = [
  {
    name: 'Full-Stack Web App',
    desc: 'Scalable SaaS dashboards, portals, and modern responsive web products.',
    budgetHint: '₹30,000 – ₹2,00,000+',
    timeline: '1 – 3 Months'
  },
  {
    name: 'Custom AI / LLM Agent',
    desc: 'Context-aware RAG chatbots, customer assistants, and workflow automation.',
    budgetHint: '₹30,000 – ₹2,00,000+',
    timeline: '2 – 6 Weeks'
  },
  {
    name: 'Bespoke SaaS / ERP',
    desc: 'End-to-end CRM, inventory, HR, and operational management platforms.',
    budgetHint: '₹80,000 – ₹2,00,000+',
    timeline: '2 – 3 Months'
  },
  {
    name: 'High-Converting Landing Page',
    desc: 'Fast, polished marketing and launch pages crafted for conversion.',
    budgetHint: '< ₹30,000 ($350)',
    timeline: 'Urgent (< 2 Weeks)'
  },
  {
    name: 'Mobile App (React Native)',
    desc: 'Cross-platform iOS & Android experiences from a single codebase.',
    budgetHint: '₹80,000 – ₹2,00,000+',
    timeline: '2 – 3 Months'
  },
  {
    name: 'UI/UX Prototyping',
    desc: 'Wireframes, interactive design systems, and developer-ready handoff.',
    budgetHint: '< ₹30,000 – ₹80,000',
    timeline: '1 – 3 Weeks'
  }
];

const SLASH_COMMANDS = [
  { command: '/intern', label: 'Internship Tracks', prompt: 'What internships does Code-A-Nova offer and which ones are paid?' },
  { command: '/apply', label: 'How to Apply', prompt: 'How do I apply for a Code-A-Nova internship and what are the deadlines?' },
  { command: '/month1', label: 'Month 1 Milestones', prompt: 'What is expected for Month 1 internship task submissions?' },
  { command: '/cert', label: 'Verify Certificate', prompt: 'How do I verify my Code-A-Nova certificate ID officially?' },
  { command: '/hack', label: 'Hackathons & CUREX', prompt: 'Tell me about CUREX 2K27 hackathon dates, team size, and fees.' },
  { command: '/resume', label: 'AI Resume Builder', prompt: 'How does the free ATS AI Resume Builder and Jobs Board work?' },
  { command: '/mentor', label: '1:1 Mentorship', prompt: 'How can students book 1:1 Engineering Mentorship or use the CSE Project Hub?' },
  { command: '/project', label: 'Client Services & Quote', prompt: 'What software services, budgets, NDAs, and timelines does Code-A-Nova offer?' },
  { command: '/rag', label: 'How IntelleBot Works', prompt: 'How does IntelleBot perform hybrid RAG retrieval and context reformulation?' },
  { command: '/contact', label: 'Support & Escalation', prompt: 'How can I contact Code-A-Nova support or escalate an urgent issue?' }
];

const STARTERS = [
  {
    title: 'Compare Internship Tracks',
    prompt: 'What internships does Code-A-Nova offer, how long do they last, and are they paid?',
    tag: 'Internships'
  },
  {
    title: 'CUREX 2K27 & Hackathons',
    prompt: 'Tell me about CUREX 2K27 hackathon dates, team size, and registration fee.',
    tag: 'Hackathons'
  },
  {
    title: 'Verify a Certificate ID',
    prompt: 'How do I verify my internship certificate or fix a missing offer letter?',
    tag: 'Certificates'
  },
  {
    title: 'How This RAG Engine Works',
    prompt: 'Explain how IntelleBot uses hybrid BM25, vector cosine, RRF, and context memory.',
    tag: 'Architecture'
  }
];

const DOCUMENTS = [
  {
    id: 'doc-internships-handbook',
    title: 'Internships Handbook & Tracks',
    filename: 'internships-handbook.md',
    category: 'internships',
    roleTags: ['student', 'intern', 'auto'],
    updatedAt: '2026-12-28',
    sourceUrl: BRAND.jobsUrl,
    cardHint: 'internships',
    tags: ['internship', 'remote', 'wfh', 'duration', 'mern', 'developer', 'graphic design', 'stipend', 'paid', 'unpaid', 'schedule'],
    content: `## Remote 3-Month Internship Program
Code-A-Nova runs remote, work-from-home internships typically spanning 3 months with flexible schedules so students can balance academics and real-world software builds. Official listings appear on code-a-nova.in/jobs and official Unstop pages.

## Full Stack Developer Intern (MERN)
The Full Stack Developer Intern (MERN) track is a 3-month remote, full-time opportunity (6 days/week with flexible hours). Compensation is listed as paid (performance-based) at ₹1,000 per month tied to milestone delivery and performance. Interns work on ERP Management Systems, CRM platforms, REST APIs, Nodemailer automation, and Redis caching with MongoDB, Express.js, React.js, and Node.js.

## Developer Intern Track
The Developer Intern track is a 3-month remote, part-time opportunity (5 days/week with flexible hours). It is listed as unpaid and focuses on hands-on coding, web fundamentals, team collaboration, and R&D tasks to build a strong engineering portfolio.

## Graphic Design Intern Track
The Graphic Design Intern track is a 3-month remote, full-time creative role with flexible hours. It is listed as unpaid and focuses on brochures, flyers, event invitations, recruitment visuals, social creatives, and brand campaign design.

## Stipend & Application Fee Safety Policy
Stipends vary strictly by role: only the Full Stack MERN listing specifies a performance-based ₹1,000/month stipend, while Developer Intern and Graphic Design Intern listings are unpaid learning tracks. Standard internship applications on Unstop do not require applicants to pay an application fee. Always verify listings directly on code-a-nova.in or official Unstop links before submitting details.`
  },
  {
    id: 'doc-internship-apply',
    title: 'Applications, Deadlines & Onboarding',
    filename: 'application-onboarding.md',
    category: 'internships',
    roleTags: ['student', 'intern', 'auto'],
    updatedAt: '2026-12-28',
    sourceUrl: BRAND.internshipFormUrl,
    cardHint: null,
    tags: ['apply', 'application', 'register', 'deadline', 'joining', 'cohort', 'january', 'portal', 'student login', 'shortlist', 'interview'],
    content: `## How to Apply for an Internship
To apply for a Code-A-Nova internship:
1. Browse open roles at code-a-nova.in/jobs or official Unstop internship listings.
2. Polish your resume first using the free ATS AI Resume Builder on code-a-nova.in so key projects and technical skills match recruiter screening.
3. Submit your application through the official Unstop listing or the internship form at code-a-nova.online/internship.
4. Monitor your registered email and the official Code-A-Nova WhatsApp Channel for shortlisting updates, interview slots, and cohort onboarding dates.

## MERN Cohort Timeline (Jan 2027)
The publicly listed Unstop MERN Full Stack Developer Internship opened registration on December 26, 2026, with an application deadline of January 8, 2027, and onboarding/joining scheduled for January 2027. Always confirm current dates on the live listing since cohorts refresh periodically.

## Student Portal & Account Troubleshooting
Enrolled interns access updates and resources at code-a-nova.in/student-login. If you cannot sign in, verify that you are using your exact registered email address, clear site cookies or test an incognito/private browser window, and escalate locked accounts through code-a-nova.in/contact by selecting Technical Support with a screenshot of the error.`
  },
  {
    id: 'doc-month1-guide',
    title: 'MERN Tech Stack & Month 1 Submission Guide',
    filename: 'month1-submission-guide.md',
    category: 'internships',
    roleTags: ['intern', 'student', 'auto'],
    updatedAt: '2026-12-30',
    sourceUrl: BRAND.contactUrl,
    cardHint: null,
    tags: ['month 1', 'month 2', 'month 3', 'task', 'submission', 'github', 'repo', 'hosted', 'deploy', 'readme', 'mern', 'mongodb', 'express', 'react', 'node', 'redis', 'nodemailer', 'erp', 'crm'],
    content: `## Technical Stack & Engineering Deliverables
During the Full Stack Developer (MERN) internship, interns build production-style web modules using MongoDB, Express.js, React.js, and Node.js. Backend engineering focuses on clean REST API design, Nodemailer email automation, and Redis caching layers. Typical enterprise deliverables include ERP Management Systems, CRM dashboards, authentication workflows, and responsive UI systems.

## Month 1 Task Submission Checklist
For smooth Month 1 internship project reviews and milestone approvals, follow this checklist:
- Push clean, well-structured source code to a public GitHub repository with a clear README.md covering overview, architecture, features, and local setup instructions.
- Deploy a live HTTPS hosted preview URL so reviewers can open and test the application immediately in desktop and mobile browsers without local setup.
- Verify responsive layouts across mobile and desktop viewports, accessible color contrast, and zero browser console errors.
- Share your repository link and hosted demo link under the exact email address registered with your cohort, and tag Code-A-Nova on LinkedIn if requested by your cohort guidelines.`
  },
  {
    id: 'doc-certificates-policy',
    title: 'Certificate Verification & Delivery Policy',
    filename: 'certificate-policy.md',
    category: 'certificates',
    roleTags: ['student', 'intern', 'auto'],
    updatedAt: '2026-12-27',
    sourceUrl: BRAND.contactUrl,
    cardHint: 'cert-checker',
    tags: ['certificate', 'verify', 'verification', 'id', 'format', 'authentic', 'valid', 'offer letter', 'delay', 'missing', 'spam', 'correction', 'wrong name', 'lor'],
    content: `## Official Certificate Verification Transparency
IntelleBot does not have live access to Code-A-Nova's private certificate issuance registry. The interactive Certificate ID Checker in chat performs format validation only (checking standard patterns such as CAN-YYYY-TRACK-NNNN). Format validity is not authoritative proof of issuance. For official employer or university verification, contact Code-A-Nova directly at code-a-nova.in/contact, select Internship & Student, and include the holder's full name, internship or event track, cohort month/year, and certificate reference ID.

## Missing Offer Letters & Delayed Certificates
If your offer letter, completion certificate, or Letter of Recommendation (LOR) has not arrived:
1. Check your email Spam, Junk, and Promotions folders for messages from Code-A-Nova.
2. Verify that every required task submission and GitHub/live demo link was submitted using your exact registered email address.
3. If it remains missing or contains a name spelling typo, send a correction request at code-a-nova.in/contact under Internship & Student with your registered email, track, and exact spelling needed.

## Escalation Draft Tip
When escalating a certificate issue, include: Full Name, Registered Email, Track/Event Name, Cohort Month, Submission Links, and Certificate Reference ID (if issued).`
  },
  {
    id: 'doc-hackathons',
    title: 'Hackathons: CUREX 2K27 & BUiLDX',
    filename: 'hackathons-curex-buildx.md',
    category: 'hackathons',
    roleTags: ['hackathon', 'student', 'auto'],
    updatedAt: '2026-12-28',
    sourceUrl: BRAND.website,
    cardHint: null,
    tags: ['hackathon', 'curex', 'curex 2k27', 'buildx', '36-hour', 'march', '2027', 'ai', 'ml', 'healthcare', 'team size', 'fee', '149', 'prize', 'swag', 'goodies', 'competition'],
    content: `## CUREX 2K27 National Online Hackathon
CUREX 2K27 is Code-A-Nova's national-level online hackathon focused on AI, Machine Learning, Healthcare, and Technology, scheduled for March 25–27, 2027. Participation is open to students, developers, and innovators working in teams of 1 to 4 members.

## CUREX 2K27 Rounds, Fees & Perks
Round 1 (idea submission) is completely free for all eligible teams. Teams that qualify for the 36-hour Final Round pay ₹149 per team to confirm their seat (this event seat fee is separate from internship applications, which carry no applicant fee). Standout teams can unlock prizes, goodies/swags, recognition certificates, and paid internship pathways.

## Past Hackathons: BUiLDX Series
Previous flagship events include BUiLDX and the BUiLDX 36-Hour Online Hackathon, bringing builders together to ship real-world prototypes rapidly online. Follow @codeanova.in on Instagram, Code-A-Nova on LinkedIn, and the official WhatsApp Channel for upcoming registration links and announcements.`
  },
  {
    id: 'doc-career-tools',
    title: 'Career Tools, ATS Resume Builder & Mentorship',
    filename: 'career-tools-mentorship.md',
    category: 'career-tools',
    roleTags: ['student', 'intern', 'auto'],
    updatedAt: '2026-12-26',
    sourceUrl: BRAND.website,
    cardHint: null,
    tags: ['resume', 'ats', 'builder', 'fresher', 'jobs', 'placement', 'capstone', 'final year', 'cse', 'project hub', 'mentor', 'mentorship', '1:1', 'interview prep', 'code review'],
    content: `## Free ATS AI Resume Builder & Jobs Board
Code-A-Nova offers a free ATS AI Resume Builder on code-a-nova.in crafted to help students and freshers pass automated recruiter screening. Best practices: mirror exact target stack keywords (such as React.js, Node.js, REST APIs, Redis, and RAG pipelines), quantify outcomes, and link live hosted demos next to clean GitHub repositories. Pair it with the Code-A-Nova Jobs Board at code-a-nova.in/jobs for college internships and 0–1 year fresher roles.

## Final Year CSE Project Hub
The Final Year CSE Project Hub equips engineering students (B.Tech, B.E., MCA) with portfolio-grade capstone ideas across full-stack web apps, AI/LLM assistants, RAG knowledge bots, SaaS/ERP tools, and automation pipelines ready for deployment and viva defense.

## 1:1 Engineering Mentorship
Students and aspiring engineers can explore 1:1 Engineering Mentorship at code-a-nova.in (or inquire via code-a-nova.in/contact). Sessions cover full-stack architecture reviews, debugging blockers, GitHub and resume critiques, capstone scoping, and technical interview preparation.`
  },
  {
    id: 'doc-client-services',
    title: 'Client Software Services, Pricing & Timelines',
    filename: 'client-services-pricing.md',
    category: 'services',
    roleTags: ['client', 'auto'],
    updatedAt: '2026-12-29',
    sourceUrl: BRAND.contactUrl,
    cardHint: 'services',
    tags: ['service', 'client', 'business', 'hire', 'website', 'saas', 'erp', 'ai agent', 'llm', 'rag', 'mobile app', 'react native', 'ui', 'ux', 'pricing', 'budget', 'cost', 'quote', 'timeline', 'urgent'],
    content: `## Custom Software Engineering Catalog
Code-A-Nova partners with startups, founders, and businesses to design, build, and ship production software end-to-end. Core offerings include:
- Full-Stack Web Apps (dashboards, customer portals, responsive web platforms)
- Custom AI / LLM Agents (context-aware RAG chatbots, customer support automation, workflow copilots)
- Bespoke SaaS / ERP Platforms (CRM, inventory, HR, and operational tooling)
- High-Converting Landing Pages (launch sites tuned for speed and conversion)
- Mobile Apps using React Native (cross-platform iOS & Android from one codebase)
- UI/UX Prototyping (wireframes, design systems, interactive prototypes)

## Budget Tiers & Target Launch Windows
Listed project budget tiers run from < ₹30,000 ($350) for compact landing pages or starter prototypes, ₹30,000–₹80,000 ($1,000) for mid-scope web apps and AI bots, ₹80,000–₹2,00,000 ($2,500) for full-stack apps and mobile builds, up to ₹2,00,000+ ($3,000+) for enterprise SaaS/ERP platforms. Milestone-based and flexible scoping options are available. Delivery timelines span urgent launches (< 2 weeks), 1-month MVPs, and 2–3 month end-to-end builds.`
  },
  {
    id: 'doc-governance-nda',
    title: 'NDAs, Milestones & Post-Launch Support',
    filename: 'governance-nda-terms.md',
    category: 'services',
    roleTags: ['client', 'auto'],
    updatedAt: '2026-12-26',
    sourceUrl: BRAND.termsUrl,
    cardHint: null,
    tags: ['nda', 'confidential', 'privacy', 'agreement', 'contract', 'maintenance', 'post-launch', 'kickoff', 'sla', 'terms', 'support after'],
    content: `## Confidentiality & Non-Disclosure Agreements (NDA)
Prospective clients can request a Non-Disclosure Agreement (NDA) prior to sharing sensitive technical specifications, proprietary datasets, or business plans. Simply mention "NDA requested" when submitting your project inquiry at code-a-nova.in/contact under Start a Project.

## Project Kickoff & Milestone Governance
Engagements follow clear sprint milestones aligned with the agreed delivery window (from < 2 weeks for urgent landing pages to 1–3 months for full platforms). Scope, deliverables, and milestone checkpoints are confirmed upfront before kickoff.

## Post-Launch Maintenance & Terms
Ongoing maintenance, bug fixes, feature iterations, and continuous support options can be included when finalizing your project agreement. Review official platform terms and policies at code-a-nova.in/terms.`
  },
  {
    id: 'doc-support-escalation',
    title: 'Official Contact Channels & Support Escalation',
    filename: 'support-escalation.md',
    category: 'support',
    roleTags: ['student', 'intern', 'hackathon', 'client', 'auto'],
    updatedAt: '2026-12-28',
    sourceUrl: BRAND.contactUrl,
    cardHint: 'escalation',
    tags: ['contact', 'support', 'human', 'agent', 'team', 'reach', 'whatsapp', 'instagram', 'linkedin', 'social', 'ticket', 'escalate', 'complaint', 'issue', 'bug', 'urgent'],
    content: `## Official Code-A-Nova Contact Channels
To reach the Code-A-Nova team directly without relying on unverified third-party contacts:
- Official Contact & Project Form: https://code-a-nova.in/contact (select category: Start a Project, Internship & Student, Technical Support, or Partnership / Other)
- Instagram: @codeanova.in
- LinkedIn: Code-A-Nova
- WhatsApp Channel: Official Updates & Drives Channel

## Preparing an Effective Support Escalation
When escalating an urgent issue — such as a missing certificate, login lockout, broken submission, or payment question — include:
1. Category (Internship & Student, Technical Support, or Start a Project)
2. Full Name and exact registered email address
3. Short factual summary of the issue plus error text or reference ID
4. Relevant repository, hosted URL, or screenshot references

Note: IntelleBot never fabricates private email addresses, personal phone numbers, or unverified cohort dates.`
  },
  {
    id: 'doc-rag-architecture',
    title: 'IntelleBot Hybrid RAG Architecture Guide',
    filename: 'rag-architecture-guide.md',
    category: 'architecture',
    roleTags: ['auto', 'intern', 'client'],
    updatedAt: '2026-12-30',
    sourceUrl: BRAND.website,
    cardHint: 'rag-pipeline',
    tags: ['rag', 'intellebot', 'bm25', 'vector', 'cosine', 'tfidf', 'rrf', 'reciprocal rank fusion', 'chunking', 'overlap', 'context', 'memory', 'reformulation', 'citation', 'grounding', 'hallucination', 'architecture', 'how it works'],
    content: `## Context-Aware Hybrid RAG Pipeline
IntelleBot is a Month 1 context-aware Retrieval-Augmented Generation (RAG) chatbot built for Code-A-Nova. Every user message flows through a transparent, inspectable 7-stage pipeline:
1. Document Chunking: Knowledge files and custom uploaded documents (.md, .txt, .json, .csv) are split into heading-aware overlapping chunks (~520 chars with ~90-char overlap) to keep facts intact across boundaries.
2. Dual Indexing: Each chunk is indexed simultaneously in an inverted BM25 lexical index (k1=1.5, b=0.75) and an L2-normalized vector index combining stemmed unigrams, bigrams, and character trigrams (for strong typo resilience).
3. Multi-Turn Context Reformulation: Follow-ups like "is it paid?", "how long does it last?", or "what is the fee?" are automatically enriched with the active topic, role context, and recent entities before retrieval.
4. Hybrid Retrieval & Reciprocal Rank Fusion (RRF): BM25 lexical rankings and Vector Cosine similarity rankings are fused via RRF (sum of 1 / (60 + rank)) plus heading, exact-phrase, and role-affinity boosts.
5. Grounded Answer Synthesis & Citation Linking: Retrieved top-K chunks are verified against a minimum relevance threshold. Answers cite exact chunks inline ([1], [2], [3]) so users can verify every claim or detect when IntelleBot honestly abstains due to insufficient evidence.

## Live Document Ingestion & Optional Generative Mode
Reviewers can upload or paste custom documents directly in the Knowledge Studio to watch IntelleBot chunk, re-index, retrieve, and cite brand-new knowledge in real time. When a GEMINI_API_KEY is configured on the server, IntelleBot seamlessly augments its local grounded synthesis with Gemini embeddings and grounded generation strictly constrained to the retrieved chunks.`
  }
];

module.exports = {
  BRAND,
  INTERNSHIP_TRACKS,
  SERVICE_CATALOG,
  SLASH_COMMANDS,
  STARTERS,
  DOCUMENTS
};
