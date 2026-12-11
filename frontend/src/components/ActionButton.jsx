import { LoaderCircle } from "lucide-react";

function ActionButton({
    children,
    icon: Icon,
    variant = "primary",
    type = "button",
    onClick,
    disabled = false,
    loading =- false 
}) {
    return (
        <button
            type = {type}
            className = {`action-button action-${variant}`}
            onClick = {onClick}
            disabled = {disabled || loading}
            aria-busy = {loading}
        >
            {loading ? (
                <LoaderCircle
                    size = {18}
                    className = "action-button-spinner"
                />
            ) : Icon ? (
                <Icon size = {18} />
            ) : null}

            {children}

        </button>
    )
}

export default ActionButton