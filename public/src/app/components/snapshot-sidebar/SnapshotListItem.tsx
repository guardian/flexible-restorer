/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { TableCell, TableRow } from '@guardian/stand/Table';
import type { FunctionComponent } from 'react';
import type { SnapshotIdViewModel } from '../models/snapshotId';
import { icons } from '../styles/icons';
import { palette } from '../styles/palette';
import { formatCreatedDate, relativeDate } from '../utils/dateFormat';

const item = (isActive: boolean, isLaunch = false) =>
	css({
		position: 'relative',
		alignItems: 'stretch',
		cursor: 'pointer',
		// Launch snapshots gain a 2px border to stand out.
		border: isLaunch ? `2px solid ${palette.grey500}` : undefined,
		...(isActive && {
			boxShadow: `inset 5px 0 0 ${palette.active}`,
			'&, &[data-hovered]': { backgroundColor: palette.boxTertiary },
		}),
	});

const itemIndex = css({
	textAlign: 'center',
	borderRight: `1px solid ${palette.grey400}`,
});

const itemContent = css({
	borderRight: `1px solid ${palette.grey400}`,
});

// Individual date and reason lines; reset the browser's h6 font and margins.
const itemLine = css({ margin: 0, font: 'inherit' });

const itemActualDate = css({ fontWeight: 'bold' });

// Launch reasons are rendered bold and larger.
const highlightLaunch = css({ fontWeight: 'bold', fontSize: '15px' });

const itemStatus = (isLaunch = false) =>
	css({
		display: 'flex',
		alignItems: 'flex-start',
		fontSize: 'small',
		// Launch snapshots show a faded rocket in the top-right of the row,
		// positioned against the relatively-positioned row.
		'&::after': isLaunch
			? {
					content: '"\uD83D\uDE80"',
					display: 'block',
					position: 'absolute',
					top: '5px',
					right: '5px',
					fontSize: '150%',
					opacity: 0.6,
					filter: 'grayscale(100%)',
				}
			: undefined,
	});

const statusLeft = css({ paddingRight: '5px' });

const statusRight = css({
	paddingLeft: '5px',
	borderLeft: `1px solid ${palette.grey400}`,
});

const legallySensitive = css({
	padding: 0,
	textAlign: 'center',
	height: '15px',
	marginBottom: '5px',
	width: '17px',
	// Quote the url: Vite inlines SVGs as data URIs containing literal single
	// quotes, which are invalid in an unquoted url().
	background: `url("${icons.legallySensitive}") center center no-repeat`,
});

const commentsOn = css({ width: '32px' });
const commentsOff = css({ width: '36px' });

const commentsImage = (on: boolean) =>
	css({
		padding: 0,
		float: 'left',
		textAlign: 'center',
		height: '15px',
		width: '16px',
		background: `url("${on ? icons.commentsOn : icons.commentsOff}") center center no-repeat`,
	});

const commentsText = css({
	float: 'right',
	fontSize: '12px',
	textTransform: 'uppercase',
});

export type SnapshotListItemProps = {
	/** Unique table row id. */
	id: string;
	snapshot: SnapshotIdViewModel;
	/** Fallback revision number: total list length minus the item's index. */
	fallbackRevision: number;
	isActive: boolean;
	onSelect: () => void;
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
	const { comments } = snapshot;
	const showCommentsOff = comments.defined !== undefined && !comments.on;
	const createdDate = formatCreatedDate(snapshot.createdDate);

	return (
		<TableRow
			id={id}
			data-testid="snapshot-list-item"
			data-active={isActive}
			data-launch={snapshot.becauseOfLaunch}
			onAction={onSelect}
			cssOverrides={item(isActive, snapshot.becauseOfLaunch)}
		>
			<TableCell cssOverrides={itemIndex}>
				{snapshot.revisionId ?? fallbackRevision}
			</TableCell>

			<TableCell cssOverrides={itemContent}>
				<h6 css={[itemLine, itemActualDate]}>
					{createdDate.prefix}
					<sup>{createdDate.ordinal}</sup> {createdDate.month}
				</h6>
				<h6 css={itemLine}>{relativeDate(snapshot.createdDate)} ago</h6>
				<h6 css={itemLine}>Last modified by: {snapshot.userEmail}</h6>
				<h6
					css={[
						itemLine,
						snapshot.becauseOfLaunch && highlightLaunch,
					]}
				>
					{snapshot.snapshotReason}
				</h6>
			</TableCell>

			<TableCell cssOverrides={itemStatus(snapshot.becauseOfLaunch)}>
				<div css={statusLeft}>
					{snapshot.legallySensitive && (
						<div
							data-testid="legally-sensitive"
							css={legallySensitive}
						/>
					)}

					{comments.on && (
						<div css={commentsOn}>
							<div css={commentsImage(true)} />
							<div css={commentsText}>on</div>
						</div>
					)}

					{showCommentsOff && (
						<div css={commentsOff}>
							<div css={commentsImage(false)} />
							<div css={commentsText}>off</div>
						</div>
					)}
				</div>

				{snapshot.publishedState && (
					<div css={statusRight}>{snapshot.publishedState}</div>
				)}
			</TableCell>
		</TableRow>
	);
};
