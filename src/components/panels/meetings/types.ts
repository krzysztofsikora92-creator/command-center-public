export interface Meeting {
  id: number;
  title: string;
  date: string | null;
  attendees: string | null;
  summary: string | null;
  transcriptPath: string | null;
  client: string | null;
  createdAt: string | null;
}
