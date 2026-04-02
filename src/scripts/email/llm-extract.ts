import Anthropic from "@anthropic-ai/sdk";
import type { ClassifiedEmail, ExtractedTask } from "./types";

// ── Configure these for your own setup ──
// USER_NAME: your name as it appears in emails
// USER_EMAILS: your email addresses (used to detect when you're in CC vs TO)
const USER_NAME = process.env.USER_NAME ?? "Alex";
const USER_EMAILS = (process.env.USER_EMAILS ?? "alex@example.com").split(",");

const SYSTEM_PROMPT = `You are a task extraction assistant for ${USER_NAME}. Their email addresses are ${USER_EMAILS.join(", ")}.

CRITICAL RULE — ONLY EXTRACT TASKS FOR ${USER_NAME.toUpperCase()}:
You are building ${USER_NAME}'s personal task list. Only extract tasks that ${USER_NAME} must action. Ask yourself: "Does ${USER_NAME} need to DO something here, or are they just being informed?"
- If someone else said "I will do X" or "I'll send X" or "I'm working on X" — that is THEIR task, not ${USER_NAME}'s. Skip it.
- If the email is addressed to someone else and ${USER_NAME} is only in CC, they are likely just being kept in the loop. Only extract a task if someone explicitly asks ${USER_NAME} by name, or if the context makes it undeniable that ${USER_NAME} must act.
- When ${USER_NAME} is in CC: default to returning an empty array unless there is a clear, explicit ask directed at them.
- The owner field should almost always be "${USER_NAME}" or null. If you find yourself writing someone else's name as the owner, that is a strong signal the task is not for ${USER_NAME} — skip it.

For each email, return a JSON array of tasks that ${USER_NAME} must do. Each task has these fields:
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
- owner: string or null (who needs to do this — should be "${USER_NAME}" or null for tasks in this list)
- "group_id": optional string slug like "linkedin-content-batch" — only set if task is part of a batch of related tasks discussed together
- "group_label": optional human-readable label like "LinkedIn content batch" — required if group_id is set

Rules:
- Extract only genuinely actionable items that ${USER_NAME} must do. Ignore tasks belonging to other people, pleasantries, status updates with no ask directed at ${USER_NAME}, and informational context.
- Task grouping: When multiple tasks are clearly part of the same work stream or batch (e.g., several LinkedIn posts, a set of reports), assign them the same group_id slug and group_label. Only group genuinely related tasks. Do not group tasks just because they share a client.
- If the email contains no tasks for ${USER_NAME}, return an empty array.
- A single email can contain multiple tasks.
- NEVER extract tasks whose sole purpose is to attend, join, or show up to a meeting, call, workshop, or event. Tasks like "Attend X workshop", "Join X call", "Show up to X meeting" are calendar events, not work tasks — skip them entirely. Only extract tasks that require actual work output (send, write, review, prepare, follow up, etc.).
- Infer deadlines from phrases like "by end of week", "by Friday", "next Monday". Use the email date as reference.
- If the email classification is "direct_request", there is almost certainly at least one task for ${USER_NAME}.
- If the email classification is "fyi_with_action", look carefully but do not force a task if none is explicitly directed at ${USER_NAME}.
- Write titles as imperative actions: "Review Q3 deck and send feedback" not "Q3 deck needs review."

Client mapping rules — customise these for your own clients in src/scripts/email/llm-extract.ts:
1. If the sender or any recipient has a domain containing your client's domain, set client to that client's name
2. If the email body or subject mentions your client's name, products, or key contacts, set client accordingly
3. If the client can be inferred from other context in the email, set it accordingly
4. If no client can be determined, set client to null`;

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

  const myFirstName = USER_NAME.trim().split(/\s+/)[0].toLowerCase();

  return parsed
    .map(
      (t: Record<string, unknown>): ExtractedTask => ({
        title: String(t.title ?? "").slice(0, 100),
        description: String(t.description ?? ""),
        client: t.client ? String(t.client) : null,
        priority: validatePriority(t.priority),
        dueDate: t.due_date ? String(t.due_date) : null,
        owner: t.owner ? String(t.owner) : null,
        groupId: t.group_id ? String(t.group_id) : null,
        groupLabel: t.group_label ? String(t.group_label) : null,
      }),
    )
    .filter((t) => {
      // Drop tasks explicitly assigned to someone other than the user
      if (!t.owner) return true;
      const firstName = t.owner.trim().split(/\s+/)[0].toLowerCase();
      return firstName === myFirstName;
    });
}

function validatePriority(val: unknown): "high" | "medium" | "low" {
  if (val === "high" || val === "medium" || val === "low") return val;
  return "medium";
}
