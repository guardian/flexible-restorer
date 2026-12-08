/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import {
	baseSpacing,
	semanticColors,
	semanticSizing,
	semanticSpacing,
} from '@guardian/stand';
import { Typography } from '@guardian/stand/Typography';
import type { FunctionComponent } from 'react';

const furniture = css({
	position: 'relative',
	display: 'flex',
	flexDirection: 'column',
	gap: semanticSpacing.stackMd,
	padding: `${baseSpacing['24Px']} ${baseSpacing['24Px']} ${baseSpacing['48Px']}`,
	// Divider inset from both edges of the main area.
	'&::after': {
		content: '""',
		position: 'absolute',
		left: baseSpacing['24Px'],
		right: baseSpacing['24Px'],
		bottom: 0,
		borderBottom: `${semanticSizing.border.default} solid ${semanticColors.border.weak}`,
	},
});

const item = css({
	display: 'flex',
	flexDirection: 'column',
	gap: semanticSpacing.stackXs,
});

const noMargin = css({ margin: 0 });

export type ContentFurnitureProps = {
	headline: string | undefined;
	standfirst: string | undefined;
	trailText: string | undefined;
};

const Field: FunctionComponent<{
	label: string;
	value: string | undefined;
}> = ({ label, value }) => (
	<div css={item}>
		<Typography element="h4" variant="headingLg" cssOverrides={noMargin}>
			{label}
		</Typography>
		<Typography element="p" variant="bodyMd" cssOverrides={noMargin}>
			{value}
		</Typography>
	</div>
);

/** The headline/standfirst/trailText summary shown above the article body. */
export const ContentFurniture: FunctionComponent<ContentFurnitureProps> = ({
	headline,
	standfirst,
	trailText,
}) => (
	<div css={furniture} data-testid="snapshot-content-furniture">
		<Field label="Headline" value={headline} />
		<Field label="Standfirst" value={standfirst} />
		<Field label="TrailText" value={trailText} />
	</div>
);
