/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { semanticTypography } from '@guardian/stand';
import {
	Table,
	TableBody,
	TableColumnHeader,
	TableHeader,
} from '@guardian/stand/Table';
import type { TableTheme } from '@guardian/stand/Table';
import type { FunctionComponent, ReactNode } from 'react';

const COLUMN_COUNT = 4;
const columns = {
	sm: 'max-content minmax(0, 3fr) max-content minmax(0, 2fr)',
};

const tableTheme: TableTheme = {
	columnHeader: { typography: semanticTypography.bodySm },
};

// `clip` (unlike Stand's `hidden`) isn't a scroll container, so the header can stick.
const tableCss = css({ overflow: 'clip' });
const headerCss = css({ position: 'sticky', top: 0, zIndex: 3 });

/** Props for a cell that spans the whole row (banners, date rows). */
export const spanAllColumns = {
	colSpan: COLUMN_COUNT,
	gridColumn: { sm: '1 / -1' },
};

/** Stand table frame (columns + header) that snapshot rows render into. */
export const SnapshotTable: FunctionComponent<{ children: ReactNode }> = ({
	children,
}) => (
	<Table
		aria-label="Snapshots"
		columns={columns}
		headerVisibleFrom="sm"
		theme={tableTheme}
		cssOverrides={tableCss}
	>
		<TableHeader cssOverrides={headerCss}>
			<TableColumnHeader>
				<span title="Content revision number">No.</span>
			</TableColumnHeader>
			<TableColumnHeader isRowHeader>
				Snapped and last modified
			</TableColumnHeader>
			<TableColumnHeader>States</TableColumnHeader>
			<TableColumnHeader>Status</TableColumnHeader>
		</TableHeader>
		<TableBody>{children}</TableBody>
	</Table>
);
