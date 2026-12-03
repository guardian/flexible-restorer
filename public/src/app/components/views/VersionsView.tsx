/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { Layout } from '@guardian/stand/Layout';
import { from } from '@guardian/stand/utils';
import type { FunctionComponent } from 'react';
import { AppHeader } from '../AppHeader';
import { ContentViewer } from '../content-viewer/ContentViewer';
import { RestoreModal } from '../restore-modal/RestoreModal';
import { SnapshotSidebar } from '../snapshot-sidebar/SnapshotSidebar';
import { useGetSnapshotListQuery } from '../store/restorerApi';

const layoutCss = css({ height: '100%', minHeight: 0 });
// Wrapped in `from.sm` so these come after (and beat) Stand's breakpoint rules.
const withSidebarLayoutCss = css({
	[from.sm]: {
		gridTemplateAreas:
			"'alertbanner alertbanner' 'topbar topbar' 'sidebar main'",
		gridTemplateColumns: 'minmax(240px, 33.333%) minmax(0, 1fr)',
		gridTemplateRows: 'min-content min-content 1fr',
	},
	'@media (max-width: 700px)': {
		gridTemplateColumns: 'minmax(180px, 40%) minmax(0, 1fr)',
	},
});
// Inner panels scroll, so the main area must not grow past the viewport.
const mainCss = css({ minHeight: 0, overflow: 'hidden' });
const sidebarCss = css({
	minHeight: 0,
	overflow: 'hidden',
	[from.sm]: { display: 'block', width: 'auto' },
});
const versionsCss = css({ height: '100%', overflow: 'hidden' });
const loadingCss = css({
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	height: '100%',
	fontFamily: '"Guardian Egyptian Text"',
});

const VersionsView: FunctionComponent<{ contentId: string }> = ({
	contentId,
}) => {
	const { isLoading } = useGetSnapshotListQuery(contentId);

	return (
		<Layout
			cssOverrides={
				isLoading ? layoutCss : [layoutCss, withSidebarLayoutCss]
			}
		>
			<Layout.TopBar>
				<AppHeader />
			</Layout.TopBar>
			{!isLoading && (
				<Layout.Sidebar cssOverrides={sidebarCss}>
					<SnapshotSidebar contentId={contentId} />
				</Layout.Sidebar>
			)}
			<Layout.Main
				paddingTop={false}
				paddingBottom={false}
				cssOverrides={mainCss}
			>
				{isLoading ? (
					<div css={loadingCss} data-testid="snapshot-list-loading">
						Loading versions...
					</div>
				) : (
					<div css={versionsCss} data-testid="versions-view">
						<ContentViewer contentId={contentId} />
						<RestoreModal contentId={contentId} />
					</div>
				)}
			</Layout.Main>
		</Layout>
	);
};

export { VersionsView };
