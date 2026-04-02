import Database from "better-sqlite3";
import path from "path";

const dbPath = path.join(process.cwd(), "command-center.db");
const db = new Database(dbPath);

// ── Replace with your own clients and contacts ──
const profiles = [
  {
    id: "Client A",
    key_contacts: JSON.stringify([
      { name: "Sarah", role: "Marketing Manager" },
      { name: "James", role: "Head of Products" },
      { name: "David", role: "Recruiter" },
    ]),
    current_focus: "Q2 content strategy, recruitment campaigns, brand refresh",
    notes: null,
    updated_at: new Date().toISOString(),
  },
  {
    id: "Client B",
    key_contacts: JSON.stringify([
      { name: "Emma", role: "CEO" },
      { name: "Tom", role: "Operations" },
      { name: "Lisa", role: "Communications" },
    ]),
    current_focus: "Partnership workshops, newsletter content, webinar campaigns",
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
