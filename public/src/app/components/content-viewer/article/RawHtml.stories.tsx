import preview from '#.storybook/preview';
import { RawHtml } from './RawHtml';

const meta = preview.meta({
	component: RawHtml,
	args: {
		html: '<p>This is a <strong>paragraph</strong> with a <a href="#">link</a>.</p>',
	},
});

export const Default = meta.story();

/** Active markup is stripped; embedded iframes become links to their source. */
export const WithUnsafeMarkup = meta.story({
	args: {
		html:
			'<p>Safe paragraph</p>' +
			'<iframe srcdoc="<script>alert(1)</script>"></iframe>' +
			'<iframe src="https://www.youtube.com/embed/abc"></iframe>' +
			'<img src="x" onerror="alert(1)">' +
			'<a href="javascript:alert(1)">javascript link</a>',
	},
});
