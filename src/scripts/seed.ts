import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { tasks, meetings, newsItems, notes } from "../db/schema";
import path from "path";

const dbPath = path.join(process.cwd(), "command-center.db");
const sqlite = new Database(dbPath);
const db = drizzle(sqlite);

function localISOString(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.000`;
}

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return localISOString(d);
}

function dateOnly(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function seed() {
  console.log("Clearing existing data...");
  db.delete(tasks).run();
  db.delete(meetings).run();
  db.delete(newsItems).run();
  db.delete(notes).run();

  console.log("Seeding tasks...");
  db.insert(tasks)
    .values([
      {
        title: "Review Q1 financial report",
        description: "Go through the quarterly numbers and flag discrepancies",
        client: "Acme Corp",
        priority: "high",
        status: "todo",
        source: "email_inbox_1",
        sourceRef: "msg-4821",
        dueDate: dateOnly(2),
        createdAt: daysFromNow(-3),
        updatedAt: daysFromNow(-3),
      },
      {
        title: "Prepare onboarding materials",
        description: "Create slide deck and welcome packet for new hires",
        client: "Acme Corp",
        priority: "medium",
        status: "in_progress",
        source: "meeting",
        sourceRef: "transcript-2024-03-20.txt",
        dueDate: dateOnly(5),
        createdAt: daysFromNow(-5),
        updatedAt: daysFromNow(-1),
      },
      {
        title: "Fix authentication bug in staging",
        description: "Users getting 403 errors on the /settings page",
        client: "Acme Corp",
        priority: "high",
        status: "in_progress",
        source: "email_inbox_2",
        sourceRef: "msg-4835",
        dueDate: dateOnly(0),
        createdAt: daysFromNow(-2),
        updatedAt: daysFromNow(0),
      },
      {
        title: "Update API documentation",
        description: "Document the new v3 endpoints added last sprint",
        client: "Acme Corp",
        priority: "low",
        status: "todo",
        source: "manual",
        dueDate: dateOnly(7),
        createdAt: daysFromNow(-1),
        updatedAt: daysFromNow(-1),
      },
      {
        title: "Migrate database to new cluster",
        description:
          "Move production PostgreSQL to the upgraded cluster with zero downtime",
        client: "Acme Corp",
        priority: "high",
        status: "done",
        source: "meeting",
        sourceRef: "transcript-2024-03-18.txt",
        dueDate: dateOnly(-2),
        createdAt: daysFromNow(-10),
        updatedAt: daysFromNow(-2),
      },
      {
        title: "Design new landing page",
        description: "Create mockups for the spring campaign landing page",
        client: "Northwind",
        priority: "medium",
        status: "todo",
        source: "email_inbox_1",
        sourceRef: "msg-4810",
        dueDate: dateOnly(4),
        createdAt: daysFromNow(-4),
        updatedAt: daysFromNow(-4),
      },
      {
        title: "Set up CI/CD pipeline",
        description:
          "Configure GitHub Actions for automated testing and deploy",
        client: "Northwind",
        priority: "high",
        status: "in_progress",
        source: "manual",
        dueDate: dateOnly(1),
        createdAt: daysFromNow(-6),
        updatedAt: daysFromNow(0),
      },
      {
        title: "Conduct user interviews",
        description: "Interview 5 customers about the new checkout flow",
        client: "Northwind",
        priority: "medium",
        status: "done",
        source: "meeting",
        sourceRef: "transcript-2024-03-19.txt",
        dueDate: dateOnly(-1),
        createdAt: daysFromNow(-7),
        updatedAt: daysFromNow(-1),
      },
      {
        title: "Write integration tests for payments",
        description: "Cover Stripe webhook handling and refund flows",
        client: "Northwind",
        priority: "high",
        status: "todo",
        source: "email_inbox_2",
        sourceRef: "msg-4842",
        dueDate: dateOnly(3),
        createdAt: daysFromNow(-2),
        updatedAt: daysFromNow(-2),
      },
      {
        title: "Optimize image loading performance",
        description:
          "Implement lazy loading and WebP conversion for product images",
        client: "Northwind",
        priority: "low",
        status: "todo",
        source: "manual",
        dueDate: dateOnly(10),
        createdAt: daysFromNow(-1),
        updatedAt: daysFromNow(-1),
      },
      {
        title: "Audit third-party dependencies",
        description:
          "Review npm packages for known vulnerabilities and license issues",
        client: "Globex",
        priority: "medium",
        status: "todo",
        source: "email_inbox_1",
        sourceRef: "msg-4800",
        dueDate: dateOnly(6),
        createdAt: daysFromNow(-3),
        updatedAt: daysFromNow(-3),
      },
      {
        title: "Implement SSO integration",
        description: "Add SAML-based single sign-on for enterprise customers",
        client: "Globex",
        priority: "high",
        status: "in_progress",
        source: "meeting",
        sourceRef: "transcript-2024-03-21.txt",
        dueDate: dateOnly(3),
        createdAt: daysFromNow(-5),
        updatedAt: daysFromNow(0),
      },
      {
        title: "Create data export feature",
        description: "Allow users to export their data as CSV and JSON",
        client: "Globex",
        priority: "medium",
        status: "todo",
        source: "email_inbox_2",
        sourceRef: "msg-4855",
        dueDate: dateOnly(8),
        createdAt: daysFromNow(-2),
        updatedAt: daysFromNow(-2),
      },
      {
        title: "Deploy monitoring dashboards",
        description:
          "Set up Grafana dashboards for API latency and error rates",
        client: "Globex",
        priority: "low",
        status: "done",
        source: "manual",
        dueDate: dateOnly(-3),
        createdAt: daysFromNow(-14),
        updatedAt: daysFromNow(-3),
      },
      {
        title: "Plan Q2 roadmap presentation",
        description:
          "Prepare slides and talking points for the all-hands meeting",
        client: "Globex",
        priority: "high",
        status: "todo",
        source: "email_inbox_1",
        sourceRef: "msg-4860",
        dueDate: dateOnly(1),
        createdAt: daysFromNow(-1),
        updatedAt: daysFromNow(-1),
      },
    ])
    .run();

  console.log("Seeding meetings...");
  db.insert(meetings)
    .values([
      {
        title: "Acme Corp Weekly Sync",
        date: daysFromNow(-5),
        attendees: JSON.stringify([
          "Alice Johnson",
          "Bob Smith",
          "Carol Davis",
        ]),
        summary:
          "Reviewed sprint progress. Database migration completed ahead of schedule. Discussed onboarding materials timeline.",
        transcriptPath: "transcripts/acme-weekly-2024-03-18.txt",
        client: "Acme Corp",
        createdAt: daysFromNow(-5),
      },
      {
        title: "Northwind Design Review",
        date: daysFromNow(-3),
        attendees: JSON.stringify(["Eve Martinez", "Frank Lee", "Grace Kim"]),
        summary:
          "Reviewed landing page mockups. Agreed on spring campaign direction. User interview results shared.",
        transcriptPath: "transcripts/northwind-design-2024-03-20.txt",
        client: "Northwind",
        createdAt: daysFromNow(-3),
      },
      {
        title: "Globex Architecture Planning",
        date: daysFromNow(-1),
        attendees: JSON.stringify([
          "Henry Wilson",
          "Iris Chen",
          "Jack Thompson",
        ]),
        summary:
          "Planned SSO integration approach. Chose SAML over OIDC for enterprise compatibility. Set 2-week delivery target.",
        transcriptPath: "transcripts/globex-arch-2024-03-22.txt",
        client: "Globex",
        createdAt: daysFromNow(-1),
      },
      {
        title: "All-Hands Standup",
        date: daysFromNow(1),
        attendees: JSON.stringify([
          "Alice Johnson",
          "Eve Martinez",
          "Henry Wilson",
          "Iris Chen",
        ]),
        summary: null,
        client: null,
        createdAt: daysFromNow(0),
      },
      {
        title: "Acme Corp Sprint Retrospective",
        date: daysFromNow(3),
        attendees: JSON.stringify([
          "Alice Johnson",
          "Bob Smith",
          "Carol Davis",
          "Dave Brown",
        ]),
        summary: null,
        transcriptPath: null,
        client: "Acme Corp",
        createdAt: daysFromNow(0),
      },
      {
        title: "Northwind Payment Integration Review",
        date: daysFromNow(5),
        attendees: JSON.stringify(["Eve Martinez", "Frank Lee"]),
        summary: null,
        transcriptPath: null,
        client: "Northwind",
        createdAt: daysFromNow(0),
      },
    ])
    .run();

  console.log("Seeding news items...");
  db.insert(newsItems)
    .values([
      {
        title: "Anthropic Launches Claude Code General Availability",
        source: "TechCrunch",
        url: "https://example.com/claude-code-ga",
        summary:
          "Anthropic announces general availability of Claude Code, its agentic coding tool, with expanded IDE integrations and MCP support.",
        scrapedAt: daysFromNow(0),
      },
      {
        title: "Deno 2.3 Ships with Native Package.json Support",
        source: "Hacker News",
        url: "https://example.com/deno-2-3",
        summary:
          "Deno 2.3 adds seamless package.json compatibility, making migration from Node.js projects nearly zero-config.",
        scrapedAt: daysFromNow(0),
      },
      {
        title: "React 19 Stable Release Brings Compiler Optimizations",
        source: "TechCrunch",
        url: "https://example.com/react-19-stable",
        summary:
          "The React team has officially released React 19 with built-in compiler support, eliminating the need for manual memoization in most cases.",
        scrapedAt: daysFromNow(-1),
      },
      {
        title: "SQLite Surpasses 1 Trillion Deployments Worldwide",
        source: "Hacker News",
        url: "https://example.com/sqlite-trillion",
        summary:
          "SQLite continues its dominance as the most deployed database engine, now estimated at over 1 trillion active deployments across devices.",
        scrapedAt: daysFromNow(-1),
      },
      {
        title: "New OWASP Top 10 for 2025 Highlights AI Security Risks",
        source: "InfoSec Weekly",
        url: "https://example.com/owasp-2025",
        summary:
          "The updated OWASP list adds AI model poisoning and prompt injection to the top 10 web application security risks for the first time.",
        scrapedAt: daysFromNow(-2),
      },
      {
        title: "TypeScript 6.0 Beta Introduces Pattern Matching",
        source: "Dev.to",
        url: "https://example.com/typescript-6-beta",
        summary:
          "Microsoft announces TypeScript 6.0 beta with native pattern matching syntax, improving switch-case ergonomics significantly.",
        scrapedAt: daysFromNow(-2),
      },
      {
        title: "Tailwind CSS v4 Adoption Doubles in Enterprise Projects",
        source: "CSS Weekly",
        url: "https://example.com/tailwind-v4-adoption",
        summary:
          "Survey data shows Tailwind CSS v4 adoption among Fortune 500 companies has doubled since the stable release three months ago.",
        scrapedAt: daysFromNow(-3),
      },
      {
        title: "GitHub Copilot Now Supports Multi-File Editing",
        source: "The Verge",
        url: "https://example.com/copilot-multi-file",
        summary:
          "GitHub unveils multi-file editing capabilities in Copilot, allowing developers to make coordinated changes across entire projects.",
        scrapedAt: daysFromNow(-3),
      },
      {
        title: "EU Digital Markets Act Forces Apple to Allow Sideloading",
        source: "Reuters",
        url: "https://example.com/eu-dma-apple",
        summary:
          "Apple begins complying with EU regulations by enabling app sideloading on iOS devices in European markets starting Q2.",
        scrapedAt: daysFromNow(-4),
      },
      {
        title: "Drizzle ORM Reaches 1.0 Milestone",
        source: "JavaScript Weekly",
        url: "https://example.com/drizzle-1-0",
        summary:
          "The lightweight TypeScript ORM hits its 1.0 release with improved SQLite support and migration tooling.",
        scrapedAt: daysFromNow(-4),
      },
      {
        title: "Cloud Costs Expected to Rise 15% in 2025",
        source: "Gartner",
        url: "https://example.com/cloud-costs-2025",
        summary:
          "Gartner forecasts a 15% increase in cloud spending driven by AI workloads and data sovereignty requirements.",
        scrapedAt: daysFromNow(-5),
      },
      {
        title: "Next.js 16 Introduces Built-in React Compiler Support",
        source: "Vercel Blog",
        url: "https://example.com/nextjs-16",
        summary:
          "Vercel releases Next.js 16 with zero-config React Compiler integration, automatic code splitting improvements, and faster builds.",
        scrapedAt: daysFromNow(-6),
      },
      {
        title: "Remote Work Productivity Study Shows 13% Increase",
        source: "Harvard Business Review",
        url: "https://example.com/remote-work-study",
        summary:
          "A longitudinal study of 50,000 knowledge workers finds remote-first teams show sustained productivity gains over three years.",
        scrapedAt: daysFromNow(-7),
      },
    ])
    .run();

  console.log("Seeding notes...");
  db.insert(notes)
    .values([
      {
        content:
          "Remember to check the Acme Corp staging environment before Thursday's demo. The auth bug might affect the walkthrough.",
        createdAt: daysFromNow(-2),
        updatedAt: daysFromNow(-2),
      },
      {
        content:
          "Northwind prefers Figma for design handoffs. Their design system tokens are in the shared Figma library under 'NW-Tokens-v3'.",
        createdAt: daysFromNow(-5),
        updatedAt: daysFromNow(-3),
      },
      {
        content:
          "Globex SSO requirements: must support SAML 2.0, need to handle IdP-initiated and SP-initiated flows. Contact Iris for the metadata XML.",
        createdAt: daysFromNow(-1),
        updatedAt: daysFromNow(-1),
      },
    ])
    .run();

  console.log("Seed complete!");
  sqlite.close();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
