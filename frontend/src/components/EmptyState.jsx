import { Inbox } from "lucide-react";
import ActionButton from "./ActionButton";

function EmptyState({
    icon: Icon = Inbox,
    title = "No records found",
    description = "There are no records to display.",
    actionLabel, 
    actionIcon,
    onAction
}) {
    return (

        <div className = "empty-state">

            <div className = "empty-state-icon">
                <Icon size = {32} />
            </div>

            <div className = "empty-state-heading">
                <h3>{title}</h3>
                <p>{description}</p>
            </div>

            {actionLabel && onAction && (
                <ActionButton
                    icon = {actionIcon}
                    onClick = {onAction}
                >
                    {actionLabel}
                </ActionButton>
            )}
        </div>
    )
}

export default EmptyState