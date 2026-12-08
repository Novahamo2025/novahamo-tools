// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll } from 'vitest';
import React from 'react';
import { render, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import fs from 'fs';
import path from 'path';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
    putImageData: vi.fn(),
    createImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
    setTransform: vi.fn(),
    drawImage: vi.fn(),
    save: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    stroke: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    measureText: vi.fn(() => ({ width: 10 })),
    transform: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    roundRect: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  }));
  HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/png;base64,');
  HTMLCanvasElement.prototype.toBlob = vi.fn((cb) => cb(new Blob([''], { type: 'image/png' })));
  if (!window.URL.createObjectURL) window.URL.createObjectURL = vi.fn(() => 'blob:mock');
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = vi.fn();
  if (!window.matchMedia) {
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  }
  if (!global.ResizeObserver) {
    global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  }
  if (!global.IntersectionObserver) {
    global.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  }
});

const toolsBaseDir = path.resolve(__dirname, '../src/tools');
const categories = fs.readdirSync(toolsBaseDir).filter(f => fs.statSync(path.join(toolsBaseDir, f)).isDirectory());

describe('Render all 158 tool components cleanly', () => {
  categories.forEach(cat => {
    const catDir = path.join(toolsBaseDir, cat);
    const files = fs.readdirSync(catDir).filter(f => f.endsWith('.jsx'));

    describe(`Category [${cat}]`, () => {
      files.forEach(file => {
        it(`renders ${cat}/${file}`, { timeout: 15000 }, async () => {
          const mod = await import(`../src/tools/${cat}/${file}`);
          const Comp = mod.default;
          const { container } = render(
            <MemoryRouter>
              <Comp />
            </MemoryRouter>
          );
          expect(container.querySelector('.tool-workspace')).toBeTruthy();
          cleanup();
        });
      });
    });
  });
});
