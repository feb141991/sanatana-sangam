import { describe, expect, it } from "vitest";
import {
  DEFAULT_QUIET_HOURS,
  RETIRED_NOTIFICATION_TYPES,
  getNotificationPreferenceSkipReason,
  getPushPayloadType,
  getQuietHoursSkipReason,
  getScheduledNotificationActionPath,
  getScheduledNotificationPushData,
} from "../notification-delivery-policy";

describe("a retired notification type is refused at delivery", () => {
  const digest = { notification_type: "daily_digest", notification_key: "daily-digest:user-1:2026-11-10" };

  it("names the daily digest as retired", () => {
    expect(RETIRED_NOTIFICATION_TYPES).toEqual(["daily_digest"]);
  });

  it("refuses a digest row that was queued before the producer was removed, whatever the person's settings", () => {
    for (const profile of [{}, { wants_mood_reminders: true }, { wants_shloka_reminders: true, quiz_reminder_enabled: true }, { is_deleting: false }]) {
      expect(getNotificationPreferenceSkipReason(digest, profile)).toBe("notification_type_retired");
    }
  });

  it("still reports an account in deletion first, so that audit trail is unchanged", () => {
    expect(getNotificationPreferenceSkipReason(digest, { is_deleting: true })).toBe("account_deletion_pending");
  });

  it("does not touch any other type, nor a row with no type", () => {
    for (const type of ["mood", "shloka", "quiz", "dharm_veer", "weekly_summary", "general", "japa", "festival"]) {
      expect(getNotificationPreferenceSkipReason({ notification_type: type, notification_key: `${type}:k` }, {})).not.toBe("notification_type_retired");
    }
    expect(getNotificationPreferenceSkipReason({ notification_type: null, notification_key: "k" }, {})).not.toBe("notification_type_retired");
    expect(getNotificationPreferenceSkipReason({ notification_key: "k" }, {})).not.toBe("notification_type_retired");
  });
});

