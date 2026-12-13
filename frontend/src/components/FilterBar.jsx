import { SlidersHorizontal, RotateCcw } from "lucide-react";

function FilterBar({
    filters = [],
    values = {},
    onChange,
    onReset,

}) {

    const hasActiveFilters = filters.some((filter) => Boolean(values[filter.key]))

    return (
        <div className = "filter-bar">

            <SlidersHorizontal
                size = {18}
                className = "filter-bar-icon"
            />

            {filters.map((filter) => (

                <select
                    key = {filter.key}
                    className = "filter-select"
                    value = {values[filter.key] ?? ""}
                    onChange = {(event) => onChange(filter.key, event.target.value)}
                    aria-label = {filter.label}
                >
                    <option value = "">
                        {filter.placeholder}
                    </option>

                    {filter.options.map((option) => (
                        <option 
                            key = {option.value}
                            value = {option.value}
                        >
                            {option.label}
                        </option>
                    ))}
                </select>
            ))}

            {hasActiveFilters && onReset && (
                
                <button
                    type = "button"
                    className = "filter-reset"
                    onClick = {onReset}
                >
                    <RotateCcw size = {14} />
                    Reset filters
                </button>
            )}
        </div>
    )
}

export default FilterBar