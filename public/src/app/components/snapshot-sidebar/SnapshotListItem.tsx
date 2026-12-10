/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import {
	baseColors,
	baseSpacing,
	semanticColors,
	semanticSpacing,
} from '@guardian/stand';
import { Badge } from '@guardian/stand/Badge';
import { Icon } from '@guardian/stand/Icon';
import { TableCell, TableRow } from '@guardian/stand/Table';
import { Tooltip } from '@guardian/stand/Tooltip';
import { Typography } from '@guardian/stand/Typography';
import type { FunctionComponent } from 'react';
import type { SnapshotIdViewModel } from '../models/snapshotId';
import { palette } from '../styles/palette';
import {
	formatSnapshotDateTime,
	formatUntilDate,
	formatWorldTimes,
	relativeDate,
} from '../utils/dateFormat';
import { UserBadge } from './UserBadge';

const item = (isActive: boolean) =>
	css({
		position: 'relative',
		alignItems: 'stretch',
		cursor: 'pointer',
		...(!isActive && {
			'&[data-hovered]': {
				backgroundColor: semanticColors.fill.weakHover,
			},
		}),
		...(isActive && {
			backgroundColor: baseColors.teal[900],
			'&[data-hovered]': {
				backgroundColor: baseColors.teal[900],
			},
		}),
	});

// A 1px line on the right edge, inset so it doesn't touch the row's top and bottom.
const columnDivider = css({
	background: `linear-gradient(${palette.grey400}, ${palette.grey400}) right center / 1px 80% no-repeat`,
});

const itemIndex = css({ textAlign: 'center' });

const itemContent = css({
	display: 'flex',
	flexDirection: 'column',
	gap: semanticSpacing.stackXxs,
});

// Individual date and reason lines; reset the browser's h6 font and margins.
const itemLine = css({ margin: 0, font: 'inherit' });

const itemMetaLine = css({ margin: 0 });

const itemActualDate = css({
	display: 'flex',
	alignItems: 'center',
	gap: semanticSpacing.stackXxs,
	fontWeight: 'bold',
});

const worldTimeLine = css({ display: 'block', whiteSpace: 'nowrap' });

// Applies to the "?" trigger, the popup and its arrow.
const worldTimeTooltipTheme = {
	shared: {
		backgroundColor: semanticColors.bg.raisedLevel2Inverse,
		color: semanticColors.text.strongerInverse,
	},
};
const worldTimeTextTheme = { color: semanticColors.text.strongerInverse };

// Stand's xs badge defaults to 1px top / 3px bottom padding, which sits the label off-centre.
const badgeTheme = { size: { xs: { padding: { top: '3px' } } } };

// Keep the badge at its content width inside the column's flex layout.
const reasonBadge = css({ alignSelf: 'flex-start' });

const itemStates = css({
	display: 'flex',
	flexDirection: 'column',
	alignItems: 'flex-start',
	gap: semanticSpacing.stackXxs,
	fontSize: 'small',
	padding: `${baseSpacing['12Px']} ${baseSpacing['8Px']}`,
});

const stateBadge = css({ gap: baseSpacing['4Rem'], whiteSpace: 'nowrap' });

const statusWithDate = css({
	display: 'flex',
	flexDirection: 'column',
	alignItems: 'flex-start',
	gap: semanticSpacing.stackXxs,
});

const statusDate = css({ margin: 0, whiteSpace: 'nowrap' });

export type SnapshotListItemProps = {
	/** Unique table row id. */
	id: string;
	snapshot: SnapshotIdViewModel;
	/** Fallback revision number: total list length minus the item's index. */
	fallbackRevision: number;
	isActive: boolean;
	onSelect: () => void;
};

const WorldTimes: FunctionComponent<{
	date: SnapshotIdViewModel['createdDate'];
}> = ({ date }) =>
	formatWorldTimes(date).map(({ region, time }) => (
		<Typography
			key={region}
			variant="bodyXs"
			theme={worldTimeTextTheme}
			cssOverrides={worldTimeLine}
		>
			{region}: {time}
		</Typography>
	));

const snapshotReasonLabel = (snapshotReason: string) => {
	if (snapshotReason === 'Published') {
		return 'Published snapshot';
	}
	return snapshotReason;
};

/**
 * A single snapshot row: revision index, snapshot date, last modifier, reason,
 * and status (legally sensitive / comments / published state).
 */
