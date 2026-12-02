/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { baseColors } from '@guardian/stand';
import { Button } from '@guardian/stand/Button';
import type { ButtonTheme } from '@guardian/stand/Button';
import { TextInput } from '@guardian/stand/TextInput';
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

// Fill the column height and centre the label/input/button. No Stand theme
// covers this layout, so the styles live inline with Emotion.
const formCss = css({
	height: '100%',
	display: 'flex',
	flexDirection: 'column',
	justifyContent: 'center',
	alignItems: 'center',
	gap: '8px',
});

const { teal } = baseColors;

// Hover/active step down the teal scale, mirroring the default primary blue.
const buttonTheme: ButtonTheme = {
	primary: {
		shared: {
			backgroundColor: teal[200],
			border: `0.0625rem solid ${teal[200]}`,
			hover: {
				backgroundColor: teal[100],
				border: `0.0625rem solid ${teal[100]}`,
			},
			active: {
				backgroundColor: teal[50],
				border: `0.0625rem solid ${teal[50]}`,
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
			css={formCss}
			onSubmit={(event) => void handleSubmit(event)}
		>
			<TextInput
				label="Composer URL"
				description="Enter a composer URL and fetch to view its content"
				type="text"
				isRequired
				value={query}
				onChange={handleChange}
				isInvalid={error !== ''}
				error={error}
			/>
			<Button
				type="submit"
				size="sm"
				icon="upload_2"
				theme={buttonTheme}
				isDisabled={!query || isFetching}
			>
				Fetch
			</Button>
		</form>
	);
};
