import { baseColors, semanticColors, semanticSizing } from '@guardian/stand';
import type { ButtonTheme } from '@guardian/stand/Button';

const { teal } = baseColors;
const border = (color: string): string =>
	`${semanticSizing.border.default} solid ${color}`;

// Hover/active step down the teal scale, mirroring the default primary blue.
// Tertiary is outlined so it stays visually secondary to the filled primary.
export const buttonTheme: ButtonTheme = {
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

export const inverseTooltipColors = {
	backgroundColor: semanticColors.bg.raisedLevel2Inverse,
	color: semanticColors.text.strongerInverse,
};
