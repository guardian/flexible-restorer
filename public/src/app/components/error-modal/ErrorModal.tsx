/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import {
	baseColors,
	componentIcon,
	semanticColors,
	semanticSizing,
	semanticSpacing,
} from '@guardian/stand';
import { Button } from '@guardian/stand/Button';
import type { ButtonTheme } from '@guardian/stand/Button';
import { Icon } from '@guardian/stand/Icon';
import { Dialog, Modal } from '@guardian/stand/Modal';
import { Typography } from '@guardian/stand/Typography';
import type { FunctionComponent } from 'react';
import { useAppDispatch, useError } from '../store/hooks';
import { clearError } from '../store/viewerSlice';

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

const { teal } = baseColors;
const border = (color: string): string =>
	`${semanticSizing.border.default} solid ${color}`;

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
