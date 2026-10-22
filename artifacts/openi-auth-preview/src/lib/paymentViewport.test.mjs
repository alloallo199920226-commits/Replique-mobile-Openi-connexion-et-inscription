import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { fitPaymentViewport } from './paymentViewport.ts';

const screen = { width: 390, visibleHeight: 740, contentHeight: 800, navHeight: 40, editing: false };
const initial = fitPaymentViewport(undefined, screen);

test('a long form remains at natural size without keyboard', () => {
  assert.equal(initial.scale, 1);
  assert.equal(initial.baselineHeight, 740);
});

test('iPhone keyboard never reduces the width or scale of the form', () => {
  const focused = fitPaymentViewport(initial, { ...screen, editing: true });
  const keyboard = fitPaymentViewport(focused, { ...screen, editing: true, visibleHeight: 360 });
  assert.equal(keyboard.scale, initial.scale);
  assert.equal(keyboard.baselineHeight, 740);
  assert.equal(keyboard.editingSession, true);
  const validation = fitPaymentViewport(keyboard, {
    ...screen, visibleHeight: 360, contentHeight: 850, editing: true,
  });
  assert.equal(validation.scale, initial.scale);
});

test('Android layout viewport resize also keeps the form stable', () => {
  const keyboard = fitPaymentViewport(initial, { ...screen, visibleHeight: 310, editing: true });
  assert.equal(keyboard.scale, initial.scale);
});

test('blur does not shrink the form while the keyboard is closing', () => {
  const keyboard = fitPaymentViewport(initial, { ...screen, visibleHeight: 360, editing: true });
  const closing = fitPaymentViewport(keyboard, { ...screen, visibleHeight: 440 });
  assert.equal(closing.scale, initial.scale);
  const closed = fitPaymentViewport(closing, screen);
  assert.equal(closed.scale, initial.scale);
  assert.equal(closed.editingSession, false);
});

test('rotation and shorter windows keep the form readable at natural size', () => {
  const rotated = fitPaymentViewport(initial, { ...screen, width: 740, visibleHeight: 390 });
  assert.equal(rotated.scale, 1);
  const resized = fitPaymentViewport(initial, { ...screen, visibleHeight: 500 });
  assert.equal(resized.scale, 1);
});

test('long instructions, history and small screens never create a miniature form', () => {
  for (const width of [320, 390, 430]) {
    const result = fitPaymentViewport(undefined, {
      ...screen, width, visibleHeight: 540, contentHeight: 1400,
    });
    assert.equal(result.scale, 1);
  }
});
