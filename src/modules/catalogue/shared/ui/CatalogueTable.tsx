import type { ReactNode } from "react";

export interface CatalogueColumn<Term> {
  header: string;
  cell: (term: Term) => ReactNode;
}

interface CatalogueTableProps<Term> {
  columns: CatalogueColumn<Term>[];
  items: Term[];
  emptyMessage: string;
  /** The buttons in the last column, "Действия". */
  actions: (term: Term) => ReactNode;
}

const HEADER_CLASS = "px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider";

export function CatalogueTable<Term extends { id: number }>({
  columns,
  items,
  emptyMessage,
  actions,
}: CatalogueTableProps<Term>) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {columns.map(({ header }) => (
                <th key={header} className={HEADER_CLASS}>
                  {header}
                </th>
              ))}
              <th className={HEADER_CLASS}>Действия</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {items.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-6 py-12 text-center text-gray-500">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              items.map((term) => (
                <tr key={term.id} className="hover:bg-gray-50">
                  {columns.map(({ header, cell }) => (
                    <td key={header} className="px-6 py-4 whitespace-nowrap">
                      {cell(term)}
                    </td>
                  ))}
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{actions(term)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
