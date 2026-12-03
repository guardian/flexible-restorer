/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { semanticSpacing } from '@guardian/stand';
import { Link } from '@guardian/stand/Link';
import { Typography } from '@guardian/stand/Typography';
import type { FunctionComponent } from 'react';
import type { SnapshotIdViewModel } from '../models/snapshotId';
import { palette } from '../styles/palette';

const headerFixed = css({ flexShrink: 0 });

// --- article header ---
const fieldLabel = css({ margin: `0 0 ${semanticSpacing.stackXs}` });
const articleHeadline = css({ margin: `0 0 ${semanticSpacing.stackMd}` });

const composerLink = css({
	display: 'inline-block',
	marginBottom: semanticSpacing.stackSm,
});

// --- list header row ---
const listHeader = css({
	display: 'flex',
	flexDirection: 'row',
	background: palette.boxTertiary,
	fontFamily: '"Guardian Agate Sans"',
	fontWeight: 'bold',
	fontSize: '12px',
	textTransform: 'uppercase',
});

const listHeaderDecal = css({
	boxSizing: 'border-box',
	flexBasis: '46px',
	maxWidth: '46px',
	padding: '5px 10px',
	borderRight: `1px solid ${palette.grey400}`,
});

const listHeaderContent = css({
	padding: '5px 10px',
	flexBasis: '175px',
	borderRight: `1px solid ${palette.grey400}`,
});

const listHeaderStatus = css({ padding: '5px 10px' });

export type ArticleHeaderProps = {
	/** The currently-active snapshot, whose metadata heads the sidebar. */
	activeSnapshot: SnapshotIdViewModel;
};

/**
 * Headline + content-id link + column headings shown above the snapshot list.
 * Article fields are derived from the active snapshot.
 */
export const ArticleHeader: FunctionComponent<ArticleHeaderProps> = ({
	activeSnapshot,
}) => (
	<div css={headerFixed}>
		<Typography element="h2" variant="headingMd" cssOverrides={fieldLabel}>
			Headline
		</Typography>
		<Typography
			element="h1"
			variant="titleMd"
			cssOverrides={articleHeadline}
		>
			{activeSnapshot.headline}
		</Typography>
		<Typography element="h2" variant="headingMd" cssOverrides={fieldLabel}>
			Composer URL
		</Typography>
		<Link
			href={activeSnapshot.composerUrl}
			target="_blank"
			rel="noreferrer"
			cssOverrides={composerLink}
		>
			{activeSnapshot.contentId}
		</Link>
		<div css={listHeader}>
			<span css={listHeaderDecal} title="Content revision number">
				No.
			</span>
			<span css={listHeaderContent}>Snapped at &amp; last modified</span>
			<span css={listHeaderStatus}>Status</span>
		</div>
	</div>
);
