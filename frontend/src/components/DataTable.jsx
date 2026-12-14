import EmptyState from "./EmptyState"

function DataTable({ columns, rows, rowKey = "id", emptyMessage = "No records found", emptyDescription = "There are no records to display." }) {
    return (
        <div className = "table-container">
            <table className = "data-table">

                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th key = {column.key}>
                                {column.label}
                            </th>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {rows.length > 0 ? (
                        rows.map((row) => (
                            <tr key = {row[rowKey]}>
                                {columns.map((column) => (
                                    <td key = {column.key}>
                                        {column.render ? column.render(row) : row[column.key ?? "-"]}
                                    </td>
                                    
                                ))}
                            
                            </tr>
                        
                        ))

                    ) : (
                        <tr>

                            <td colSpan = {columns.length}>

                                <EmptyState
                                title = {emptyMessage}
                                description = {emptyDescription}
                                />
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    )
}

export default DataTable