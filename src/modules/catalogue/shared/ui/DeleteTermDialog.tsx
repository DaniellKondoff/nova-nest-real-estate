import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";

interface DeleteTermDialogProps {
  /** The name of the term to delete; the dialog is closed when there is none. */
  name: string | undefined;
  title: string;
  /** The kind of term, as the question needs it: "характеристиката". */
  kind: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteTermDialog({ name, title, kind, onCancel, onConfirm }: DeleteTermDialogProps) {
  if (name === undefined) return null;
  return (
    <DeleteConfirmModal
      isOpen
      propertyTitle={name}
      onCancel={onCancel}
      onConfirm={onConfirm}
      title={title}
      message={`Сигурни ли сте, че искате да изтриете ${kind} "${name}"? Това действие не може да бъде отменено.`}
    />
  );
}
