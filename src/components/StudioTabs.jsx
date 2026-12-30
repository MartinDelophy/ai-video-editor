import { useLayoutEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { nextStudioTab, studioTabScroll } from "../lib/studioTabs.js";

/** Pass [id, localized label, disabled?] tuples. Only the surface behind the
 * labels moves. The pointer and keyboard targets stay in place. */
export function StudioTabs({ tabs, value, onChange, label, className = "tabs", viewport }) {
  const index = tabs.findIndex(([id]) => id === value);
  const focusIndex = index < 0 || tabs[index][2] ? nextStudioTab(tabs, index, "Home") : index;

  function navigate(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = nextStudioTab(
      tabs,
      focusIndex,
      event.key,
      event.currentTarget.matches(":dir(rtl)"),
    );
    if (next < 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.children[next].focus({ preventScroll: true });
    if (next !== index) onChange(tabs[next][0]);
  }

  return (
    <div
      ref={viewport}
      className={`${className} studio-tabs${viewport ? " is-scrollable" : ""}`}
      role="tablist"
      aria-label={label}
      style={{ "--tab-count": tabs.length, "--tab-index": Math.max(0, index) }}
      onKeyDown={navigate}
    >
      {tabs.map(([id, text, disabled], i) => (
        <button
          key={id}
          type="button"
          role="tab"
          disabled={disabled}
          aria-selected={i === index}
          tabIndex={i === focusIndex ? 0 : -1}
          className={i === index ? "is-active" : ""}
          onClick={() => onChange(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function scrollBehavior() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
}

// Intrinsic widths can change after a font loads or the inspector resizes.
// Read the selected tab only on selection and resize, never per frame.
function reveal(node, behavior) {
  const active = node.querySelector('[aria-selected="true"]');
  if (!active || !node.clientWidth) return;
  const { offsetLeft: left, offsetWidth: width } = active;
  const offset = node.scrollLeft;
  const target = studioTabScroll({
    left,
    width,
    offset,
    viewport: node.clientWidth,
    total: node.scrollWidth,
  });
  node.style.setProperty("--tab-left", left + "px");
  node.style.setProperty("--tab-width", width + "px");
  if (Math.abs(target - offset) > 1) node.scrollTo({ left: target, behavior });
}

export function ScrollableStudioTabs({
  tabs,
  value,
  onChange,
  label,
  previous,
  next,
  visual = false,
  className = "",
  listClassName = "",
}) {
  const viewport = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const names = tabs.map(([id]) => id).join("|");

  useLayoutEffect(() => {
    const node = viewport.current;
    const update = () => {
      const left = node.scrollLeft > 2;
      const right = node.scrollLeft < node.scrollWidth - node.clientWidth - 2;
      setEdges((old) => (old.left === left && old.right === right ? old : { left, right }));
    };
    const observer = new ResizeObserver(() => {
      reveal(node, "instant");
      update();
    });
    observer.observe(node);
    for (const tab of node.children) observer.observe(tab);
    node.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", update);
    };
  }, [names]);

  useLayoutEffect(() => {
    const node = viewport.current;
    // Keep a moving keyboard focus ring fully visible from the first frame.
    reveal(node, node.querySelector(":focus-visible") ? "instant" : scrollBehavior());
  }, [value, names]);

  const scroll = (direction) => {
    const node = viewport.current;
    node.scrollBy({ left: direction * node.clientWidth * 0.7, behavior: scrollBehavior() });
  };
  const strip = visual ? "visual-context-tabs" : "library-type-tabs";
  const arrow = visual ? "visual-context-tabs-arrow" : "library-type-arrow";

  return (
    <div
      className={`${strip}-shell ${edges.left ? "has-left-shadow" : ""} ${edges.right ? "has-right-shadow" : ""} ${className}`}
    >
      <StudioTabs
        viewport={viewport}
        className={`${strip} ${listClassName}`}
        tabs={tabs}
        value={value}
        onChange={onChange}
        label={label}
      />
      {edges.left && (visual || !edges.right) && (
        <button
          type="button"
          className={`${arrow} is-left`}
          aria-label={previous}
          title={previous}
          onClick={() => scroll(-1)}
        >
          <CaretLeft size={16} weight="bold" />
        </button>
      )}
      {edges.right && (
        <button
          type="button"
          className={`${arrow} is-right`}
          aria-label={next}
          title={next}
          onClick={() => scroll(1)}
        >
          <CaretRight size={16} weight="bold" />
        </button>
      )}
    </div>
  );
}
