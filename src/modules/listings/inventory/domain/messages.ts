/** What the list tells the admin. The two questions before a deletion are DeleteConfirmModal's own. */
export const INVENTORY_MESSAGES = {
  loadFailed: "Грешка при зареждане на имотите",
  /** When the server refuses without saying why. */
  removeFailed: "Грешка при изтриване на имота",
  removeManyFailed: "Грешка при изтриване на имотите",
  removedMany: (count: number) => `Успешно изтрити ${count} имота`,
  selected: (count: number) => `Избрани ${count} имота`,
  howMany: (count: number) => `${count} имота`,
  noListings: "Няма добавени имоти",
};
