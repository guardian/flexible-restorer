/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { Layout } from '@guardian/stand/Layout';
import type { FunctionComponent } from 'react';
import { AppHeader } from '../AppHeader';
import { SearchForm } from '../SearchForm';

const layoutCss = css({ height: '100%', minHeight: 0 });

const SplashView: FunctionComponent = () => (
	<Layout cssOverrides={layoutCss}>
		<Layout.TopBar>
			<AppHeader />
		</Layout.TopBar>
		<Layout.Main data-testid="splash-view">
			<SearchForm />
		</Layout.Main>
	</Layout>
);

export { SplashView };
