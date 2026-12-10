/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { TableCell, TableRow } from '@guardian/stand/Table';
import { isSameDay } from 'date-fns';
import type { FunctionComponent } from 'react';
import { Fragment } from 'react';
import type { SnapshotIdViewModel } from '../models/snapshotId';
import { palette } from '../styles/palette';
import { formatGroupDate } from '../utils/dateFormat';
import { DateGroupRow } from './DateGroupRow';
import { SnapshotListItem } from './SnapshotListItem';
import { SnapshotTable, spanAllColumns } from './SnapshotTable';

const secondaryBanner = css({
	'&, &[data-hovered]': { backgroundColor: palette.secondaryBanner },
});

const secondaryBannerCell = css({
	color: 'white',
	fontWeight: 'bold',
	fontSize: '12px',
	textTransform: 'uppercase',
});

export type SnapshotListProps = {
	snapshots: SnapshotIdViewModel[];
	activeIndex: number;
	onSelect: (index: number) => void;
};

/**
 * The ordered snapshot list, grouped by day under a date row, with an optional
 * "from composer-secondary" banner before each item.
 */
export const SnapshotList: FunctionComponent<SnapshotListProps> = ({
	snapshots,
	activeIndex,
	onSelect,
}) => (
	<SnapshotTable>
		{snapshots.map((snapshot, index) => (
			<Fragment key={`${snapshot.systemId}-${snapshot.timestamp}`}>
				{(index === 0 ||
					!isSameDay(
						snapshot.createdDate,
						snapshots[index - 1]!.createdDate,
					)) && (
					<DateGroupRow
						id={`snapshot-${index}-date`}
						label={formatGroupDate(snapshot.createdDate)}
					/>
				)}
				{snapshot.isSecondary && (
					<TableRow
						id={`snapshot-${index}-banner`}
						cssOverrides={secondaryBanner}
					>
						<TableCell
							{...spanAllColumns}
							cssOverrides={secondaryBannerCell}
						>
							This snapshot came from composer-secondary
						</TableCell>
					</TableRow>
				)}
				<SnapshotListItem
					id={`snapshot-${index}`}
					snapshot={snapshot}
					fallbackRevision={snapshots.length - index}
					isActive={index === activeIndex}
					onSelect={() => onSelect(index)}
				/>
			</Fragment>
		))}
	</SnapshotTable>
);
