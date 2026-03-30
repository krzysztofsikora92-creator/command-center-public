import { NewsFeedPanel } from "@/components/panels/news-feed";
import { getNewsItems } from "@/components/panels/news-feed/actions";

export default async function NewsPage() {
  let items: Awaited<ReturnType<typeof getNewsItems>>;
  let error: string | null = null;
  try {
    items = await getNewsItems();
  } catch {
    items = [];
    error = "Could not load news from database";
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">News Feed</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Latest updates from all your tracked sources.
        </p>
      </header>
      <NewsFeedPanel items={items} error={error} fullPage />
    </div>
  );
}
