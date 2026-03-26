import { describe, it, expect } from "vitest";
import { filterEmail, classifyEmail } from "./filter";
import {
  ALL_FIXTURES,
  WORK_EMAILS,
  newsletter1,
  newsletter2,
  newsletter3,
  newsletter4,
  newsletter5,
  calendar1,
  calendar2,
  calendar3,
  calendar4,
  calendar5,
  notification1,
  notification2,
  meetingJoin1,
  meetingJoin2,
  meetingJoin3,
  personal1,
  personal2,
  personal3,
  workEmail1,
  workEmail2,
  workEmail3,
  workEmail4,
  workEmail5,
} from "./fixtures";

describe("filterEmail", () => {
  describe("passes work emails", () => {
    it.each(WORK_EMAILS.map((e) => [e.messageId, e] as const))(
      "passes %s",
      (_, email) => {
        expect(filterEmail(email)).toBeNull();
      },
    );
  });

  describe("filters newsletters", () => {
    it("filters newsletter with unsubscribe in body", () => {
      expect(filterEmail(newsletter1)).toBe("filtered_newsletter");
    });

    it("filters newsletter with List-Unsubscribe header", () => {
      expect(filterEmail(newsletter2)).toBe("filtered_newsletter");
    });

    it("filters newsletter with noreply from + opt out", () => {
      expect(filterEmail(newsletter3)).toBe("filtered_newsletter");
    });

    it("filters newsletter from marketing address", () => {
      expect(filterEmail(newsletter4)).toBe("filtered_newsletter");
    });

    it("filters digest with manage preferences", () => {
      expect(filterEmail(newsletter5)).toBe("filtered_newsletter");
    });
  });

  describe("filters calendar invites", () => {
    it("filters text/calendar content type", () => {
      expect(filterEmail(calendar1)).toBe("filtered_calendar");
    });

    it("filters email with VCALENDAR body", () => {
      expect(filterEmail(calendar2)).toBe("filtered_calendar");
    });

    it("filters Declined: subject from calendar server", () => {
      expect(filterEmail(calendar3)).toBe("filtered_calendar");
    });

    it("filters Polish 'Zaproszenie:' calendar invite", () => {
      expect(filterEmail(calendar4)).toBe("filtered_calendar");
    });

    it("filters Polish 'Zaktualizowane zaproszenie:' calendar update", () => {
      expect(filterEmail(calendar5)).toBe("filtered_calendar");
    });
  });

  describe("filters automated notifications", () => {
    it("filters GitHub notification", () => {
      expect(filterEmail(notification1)).toBe("filtered_notification");
    });

    it("filters auto-reply / out of office", () => {
      expect(filterEmail(notification2)).toBe("filtered_autoreply");
    });
  });

  describe("filters meeting join / reminder emails", () => {
    it("filters 'Join the standup call' with short zoom body", () => {
      expect(filterEmail(meetingJoin1)).toBe("filtered_meeting_join");
    });

    it("filters 'Reminder: Weekly sync meeting'", () => {
      expect(filterEmail(meetingJoin2)).toBe("filtered_meeting_join");
    });

    it("filters 'Meeting reminder: Sprint planning'", () => {
      expect(filterEmail(meetingJoin3)).toBe("filtered_meeting_join");
    });
  });

  describe("filters personal / non-work emails", () => {
    it("filters F1 TV subscription email", () => {
      expect(filterEmail(personal1)).toBe("filtered_personal");
    });

    it("filters Amazon order confirmation", () => {
      expect(filterEmail(personal2)).toBe("filtered_personal");
    });

    it("filters Netflix password reset", () => {
      expect(filterEmail(personal3)).toBe("filtered_personal");
    });
  });

  it("classifies all fixtures correctly", () => {
    const passCount = ALL_FIXTURES.filter(
      (e) => filterEmail(e) === null,
    ).length;
    const filterCount = ALL_FIXTURES.filter(
      (e) => filterEmail(e) !== null,
    ).length;
    expect(passCount).toBe(5);
    expect(filterCount).toBe(18);
  });
});

describe("classifyEmail", () => {
  it("classifies direct request", () => {
    expect(classifyEmail(workEmail1)).toBe("direct_request");
    expect(classifyEmail(workEmail4)).toBe("direct_request");
  });

  it("classifies FYI with action", () => {
    expect(classifyEmail(workEmail3)).toBe("fyi_with_action");
  });

  it("classifies thread reply", () => {
    expect(classifyEmail(workEmail2)).toBe("thread_reply");
    expect(classifyEmail(workEmail5)).toBe("thread_reply");
  });
});
