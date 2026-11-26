export type SriLankaHolidayPreset = {
  date: string;
  name: string;
  category: "Poya" | "Public";
};

export const SRI_LANKA_HOLIDAY_PRESETS: readonly SriLankaHolidayPreset[] = [
  {
    date: "2026-12-23",
    name: "Unduvap Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2026-12-25",
    name: "Christmas Day",
    category: "Public",
  },
  {
    date: "2027-01-15",
    name: "Tamil Thai Pongal Day",
    category: "Public",
  },
  {
    date: "2027-01-22",
    name: "Duruthu Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-02-04",
    name: "Independence Day",
    category: "Public",
  },
  {
    date: "2027-02-20",
    name: "Navam Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-03-22",
    name: "Medin Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-04-13",
    name: "Day Prior to Sinhala & Tamil New Year",
    category: "Public",
  },
  {
    date: "2027-04-14",
    name: "Sinhala & Tamil New Year Day",
    category: "Public",
  },
  {
    date: "2027-04-20",
    name: "Bak Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-05-01",
    name: "May Day",
    category: "Public",
  },
  {
    date: "2027-05-19",
    name: "Vesak Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-05-20",
    name: "Day Following Vesak Full Moon Poya",
    category: "Public",
  },
  {
    date: "2027-06-18",
    name: "Poson Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-07-18",
    name: "Esala Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-08-16",
    name: "Nikini Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-09-15",
    name: "Binara Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-10-15",
    name: "Vap Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-11-13",
    name: "Il Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-12-13",
    name: "Unduvap Full Moon Poya Day",
    category: "Poya",
  },
  {
    date: "2027-12-25",
    name: "Christmas Day",
    category: "Public",
  },
] as const;

export function getUpcomingSriLankaHolidays(
  fromDateStr: string,
  limit = 12
): SriLankaHolidayPreset[] {
  return SRI_LANKA_HOLIDAY_PRESETS.filter(
    (holiday) => holiday.date >= fromDateStr
  ).slice(0, limit);
}
