/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { baseSpacing, semanticTypography } from '@guardian/stand';
import {
	Table,
	TableBody,
	TableColumnHeader,
	TableHeader,
} from '@guardian/stand/Table';
import type { TableTheme } from '@guardian/stand/Table';
import type { FunctionComponent, ReactNode } from 'react';

const COLUMN_COUNT = 4;
// Stand has no width tokens above 96px, so these widths add up spacing tokens.
const tableWidth = `calc(5 * ${baseSpacing['96Px']} + ${baseSpacing['48Px']})`; // 528px
const indexWidth = `calc(${baseSpacing['48Px']} + ${baseSpacing['8Px']})`; // 56px
const stateWidth = `calc(${baseSpacing['96Px']} + ${baseSpacing['32Px']} + ${baseSpacing['6Px']})`; // 134px
const statusWidth = `calc(${baseSpacing['96Px']} + ${baseSpacing['12Px']} + ${baseSpacing['6Px']})`; // 114px
const columns = {
	sm: `${indexWidth} minmax(0, 1fr) ${stateWidth} ${statusWidth}`,
};

const tableTheme: TableTheme = {
	columnHeader: { typography: semanticTypography.bodySm },
};

// `clip` (unlike Stand's `hidden`) isn't a scroll container, so the header can stick.
// Width shrinks below the max when a vertical scrollbar takes up space.
const tableCss = css({ overflow: 'clip', width: '100%', maxWidth: tableWidth });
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
