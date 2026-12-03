/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import {
	baseColors,
	baseSizing,
	baseSpacing,
	componentForm,
	componentTextInput,
	semanticSizing,
	semanticSpacing,
} from '@guardian/stand';
import { Button } from '@guardian/stand/Button';
import type { ButtonTheme } from '@guardian/stand/Button';
import { Grid, Item } from '@guardian/stand/Grid';
import type { GridTheme } from '@guardian/stand/Grid';
import { TextInput } from '@guardian/stand/TextInput';
import { Typography } from '@guardian/stand/Typography';
import { useState } from 'react';
import type { FormEvent, FunctionComponent } from 'react';
import { useBrowserRouter } from './hooks/useBrowserRouter';
import { useLazyGetSnapshotListQuery } from './store/restorerApi';
import { getErrorMessage } from './store/viewerSlice';

export type SearchFormProps = {
	/**
	 * Optional pre-filled query for embedding the form with an existing value.
	 */
	initialQuery?: string;
};

const gridTheme: GridTheme = {
	shared: { alignItems: 'flex-start', width: 'auto' },
};

const gridCss = css({ marginLeft: '192px' });

// Padding is on top of the Grid's 16px row gap below.
const headingCss = css({
	margin: 0,
	padding: `23px 0 ${semanticSpacing.stackLg}`,
});

// Skip the TextInput's label, description, gaps and input margin (Stand form
// tokens), plus its 1px border, so the button lines up with the input even
// when an error is shown below it.
const buttonWrapperCss = css({
	flexShrink: 0,
	marginTop: `calc(${baseSizing.size16Rem} * 1.15 + ${baseSizing.size14Rem} * 1.3 + 2 * ${componentForm.input.shared.container.gap} + ${componentTextInput.shared.marginTop} + ${semanticSizing.border.default})`,
});

const searchRowCss = css({
	display: 'flex',
	alignItems: 'flex-start',
	gap: baseSpacing['12Px'],
});

const inputWrapperCss = css({ flex: 1, minWidth: 0 });

const { teal } = baseColors;
const border = (color: string): string =>
	`${semanticSizing.border.default} solid ${color}`;

// Hover/active step down the teal scale, mirroring the default primary blue.
const buttonTheme: ButtonTheme = {
	primary: {
		shared: {
			backgroundColor: teal[200],
			border: border(teal[200]),
			hover: {
				backgroundColor: teal[100],
				border: border(teal[100]),
			},
			active: {
				backgroundColor: teal[50],
				border: border(teal[50]),
			},
		},
	},
};

/**
 * Splash-screen search form.
 *
 * Navigation uses browser history through `useBrowserRouter`, so the form does
 * not depend on a framework-specific router.
 */
export const SearchForm: FunctionComponent<SearchFormProps> = ({
	initialQuery = '',
}) => {
	const [query, setQuery] = useState(initialQuery);
	const [error, setError] = useState('');
	const { setUrl } = useBrowserRouter();
	const [loadSnapshotList, { isFetching }] = useLazyGetSnapshotListQuery();

	const handleChange = (value: string): void => {
		setQuery(value);
		setError('');
	};

	// Fetch before navigating so failures show on the input; the versions view
	// then reuses the cached list.
	const handleSubmit = async (
		event: FormEvent<HTMLFormElement>,
	): Promise<void> => {
		event.preventDefault();
		// Accept a Composer URL or a bare content id by taking its final path segment.
		const hash = query.split('/').slice(-1)[0] ?? '';
		try {
			await loadSnapshotList(hash, true).unwrap();
			setUrl(`/content/${hash}/versions`);
		} catch (fetchError) {
			setError(getErrorMessage(fetchError));
		}
	};

	return (
		<form
			noValidate
			name="search"
			onSubmit={(event) => void handleSubmit(event)}
		>
			<Grid theme={gridTheme} cssOverrides={gridCss}>
				<Item size={12}>
					<Typography
						element="h1"
						variant="titleLg"
						cssOverrides={headingCss}
					>
						Welcome to Restorer
					</Typography>
				</Item>
				<Item size={{ sm: 'grow', md: 7, lg: 5 }}>
					<div css={searchRowCss}>
						<div css={inputWrapperCss}>
							<TextInput
								label="Composer URL"
								description="Enter a composer URL and fetch to view its content"
								type="text"
								fluid
								isRequired
								value={query}
								onChange={handleChange}
								isInvalid={error !== ''}
								error={error}
							/>
						</div>
						<div css={buttonWrapperCss}>
							<Button
								type="submit"
								icon="upload_2"
								theme={buttonTheme}
								isDisabled={!query || isFetching}
							>
								Fetch
							</Button>
						</div>
					</div>
				</Item>
			</Grid>
		</form>
	);
};
