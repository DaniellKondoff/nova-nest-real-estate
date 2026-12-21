/** What the list tells the admin. The two questions before a deletion are DeleteConfirmModal's own. */
export const INVENTORY_MESSAGES = {
  loadFailed: "Грешка при зареждане на имотите",
  /** When the server refuses without saying why. */
  removeManyFailed: "Грешка при изтриване на имотите",
  removedMany: (count: number) => `Успешно изтрити ${count} имота`,
  removedSome: (count: number, requested: number) => `Изтрити ${count} от ${requested} имота`,
  /** The server's answers to a deletion. */
  removed: "Имотът е изтрит успешно",
  notFound: "Имотът не е намерен",
  notDeleted: "Грешка при изтриване на имот",
  filesNotDeleted: "Грешка при изтриване на снимките от хранилището",
  noIds: "Моля предоставете ID на имоти за изтриване",
  invalidIds: "Невалидни ID на имоти",
  selected: (count: number) => `Избрани ${count} имота`,
  howMany: (count: number) => `${count} имота`,
  noListings: "Няма добавени имоти",
  noMatches: "Няма имоти по тези критерии",
};
