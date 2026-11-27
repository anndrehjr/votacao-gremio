"use client";

import { InputHTMLAttributes, useState } from "react";

type Props = InputHTMLAttributes<HTMLInputElement>;

export default function CampoSenha({ className = "campo", ...props }: Props) {
  const [visivel, setVisivel] = useState(false);

  return (
    <span className="campo-senha">
      <input {...props} className={className} type={visivel ? "text" : "password"} />
      <button
        type="button"
        className="botao-olho"
        aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
        title={visivel ? "Ocultar senha" : "Mostrar senha"}
        onClick={() => setVisivel((atual) => !atual)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          {visivel ? (
            <>
              <path d="M3 3l18 18" />
              <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
              <path d="M9.9 5.1A10.8 10.8 0 0 1 12 4.8c5.2 0 8.7 4.6 9.8 6.2a1.7 1.7 0 0 1 0 .9c-.5.7-1.4 1.9-2.8 3.1" />
              <path d="M6.1 6.1C4.5 7.2 3.2 8.7 2.2 11a1.7 1.7 0 0 0 0 .9C3.3 13.5 6.8 18.2 12 18.2c1.4 0 2.6-.3 3.7-.8" />
            </>
          ) : (
            <>
              <path d="M2.2 11.4C3.3 9.8 6.8 5.2 12 5.2s8.7 4.6 9.8 6.2a1.7 1.7 0 0 1 0 .9c-1.1 1.6-4.6 6.2-9.8 6.2s-8.7-4.6-9.8-6.2a1.7 1.7 0 0 1 0-.9Z" />
              <circle cx="12" cy="11.9" r="2.5" />
            </>
          )}
        </svg>
      </button>
    </span>
  );
}
