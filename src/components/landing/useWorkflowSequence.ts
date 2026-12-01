import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";

const keyboardPanels = new Set<HTMLElement>();

// The hero and both walkthroughs use the same stage keys.
function workflowKeyIndex(event: KeyboardEvent, index: number, count: number) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || target.matches("input,textarea,select"))) return;
  if (event.key === "Home") return 0;
  if (event.key === "End") return count - 1;
  if (event.key === "ArrowLeft") return (index - 1 + count) % count;
  if (event.key === "ArrowRight") return (index + 1) % count;
}

const stageTabs = ".workflow-stages > button";
const stepButtons = ".sequence-body > button";
const walkthroughControls = `${stageTabs}, ${stepButtons}`;
const wheelTargets = `${walkthroughControls}, .sequence-content`;
// WheelEvent does not identify gestures, so keep the lock until the stream goes quiet.
const wheelQuietPeriod = 180;

function cardsFitViewport(cards: HTMLElement) {
  const rect = cards.getBoundingClientRect();
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const left = viewport?.offsetLeft ?? 0;
  const headerBottom = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
  const clearance = 16;
  return rect.width > 0 && rect.height > 0 &&
    rect.top >= Math.max(top, headerBottom) + clearance &&
    rect.bottom <= top + (viewport?.height ?? innerHeight) - clearance &&
    rect.left >= left && rect.right <= left + (viewport?.width ?? innerWidth);
}

export function useWorkflowSequence(count: number) {
  const [active, setActive] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const wheelGesture = useRef({lastEventAt: -Infinity, captured: false});
  const focusAfterSelection = useRef<HTMLButtonElement | undefined>(undefined);

  const select = (index: number) => {
    if (index === active) return;
    focusAfterSelection.current = undefined;
    if (index === 0 || index === count - 1) {
      const [previous, next] = contentRef.current?.querySelectorAll<HTMLButtonElement>(stepButtons) ?? [];
      const [disabled, other] = index === 0 ? [previous, next] : [next, previous];
      if (disabled && document.activeElement === disabled) focusAfterSelection.current = other;
    }
    setActive(index);
  };

  useEffect(() => {
    focusAfterSelection.current?.focus({preventScroll:true});
    focusAfterSelection.current = undefined;
  }, [active]);

  const wheel = useEffectEvent((event: WheelEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const gesture = wheelGesture.current;
    const newGesture = event.timeStamp - gesture.lastEventAt >= wheelQuietPeriod;
    gesture.lastEventAt = event.timeStamp;
    if (!newGesture && !gesture.captured) return;

    const content = contentRef.current;
    // Later events can retain the first target after the pointer has moved.
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(wheelTargets);
    const cards = content?.querySelector<HTMLElement>(".sequence-content");
    const next = active + Math.sign(event.deltaY);
    const startsVertically = Math.abs(event.deltaY) > Math.abs(event.deltaX);
    if (event.defaultPrevented || !target || !content?.contains(target) || !cards || !cardsFitViewport(cards) ||
        next < 0 || next >= count || !event.cancelable || (newGesture && !startsVertically)) {
      if (gesture.captured) {
        // Complete the slide before giving the same wheel input back to the page.
        cards?.querySelector(".sequence-track")?.getAnimations().forEach(animation => {
          if (animation instanceof CSSTransition && animation.transitionProperty === "transform") animation.finish();
        });
      }
      gesture.captured = false;
      return;
    }

    event.preventDefault();
    gesture.captured = true;
    if (newGesture) select(next);
  });

  const keydown = useEffectEvent((event: KeyboardEvent) => {
    const control = event.target instanceof HTMLButtonElement && event.target;
    if (!control || !control.matches(walkthroughControls) || event.defaultPrevented) return;
    const next = workflowKeyIndex(event, active, count);
    if (next === undefined) return;
    const rect = control.getBoundingClientRect();
    const headerBottom = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
    if (rect.bottom <= headerBottom || rect.top >= innerHeight) return;

    event.preventDefault();
    select(next);
    if (control.matches(stageTabs)) {
      const tab = contentRef.current?.querySelectorAll<HTMLButtonElement>(stageTabs)[next];
      if (!tab) return;
      const target = tab.getBoundingClientRect();
      if (target.top < headerBottom || target.bottom > innerHeight) {
        tab.scrollIntoView({block:"nearest",behavior:"instant"});
      }
      tab.focus({preventScroll:true});
    }
  });

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    // Observe page scrolling too, so an existing gesture keeps its original axis.
    window.addEventListener("wheel", wheel, {passive:false});
    content.addEventListener("keydown", keydown);
    return () => {
      window.removeEventListener("wheel", wheel);
      content.removeEventListener("keydown", keydown);
    };
  }, []);

  return {active, contentRef, select};
}

// Scrolling does not move DOM focus. Let the sequence in view take over from
// an off-screen tab, while visible focused controls keep their normal keys.
export function useWorkflowKeyboard(panelRef: RefObject<HTMLDivElement | null>, active: number, count: number, select: (index: number) => void, controls: string) {
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    keyboardPanels.add(panel);
    const navigate = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !panel.querySelector<HTMLElement>(controls)?.checkVisibility()) return;
      const next = workflowKeyIndex(event, active, count);
      if (next === undefined) return;
      const top = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
      const visibleHeight = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return Math.max(0, Math.min(innerHeight, rect.bottom) - Math.max(top, rect.top));
      };
      const target = event.target instanceof Element ? event.target : null;
      const focusedPanel = [...keyboardPanels].filter(candidate => target && candidate.contains(target)).reduce<HTMLElement | undefined>((inner,candidate) => !inner || inner.contains(candidate) ? candidate : inner,undefined);
      const sufficientlyVisible = (element: Element) => visibleHeight(element) >= Math.min(element.getBoundingClientRect().height, innerHeight - top) * .3;
      let owner = focusedPanel && target && (visibleHeight(target) > 0 || sufficientlyVisible(focusedPanel)) ? focusedPanel : undefined;
      if (!owner) {
        // Home/End outside a sequence retain page navigation. Links, fields
        // and other widgets outside these panels retain their own behaviour.
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        if (!focusedPanel && target?.closest("a,button,input,textarea,select,summary,[contenteditable],[role=slider],[role=tab]")) return;
        owner = [...keyboardPanels].reduce<{panel?:HTMLElement;height:number}>((best,candidate) => {
          if (best.panel && candidate.contains(best.panel)) return best;
          const height = visibleHeight(candidate);
          const minimum = Math.min(candidate.getBoundingClientRect().height, innerHeight - top) * .3;
          return height > 0 && height >= minimum && (height > best.height || best.panel?.contains(candidate)) ? {panel:candidate,height} : best;
        },{height:0}).panel;
      }
      if (owner !== panel) return;
      event.preventDefault();
      select(next);
      panel.querySelectorAll<HTMLElement>(controls)[next]?.focus({preventScroll:true});
    };
    window.addEventListener("keydown", navigate);
    return () => { keyboardPanels.delete(panel); window.removeEventListener("keydown", navigate); };
  }, [panelRef, active, count, select, controls]);
}
