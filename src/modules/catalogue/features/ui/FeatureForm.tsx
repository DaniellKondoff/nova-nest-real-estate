import {
  FEATURE_CATEGORIES,
  FEATURE_CATEGORY_LABELS,
  FEATURE_SORT_ORDER_MIN,
  type FeatureDraft,
  type FeatureDraftErrors,
} from "@/modules/catalogue/features/domain";
import { CheckboxField, SelectField, TermForm, TextField } from "@/modules/catalogue/shared/ui";

interface FeatureFormProps {
  isEditing: boolean;
  isSaving: boolean;
  draft: FeatureDraft;
  errors: FeatureDraftErrors;
  onChange: <Field extends keyof FeatureDraft>(field: Field, value: FeatureDraft[Field]) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

const CATEGORY_OPTIONS = FEATURE_CATEGORIES.map((value) => ({ value, label: FEATURE_CATEGORY_LABELS[value] }));

export function FeatureForm({ isEditing, isSaving, draft, errors, onChange, onSubmit, onCancel }: FeatureFormProps) {
  return (
    <TermForm
      title={isEditing ? "Редактиране на характеристика" : "Нова характеристика"}
      submitLabel={isEditing ? "Запази промените" : "Създай характеристика"}
      isSaving={isSaving}
      onSubmit={onSubmit}
      onCancel={onCancel}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField
          id="feature-name-bg"
          label="Име (български) *"
          value={draft.name_bg}
          onChange={(value) => onChange("name_bg", value)}
          placeholder="Например: Паркинг"
          error={errors.name_bg}
        />
        <TextField
          id="feature-name-en"
          label="Име (английски)"
          value={draft.name_en}
          onChange={(value) => onChange("name_en", value)}
          placeholder="Например: Parking"
        />
        <SelectField
          id="feature-category"
          label="Категория *"
          value={draft.category}
          options={CATEGORY_OPTIONS}
          onChange={(value) => onChange("category", value)}
        />
        <TextField
          id="feature-icon"
          label="Икона (Lucide)"
          value={draft.icon}
          onChange={(value) => onChange("icon", value)}
          placeholder="Например: car"
        />
        <TextField
          id="feature-sort-order"
          label="Сортиращ ред"
          type="number"
          min={FEATURE_SORT_ORDER_MIN}
          value={draft.sort_order}
          onChange={(value) => onChange("sort_order", parseInt(value) || 0)}
          placeholder="0"
          error={errors.sort_order}
        />
      </div>

      <CheckboxField
        id="is_active"
        label="Активна характеристика"
        checked={draft.is_active}
        onChange={(checked) => onChange("is_active", checked)}
      />
    </TermForm>
  );
}
