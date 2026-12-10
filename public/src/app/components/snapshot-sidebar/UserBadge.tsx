/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { semanticColors } from '@guardian/stand';
import { Badge } from '@guardian/stand/Badge';
import type { BadgeTheme } from '@guardian/stand/Badge';
import { componentTooltip } from '@guardian/stand/Tooltip';
import { Typography } from '@guardian/stand/Typography';
import type { FunctionComponent, ReactNode } from 'react';
import {
	Focusable,
	OverlayArrow,
	Tooltip,
	TooltipTrigger,
} from 'react-aria-components';

// Stand's Tooltip only supports its own "?" trigger, so its styles are mirrored here.
const { tooltip } = componentTooltip;
const shared = {
	backgroundColor: semanticColors.bg.raisedLevel2Inverse,
	color: semanticColors.text.strongerInverse,
};

const trigger = css({
	display: 'inline-flex',
	borderRadius: tooltip.borderRadius,
});

const tooltipCss = css({
	padding: tooltip.padding,
	maxWidth: tooltip.maxWidth,
	backgroundColor: shared.backgroundColor,
	borderRadius: tooltip.borderRadius,
	filter: 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.15))',
	"&[data-placement='top']": {
		marginBottom: tooltip.offset,
		svg: { transform: 'rotate(-90deg) translateX(3px)' },
	},
	"&[data-placement='bottom']": {
		marginTop: tooltip.offset,
		svg: { transform: 'rotate(90deg) translateX(3px)' },
	},
	"&[data-placement='right']": { marginLeft: tooltip.offset },
	"&[data-placement='left']": {
		marginRight: tooltip.offset,
		svg: { transform: 'rotate(180deg)' },
	},
});

const arrow = css({ display: 'block', fill: shared.backgroundColor });

const badgeTheme: BadgeTheme = {
	color: {
		grey: {
			weight: { light: { background: semanticColors.bg.raisedLevel1 } },
		},
	},
};

export type UserBadgeProps = {
	name: string;
	/** Tooltip content shown on hover or focus. */
	children: ReactNode;
	placement?: 'top' | 'bottom' | 'start' | 'end';
};

/** A user's name as a light grey badge, with a Stand-styled tooltip. */
export const UserBadge: FunctionComponent<UserBadgeProps> = ({
	name,
	children,
	placement = 'top',
}) => (
	<TooltipTrigger delay={0} closeDelay={0}>
		<Focusable>
			{/* `img` is one of the few non-interactive roles Focusable accepts. */}
			<span role="img" aria-label={name} css={trigger}>
				<Badge color="grey" weight="light" size="xs" theme={badgeTheme}>
					{name}
				</Badge>
			</span>
		</Focusable>
		<Tooltip css={tooltipCss} placement={placement}>
			<OverlayArrow>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					width="9"
					height="14"
					viewBox="0 0 9 14"
					css={arrow}
				>
					<path d="M0 6.928 9 0v13.856z" />
				</svg>
			</OverlayArrow>
			<Typography variant="metaMd" theme={{ color: shared.color }}>
				{children}
			</Typography>
		</Tooltip>
	</TooltipTrigger>
);
