import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RawHtml } from './RawHtml';

const renderHtml = (html: string): HTMLElement =>
	render(<RawHtml html={html} />).container;

describe('RawHtml', () => {
	it('removes iframes with srcdoc', () => {
		const container = renderHtml(
			'<p>Before</p><iframe srcdoc="<script>alert(1)</script>"></iframe>',
		);
		expect(container.querySelector('iframe')).toBeNull();
		expect(container.innerHTML).not.toContain('srcdoc');
		expect(container.textContent).toBe('Before');
	});

	it('replaces iframes with an http(s) source with a link', () => {
		const container = renderHtml(
			'<iframe src="https://www.youtube.com/embed/abc"></iframe>',
		);
		expect(container.querySelector('iframe')).toBeNull();
		expect(container.querySelector('a')).toHaveAttribute(
			'href',
			'https://www.youtube.com/embed/abc',
		);
	});

	it('removes scripts, event handlers and javascript: URLs', () => {
		const container = renderHtml(
			'<script>alert(1)</script>' +
				'<img src="x" onerror="alert(1)">' +
				'<a href="javascript:alert(1)">link</a>' +
				'<iframe src="javascript:alert(1)"></iframe>' +
				'<object data="x"></object><embed src="x"><form action="x"></form>',
		);
		expect(
			container.querySelector('script, iframe, object, embed, form'),
		).toBeNull();
		expect(container.querySelector('img')).not.toHaveAttribute('onerror');
		expect(container.querySelector('a')).not.toHaveAttribute('href');
	});

	it('still renders ordinary article formatting', () => {
		const container = renderHtml(
			'<h2>Heading</h2><p>A <strong>bold</strong> <em>claim</em> with a <a href="https://www.theguardian.com" title="Guardian">link</a>.</p>' +
				'<ul><li>One</li></ul><blockquote>Quote</blockquote>',
		);
		expect(container.querySelector('h2')).toHaveTextContent('Heading');
		expect(container.querySelector('strong')).toHaveTextContent('bold');
		expect(container.querySelector('em')).toHaveTextContent('claim');
		expect(container.querySelector('a')).toHaveAttribute(
			'href',
			'https://www.theguardian.com',
		);
		expect(container.querySelector('li')).toHaveTextContent('One');
		expect(container.querySelector('blockquote')).toHaveTextContent(
			'Quote',
		);
	});

	it('keeps Composer notes and their data attributes', () => {
		const container = renderHtml(
			'<p><gu-note class="note" data-note-id="1" title="Note">noted</gu-note></p>',
		);
		const note = container.querySelector('gu-note');
		expect(note).toHaveClass('note');
		expect(note).toHaveAttribute('data-note-id', '1');
		expect(note).toHaveTextContent('noted');
	});
});
