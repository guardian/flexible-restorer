/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import {
	componentIcon,
	semanticColors,
	semanticSpacing,
} from '@guardian/stand';
import { Button } from '@guardian/stand/Button';
import { Icon } from '@guardian/stand/Icon';
import { Dialog, Modal } from '@guardian/stand/Modal';
import { Typography } from '@guardian/stand/Typography';
import type { FunctionComponent } from 'react';
import { useAppDispatch, useError } from '../store/hooks';
import { clearError } from '../store/viewerSlice';
import { buttonTheme } from '../styles/theme';

const dialogCss = css({ outline: 'none' });
const headerCss = css({
	display: 'flex',
	alignItems: 'center',
	gap: semanticSpacing.stackXs,
});
// Indent by the icon width plus header gap so the message lines up with the title text.
const messageCss = css({
	margin: 0,
	paddingLeft: `calc(${componentIcon.md.size} + ${semanticSpacing.stackXs})`,
});

/** Displays application errors held in the Redux viewer slice. */
const ErrorModal: FunctionComponent = () => {
	const dispatch = useAppDispatch();
	const errorMessage = useError();

	return (
		<Modal
			isOpen={errorMessage !== null}
			onOpenChange={(open) => {
				if (!open) {
					dispatch(clearError());
				}
			}}
			data-testid="error-modal"
		>
			<Dialog cssOverrides={dialogCss}>
				<Dialog.Dismiss ariaLabel="Close" />
				<Dialog.Header cssOverrides={headerCss}>
					<Icon symbol="warning" fill={semanticColors.text.error} />
					There was a problem
				</Dialog.Header>
				<Dialog.Content>
					<Typography
						element="p"
						variant="bodyMd"
						cssOverrides={messageCss}
					>
						{errorMessage}
					</Typography>
				</Dialog.Content>
				<Dialog.Buttons>
					<Button
						type="button"
						variant="primary"
						size="sm"
						theme={buttonTheme}
						onPress={() => dispatch(clearError())}
					>
						Continue
					</Button>
				</Dialog.Buttons>
			</Dialog>
		</Modal>
	);
};

export { ErrorModal };
