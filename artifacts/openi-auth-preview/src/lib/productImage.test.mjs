import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { productImage } from './productImage.ts';

test('VIP1 to VIP5 have five distinct images', () => {
  const images = [1, 2, 3, 4, 5].map(n => productImage({ name: `VIP${n}` }, '/photos/'));
  assert.equal(new Set(images).size, 5);
  assert.ok(images.every(src => src.startsWith('/photos/openi-vip-')));
});

test('catalogue and owned snapshots use the same stable VIP image', () => {
  assert.equal(productImage({ name: 'VIP3 — Openi Ear', price: 15000 }, '/photos/'),
    productImage({ name: 'VIP3', price: 12000 }, '/photos/'));
  assert.equal(productImage({ name: 'VIP 4' }, '/mobile/photos/'), '/mobile/photos/openi-vip-rose.webp');
});

test('administration images take priority with safe fallback', () => {
  const data = { name: 'VIP5', image_url: 'https://example.com/photo.jpg' };
  assert.equal(productImage(data, '/photos/'), data.image_url);
  assert.equal(productImage(data, '/photos/', false), '/photos/openi-vip-purple.webp');
  assert.equal(productImage({ ...data, image_url: 'javascript:alert(1)' }, '/photos/'), '/photos/openi-vip-purple.webp');
});
