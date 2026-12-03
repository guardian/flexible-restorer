/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { Layout } from '@guardian/stand/Layout';
import type { FunctionComponent } from 'react';
import { AppHeader } from '../AppHeader';
import { ContentViewer } from '../content-viewer/ContentViewer';
import { RestoreModal } from '../restore-modal/RestoreModal';
import { SnapshotSidebar } from '../snapshot-sidebar/SnapshotSidebar';
import { useGetSnapshotListQuery } from '../store/restorerApi';

const layoutCss = css({ height: '100%', minHeight: 0 });
// Inner panels scroll, so the main area must not grow past the viewport.
const mainCss = css({ minHeight: 0, overflow: 'hidden' });
const versionsCss = css({
	display: 'grid',
	gridTemplateColumns: 'minmax(240px, 33.333%) minmax(0, 1fr)',
	height: '100%',
	overflow: 'hidden',
	'@media (max-width: 700px)': {
		gridTemplateColumns: 'minmax(180px, 40%) minmax(0, 1fr)',
	},
});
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
		<Layout cssOverrides={layoutCss}>
			<Layout.TopBar>
				<AppHeader />
			</Layout.TopBar>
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
						<SnapshotSidebar contentId={contentId} />
						<ContentViewer contentId={contentId} />
						<RestoreModal contentId={contentId} />
					</div>
				)}
			</Layout.Main>
		</Layout>
	);
};

export { VersionsView };
