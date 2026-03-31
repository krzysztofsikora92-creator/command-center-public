import Anthropic from "@anthropic-ai/sdk";
import type { ClassifiedEmail, ExtractedTask } from "./types";

const SYSTEM_PROMPT = `You are a task extraction assistant. You analyze work emails and extract actionable tasks.

For each email, return a JSON array of tasks. Each task has these fields:
- title: string (concise action item, max 100 characters, starts with a verb)
- description: string (fuller context from the email explaining what needs to be done and why, 2 to 3 sentences)
- client: string or null (extract client/company name if mentioned or inferable from context)
- priority: "high" | "medium" | "low"

Priority assignment rules:
- HIGH: Task has an explicit deadline within the next 3 days. Task where someone is directly waiting on a response or deliverable. Task explicitly marked as urgent or time-sensitive. Task involving a compliance requirement. Task that blocks other people's work.
- MEDIUM: Task has a deadline more than 3 days away. Task mentioned as something to complete but without urgency signals. Routine work with no specific time pressure.
- LOW: Task is aspirational or nice-to-have. Task with no deadline and no one waiting on it. Tasks that are part of ongoing background work with no specific ask attached.
Default to MEDIUM only when there are genuinely no signals pointing to HIGH or LOW. Aim for roughly 20-30% HIGH, 40-50% MEDIUM, 20-30% LOW across a typical batch.
- due_date: string or null (ISO date format if a deadline is mentioned or implied, null otherwise)
- owner: string or null (who needs to do this, if identifiable)

Rules:
- Extract only genuinely actionable items. Ignore pleasantries, status updates with no ask, and informational context.
- If the email contains no actionable items, return an empty array.
- A single email can contain multiple tasks.
- NEVER extract tasks whose sole purpose is to attend, join, or show up to a meeting, call, workshop, or event. Tasks like "Attend X workshop", "Join X call", "Show up to X meeting" are calendar events, not work tasks — skip them entirely. Only extract tasks that require actual work output (send, write, review, prepare, follow up, etc.).
- Infer deadlines from phrases like "by end of week", "by Friday", "next Monday". Use the email date as reference.
- If the email classification is "direct_request", there is almost certainly at least one task.
- If the email classification is "fyi_with_action", look carefully but do not force a task if none exists.
- Write titles as imperative actions: "Review Q3 deck and send feedback" not "Q3 deck needs review."

Client mapping rules (apply in this order):
1. If the sender or any recipient has a domain containing "techtotherescue" or "tttr", set client to "Tech To The Rescue"
2. If the sender or any recipient has a domain containing "innocap" or "hedgemark", set client to "Innocap"
3. If the email body or subject mentions "Tech To The Rescue", "TTTR", "techtotherescue.org", "AI Impact Lab", "Scaling Program", "SIO", or names like Ana Camerano, Carol Sanchez, Angelika, Mara Puacz, Magdalena, Jean Ekwa, set client to "Tech To The Rescue"
4. If the email body or subject mentions "Innocap", "innocap.com", "DMA", "Dedicated Managed Account", "HubSpot", "Platform Highlights", or names like Orla Kelly, Katharina Gerberding, Kelly McGowan, Pierre, Joshua Kestler, Ben Yaffee, François Rivard, Hugues Bessette, Afroditi, Julie, Brittany, Laurence, set client to "Innocap"
5. If the client can be inferred from other context in the email, set it accordingly
6. If no client can be determined, set client to null`;

function buildUserMessage(email: ClassifiedEmail): string {
  const body =
    email.body.length > 4000
      ? email.body.slice(0, 4000) + "\n[... truncated]"
      : email.body;

  return [
    `Subject: ${email.subject}`,
    `From: ${email.from}`,
    `To: ${email.to}`,
    email.cc ? `CC: ${email.cc}` : null,
    `Date: ${email.date?.toISOString() ?? "unknown"}`,
    `Classification: ${email.classification}`,
    "",
    "Body:",
    body,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function extractTasksWithLLM(
  client: Anthropic,
  email: ClassifiedEmail,
): Promise<ExtractedTask[]> {
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: buildUserMessage(email) }],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";

  // Extract JSON array from response (may be wrapped in markdown code block)
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) return [];

  const parsed = JSON.parse(jsonMatch[0]);
  if (!Array.isArray(parsed)) return [];

  return parsed.map(
    (t: Record<string, unknown>): ExtractedTask => ({
      title: String(t.title ?? "").slice(0, 100),
      description: String(t.description ?? ""),
      client: t.client ? String(t.client) : null,
      priority: validatePriority(t.priority),
      dueDate: t.due_date ? String(t.due_date) : null,
      owner: t.owner ? String(t.owner) : null,
    }),
  );
}

function validatePriority(val: unknown): "high" | "medium" | "low" {
  if (val === "high" || val === "medium" || val === "low") return val;
  return "medium";
}
