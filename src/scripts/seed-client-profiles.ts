import Database from "better-sqlite3";
import path from "path";

const dbPath = path.join(process.cwd(), "command-center.db");
const db = new Database(dbPath);

const profiles = [
  {
    id: "Innocap",
    key_contacts: JSON.stringify([
      { name: "Kelly", role: "Marketing Manager" },
      { name: "François", role: "Head of Products" },
      { name: "Josh", role: "Recruiter" },
      { name: "Zoe", role: "Marketing" },
      { name: "Katharina", role: "Operations" },
      { name: "Danielle", role: "Marketing" },
      { name: "Orla", role: "Project Manager" },
      { name: "Pierre", role: "Executive" },
    ]),
    current_focus:
      "LinkedIn content creation, Hedgeweek Awards preparation, recruitment campaigns, EVP materials",
    notes: null,
    updated_at: new Date().toISOString(),
  },
  {
    id: "Tech To The Rescue",
    key_contacts: JSON.stringify([
      { name: "Jacek", role: "CEO" },
      { name: "Ciro", role: "Team" },
      { name: "Ana", role: "Team" },
      { name: "Carol", role: "Team" },
    ]),
    current_focus:
      "Pledge 1% partnership workshops, newsletter content, webinar campaigns",
    notes: null,
    updated_at: new Date().toISOString(),
  },
];

const stmt = db.prepare(
  `INSERT INTO client_profiles (id, key_contacts, current_focus, notes, updated_at)
   VALUES (@id, @key_contacts, @current_focus, @notes, @updated_at)
   ON CONFLICT(id) DO UPDATE SET
     key_contacts = excluded.key_contacts,
     current_focus = excluded.current_focus,
     notes = excluded.notes,
     updated_at = excluded.updated_at`
);

for (const profile of profiles) {
  stmt.run(profile);
  console.log(`Seeded: ${profile.id}`);
}

console.log("Client profiles seeded successfully.");
db.close();
