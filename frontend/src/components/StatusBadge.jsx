function StatusBadge({ status, label}) {
    const normalizedStatus = String(status || "unknown").toLowerCase().trim().replace(/\s+/g, "-")
    
    return (
        <span className = {`status-badge status-${normalizedStatus}`}>

            <span className = "status-dot"/>

            {label || status || "unknown"}
            
        </span>
            
    )
}

export default StatusBadge