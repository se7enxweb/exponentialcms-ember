// expImageSrc() and expImageAttributes(): safe <img> values from an Image field.
import assert from 'node:assert/strict';
import { expImageAttributes, expImageSrc } from '@exponentialcms/ember';
import { show } from '../_mock/site.js';

const image = {
  alt: 'A cat',
  variations: [
    { alias: 'i480', url: '/var/site/storage/images/cat-480.jpg', width: 480, height: 320 },
    { alias: 'i1200', url: '/var/site/storage/images/cat-1200.jpg', width: 1200, height: 800 },
    { alias: 'evil', url: 'javascript:alert(1)', width: 1, height: 1 },
  ],
};

assert.equal(expImageSrc(image, 'i480'), '/var/site/storage/images/cat-480.jpg');
assert.equal(expImageSrc(image, 'evil'), undefined);
assert.equal(expImageSrc(image, 'not-asked-for'), undefined);
assert.equal(expImageSrc(null, 'i480'), undefined);

const img = expImageAttributes(image, 'i1200', { srcSetAliases: ['i480', 'i1200'], sizes: '100vw' });
show(img);
assert.deepEqual(img, {
  src: '/var/site/storage/images/cat-1200.jpg',
  alt: 'A cat',
  width: 1200,
  height: 800,
  srcset: '/var/site/storage/images/cat-480.jpg 480w, /var/site/storage/images/cat-1200.jpg 1200w',
  sizes: '100vw',
});
assert.equal(expImageAttributes(image, 'evil'), null);
assert.equal(expImageAttributes({ alt: '', variations: image.variations }, 'i480', { alt: 'Photo' })?.alt, 'Photo');
