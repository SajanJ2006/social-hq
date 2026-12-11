import { LoaderCircle } from "lucide-react";

function LoadingState({
    title = "Loading...",
    description = "Please wait while we retrieve your data",
    compact = false
}) {
    return (
        <div
            className = {`loading-state${compact ? " loading-state-compact" : ""}`}
            role = "status"
            aria-live = "polite"
        >
            <LoaderCircle
                size = {compact ? 24 : 40}
                className = "loading-state-spinner"
                aria-hidden = "true"
            />

            <div className = "loading-state-heading">
                
                <h3>{title}</h3>

                {description && (
                    <p>{description}</p>
                )}
            </div>
        </div>
    )
}

export default LoadingState