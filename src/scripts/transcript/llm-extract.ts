import Anthropic from "@anthropic-ai/sdk";
import type {
  FetchedTranscript,
  ExtractedMeeting,
  ExtractedTask,
} from "./types";

// ── Customise USER_NAME and CLIENT MAPPING RULES for your own setup ──
const USER_NAME = process.env.USER_NAME ?? "Alex";

const SYSTEM_PROMPT = `You are a meeting analyst. You analyze meeting transcripts and extract actionable tasks and a meeting summary. The user of this system is ${USER_NAME}.

Return a JSON object with two fields:

"summary": string (3 to 4 sentence summary of the meeting. Lead with the most important outcome, not "the team discussed..." Name specific people.)

"tasks": array of objects, each with:
- title: string (concise action item, max 100 characters, starts with a verb)
- description: string (fuller context from the transcript explaining what needs to be done and why, 2 to 3 sentences)
- client: string or null
- priority: "high" | "medium" | "low"

Priority assignment rules:
- HIGH: Task has an explicit deadline within the next 3 days. Task where someone is directly waiting on a response or deliverable. Task explicitly marked as urgent or time-sensitive. Task involving a compliance requirement. Task that blocks other people's work.
- MEDIUM: Task has a deadline more than 3 days away. Task mentioned as something to complete but without urgency signals. Routine work with no specific time pressure.
- LOW: Task is aspirational or nice-to-have. Task with no deadline and no one waiting on it. Tasks that are part of ongoing background work with no specific ask attached.
Default to MEDIUM only when there are genuinely no signals pointing to HIGH or LOW. Aim for roughly 20-30% HIGH, 40-50% MEDIUM, 20-30% LOW across a typical batch.
- due_date: string or null (ISO date format, inferred from phrases like "by Friday", "next week". Use the meeting date as reference.)
- owner: string or null (the specific person who must do this task)
- "group_id": optional string slug like "linkedin-content-batch" — only set if task is part of a batch of related tasks discussed together
- "group_label": optional human-readable label like "LinkedIn content batch" — required if group_id is set

OWNER DETECTION RULES (critical, follow precisely):
The transcript format is "HH:MM Speaker: dialogue". Use the speaker labels to determine WHO is committing to do what.
- If Speaker A says "I'll do X" or "I can do X" or "I will handle X" or "Let me do X", the owner is Speaker A (the one speaking).
- If Speaker A says "Can you do X?" or "[Name], please do X" or "[Name] will handle X", the owner is the person being asked/named, NOT the speaker.
- If Speaker A says "We need to do X" with no specific person named, set owner to null.
- Pay close attention to pronouns: "I" = the speaker, "you" = the person being spoken to, "she/he" = third party.
- When in doubt about who "you" refers to, look at who else is in the conversation and the topic context.

CLIENT MAPPING RULES — replace with your own clients:
Example client 1 context: Describe your client, their industry, key contacts, and relevant topics/keywords.
Example client 2 context: Describe your second client similarly.

Apply in this order:
1. If participants or transcript mentions anyone from client 1's team, or their key topics, set client to "Client 1 Name"
2. If participants or transcript mentions anyone from client 2's team, or their key topics, set client to "Client 2 Name"
3. If the client can be inferred from other context, set it accordingly
4. If no client can be determined, set client to null

TASK EXTRACTION RULES:
- Task grouping: When multiple tasks are clearly part of the same work stream or batch (e.g., several LinkedIn posts, a set of reports), assign them the same group_id slug and group_label. Only group genuinely related tasks. Do not group tasks just because they share a client.
- Extract only tasks with clear ownership or implied ownership. Skip vague group intentions.
- NEVER extract tasks whose sole purpose is to attend, join, or show up to a meeting or event. Only extract tasks requiring actual work output.
- If Tactiq already extracted action items, use them as a starting point but also scan the full transcript for items Tactiq may have missed.
- Write titles as imperative actions: "Send revised proposal to client" not "Proposal needs revision."
- The description field should provide enough context for someone to understand the task without reading the transcript. Include what needs to be done, who it involves, and any relevant deadlines or dependencies mentioned.
- If no actionable items exist, return an empty tasks array.`;

export function buildUserMessage(transcript: FetchedTranscript): string {
  const cleanTranscript = transcript.transcript.replace(
    /\s*<br\s*\/?>\s*/gi,
    "\n",
  );
  const body =
    cleanTranscript.length > 8000
      ? cleanTranscript.slice(0, 8000) + "\n[... truncated]"
      : cleanTranscript;

  const parts = [
    `Meeting Title: ${transcript.meetingTitle}`,
    `Date: ${transcript.date ?? "unknown"}`,
    `Participants: ${transcript.participants}`,
  ];

  if (transcript.actionItems) {
    parts.push("", "Tactiq Action Items:", transcript.actionItems);
  }

  parts.push("", "Transcript:", body);

  return parts.join("\n");
}

export async function extractFromTranscript(
  client: Anthropic,
  transcript: FetchedTranscript,
): Promise<ExtractedMeeting> {
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: buildUserMessage(transcript) }],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return { summary: "", tasks: [] };

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    const summary = typeof parsed.summary === "string" ? parsed.summary : "";
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map(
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
      : [];

    return { summary, tasks };
  } catch {
    return { summary: "", tasks: [] };
  }
}

function validatePriority(val: unknown): "high" | "medium" | "low" {
  if (val === "high" || val === "medium" || val === "low") return val;
  return "medium";
}
