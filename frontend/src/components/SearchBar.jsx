import { Search, X } from "lucide-react";

function SearchBar ({ value, onChange, placeholder = "Search..." }) {
    return (
        <div className = "search-bar">
            
            <Search
                size = {18}
                className = "search-bar-icon"
            />

            <input
                type = "search"
                value = {value}
                onChange = {(event) => onChange(event.target.value)}
                placeholder = {placeholder}
                aria-label = {placeholder}
                className = "search-bar-input"
            />

            {value && (
                <button 
                    type = "button"
                    className = "search-bar-clear"
                    onClick = {() => onChange("")}
                    aria-label = "Clear search"
                >
                    <X size = {16} />
                </button>
            )}
        </div>
    )
}

export default SearchBar