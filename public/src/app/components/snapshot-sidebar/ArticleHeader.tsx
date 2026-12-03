/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { semanticSpacing } from '@guardian/stand';
import { Link } from '@guardian/stand/Link';
import { Typography } from '@guardian/stand/Typography';
import type { FunctionComponent } from 'react';
import type { SnapshotIdViewModel } from '../models/snapshotId';

const headerFixed = css({ flexShrink: 0 });

// --- article header ---
const fieldLabel = css({ margin: `0 0 ${semanticSpacing.stackXs}` });
const articleHeadline = css({ margin: `0 0 ${semanticSpacing.stackMd}` });

const composerLink = css({
	display: 'inline-block',
	marginBottom: semanticSpacing.stackSm,
});

export type ArticleHeaderProps = {
	/** The currently-active snapshot, whose metadata heads the sidebar. */
	activeSnapshot: SnapshotIdViewModel;
};

/**
 * Headline + content-id link shown above the snapshot list.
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
	</div>
);
