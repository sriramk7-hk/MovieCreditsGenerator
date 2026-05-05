import React, { useState } from "react";

function FadedInput({ value, onChange, onClick, placeholder, wrapperStyle, inputStyle }: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClick?: (e: React.MouseEvent) => void;
  placeholder?: string;
  wrapperStyle?: React.CSSProperties;
  inputStyle?: React.CSSProperties;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        overflow: 'hidden',
        maskImage: hovered ? 'none' : 'linear-gradient(to right, black 65%, transparent 100%)',
        WebkitMaskImage: hovered ? 'none' : 'linear-gradient(to right, black 65%, transparent 100%)',
        ...wrapperStyle,
      }}
    >
      <input
        value={value}
        onChange={onChange}
        onClick={onClick}
        placeholder={placeholder}
        title={value || placeholder}
        style={{ ...inputStyle, whiteSpace: 'nowrap' }}
      />
    </div>
  );
}

export { FadedInput };