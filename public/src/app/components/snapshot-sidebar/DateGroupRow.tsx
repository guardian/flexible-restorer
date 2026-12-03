/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { baseTypography } from '@guardian/stand';
import { TableCell, TableRow } from '@guardian/stand/Table';
import type { FunctionComponent } from 'react';
import { palette } from '../styles/palette';
import { spanAllColumns } from './SnapshotTable';

const dateGroupRow = css({
	'&, &[data-hovered]': { backgroundColor: palette.boxSecondary },
});

const dateGroupCell = css({
	fontFamily: baseTypography.family.openSans,
	fontSize: '12px',
	fontWeight: 'bold',
	paddingTop: '5px',
	paddingBottom: '5px',
});

export type DateGroupRowProps = {
	/** Unique table row id. */
	id: string;
	/** Day the following snapshots were taken, e.g. "Today" or "03 Oct 2026". */
	label: string;
};

/**
 * Heading row shown above each group of snapshots taken on the same day.
 */
export const DateGroupRow: FunctionComponent<DateGroupRowProps> = ({
	id,
	label,
}) => (
	<TableRow id={id} cssOverrides={dateGroupRow}>
		<TableCell
			{...spanAllColumns}
			cssOverrides={dateGroupCell}
			data-testid="snapshot-date-group"
		>
			{label}
		</TableCell>
	</TableRow>
);
