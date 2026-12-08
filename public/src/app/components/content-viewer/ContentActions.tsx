/** @jsxImportSource @emotion/react */
import { css } from '@emotion/react';
import {
	baseColors,
	baseSpacing,
	semanticColors,
	semanticSizing,
} from '@guardian/stand';
import { Button } from '@guardian/stand/Button';
import type { ButtonTheme } from '@guardian/stand/Button';
import { componentButtonGroup } from '@guardian/stand/ButtonGroup';
import { LinkButton } from '@guardian/stand/LinkButton';
import { from } from '@guardian/stand/utils';
import type { FunctionComponent } from 'react';
import { icons } from '../styles/icons';

const actions = css({
	position: 'relative',
	paddingTop: baseSpacing['24Px'],
	paddingBottom: baseSpacing['24Px'],
	paddingRight: baseSpacing['24Px'],
	flexShrink: 0,
	// Divider inset from both edges of the main area.
	'&::after': {
		content: '""',
		position: 'absolute',
		left: baseSpacing['24Px'],
		right: baseSpacing['24Px'],
		bottom: 0,
		borderBottom: `${semanticSizing.border.default} solid ${semanticColors.border.weak}`,
	},
});

const buttonGroup = css`
	display: ${componentButtonGroup.display};
	flex-direction: ${componentButtonGroup.flexDirection};
	flex-wrap: ${componentButtonGroup.flexWrap};
	width: ${componentButtonGroup.width};
	gap: ${baseSpacing['12Px']};
	justify-content: flex-end;
	${from.md} {
		flex-direction: ${componentButtonGroup.md.flexDirection};
	}
`;

// LinkButton renders an <a> (content-box) while Button renders a <button>
// (border-box), so the shared explicit height makes links taller.
const linkButtonBoxSizing = css({
	boxSizing: 'border-box',
});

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
	tertiary: {
		shared: {
			color: teal[200],
			border: border(teal[200]),
			hover: { border: border(teal[200]) },
			active: { border: border(teal[200]) },
		},
	},
};

export type ContentActionsProps = {
	contentId: string;
	canRestore: boolean;
	copyLabel: string;
	toggleLabel: string;
	onRestore: () => void;
	onCopy: () => void;
	onToggle: () => void;
};

/** The Restore / Copy / Export / HTML-JSON-toggle actions bar. */
export const ContentActions: FunctionComponent<ContentActionsProps> = ({
	contentId,
	canRestore,
	copyLabel,
	toggleLabel,
	onRestore,
	onCopy,
	onToggle,
}) => (
	<div css={actions} data-testid="snapshot-content-actions">
		<div css={buttonGroup}>
			{canRestore && (
				<Button
					variant="primary"
					size="sm"
					theme={buttonTheme}
					icon={<img src={icons.restorerButton} alt="" />}
					onPress={onRestore}
				>
					Restore
				</Button>
			)}
			<Button
				variant="tertiary"
				size="sm"
				theme={buttonTheme}
				onPress={onCopy}
				data-testid="snapshot-content-copy"
			>
				{copyLabel}
			</Button>
			<LinkButton
				variant="tertiary"
				size="sm"
				theme={buttonTheme}
				href={`/export/${contentId}/git`}
				target="_blank"
				cssOverrides={linkButtonBoxSizing}
			>
				Export all as Git Repo
			</LinkButton>
			<LinkButton
				variant="tertiary"
				size="sm"
				theme={buttonTheme}
				href={`/export/${contentId}/zip`}
				target="_blank"
				cssOverrides={linkButtonBoxSizing}
			>
				Export all as Zip
			</LinkButton>
			<Button
				variant="tertiary"
				size="sm"
				theme={buttonTheme}
				onPress={onToggle}
				data-testid="snapshot-content-toggle"
			>
				{toggleLabel}
			</Button>
		</div>
	</div>
);