describe("notification delivery policy", () => {
  const sanskarRow = {
    notification_type: "sanskar_milestone",
    notification_key: "sanskar_milestone:abc",
    // Legacy keys a producer used to write; nothing may copy them into a push or a link.
    metadata: { sanskara_id: "namakarana", kul_member_id: "member-1" },
  };

  it("delivers a Sanskara reminder only to a person who turned Sanskara reminders on", () => {
    expect(getNotificationPreferenceSkipReason(sanskarRow, { wants_sanskara_reminders: true })).toBeNull();
    expect(getNotificationPreferenceSkipReason(sanskarRow, { wants_sanskara_reminders: false }))
      .toBe("sanskara_reminders_disabled");
    // Fail closed: a profile read that could not see the column is not consent.
    expect(getNotificationPreferenceSkipReason(sanskarRow, {})).toBe("sanskara_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(sanskarRow, { wants_sanskara_reminders: null }))
      .toBe("sanskara_reminders_disabled");
  });

  it("does not let the Family toggle decide a Sanskara reminder in either direction", () => {
    expect(getNotificationPreferenceSkipReason(sanskarRow, { wants_family_notifications: true }))
      .toBe("sanskara_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(sanskarRow, { wants_family_notifications: false, wants_sanskara_reminders: true }))
      .toBeNull();
  });

  it("delivers family remembrance only when opted in, suppresses when absent or false", () => {
    const row = { notification_type: "family_remembrance", notification_key: "family-remembrance:annual" };
    expect(getNotificationPreferenceSkipReason(row, {})).toBe("family_remembrance_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { wants_family_remembrance_reminders: false }))
      .toBe("family_remembrance_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { wants_family_remembrance_reminders: true }))
      .toBeNull();
  });

  it("routes family remembrance into the KUL family dates and keeps push data generic", () => {
    const row = {
      notification_type: "family_remembrance",
      notification_key: "family-remembrance:annual",
    };
    expect(getScheduledNotificationActionPath(row)).toBe("/kul?section=home");
    expect(getScheduledNotificationPushData(row)).toEqual({
      type: "family_remembrance",
      notification_key: "family-remembrance:annual",
    });
  });

  it("delivers family birthday reminders only when opted in, to the family dates, at the person's chosen hour", () => {
    const row = { notification_type: "family_occasion", notification_key: "family_occasion:kul-family-occasion:day-a:2027-01-05:general" };
    for (const profile of [{}, { wants_family_occasion_reminders: false }, { wants_family_remembrance_reminders: true }]) {
      expect(getNotificationPreferenceSkipReason(row, profile)).toBe("family_occasion_reminders_disabled");
    }
    expect(getNotificationPreferenceSkipReason(row, { wants_family_occasion_reminders: true })).toBeNull();
    expect(getScheduledNotificationActionPath(row)).toBe("/kul?section=home");
    // 22:30 in India is inside the default night window; a time the person chose is not overridden by it.
    expect(getQuietHoursSkipReason(row, { timezone: "Asia/Kolkata" }, new Date("2027-01-05T17:00:00.000Z"))).toBeNull();
  });

  it("delivers Japa reminders only when opted in, suppresses when absent or false", () => {
    const row = { notification_type: "japa", notification_key: "japa:2026-09-29" };
    expect(getNotificationPreferenceSkipReason(row, {})).toBe("japa_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { japa_reminder_enabled: false }))
      .toBe("japa_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { japa_reminder_enabled: true })).toBeNull();
  });

  it("delivers Daily Quiz only when opted in, suppresses when absent or false, and routes to Quiz", () => {
    const row = { notification_type: "quiz", notification_key: "candidate:quiz:2026-10-05" };
    expect(getNotificationPreferenceSkipReason(row, {})).toBe("quiz_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { quiz_reminder_enabled: true })).toBeNull();
    expect(getNotificationPreferenceSkipReason(row, { quiz_reminder_enabled: false }))
      .toBe("quiz_reminders_disabled");
    expect(getScheduledNotificationActionPath(row)).toBe("/quiz");
  });

  it("suppresses queued Sattvic and Nitya reminders if the opt-in was turned off after scheduling", () => {
    for (const notification_type of ["nitya"]) {
      const row = { notification_type, notification_key: `${notification_type}:2026-10-02` };
      expect(getNotificationPreferenceSkipReason(row, { wants_nitya_reminders: false }), notification_type)
        .toBe("nitya_reminders_disabled");
      expect(getNotificationPreferenceSkipReason(row, { wants_nitya_reminders: true }), notification_type).toBeNull();
      // Under opt-in, an absent value suppresses delivery.
      expect(getNotificationPreferenceSkipReason(row, {}), notification_type).toBe("nitya_reminders_disabled");
    }
  });

  it("does not apply the Nitya opt-in to unrelated types", () => {
    for (const notification_type of ["mood_checkin", "brahma_muhurta", "festival"]) {
      const row = { notification_type, notification_key: `${notification_type}:x` };
      expect(getNotificationPreferenceSkipReason(row, { wants_nitya_reminders: false }), notification_type)
        .not.toBe("nitya_reminders_disabled");
    }
  });

  it.each([
    ['sattvic', 'wants_sattvic_reminders'],
    ['sattvic_reminder', 'wants_sattvic_reminders'],
    ['mood', 'wants_mood_reminders'],
    ['mood_checkin', 'wants_mood_reminders'],
    ['nitya_sandhya', 'wants_evening_reminder'],
    ['nitya_madhyahn', 'wants_madhyahn_reminder'],
    ['dharm_veer', 'dharm_veer_reminder_enabled'],
  ])('rechecks %s independently of the morning Nitya preference', (notification_type, field) => {
    expect(getNotificationPreferenceSkipReason({ notification_type }, { wants_nitya_reminders: true, [field]: false }))
      .toBe(`${notification_type}_reminders_disabled`);
    expect(getNotificationPreferenceSkipReason({ notification_type }, { wants_nitya_reminders: false, [field]: true }))
      .toBeNull();
  });

  it("suppresses a queued Shloka reminder if the user turned it off after scheduling", () => {
    const row = { notification_type: "shloka", notification_key: "candidate:shloka:2026-09-29" };
    expect(getNotificationPreferenceSkipReason(row, { wants_shloka_reminders: false }))
      .toBe("shloka_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { wants_shloka_reminders: true })).toBeNull();
    // Under opt-in, null or absent preference fails closed.
    expect(getNotificationPreferenceSkipReason(row, {})).toBe("shloka_reminders_disabled");
  });

  it("routes Shloka reminders to the Shloka focus even when action metadata is absent", () => {
    expect(getScheduledNotificationActionPath({ notification_type: "shloka" }))
      .toBe("/home?focus=shloka");
  });

  it("delivers Sankalpa midpoint reminders only when opted in, suppresses when absent or false", () => {
    const row = { notification_type: "sankalpa_midpoint", notification_key: "candidate:sankalpa-1:midpoint" };
    expect(getNotificationPreferenceSkipReason(row, {})).toBe("sankalpa_midpoint_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { wants_sankalpa_midpoint_reminders: false }))
      .toBe("sankalpa_midpoint_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { wants_sankalpa_midpoint_reminders: true })).toBeNull();
  });

  it("routes Sanskar notifications to the Sanskara screen", () => {
    expect(getScheduledNotificationActionPath(sanskarRow)).toBe("/kul/sanskara");
  });

  it("preserves a valid producer-owned action path for other types", () => {
    expect(getScheduledNotificationActionPath({
      notification_type: "family_remembrance",
      metadata: { action_url: "/kul?section=family&x=1" },
    })).toBe("/kul?section=family&x=1");
  });

  it("never lets producer metadata widen a Sanskara link beyond the screen", () => {
    for (const action_url of ["/kul/sanskara/namakarana", "/kul/sanskara?record=1", "/mandali", "https://example.com"]) {
      expect(getScheduledNotificationActionPath({ ...sanskarRow, metadata: { ...sanskarRow.metadata, action_url } }))
        .toBe("/kul/sanskara");
    }
  });

  it("carries no Sanskara identity and no revealing type in push data", () => {
    expect(getPushPayloadType("sanskar_milestone")).toBe("reminder");
    expect(getPushPayloadType("japa")).toBe("japa");
    expect(getPushPayloadType(null)).toBe("generic");
    const data = getScheduledNotificationPushData(sanskarRow);
    expect(data.type).toBe("reminder");
    expect(Object.keys(data)).not.toContain("sanskara_id");
    expect(Object.keys(data)).not.toContain("kul_member_id");
    expect(JSON.stringify(data)).not.toMatch(/namakarana|member-1|sanskar_milestone:abc.*namakarana/);
  });

  it("skips festival/vrat/tithi when user preferences are explicitly false", () => {
    const festivalRow = {
      notification_type: "festival",
      notification_key: "observance-v1:diwali:d7:2026-11-08:general",
    };
    expect(getNotificationPreferenceSkipReason(festivalRow, { wants_festival_reminders: false }))
      .toBe("festival_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(festivalRow, { wants_festival_reminders: true }))
      .toBeNull();

    const vratRow = {
      notification_type: "vrat",
      notification_key: "observance-v1:ekadashi:d1:2026-11-02:general",
    };
    expect(getNotificationPreferenceSkipReason(vratRow, { wants_vrat_reminders: false }))
      .toBe("vrat_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(vratRow, { wants_vrat_reminders: true }))
      .toBeNull();

    const tithiRow = {
      notification_type: "tithi",
      notification_key: "tithi:ekadashi:today",
    };
    expect(getNotificationPreferenceSkipReason(tithiRow, { wants_tithi_reminders: false }))
      .toBe("tithi_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(tithiRow, { wants_tithi_reminders: true }))
      .toBeNull();
  });

  it("extracts push data for observance notifications", () => {
    const festivalRow = {
      notification_type: "festival",
      notification_key: "observance-v1:diwali:d7:2026-11-08:general",
      metadata: {
        occurrence_id: "occ-123",
        slug: "diwali",
        category: "festival",
        days_away: 7,
      },
    };
    expect(getScheduledNotificationPushData(festivalRow)).toEqual({
      type: "festival",
      notification_key: "observance-v1:diwali:d7:2026-11-08:general",
      festival_id: "occ-123",
      slug: "diwali",
      category: "festival",
      days_away: "7",
    });

    const vratRow = {
      notification_type: "vrat",
      notification_key: "observance-v1:ekadashi:d1:2026-11-02:general",
      metadata: {
        occurrence_id: "occ-456",
        slug: "ekadashi",
        category: "vrat",
        days_away: 1,
      },
    };
    expect(getScheduledNotificationPushData(vratRow)).toEqual({
      type: "vrat",
      notification_key: "observance-v1:ekadashi:d1:2026-11-02:general",
      festival_id: "occ-456",
      vrat_id: "occ-456",
      slug: "ekadashi",
      category: "vrat",
      days_away: "1",
    });
  });

  it("suppresses all notification delivery when account deletion is pending", () => {
    const rows = [
      { notification_type: "japa" },
      { notification_type: "festival" },
      { notification_type: "vrat" },
      { notification_type: "tithi" },
      { notification_type: "shloka" },
      { notification_type: "sattvic_reminder" },
      { notification_type: "nitya_morning" },
      { notification_type: "sanskar_milestone" },
      { notification_type: "sankalpa_midpoint" },
    ];

    const deletingProfile = {
      is_deleting: true,
      japa_reminder_enabled: true,
      wants_festival_reminders: true,
      wants_vrat_reminders: true,
      wants_tithi_reminders: true,
      wants_shloka_reminders: true,
      wants_nitya_reminders: true,
      wants_family_notifications: true,
      wants_sankalpa_midpoint_reminders: true,
    };

    for (const row of rows) {
      expect(getNotificationPreferenceSkipReason(row, deletingProfile))
        .toBe("account_deletion_pending");
    }
  });

  it("delivers Brahma Muhurta only when opted in, suppresses when absent or false", () => {
    const row = { notification_type: "brahma_muhurta", notification_key: "brahma_muhurta:u:2026-10-11" };
    expect(getNotificationPreferenceSkipReason(row, {})).toBe("brahma_muhurta_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { wants_brahma_muhurta_reminders: false }))
      .toBe("brahma_muhurta_reminders_disabled");
    expect(getNotificationPreferenceSkipReason(row, { wants_brahma_muhurta_reminders: true })).toBeNull();
  });
});

describe("quiet hours at delivery", () => {
  const london = { timezone: "Europe/London" };
  // Europe/London is BST (UTC+1) on these dates.
  const at = (londonClock: string) => new Date(`2026-10-11T${londonClock}:00+01:00`);
  const row = (notification_type: string) => ({ notification_type, notification_key: `${notification_type}:k` });

  it("uses 22:00-06:00 as the default night window", () => {
    expect(DEFAULT_QUIET_HOURS).toEqual({ startHour: 22, endHour: 6 });
  });

  it("blocks app-timed reminders at night when the user set no quiet hours", () => {
    for (const type of ["mood", "sattvic_reminder", "daily_digest", "dharm_veer", "shloka", "nitya_morning", "weekly_summary", "general"]) {
      expect(getQuietHoursSkipReason(row(type), london, at("23:30"))).toBe("default_quiet_hours");
      expect(getQuietHoursSkipReason(row(type), london, at("05:59"))).toBe("default_quiet_hours");
    }
  });

  it("leaves daytime alone, including the window edges", () => {
    expect(getQuietHoursSkipReason(row("mood"), london, at("06:00"))).toBeNull();
    expect(getQuietHoursSkipReason(row("mood"), london, at("21:59"))).toBeNull();
    expect(getQuietHoursSkipReason(row("mood"), london, at("22:00"))).toBe("default_quiet_hours");
  });

  it("honours times the user picked and the Brahma Muhurta opt-in", () => {
    for (const type of ["japa", "quiz", "family_remembrance", "festival", "vrat", "tithi", "brahma_muhurta"]) {
      expect(getQuietHoursSkipReason(row(type), london, at("01:00"))).toBeNull();
    }
  });

  it("applies a user-set window to every type, picked times included", () => {
    const profile = { ...london, notification_quiet_hours_start: 23, notification_quiet_hours_end: 7 };
    expect(getQuietHoursSkipReason(row("japa"), profile, at("01:00"))).toBe("quiet_hours_active");
    expect(getQuietHoursSkipReason(row("brahma_muhurta"), profile, at("05:00"))).toBe("quiet_hours_active");
    // The user's own window replaces the default: 22:30 is outside 23-07.
    expect(getQuietHoursSkipReason(row("mood"), profile, at("22:30"))).toBeNull();
  });

  it("evaluates the window in the user's own timezone", () => {
    // 01:00 in London is 05:30 in Kolkata (inside) and 20:00 in New York (outside).
    expect(getQuietHoursSkipReason(row("mood"), { timezone: "Asia/Kolkata" }, at("01:00"))).toBe("default_quiet_hours");
    expect(getQuietHoursSkipReason(row("mood"), { timezone: "America/New_York" }, at("01:00"))).toBeNull();
  });

  it("treats a half-set or invalid user window as unset", () => {
    expect(getQuietHoursSkipReason(row("mood"), { ...london, notification_quiet_hours_start: 23, notification_quiet_hours_end: null }, at("23:30")))
      .toBe("default_quiet_hours");
    expect(getQuietHoursSkipReason(row("mood"), { ...london, notification_quiet_hours_start: 99, notification_quiet_hours_end: 7 }, at("23:30")))
      .toBe("default_quiet_hours");
  });
});
