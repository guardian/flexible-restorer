/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { TableCell, TableRow } from '@guardian/stand/Table';
import type { FunctionComponent } from 'react';
import { Fragment } from 'react';
import type { SnapshotIdViewModel } from '../models/snapshotId';
import { deltaFrom } from '../models/snapshotId';
import { palette } from '../styles/palette';
import { DeltaRow } from './DeltaRow';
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
 * The ordered snapshot list: an optional "from composer-secondary" banner, the
 * item row and the delta row, per snapshot.
 */
export const SnapshotList: FunctionComponent<SnapshotListProps> = ({
	snapshots,
	activeIndex,
	onSelect,
}) => (
	<SnapshotTable>
		{snapshots.map((snapshot, index) => (
			<Fragment key={`${snapshot.systemId}-${snapshot.timestamp}`}>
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
				<DeltaRow
					id={`snapshot-${index}-delta`}
					label={deltaFrom(snapshot, snapshots[index + 1])}
				/>
			</Fragment>
		))}
	</SnapshotTable>
);
