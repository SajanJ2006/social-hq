function StatCard({ title, value, description, icon: Icon, color = 'blue' }) {
    return (
        <div className = {`stat-card stat-${color}`}>

            <div className = "stat-card-header">

                <span className = "stat-card-title">
                    {title}
                </span>

                {Icon && (
                    <div className = "stat-card-icon">
                        <Icon size = {20}/>
                    </div>
                )}

            </div>

            <div className = "stat-card-value">
                {value}
            </div>

            {description && (
                <p className = "stat-card-description">
                    {description}
                </p>
            )}
        </div>
    )
}
export default StatCard