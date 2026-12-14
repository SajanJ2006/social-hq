import { TriangleAlert } from "lucide-react";
import Modal from "./Modal";
import ActionButton from "./ActionButton";


function ConfirmDialog({
    isOpen,
    onClose,
    onConfirm,
    title = "Confirm Action",
    message,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    variant = "danger",
    error = "",
    loading = false
}) {

    function handleClose() {

        if (!loading) {
            onClose()
        }
    }

    return (
        <Modal
            isOpen = {isOpen}
            onClose = {handleClose}
            title = {title}
            size = "small"
            footer = {
                <>
                    <ActionButton
                        variant = "secondary"
                        onClick = {handleClose}
                        disabled = {loading}
                    >
                        {cancelLabel}
                    </ActionButton>

                    <ActionButton
                        variant = {variant}
                        onClick = {onConfirm}
                        loading = {loading}
                    >
                        {confirmLabel}
                    </ActionButton>
                </>
            }
            >
                <div className = "confirm-dialog-content">

                    <div className = {`confirm-dialog-icon confirm-icon-${variant}`}>
                        <TriangleAlert size = {26} />
                    </div>

                    <p className = "confirm-dialog-message">
                        {message}
                    </p>
                    {error && <p className="form-error" role="alert">{error}</p>}
                </div>
            </Modal>
    )

}

export default ConfirmDialog