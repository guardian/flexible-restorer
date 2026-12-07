/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import {
	baseSpacing,
	componentTable,
	semanticTypography,
} from '@guardian/stand';
import {
	Table,
	TableBody,
	TableColumnHeader,
	TableHeader,
} from '@guardian/stand/Table';
import type { TableTheme } from '@guardian/stand/Table';
import type {
	FocusEvent,
	FunctionComponent,
	KeyboardEvent,
	ReactNode,
} from 'react';
import { useEffect, useRef } from 'react';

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
const tableCss = css({
	overflow: 'clip',
	width: '100%',
	maxWidth: tableWidth,
	'&:focus-visible': componentTable.row.focusVisible,
});
const headerCss = css({ position: 'sticky', top: 0, zIndex: 3 });

/** Props for a cell that spans the whole row (banners, date rows). */
export const spanAllColumns = {
	colSpan: COLUMN_COUNT,
	gridColumn: { sm: '1 / -1' },
};

const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

// Keep arrow keys away from the table's own grid navigation and re-dispatch
// them from the parent so the page-level snapshot shortcuts handle them.
const bounceArrowKeys = (event: KeyboardEvent<HTMLDivElement>) => {
	const parent = event.currentTarget.parentElement;
	if (!ARROW_KEYS.has(event.key) || !parent) {
		return;
	}
	event.stopPropagation();
	const { nativeEvent } = event;
	const bounced = new globalThis.KeyboardEvent('keydown', {
		key: nativeEvent.key,
		code: nativeEvent.code,
		altKey: nativeEvent.altKey,
		ctrlKey: nativeEvent.ctrlKey,
		metaKey: nativeEvent.metaKey,
		shiftKey: nativeEvent.shiftKey,
		repeat: nativeEvent.repeat,
		bubbles: true,
		cancelable: true,
		composed: true,
	});
	if (!parent.dispatchEvent(bounced)) {
		event.preventDefault();
	}
};

const TABBABLE_INSIDE_GRID =
	'[role="grid"] :is(a[href], button, input, select, textarea, [tabindex]):not([tabindex="-1"])';

// The browser scrolls a tab target into view before any focus handler runs, so
// controls inside rows are taken out of the tab order to keep the grid the only stop.
const removeInnerTabStops = (wrapper: HTMLElement) => {
	for (const element of wrapper.querySelectorAll(TABBABLE_INSIDE_GRID)) {
		element.setAttribute('tabindex', '-1');
	}
};

/** Stand table frame (columns + header) that snapshot rows render into. */
export const SnapshotTable: FunctionComponent<{ children: ReactNode }> = ({
	children,
}) => {
	const wrapperRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const wrapper = wrapperRef.current;
		if (!wrapper) {
			return;
		}
		removeInnerTabStops(wrapper);
		const observer = new MutationObserver(() =>
			removeInnerTabStops(wrapper),
		);
		observer.observe(wrapper, {
			subtree: true,
			childList: true,
			attributeFilter: ['tabindex'],
		});
		return () => observer.disconnect();
	}, []);

	const onFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
		// Hidden from react-aria, which would otherwise move focus to a row.
		event.stopPropagation();
		const grid =
			event.currentTarget.querySelector<HTMLElement>('[role="grid"]');
		if (grid && event.target !== grid) {
			grid.focus({ preventScroll: true });
		}
	};

	return (
		<div
			ref={wrapperRef}
			onKeyDownCapture={bounceArrowKeys}
			onFocusCapture={onFocusCapture}
		>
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
		</div>
	);
};
