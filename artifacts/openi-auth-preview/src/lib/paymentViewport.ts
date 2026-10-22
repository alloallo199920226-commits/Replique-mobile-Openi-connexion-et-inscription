export type PaymentViewport = {
  width: number;
  baselineHeight: number;
  scale: number;
  editingSession: boolean;
};

// Content must remain readable at its natural size, including on short screens.
// Keyboard resize changes the scrollable area, never the size of the form.
export function fitPaymentViewport(
  previous: PaymentViewport | undefined,
  { width, visibleHeight, editing }: {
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
  return {
    width,
    baselineHeight: hold ? previous.baselineHeight : visibleHeight,
    scale: 1,
    editingSession: hold,
  };
}