export const SnapshotListItem: FunctionComponent<SnapshotListItemProps> = ({
	id,
	snapshot,
	fallbackRevision,
	isActive,
	onSelect,
}) => {
	const { comments, publication, lastModifiedBy } = snapshot;

	return (
		<TableRow
			id={id}
			data-testid="snapshot-list-item"
			data-active={isActive}
			data-launch={snapshot.becauseOfLaunch}
			onAction={onSelect}
			cssOverrides={item(isActive)}
		>
			<TableCell cssOverrides={[itemIndex, columnDivider]}>
				{snapshot.revisionId ?? fallbackRevision}
			</TableCell>

			<TableCell cssOverrides={[itemContent, columnDivider]}>
				<h6 css={[itemLine, itemActualDate]}>
					<span>{formatSnapshotDateTime(snapshot.createdDate)}</span>
					<Tooltip
						placement="top"
						theme={worldTimeTooltipTheme}
						icon="info_i"
					>
						<WorldTimes date={snapshot.createdDate} />
					</Tooltip>
				</h6>
				<Typography
					element="h6"
					variant="bodyXs"
					cssOverrides={itemMetaLine}
				>
					Updated {relativeDate(snapshot.createdDate)} ago
				</Typography>
				<Typography
					element="h6"
					variant="bodyXs"
					cssOverrides={itemMetaLine}
				>
					Last modified:{' '}
					{lastModifiedBy ? (
						<UserBadge name={lastModifiedBy.name}>
							{lastModifiedBy.email ?? 'No email address'}
						</UserBadge>
					) : (
						'-'
					)}
				</Typography>
				{snapshot.snapshotReason && (
					<Badge
						color="grey"
						weight="light"
						size="xs"
						theme={badgeTheme}
						cssOverrides={reasonBadge}
					>
						{snapshotReasonLabel(snapshot.snapshotReason)}
					</Badge>
				)}
			</TableCell>

			<TableCell cssOverrides={[itemStates, columnDivider]}>
				{snapshot.legallySensitive && (
					<Badge
						color="yellow"
						weight="light"
						size="xs"
						theme={badgeTheme}
						cssOverrides={stateBadge}
					>
						<Icon symbol="gavel" size="xs" />
						<span>Legally sensitive</span>
					</Badge>
				)}

				{comments.defined &&
					(comments.on ? (
						<Badge
							color="grey"
							weight="light"
							size="xs"
							theme={badgeTheme}
							cssOverrides={stateBadge}
						>
							<Icon symbol="mode_comment" size="xs" />
							<span>Comments on</span>
						</Badge>
					) : (
						<Badge
							color="grey"
							weight="light"
							size="xs"
							theme={badgeTheme}
							cssOverrides={stateBadge}
						>
							<Icon symbol="mode_comment" size="xs" />
							<span>Comments off</span>
						</Badge>
					))}
			</TableCell>

			<TableCell cssOverrides={itemStates}>
				{snapshot.becauseOfLaunch && (
					<Badge
						color="green"
						weight="light"
						size="xs"
						theme={badgeTheme}
						cssOverrides={stateBadge}
					>
						<Icon symbol="rocket_launch" size="xs" />
						<span>Launched</span>
					</Badge>
				)}

				{publication.published && (
					<Badge
						color="green"
						weight="light"
						size="xs"
						theme={badgeTheme}
						cssOverrides={stateBadge}
					>
						Published
					</Badge>
				)}

				{publication.takenDown && (
					<Badge
						color="red"
						weight="light"
						size="xs"
						theme={badgeTheme}
						cssOverrides={stateBadge}
					>
						Taken down
					</Badge>
				)}

				{publication.scheduledLaunchDate && (
					<div css={statusWithDate}>
						<Badge
							color="grey"
							weight="light"
							size="xs"
							theme={badgeTheme}
							cssOverrides={stateBadge}
						>
							Scheduled
						</Badge>
						<Typography variant="bodyXs" cssOverrides={statusDate}>
							{formatUntilDate(publication.scheduledLaunchDate)}
						</Typography>
					</div>
				)}

				{publication.embargoedUntil && (
					<div css={statusWithDate}>
						<Badge
							color="yellow"
							weight="light"
							size="xs"
							theme={badgeTheme}
							cssOverrides={stateBadge}
						>
							Embargoed
						</Badge>
						<Typography variant="bodyXs" cssOverrides={statusDate}>
							{formatUntilDate(publication.embargoedUntil)}
						</Typography>
					</div>
				)}
			</TableCell>
		</TableRow>
	);
};
