/** @jsxImportSource @emotion/react */
import { css, keyframes } from '@emotion/react';
import {
	baseColors,
	componentForm,
	componentRadioGroup,
	semanticColors,
	semanticSizing,
	semanticSpacing,
} from '@guardian/stand';
import { Button } from '@guardian/stand/Button';
import type { ButtonTheme } from '@guardian/stand/Button';
import { Checkbox, CheckboxGroup } from '@guardian/stand/Checkbox';
import { Dialog, Modal } from '@guardian/stand/Modal';
import type { ModalTheme } from '@guardian/stand/Modal';
import { Radio, RadioGroup } from '@guardian/stand/RadioGroup';
import { convertTypographyToEmotionObjectStyle } from '@guardian/stand/utils';
import type { FunctionComponent } from 'react';
import { useEffect } from 'react';
import { useRestoreForm } from '../hooks/useRestoreForm';
import type { RestoreDestinationView } from '../hooks/useRestoreForm';
import { useAppDispatch, useIsModalOpen } from '../store/hooks';
import { closeModal as closeModalAction } from '../store/viewerSlice';

const LOADING_BAR = '#898984';

const modalTheme: ModalTheme = {
	modal: {
		maxWidth: '90svw',
		// Stand's sticky positioning pushes a modal taller than half the viewport off the top.
		position: 'absolute',
		padding: {
			top: semanticSpacing.stackMd,
			right: semanticSpacing.stackLg,
			bottom: semanticSpacing.stackLg,
			left: semanticSpacing.stackLg,
		},
	},
};

// Stand caps the modal at 90% of the viewport height but doesn't scroll overflow.
const modalCss = css({ boxSizing: 'border-box', overflowY: 'auto' });
const dialogCss = css({ outline: 'none' });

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
	// Outlined so Cancel stays visually secondary to the filled primary.
	tertiary: {
		shared: {
			color: teal[200],
			border: border(teal[200]),
			hover: { border: border(teal[200]) },
			active: { border: border(teal[200]) },
		},
	},
};

const labelTypography = css({
	...convertTypographyToEmotionObjectStyle(
		componentForm.input.md.label.typography,
	),
	color: componentForm.input.shared.label.color,
});

const fromToCss = css({
	display: 'grid',
	gridTemplateColumns: '1fr auto 1.7fr',
	columnGap: semanticSpacing.stackMd,
	paddingBottom: semanticSpacing.stackMd,
	marginBottom: semanticSpacing.stackMd,
	borderBottom: `${semanticSizing.border.default} solid ${semanticColors.border.weak}`,
});

// Mirrors the label/options spacing of Stand's RadioGroup.
const fromGroupCss = css({
	display: 'flex',
	flexDirection: 'column',
	gap: componentForm.input.shared.container.gap,
});

const sourceCss = css({
	...convertTypographyToEmotionObjectStyle(componentRadioGroup.md.typography),
	color: componentRadioGroup.shared.radio.color,
	marginTop: componentRadioGroup.shared.marginTop,
});

const arrowCss = css({ alignSelf: 'start' });

const lineCss = css({ display: 'block' });

// Stand styles the radio indicator via `[data-selected] :first-of-type`, which also
// matches our elements; the `important` outranks that selector.
const radioDescriptionCss = css({
	border: 'none !important',
	outline: 'none !important',
});

// --- loading bars ---
const stretchdelay = keyframes({
	'0%, 40%, 100%': { transform: 'scaleY(0.4)' },
	'20%': { transform: 'scaleY(1.0)' },
});

const loadingBars = css({
	margin: '100px auto',
	width: '50px',
	height: '30px',
	textAlign: 'center',
	fontSize: '10px',
});

const loadingBar = (delay: string) =>
	css({
		backgroundColor: LOADING_BAR,
		height: '100%',
		width: '6px',
		display: 'inline-block',
		animation: `${stretchdelay} 1.2s infinite ease-in-out`,
		animationDelay: delay,
	});

const LoadingBars: FunctionComponent = () => (
	<div css={loadingBars}>
		<div css={loadingBar('0s')} />
		<div css={loadingBar('-1.1s')} />
		<div css={loadingBar('-1.0s')} />
		<div css={loadingBar('-0.9s')} />
		<div css={loadingBar('-0.8s')} />
	</div>
);

const DestinationDescription: FunctionComponent<{
	destination: RestoreDestinationView;
}> = ({ destination: { displayName, change } }) => {
	switch (change.kind) {
		case 'revision':
			return (
				<span css={radioDescriptionCss}>
					<span css={[radioDescriptionCss, lineCss]}>
						{displayName} currently has revision {change.revisionId}
					</span>
					<span css={[radioDescriptionCss, lineCss]}>
						Last revised:{' '}
						<strong css={radioDescriptionCss}>{change.date}</strong>
					</span>
				</span>
			);
		case 'not-on-instance':
			return (
				<span css={radioDescriptionCss}>
					{displayName} content not on this instance
				</span>
			);
		case 'none':
			return <span css={radioDescriptionCss}>{displayName}</span>;
	}
};

