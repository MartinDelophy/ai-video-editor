import { ScrollableStudioTabs } from "./StudioTabs.jsx";

export function AudioInspectorTabs({ items, className = "", ...props }) {
  return (
    <ScrollableStudioTabs
      {...props}
      className={`audio-inspector-tabs ${className}`}
      tabs={items.map(({ id, label }) => [id, label])}
    />
  );
}
