/** What the list tells the admin. The question before one deletion is DeleteConfirmModal's own. */
export const INVENTORY_MESSAGES = {
  loadFailed: "Грешка при зареждане на имотите",
  noListings: "Няма добавени имоти",
  noMatches: "Няма имоти по тези критерии",
  selected: (count: number) => `Избрани ${count} имота`,

  removeManyTitle: "Изтриване на имоти",
  removeManyQuestion: (count: number) =>
    `Сигурни ли сте, че искате да изтриете ${count} имота? Те ще бъдат изтрити завинаги, заедно със снимките им.`,
  /** When the server doesn't say why. */
  removeFailed: "Грешка при изтриване на имота",
  removeManyFailed: "Грешка при изтриване на имотите",

  removed: "Имотът е изтрит успешно",
  notFound: "Имотът не е намерен",
  noneFound: "Имотите не са намерени",
  notDeleted: "Грешка при изтриване на имот",
  noIds: "Моля предоставете ID на имоти за изтриване",
  invalidIds: "Невалидни ID на имоти",
};

/** How a removal of several listings went, in one line. */
export function removalMessage({ deleted, notFound = 0, failed = 0 }: { deleted: number; notFound?: number; failed?: number }) {
  if (!notFound && !failed) return `Успешно изтрити ${deleted} имота`;
  const summary = `Изтрити ${deleted} от ${deleted + notFound + failed} имота`;
  return notFound ? `${summary} (${notFound} вече не съществуват)` : summary;
}
