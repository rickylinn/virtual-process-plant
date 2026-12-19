import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { clamp } from "../simulation/contracts";

export function Options<T extends number | string>({
  name,
  options,
  value,
  choose,
  suffix = "",
}: {
  name: string;
  options: T[];
  value: T;
  choose: (n: T) => void;
  suffix?: string;
}) {
  return (
    <div className="options" role="group" aria-label={name}>
      {options.map((n) => (
        <button key={n} aria-pressed={value === n} onClick={() => choose(n)}>
          {n}
          {suffix}
        </button>
      ))}
    </div>
  );
}

export function Range({
  name,
  label,
  hint,
  value,
  min = 0,
  max = 100,
  step = 0.1,
  unit = "",
  change,
  disabled = false,
}: {
  name: string;
  label: ReactNode;
  hint: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  change: (n: number) => void;
  disabled?: boolean;
}) {
  const [edit, setEdit] = useState<string>();
  function commit() {
    if (edit !== undefined && edit.trim() && Number.isFinite(+edit))
      change(clamp(+edit, min, max));
    setEdit(undefined);
  }
  return (
    <div className={"range " + (disabled ? "dim" : "")} title={hint}>
      <div className="rangeLabel">{label}</div>
      <input
        type="range"
        aria-label={name + " slider"}
        disabled={disabled}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => change(+e.target.value)}
        style={{
          background: `linear-gradient(to right,var(--accent) ${(100 * (value - min)) / (max - min)}%,var(--track) 0)`,
        }}
      />
      <div className="number">
        <input
          aria-label={name}
          type="number"
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          value={edit ?? value}
          onChange={(e) => setEdit(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setEdit(undefined);
          }}
        />
        {unit}
      </div>
    </div>
  );
}
export function Modal({
  title,
  size = "normal",
  close,
  children,
}: {
  title: string;
  size?: "normal" | "wide" | "settings";
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      data-size={size}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <header className="cardhead">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        <div className="modalBody">{children}</div>
      </div>
    </dialog>
  );
}
