// Keep the native range for keyboard, touch and assistive technology. Blink
// and WebKit need the filled portion of a custom track supplied explicitly.
export function EditorRange({ min = 0, max = 100, value, ...props }) {
  const span = Number(max) - Number(min);
  const progress = span > 0 ? (Number(value) - Number(min)) / span : 0;
  const fill = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  return (
    <input
      {...props}
      className="studio-range"
      type="range"
      min={min}
      max={max}
      value={value}
      style={{ "--range-fill": `${fill * 100}%` }}
    />
  );
}
