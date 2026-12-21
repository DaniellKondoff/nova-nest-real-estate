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
  removedMany: (count: number) => `Успешно изтрити ${count} имота`,
  removedSome: (count: number, requested: number) => `Изтрити ${count} от ${requested} имота`,

  removed: "Имотът е изтрит успешно",
  notFound: "Имотът не е намерен",
  notDeleted: "Грешка при изтриване на имот",
  filesNotDeleted: "Грешка при изтриване на снимките от хранилището",
  noIds: "Моля предоставете ID на имоти за изтриване",
  invalidIds: "Невалидни ID на имоти",
};
