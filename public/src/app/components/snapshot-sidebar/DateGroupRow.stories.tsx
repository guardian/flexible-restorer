import preview from '#.storybook/preview';
import { DateGroupRow } from './DateGroupRow';
import { SnapshotTable } from './SnapshotTable';

const meta = preview.meta({
	component: DateGroupRow,
	args: { id: 'date', label: '03 Oct 2026' },
	decorators: [
		(Story) => (
			<SnapshotTable>
				<Story />
			</SnapshotTable>
		),
	],
});

export const Default = meta.story();
