import type { NeighborhoodDraft, NeighborhoodDraftErrors } from "@/modules/catalogue/neighborhoods/domain";
import { slugWarning } from "@/modules/catalogue/shared/domain";
import { TermForm, TextAreaField, TextField } from "@/modules/catalogue/shared/ui";

interface NeighborhoodFormProps {
  isEditing: boolean;
  isSaving: boolean;
  /** The slug of the neighborhood being edited, as it is stored. */
  storedSlug?: string;
  draft: NeighborhoodDraft;
  errors: NeighborhoodDraftErrors;
  onChange: <Field extends keyof NeighborhoodDraft>(field: Field, value: NeighborhoodDraft[Field]) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

export function NeighborhoodForm({
  isEditing,
  isSaving,
  storedSlug,
  draft,
  errors,
  onChange,
  onSubmit,
  onCancel,
}: NeighborhoodFormProps) {
  return (
    <TermForm
      title={isEditing ? "Редактиране на квартал" : "Нов квартал"}
      submitLabel={isEditing ? "Запази промените" : "Създай квартал"}
      isSaving={isSaving}
      onSubmit={onSubmit}
      onCancel={onCancel}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField
          id="neighborhood-name-bg"
          label="Име (български) *"
          value={draft.name_bg}
          onChange={(value) => onChange("name_bg", value)}
          placeholder="Например: Център"
          error={errors.name_bg}
        />
        <TextField
          id="neighborhood-name-en"
          label="Име (английски) *"
          value={draft.name_en}
          onChange={(value) => onChange("name_en", value)}
          placeholder="Например: Center"
          error={errors.name_en}
        />
        <TextField
          id="neighborhood-slug"
          label="Slug *"
          value={draft.slug}
          onChange={(value) => onChange("slug", value)}
          placeholder="centar"
          error={errors.slug}
          warning={slugWarning(draft.slug, storedSlug)}
        />
      </div>

      <TextAreaField
        id="neighborhood-description"
        label="Описание"
        value={draft.description}
        onChange={(value) => onChange("description", value)}
        placeholder="Кратко описание на квартала..."
        rows={3}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField
          id="neighborhood-center-lat"
          label="Централна ширина (lat)"
          type="number"
          step="any"
          value={draft.center_lat}
          onChange={(value) => onChange("center_lat", value)}
          placeholder="42.4258"
          error={errors.center_lat}
        />
        <TextField
          id="neighborhood-center-lng"
          label="Централна дължина (lng)"
          type="number"
          step="any"
          value={draft.center_lng}
          onChange={(value) => onChange("center_lng", value)}
          placeholder="25.6345"
          error={errors.center_lng}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <TextField
          id="neighborhood-seo-title"
          label="SEO заглавие"
          value={draft.seo_title}
          onChange={(value) => onChange("seo_title", value)}
          placeholder="SEO заглавие"
        />
        <TextField
          id="neighborhood-seo-description"
          label="SEO описание"
          value={draft.seo_description}
          onChange={(value) => onChange("seo_description", value)}
          placeholder="SEO описание"
        />
        <TextField
          id="neighborhood-seo-keywords"
          label="SEO ключови думи"
          value={draft.seo_keywords}
          onChange={(value) => onChange("seo_keywords", value)}
          placeholder="ключови, думи, разделени, със, запетаи"
        />
      </div>
    </TermForm>
  );
}
