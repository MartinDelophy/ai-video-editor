import { useCallback, useState } from "react";

export function isValidPreviewShellMeasurement(shell) {
  return Boolean(shell?.isConnected && shell.clientWidth >= 2 && shell.clientHeight >= 2);
}

export function observePreviewShell(shell, aspect, onSize) {
  const view = shell.ownerDocument.defaultView;
  let active = true;

  const measure = () => {
    if (!active || !isValidPreviewShellMeasurement(shell)) return;
    const style = view.getComputedStyle(shell);
    const availableWidth =
      shell.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const availableHeight =
      shell.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    if (availableWidth < 2 || availableHeight < 2) return;
    const width = Math.max(1, Math.floor(Math.min(availableWidth, availableHeight * aspect)));
    const height = Math.max(1, Math.floor(width / aspect));
    onSize({ width, height });
  };

  measure();
  const observer = view.ResizeObserver ? new view.ResizeObserver(measure) : null;
  if (observer) observer.observe(shell);
  else view.addEventListener("resize", measure);
  return () => {
    active = false;
    if (observer) observer.disconnect();
    else view.removeEventListener("resize", measure);
  };
}

// Switching between the editor and the focus portal replaces the DOM node.
// Bind the observer to each mount, even when the ratio and ref object stay the same.
export function usePreviewFrameSize(shellRef, aspect) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const attach = useCallback(
    (shell) => {
      if (!shell) return;
      shellRef.current = shell;
      const stop = observePreviewShell(shell, aspect, (next) => {
        setSize((old) => (old.width === next.width && old.height === next.height ? old : next));
      });
      return () => {
        stop();
        if (shellRef.current === shell) shellRef.current = null;
      };
    },
    [shellRef, aspect],
  );
  return [size, attach];
}
