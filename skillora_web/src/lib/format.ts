export function formatMoney(value?: number | string | null, currency = "VND") {
  if (value === undefined || value === null || value === "") {
    return "Free";
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    return "Free";
  }
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** For balances, where zero and debts are real amounts and not a free course. */
export function formatBalance(value: number, currency: string) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency }).format(value);
}

/** "2026-12-01" -> "December 2026". A plain date has no time zone, so it is read and shown in the same one. */
export function formatMonth(date: string) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date));
}

/** "2027-01-01" -> "1 January 2027" */
export function formatDay(date: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
}

export function formatDuration(totalSeconds?: number | null) {
  const seconds = Number(totalSeconds ?? 0);
  if (!seconds) {
    return "0 min";
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (hours <= 0) {
    return `${minutes} min`;
  }
  return `${hours}h ${minutes}m`;
}

export function formatDate(value?: string | null) {
  if (!value) {
    return "Not set";
  }
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function percent(value?: number | null) {
  return `${Math.round(Number(value ?? 0))}%`;
}

export function formatRating(value?: number | string | null) {
  if (value === undefined || value === null || value === "") {
    return "New";
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return "New";
  }
  return num.toFixed(1);
}

export function formatRelativeTime(value?: string | null) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDate(value);
}


/** ALL_LEVELS -> "All levels" */
export function formatLevel(level: string) {
  const text = level.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
