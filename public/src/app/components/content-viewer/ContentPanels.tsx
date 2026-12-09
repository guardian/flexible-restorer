/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { semanticTypography } from '@guardian/stand';
import { convertTypographyToEmotionObjectStyle } from '@guardian/stand/utils';
import type { FunctionComponent } from 'react';
import type { ArticleElement } from '../models/snapshotContent';
import { ArticleBody } from './article/ArticleBody';

// Two-panel content container: a 200%-wide
// track holding the HTML and JSON columns side by side, slid left to reveal the
// JSON column when active.
const container = (showJson: boolean) =>
	css({
		display: 'flex',
		width: '200%',
		flexGrow: 1,
		transition: 'transform .3s ease-in-out',
		transform: showJson ? 'translateX(-50%)' : 'translateX(0)',
		// Inherited default; descendants may set their own typography.
		...convertTypographyToEmotionObjectStyle(
			semanticTypography.articleBodyMd,
		),
	});

// `clip` (unlike `hidden`) isn't a scroll container, so focusing content can't
// scroll the track sideways and offset the translateX slide.
const clipper = css({
	display: 'flex',
	flexGrow: 1,
	overflowX: 'clip',
});

const htmlItem = css({
	boxSizing: 'border-box',
	width: '50%',
	padding: '2% 10%',
	overflow: 'auto',
});

const jsonItem = css({
	boxSizing: 'border-box',
	width: '50%',
	padding: '2% 5%',
	overflow: 'auto',
	'& code': {
		wordWrap: 'break-word',
	},
});

export type ContentPanelsProps = {
	elements: ArticleElement[];
	json: string;
	isShowingJSON: boolean;
};

/** The sliding HTML / JSON columns for the current snapshot. */
export const ContentPanels: FunctionComponent<ContentPanelsProps> = ({
	elements,
	json,
	isShowingJSON,
}) => (
	<div css={clipper}>
		<div
			css={container(isShowingJSON)}
			data-testid="snapshot-content-container"
			data-show-json={isShowingJSON}
		>
			<div css={htmlItem}>
				<ArticleBody elements={elements} />
			</div>
			<div css={jsonItem}>
				<pre>
					<code>{json}</code>
				</pre>
			</div>
		</div>
	</div>
);
