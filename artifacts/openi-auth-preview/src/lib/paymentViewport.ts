export type PaymentViewport = {
  width: number;
  baselineHeight: number;
  scale: number;
  editingSession: boolean;
};

// Keyboard resize must change the scrollable area, not the size of the form.
// Retain the scale through the keyboard's closing animation after focusout.
export function fitPaymentViewport(
  previous: PaymentViewport | undefined,
  { width, visibleHeight, contentHeight, navHeight, editing }: {
    width: number;
    visibleHeight: number;
    contentHeight: number;
    navHeight: number;
    editing: boolean;
  },
): PaymentViewport {
  const sameWidth = previous !== undefined && Math.abs(previous.width - width) < 2;
  const hold = sameWidth && (editing ||
    (previous.editingSession && visibleHeight < previous.baselineHeight - 96));
  const available = Math.max(1, visibleHeight - navHeight - 2);
  return {
    width,
    baselineHeight: hold ? previous.baselineHeight : visibleHeight,
    scale: hold ? previous.scale : contentHeight ? Math.min(1, available / contentHeight) : 1,
    editingSession: hold,
  };
}
