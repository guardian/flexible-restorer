import DOMPurify from 'dompurify';
import parse from 'html-react-parser';
import type { FunctionComponent, ReactNode } from 'react';

export type RawHtmlProps = {
	html: string;
};

const ALLOWED_TAGS = [
	'a',
	'b',
	'blockquote',
	'br',
	'em',
	'figcaption',
	'figure',
	'gu-correct',
	'gu-note',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'hr',
	'i',
	'img',
	'li',
	'ol',
	'p',
	's',
	'source',
	'span',
	'strike',
	'strong',
	'sub',
	'sup',
	'u',
	'ul',
	'video',
];

const ALLOWED_ATTR = [
	'alt',
	'class',
	'controls',
	'height',
	'href',
	'poster',
	'src',
	'title',
	'width',
];

/** Replace embedded iframes with a link to their source so they never load. */
const replaceIframesWithLinks = (html: string): string => {
	const template = document.createElement('template');
	template.innerHTML = html;
	template.content.querySelectorAll('iframe').forEach((iframe) => {
		const src = iframe.getAttribute('src');
		if (src && /^https?:\/\//i.test(src)) {
			const link = document.createElement('a');
			link.href = src;
			link.textContent = `Embedded content: ${src}`;
			iframe.replaceWith(link);
		}
	});
	return template.innerHTML;
};

export const sanitiseHtml = (html: string): string =>
	DOMPurify.sanitize(replaceIframesWithLinks(html), {
		ALLOWED_TAGS,
		ALLOWED_ATTR,
	});

/**
 * Render an author-supplied HTML fragment (from Composer) as real React nodes.
 *
 * The HTML is sanitised to an allowlist of formatting tags first, so anything
 * that could run in the Restorer origin (scripts, iframes, event handlers,
 * `javascript:` URLs) is removed.
 */
export const RawHtml: FunctionComponent<RawHtmlProps> = ({ html }) => {
	return <>{parse(sanitiseHtml(html)) as ReactNode}</>;
};
