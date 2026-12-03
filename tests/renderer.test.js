import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('dom-to-image-more', () => ({
  default: {
    toPng: vi.fn(),
  },
}));

import domtoimage from 'dom-to-image-more';
import { FORMATS } from '../src/app/config.js';
import { renderToImage, dataUrlToBlob, triggerDownload } from '../src/app/renderer.js';

describe('renderer', () => {
  describe('renderToImage', () => {
    beforeEach(() => {
      domtoimage.toPng.mockReset();
      domtoimage.toPng.mockResolvedValue('data:image/png;base64,MOCK');
    });

    it.each(['portrait', 'story', 'square', 'wide'])(
      'should pass explicit preview dimensions and scale for %s format',
      async (fmt) => {
        const cfg = FORMATS[fmt];
        const cardEl = document.createElement('div');
        Object.defineProperty(cardEl, 'offsetWidth', {
          value: cfg.pw,
          configurable: true,
        });

        const result = await renderToImage(cardEl, fmt);

        expect(result).toBe('data:image/png;base64,MOCK');
        expect(domtoimage.toPng).toHaveBeenCalledTimes(1);

        const [elArg, options] = domtoimage.toPng.mock.calls[0];
        const expectedScale = cfg.w / cfg.pw;
        const expectedPh = cfg.h / expectedScale;

        expect(elArg).toBe(cardEl);
        expect(options.width).toBe(cfg.w);
        expect(options.height).toBe(cfg.h);
        expect(options.style).toEqual({
          width: `${cfg.pw}px`,
          height: `${expectedPh}px`,
          transform: `scale(${expectedScale})`,
          transformOrigin: 'top left',
        });
      },
    );

    it('should adapt scale and preview dimensions to responsive card offsetWidth', async () => {
      const cardEl = document.createElement('div');
      Object.defineProperty(cardEl, 'offsetWidth', {
        value: 200,
        configurable: true,
      });

      await renderToImage(cardEl, 'portrait');

      const [, options] = domtoimage.toPng.mock.calls[0];
      const expectedScale = 1080 / 200;

      expect(options.width).toBe(1080);
      expect(options.height).toBe(1440);
      expect(options.style).toEqual({
        width: '200px',
        height: `${1440 / expectedScale}px`,
        transform: `scale(${expectedScale})`,
        transformOrigin: 'top left',
      });
    });

    it('should fall back to cfg.pw when cardEl.offsetWidth is 0', async () => {
      const cfg = FORMATS.portrait;
      const cardEl = document.createElement('div');
      Object.defineProperty(cardEl, 'offsetWidth', {
        value: 0,
        configurable: true,
      });

      await renderToImage(cardEl, 'portrait');

      const [, options] = domtoimage.toPng.mock.calls[0];
      const expectedScale = cfg.w / cfg.pw;

      expect(options.style).toEqual({
        width: `${cfg.pw}px`,
        height: `${cfg.h / expectedScale}px`,
        transform: `scale(${expectedScale})`,
        transformOrigin: 'top left',
      });
    });

    it('should set overflow hidden and clear border on clone when cardEl has 0px border', async () => {
      const cardEl = document.createElement('div');
      cardEl.style.border = '0px solid rgb(224, 224, 224)';
      Object.defineProperty(cardEl, 'offsetWidth', {
        value: 300,
        configurable: true,
      });

      await renderToImage(cardEl, 'portrait');

      const [, options] = domtoimage.toPng.mock.calls[0];
      const clone = {
        style: {
          border: '0px solid rgb(224, 224, 224)',
          overflow: 'visible',
          outline: '1px solid red',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
        },
      };

      options.onclone(clone);

      expect(clone.style.overflow).toBe('hidden');
      expect(clone.style.border).toBe('none');
      expect(clone.style.outline).toBe('none');
      expect(clone.style.boxShadow).toBe('none');
    });

    it('should preserve clone border when cardEl has a non-zero border', async () => {
      const cardEl = document.createElement('div');
      cardEl.style.border = '2px solid rgb(255, 0, 0)';
      Object.defineProperty(cardEl, 'offsetWidth', {
        value: 300,
        configurable: true,
      });

      await renderToImage(cardEl, 'portrait');

      const [, options] = domtoimage.toPng.mock.calls[0];
      const clone = {
        style: {
          border: '2px solid rgb(255, 0, 0)',
          overflow: 'visible',
          outline: '1px solid red',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
        },
      };

      options.onclone(clone);

      expect(clone.style.overflow).toBe('hidden');
      expect(clone.style.border).toBe('2px solid rgb(255, 0, 0)');
      expect(clone.style.outline).toBe('none');
      expect(clone.style.boxShadow).toBe('none');
    });

    it('should strip multi-layer Artboard box-shadow and outline when exporting .mc__preview-cards card with 0px border', async () => {
      const stageShadow =
        '0 0 0 1px rgba(0, 0, 0, 0.08), 0 12px 28px -6px rgba(15, 23, 20, 0.14), 0 3px 8px -2px rgba(15, 23, 20, 0.07)';
      const wrapper = document.createElement('div');
      wrapper.className = 'mc__preview-cards';
      const cardEl = document.createElement('div');
      cardEl.className = 'mc__card';
      cardEl.style.border = '0px solid rgb(224, 224, 224)';
      cardEl.style.borderRadius = '12px';
      cardEl.style.boxShadow = stageShadow;
      Object.defineProperty(cardEl, 'offsetWidth', {
        value: FORMATS.portrait.pw,
        configurable: true,
      });
      wrapper.appendChild(cardEl);
      document.body.appendChild(wrapper);

      try {
        await renderToImage(cardEl, 'portrait');

        const [, options] = domtoimage.toPng.mock.calls[0];
        expect(options.style.width).toBe(`${FORMATS.portrait.pw}px`);

        const clone = {
          style: {
            border: cardEl.style.border,
            borderRadius: cardEl.style.borderRadius,
            overflow: 'visible',
            outline: '1px solid rgba(0, 0, 0, 0.08)',
            boxShadow: stageShadow,
          },
        };

        options.onclone(clone);

        expect(clone.style.overflow).toBe('hidden');
        expect(clone.style.border).toBe('none');
        expect(clone.style.outline).toBe('none');
        expect(clone.style.boxShadow).toBe('none');
        expect(clone.style.borderRadius).toBe('12px');
      } finally {
        wrapper.remove();
      }
    });

    it('should strip multi-layer Artboard box-shadow while preserving custom 2px solid border inside .mc__preview-cards', async () => {
      const darkStageShadow =
        '0 0 0 1px rgba(255, 255, 255, 0.14), 0 14px 32px -6px rgba(0, 0, 0, 0.58), 0 4px 10px -2px rgba(0, 0, 0, 0.38)';
      const wrapper = document.createElement('div');
      wrapper.className = 'mc__preview-cards';
      const cardEl = document.createElement('div');
      cardEl.className = 'mc__card';
      cardEl.style.border = '2px solid rgb(59, 130, 246)';
      cardEl.style.borderRadius = '12px';
      cardEl.style.boxShadow = darkStageShadow;
      Object.defineProperty(cardEl, 'offsetWidth', {
        value: FORMATS.portrait.pw,
        configurable: true,
      });
      wrapper.appendChild(cardEl);
      document.body.appendChild(wrapper);

      try {
        await renderToImage(cardEl, 'portrait');

        const [, options] = domtoimage.toPng.mock.calls[0];
        expect(options.style.width).toBe(`${FORMATS.portrait.pw}px`);

        const clone = {
          style: {
            border: cardEl.style.border,
            borderRadius: cardEl.style.borderRadius,
            overflow: 'visible',
            outline: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: darkStageShadow,
          },
        };

        options.onclone(clone);

        expect(clone.style.overflow).toBe('hidden');
        expect(clone.style.border).toBe('2px solid rgb(59, 130, 246)');
        expect(clone.style.outline).toBe('none');
        expect(clone.style.boxShadow).toBe('none');
        expect(clone.style.borderRadius).toBe('12px');
      } finally {
        wrapper.remove();
      }
    });
  });

  describe('dataUrlToBlob', () => {
    it('should convert a PNG data URL to a Blob', () => {
      const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const blob = dataUrlToBlob(dataUrl);
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('image/png');
      expect(blob.size).toBeGreaterThan(0);
    });

    it('should convert a JPEG data URL to a Blob', () => {
      const dataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYI0RVYlOissLS0wY3N0RVZGS0RFRomLyczdEVFVHV2hJZYaHiImKioaOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3CiiigD//2Q==';
      const blob = dataUrlToBlob(dataUrl);
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('image/jpeg');
      expect(blob.size).toBeGreaterThan(0);
    });

    it('should handle data URL with different MIME types', () => {
      const dataUrl = 'data:text/plain;base64,SGVsbG8gV29ybGQ=';
      const blob = dataUrlToBlob(dataUrl);
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('text/plain');
      expect(blob.size).toBeGreaterThan(0);
    });
  });

  describe('triggerDownload', () => {
    it('should create and click an anchor element', () => {
      const createElementSpy = vi.spyOn(document, 'createElement');
      const url = 'blob:http://example.com/test';
      const filename = 'test.png';

      triggerDownload(url, filename);

      const calls = createElementSpy.mock.results;
      const anchorResult = calls.find(
        (r) => r.value instanceof HTMLAnchorElement,
      );

      if (anchorResult) {
        const a = anchorResult.value;
        expect(a.download).toBe(filename);
        expect(a.href).toBe(url);
      }

      createElementSpy.mockRestore();
    });
  });
});