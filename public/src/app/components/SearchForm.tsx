/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import { baseColors } from '@guardian/stand';
import { Button } from '@guardian/stand/Button';
import type { ButtonTheme } from '@guardian/stand/Button';
import { TextInput } from '@guardian/stand/TextInput';
import { useState } from 'react';
import type { FormEvent, FunctionComponent } from 'react';
import { useBrowserRouter } from './hooks/useBrowserRouter';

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
	const { setUrl } = useBrowserRouter();

	const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
		event.preventDefault();
		// Accept a Composer URL or a bare content id by taking its final path segment.
		const hash = query.split('/').slice(-1)[0] ?? '';
		setUrl(`/content/${hash}/versions`);
	};

	return (
		<form noValidate name="search" css={formCss} onSubmit={handleSubmit}>
			<TextInput
				label="Enter a composer url:"
				type="text"
				isRequired
				value={query}
				onChange={setQuery}
			/>
			<Button
				type="submit"
				size="sm"
				icon="upload_2"
				theme={buttonTheme}
				isDisabled={!query}
			>
				Fetch
			</Button>
		</form>
	);
};
