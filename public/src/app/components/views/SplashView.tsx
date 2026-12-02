/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { Layout } from '@guardian/stand/Layout';
import type { FunctionComponent } from 'react';
import { AppHeader } from '../AppHeader';
import { SearchForm } from '../SearchForm';

const layoutCss = css({ height: '100%', minHeight: 0 });
// Two of Stand's 12 grid columns plus one 16px gutter, capped at 192px.
const mainCss = css({ paddingLeft: 'min(192px, calc((100% - 5 * 16px) / 6))' });

const SplashView: FunctionComponent = () => (
	<Layout cssOverrides={layoutCss}>
		<Layout.TopBar>
			<AppHeader />
		</Layout.TopBar>
		<Layout.Main data-testid="splash-view" cssOverrides={mainCss}>
			<SearchForm />
		</Layout.Main>
	</Layout>
);

export { SplashView };
