import type { CSSProperties, InputHTMLAttributes } from 'react';

/** A money box with a fixed ₹ in front, so every amount reads as rupees. */
export function RupeeInput({
  className = '',
  fieldStyle,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { fieldStyle?: CSSProperties }) {
  return (
    <span className="rupee-field" style={fieldStyle}>
      <span aria-hidden="true">₹</span>
      <input {...rest} className={`input num ${className}`.trim()} inputMode="decimal" />
    </span>
  );
}
