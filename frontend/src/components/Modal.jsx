import { useEffect, useRef } from "react";
import { X } from "lucide-react";

function Modal ({ isOpen, onClose, title, description, children, footer, size = "medium"}) {
    
    const dialogRef = useRef(null)

    useEffect(() => {

        const dialog = dialogRef.current

        if (!dialog) return

        if (isOpen && !dialog.open) {
            dialog.showModal()
        }

        if (!isOpen && dialog.open) {
            dialog.close()
        }
    }, [isOpen])

    function handleCancel(event) {
        event.preventDefault()
        onClose()
    }

    return (
        <dialog
            ref = {dialogRef}
            className = {`modal modal-${size}`}
            onCancel = {handleCancel}
            aria-label = {title}
        >
            <div className = "modal-header">

                <div className = "modal-heading">

                    <h2>{title}</h2>

                    {description && (
                        <p>{description}</p>
                    )}
                </div>

                <button 
                    type = "button"
                    className = "modal-close"
                    onClick = {onClose}
                    aria-label = "Close modal"
                >
                    <X size = {22} />
                </button>
            </div>

            <div className = "modal-body">
                {children}
            </div>

            {footer && (

                <div className = "modal-footer">
                    {footer}
                </div>
            )}
        </dialog>
    )
}

export default Modal