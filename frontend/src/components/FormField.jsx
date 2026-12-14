import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

function PasswordInput({fieldProps, placeholder}) {
    const [visible, setVisible] = useState(false)
    const showing = visible && !fieldProps.disabled

    return (
        <div className="form-password-input">
            <input {...fieldProps} type={showing ? "text" : "password"} placeholder={placeholder} />
            <button
                type="button"
                className="password-toggle form-password-toggle"
                aria-label={showing ? "Hide Password" : "Show Password"}
                aria-controls={fieldProps.id}
                aria-pressed={showing}
                disabled={fieldProps.disabled}
                onClick={() => setVisible(previous => !previous)}
            >
                {showing ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
        </div>
    )
}

function FormField ({ label, name, type = "text", value, onChange, placeholder = "", options = [], required = false, disabled = false, error, hint, ...rest}) {

    const id = useId()

    const fieldClass = `form-input${error ? " form-input-error" : ""}`

    //this big line groups all the shared inpur properties (including field val, validation state, styling and acessibility attributes, all into one reusable object)
    const fieldProps = {...rest, id, name, value: value ?? "", onChange, required, disabled, className: fieldClass, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined}

    return (
        <div className = "form-field">

            <label 
                htmlFor = {id}
                className = "form-label"
            >
                {label}

                {required && (
                    <span className = "form-required">
                        *
                    </span>
                )}
            </label>

            {type === "select" ? (
                <select {...fieldProps}>

                    <option value = "">
                        {placeholder || "Select an option"}
                    </option>

                    {options.map((option) => (

                        <option
                            key = {option.value}
                            value = {option.value}
                        >
                            {option.label}
                        </option>
                    ))}
                </select>
            ) : type === "textarea" ? (

                <textarea
                    {...fieldProps}
                    placeholder = {placeholder}
                    rows = {rest.rows ?? 4}
                />
            ) : type === "password" ? (
                <PasswordInput fieldProps={fieldProps} placeholder={placeholder} />
            ) : (

                <input
                    {...fieldProps}
                    type = {type}
                    placeholder = {placeholder}
                />
            )}

            {error ? (
                <span
                    id = {`${id}-error`}
                    className = "form-error"
                >
                    {error}
                </span>
            ) : hint ? (
                <span 
                    id = {`${id}-hint`}
                    className = "form-hint"
                >
                    {hint}
                </span>
            ) : null}
        </div>
    )
}

export default FormField