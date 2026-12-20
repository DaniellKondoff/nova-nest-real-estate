import type { CategoryDraft, CategoryDraftErrors } from "@/modules/catalogue/categories/domain";
import { slugWarning } from "@/modules/catalogue/shared/domain";
import { CheckboxField, TermForm, TextField } from "@/modules/catalogue/shared/ui";

interface CategoryFormProps {
  isEditing: boolean;
  isSaving: boolean;
  /** The slug of the category being edited, as it is stored. */
  storedSlug?: string;
  draft: CategoryDraft;
  errors: CategoryDraftErrors;
  onChange: <Field extends keyof CategoryDraft>(field: Field, value: CategoryDraft[Field]) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

export function CategoryForm({
  isEditing,
  isSaving,
  storedSlug,
  draft,
  errors,
  onChange,
  onSubmit,
  onCancel,
}: CategoryFormProps) {
  return (
    <TermForm
      title={isEditing ? "Редактиране на категория" : "Нова категория"}
      submitLabel={isEditing ? "Запази промените" : "Създай категория"}
      isSaving={isSaving}
      onSubmit={onSubmit}
      onCancel={onCancel}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField
          id="category-name-bg"
          label="Име (български) *"
          value={draft.name_bg}
          onChange={(value) => onChange("name_bg", value)}
          placeholder="Например: Апартаменти"
          error={errors.name_bg}
        />
        <TextField
          id="category-name-en"
          label="Име (английски)"
          value={draft.name_en}
          onChange={(value) => onChange("name_en", value)}
          placeholder="Например: Apartments"
        />
        <TextField
          id="category-slug"
          label="Slug *"
          value={draft.slug}
          onChange={(value) => onChange("slug", value)}
          placeholder="apartments"
          error={errors.slug}
          warning={slugWarning(draft.slug, storedSlug)}
        />
        <TextField
          id="category-icon"
          label="Икона (Lucide)"
          value={draft.icon}
          onChange={(value) => onChange("icon", value)}
          placeholder="Например: home"
        />
      </div>

      <CheckboxField
        id="category-is-active"
        label="Активна категория"
        checked={draft.is_active}
        onChange={(checked) => onChange("is_active", checked)}
      />
    </TermForm>
  );
}
