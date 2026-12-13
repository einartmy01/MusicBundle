/** Plain-data table: the accessible twin of every chart. Values arrive pre-formatted. */
export interface TableData {
  columns: { label: string; numeric?: boolean }[];
  rows: string[][];
}

export function DataTable({ data, caption }: { data: TableData; caption: string }) {
  return (
    <div className="data-table" tabIndex={0} role="region" aria-label={caption}>
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {data.columns.map((col) => (
              <th key={col.label} scope="col" className={col.numeric ? 'num' : undefined}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr key={i}>
              {row.map((value, j) => (
                <td key={j} className={data.columns[j]?.numeric ? 'num' : undefined}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