export type RestoreModalProps = {
	/** Content id parsed from the application route. */
	contentId: string;
};

/**
 * Restore modal: the "Before you restore" confirmation form.
 *
 * Open/close is driven by the Redux viewer slice (`isModalOpen`), shared with the
 * content viewer, sidebar keyboard handler and error modal. The shell is the
 * Stand `Modal`/`Dialog`, which owns focus trapping, the body scroll lock and
 * Escape-to-close.
 */
export const RestoreModal: FunctionComponent<RestoreModalProps> = ({
	contentId,
}) => {
	const dispatch = useAppDispatch();
	const isActive = useIsModalOpen();
	const form = useRestoreForm(contentId, isActive);
	const { reset } = form;

	// Reset the form each time the modal closes.
	useEffect(() => {
		if (!isActive) {
			reset();
		}
	}, [isActive, reset]);

	const {
		isLoading,
		isReady,
		source: sourceSummary,
		destinations,
		selectedSystemId,
		setSelectedSystemId,
		selfInContent,
		setSelfInContent,
		elseInContent,
		setElseInContent,
		confirmationError,
	} = form;

	return (
		<Modal
			isOpen={isActive && isReady}
			onOpenChange={(open) => {
				if (!open) {
					dispatch(closeModalAction());
				}
			}}
			data-testid="restore-modal"
			theme={modalTheme}
			cssOverrides={modalCss}
		>
			<Dialog aria-label="Before you restore" cssOverrides={dialogCss}>
				{isLoading ? (
					<Dialog.Content theme={{ marginBottom: '0' }}>
						<LoadingBars />
					</Dialog.Content>
				) : (
					// Passed as an array (not a fragment) because Stand's Dialog
					// filters its children by component type and does not descend
					// into fragments.
					[
						<Dialog.Header key="header" element="h1">
							Before you restore
						</Dialog.Header>,
						<Dialog.Content
							key="content"
							theme={{ marginBottom: semanticSpacing.stackMd }}
						>
							<div css={fromToCss}>
								<div
									css={fromGroupCss}
									role="group"
									aria-labelledby="restore-from-label"
								>
									<span
										id="restore-from-label"
										css={labelTypography}
									>
										From
									</span>
									{sourceSummary && (
										<span
											css={sourceCss}
											data-testid="restore-source"
										>
											<span css={lineCss}>
												Revision{' '}
												{sourceSummary.revisionId}{' '}
												snapshot
												{sourceSummary.isSecondary
													? ' from secondary'
													: ''}
												:
											</span>
											<strong css={lineCss}>
												{sourceSummary.date}
											</strong>
										</span>
									)}
								</div>
								<span
									css={[labelTypography, arrowCss]}
									aria-hidden="true"
								>
									{'\u2794'}
								</span>
								<RadioGroup
									label="To"
									fluid
									value={selectedSystemId ?? null}
									onChange={setSelectedSystemId}
									theme={{
										shared: {
											radio: { alignItems: 'flex-start' },
										},
									}}
									data-testid="restore-destination-list"
								>
									{destinations.map((destination) => (
										<Radio
											key={destination.systemId}
											value={destination.systemId}
											isDisabled={!destination.available}
											data-testid="restore-destination-item"
										>
											<DestinationDescription
												destination={destination}
											/>
										</Radio>
									))}
								</RadioGroup>
							</div>
							<CheckboxGroup
								label="Confirmation *"
								description="To restore make sure you've checked the following"
								fluid
								isInvalid={!!confirmationError}
								{...(confirmationError && {
									error: confirmationError,
								})}
								value={[
									...(selfInContent
										? ['self-in-content']
										: []),
									...(elseInContent
										? ['else-in-content']
										: []),
								]}
								onChange={(values) => {
									setSelfInContent(
										values.includes('self-in-content'),
									);
									setElseInContent(
										values.includes('else-in-content'),
									);
								}}
							>
								<Checkbox value="self-in-content">
									You are not in content
								</Checkbox>
								<Checkbox value="else-in-content">
									No one else is in the content
								</Checkbox>
							</CheckboxGroup>
						</Dialog.Content>,
						<Dialog.Buttons key="buttons">
							<Button
								type="button"
								variant="tertiary"
								size="sm"
								theme={buttonTheme}
								onPress={() => dispatch(closeModalAction())}
							>
								Cancel
							</Button>
							<Button
								type="button"
								variant="primary"
								size="sm"
								theme={buttonTheme}
								onPress={() => form.submit()}
							>
								Restore version
							</Button>
						</Dialog.Buttons>,
					]
				)}
			</Dialog>
		</Modal>
	);
};
